import {batchStaticCells} from './static-cells.js';
import {startRenderWarmup} from './render-warmup.js';
import {createTransientRenderAssets} from './transient-assets.js';

export function createPerf01(T,renderer,scene,camera,{
  street, effects, materials, sprites, textures, rockGeometry, shockGeometries, debrisGeometry, debrisMaterials,
  parcelEntries=[], readiness=[], extraObjects=[], views=[], batch=true
}) {
  // Explicit roots with static transforms. The wind-animated public realm,
  // vegetation, expansion parcels and after-impact geometry are excluded.
  const staticNames = new Set([
    'Review35 modeled Broad Street surface','Review37 school block and parking',
    'Review36 side-street approaches','Review40 frontage transitions'
  ]);
  const staticRoots = street?.children.filter(root=>staticNames.has(root.name)) ?? [];
  const batches = batch ? staticRoots.map(root=>batchStaticCells(T,root,{allowCraterMaterial:true})) : [];
  const transient = createTransientRenderAssets(T,parcelEntries);
  const meteorObjects = materials.map(material=>new T.Mesh(rockGeometry,material));
  const objects = [...meteorObjects,...transient.objects,...extraObjects];
  const residencyObjects = [...meteorObjects,...transient.residency];
  for (const material of sprites) objects.push(new T.Sprite(material));
  for (const [geometry,material] of shockGeometries) objects.push(new T.Mesh(geometry,material));

  // Match both regular debris and the baseline's existing instanced path.
  for (const material of debrisMaterials) {
    if (material.transparent) continue;
    objects.push(new T.Mesh(debrisGeometry,material),new T.InstancedMesh(debrisGeometry,material,1));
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
  const warmup = startRenderWarmup(T,renderer,scene,camera,{objects,textures,readiness,views,residencyObjects});
  return {
    ready:warmup.ready,
    snapshot:()=>({warmup:warmup.snapshot(),cells:batches.map(b=>b.stats)}),
    dispose(){
      warmup.dispose();
      transient.dispose();
      for (const object of objects) {
        if (object.isInstancedMesh && !object.parent && object.geometry === debrisGeometry) object.dispose();
      }
      for (const b of batches) b.dispose();
    }
  };
}
