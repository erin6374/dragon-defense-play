import {STRUCTURAL_ROOTS} from './impact-textures.js';

const MAX_BUFFER_BYTES = 8 * 1024 * 1024;
const MAX_OBJECTS = 64;

// Only borrow original hidden structural batches whose renderer-owned
// attributes already exist. Missing colors stay on the normal damage path.
export function selectImpactInstances(scene,view,{maxBytes=MAX_BUFFER_BYTES}={}) {
  const objects=[],records=[],buffers=new Set();
  let bytes=0,missingColor=0,deferred=0;
  for (const root of scene.children) {
    if (!STRUCTURAL_ROOTS.has(root.name)||!root.visible) continue;
    for (const object of root.children) {
      if (!object.isInstancedMesh||(object.visible&&object.count!==0)||object.frustumCulled||
          object.children.length||object.castShadow||!object.layers.test(view.layers)) continue;
      const matrix=object.instanceMatrix?.array,color=object.instanceColor?.array;
      if (!matrix?.buffer) continue;
      if (!color?.buffer) missingColor++;
      const existingBuffers=color?.buffer?[matrix.buffer,color.buffer]:[matrix.buffer];
      const additional=[...new Set(existingBuffers)].filter(buffer=>!buffers.has(buffer));
      const cost=additional.reduce((sum,buffer)=>sum+buffer.byteLength,0);
      if (objects.length>=MAX_OBJECTS||bytes+cost>maxBytes) {deferred++;continue;}
      for (const buffer of additional) buffers.add(buffer);
      bytes+=cost;
      objects.push(object);
      records.push({id:object.id,uuid:object.uuid,root:root.name,name:object.name,
        initialCount:object.count,matrixBytes:matrix.byteLength,colorBytes:color?.byteLength??0});
    }
  }
  return {objects,records,bytes,missingColor,deferred};
}

export function withImpactInstances(T,objects,draw) {
  if (!objects.length) return draw();
  // Three r160 updates actual mesh buffers before it tests material.visible.
  // The temporary material keeps these objects out of the render and shadow
  // lists. It is never submitted to the GPU.
  const hiddenMaterial=new T.MeshBasicMaterial({visible:false});
  const state=objects.map(object=>({
    object,visible:object.visible,count:object.count,material:object.material,bounds:object.boundingSphere
  }));
  try {
    for (const {object} of state) {
      object.visible=true;
      object.count=0;
      object.material=hiddenMaterial;
    }
    return draw();
  } finally {
    for (const {object,visible,count,material,bounds} of state) {
      object.visible=visible;
      object.count=count;
      object.material=material;
      object.boundingSphere=bounds;
    }
    hiddenMaterial.dispose();
  }
}
