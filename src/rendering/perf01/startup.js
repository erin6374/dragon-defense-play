import {batchStaticCells} from './static-cells.js';
import {startRenderWarmup} from './render-warmup.js';
import {createTransientRenderAssets} from './transient-assets.js';
import {prepareEvacuationNotice} from './evacuation-notice.js';
import {IMPACT_BYTES_WITH_ALLOWANCE} from './impact-textures.js';

// The game scene and its original parcel container stay at their authored
// transforms. A parcel replacement is a different object with normal updates.
function cacheParcelTransforms(scene,root,entries) {
  if (root?.parent!==scene) return {count:0,dispose(){}};
  const models=entries.filter(({model,renderCull})=>renderCull?.model===model&&model.parent===root)
    .map(({model})=>[model,model.matrixWorldAutoUpdate]);
  scene.updateMatrixWorld(true);
  const sceneAuto=scene.matrixAutoUpdate, rootAuto=root.matrixAutoUpdate;
  scene.matrixAutoUpdate=false;
  root.matrixAutoUpdate=false;
  for (const [model] of models) model.matrixWorldAutoUpdate=false;
  return {
    count:models.length,
    dispose(){
      scene.matrixAutoUpdate=sceneAuto;
      root.matrixAutoUpdate=rootAuto;
      for (const [model,auto] of models) model.matrixWorldAutoUpdate=auto;
    }
  };
}

export function createPerf01(T,renderer,scene,camera,{
  street, effects, materials, sprites, textures, rockGeometry, shockGeometries, debrisGeometry, debrisMaterials,
  parcelEntries=[], parcelRoot, vehicleGeometry, readiness=[], extraObjects=[], views=[], glassShard=null, batch=true
}) {
  // Explicit roots with static transforms. The wind-animated public realm,
  // vegetation, expansion parcels and after-impact geometry are excluded.
  const staticNames = new Set([
    'Review35 modeled Broad Street surface','Review37 school block and parking',
    'Review36 side-street approaches','Review40 frontage transitions'
  ]);
  const staticRoots = street?.children.filter(root=>staticNames.has(root.name)) ?? [];
  const batches = batch ? staticRoots.map(root=>batchStaticCells(T,root,{allowCraterMaterial:true})) : [];
  const parcelTransforms = cacheParcelTransforms(scene,parcelRoot,parcelEntries);
  const transient = createTransientRenderAssets(T,parcelEntries);
  const meteorObjects = materials.map(material=>new T.Mesh(rockGeometry,material));
  if (glassShard) meteorObjects.push(new T.Mesh(glassShard.geometry,glassShard.material));
  const objects = [...meteorObjects,...transient.objects,...extraObjects];
  const residencyObjects = [...meteorObjects,...transient.residency];
  const debrisProbes = [];
  for (const material of sprites) objects.push(new T.Sprite(material));
  for (const [geometry,material] of shockGeometries) objects.push(new T.Mesh(geometry,material));

  // Match both regular debris and the baseline's existing instanced path.
  for (const material of debrisMaterials) {
    if (material.transparent) continue;
    const instanced = new T.InstancedMesh(debrisGeometry,material,1);
    debrisProbes.push(instanced);
    objects.push(new T.Mesh(debrisGeometry,material),instanced);
  }
  for (const {batches:cells} of batches) objects.push(...cells);
  effects.traverse(object=>{
    if (object.material) {
      objects.push(object);
      residencyObjects.push(object);
    }
  });
  // Existing hidden pools retain their ownership and capacity. A representative
  // of each custom shader covers first visibility of smoke and other effects.
  const shaders = new Set();
  scene.traverse(object=>{
    const material = object.material;
    if ((material?.isShaderMaterial || object.geometry?.attributes?.fxAlpha) && !shaders.has(material)) {
      shaders.add(material);
      objects.push(object);
      residencyObjects.push(object);
    }
  });
  const notice = prepareEvacuationNotice();
  const options=new URLSearchParams(globalThis.location?.search??'');
  const warmup = startRenderWarmup(T,renderer,scene,camera,{
    objects,textures,readiness:notice?[...readiness,notice.ready]:readiness,views,residencyObjects,
    impactTextures:options.get('perf01ImpactTextures')==='1',
    impactTextureByteLimit:options.get('perf01ImpactSixth')==='1'?IMPACT_BYTES_WITH_ALLOWANCE:undefined,
    includeSmallImpactMap:options.get('perf01ImpactSmall')==='1',
    impactInstanceDiagnostic:options.get('perf01ImpactInstances')==='1'
  });
  return {
    ready:warmup.ready,
    snapshot:()=>({
      warmup:warmup.snapshot(),cells:batches.map(b=>b.stats),
      staticParcelTransforms:parcelTransforms.count,vehicleGeometry:vehicleGeometry?.stats()
    }),
    dispose(){
      warmup.dispose();
      notice?.dispose();
      parcelTransforms.dispose();
      transient.dispose();
      for (const object of debrisProbes) object.dispose();
      for (const b of batches) b.dispose();
    }
  };
}
