import {batchStaticCells} from './static-cells.js';
import {startRenderWarmup} from './render-warmup.js';

export function createPerf01(T,renderer,scene,camera,{
  street, effects, materials, sprites, textures, rockGeometry, shockGeometries, debrisGeometry, debrisMaterials, batch=true
}) {
  // The first five children of the surveyed street root are road surface,
  // block ground, junctions, transitions and legacy street extensions. Public
  // realm and landscape remain under the separate wind/placement owner.
  const staticRoots = street.children.slice(0,5);
  const batches = batch ? staticRoots.map(root=>batchStaticCells(T,root,{allowCraterMaterial:true})) : [];
  const objects = materials.map(material=>new T.Mesh(rockGeometry,material));
  for (const material of sprites) objects.push(new T.Sprite(material));
  for (const [geometry,material] of shockGeometries) objects.push(new T.Mesh(geometry,material));

  // Match both regular debris and the baseline's existing instanced path.
  for (const material of debrisMaterials) {
    if (material.transparent) continue;
    objects.push(new T.Mesh(debrisGeometry,material),new T.InstancedMesh(debrisGeometry,material,1));
  }
  for (const {batches:cells} of batches) objects.push(...cells);
  effects.traverse(object=>{if (object.material) objects.push(object);});
  // Existing hidden pools retain their ownership and capacity. A representative
  // of each custom shader covers first visibility of smoke and other effects.
  const shaders = new Set();
  scene.traverse(object=>{
    const material = object.material;
    if (material?.isShaderMaterial && !shaders.has(material)) {
      shaders.add(material);
      objects.push(object);
    }
  });
  const warmup = startRenderWarmup(T,renderer,scene,camera,{objects,textures});
  return {
    ready:warmup.ready,
    snapshot:()=>({warmup:warmup.snapshot(),cells:batches.map(b=>b.stats)}),
    dispose(){for (const b of batches) b.dispose();}
  };
}

