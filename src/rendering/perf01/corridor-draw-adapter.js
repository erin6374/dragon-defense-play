import {createOpaqueGeometryRegistry} from './opaque-geometry-registry.js';
import {createDynamicInstances} from './corridor-dynamic-instances.js';

// Borrow only identical opaque geometry/material pairs; never change producer ownership.
// The substitution exists exclusively inside the synchronous draw callback.
export function createCorridorDrawAdapter(T,scene,{capacity=256,maxGroups=96,maxMeshes=12000,geometryRegistry=false,clock=()=>performance.now()}={}){
 if(![capacity,maxGroups,maxMeshes].every(v=>Number.isInteger(v)&&v>0))throw Error('invalid corridor limits');
 const root=new T.Group();root.name='perf07-corridor-draw';scene.add(root);
 const registry=createOpaqueGeometryRegistry();
 const identities=new WeakMap();let nextId=0,closed=false,busy=false;
 const id=o=>{if(!identities.has(o))identities.set(o,++nextId);return identities.get(o);};
 const cache=new Map(),inverse=new T.Matrix4(),matrix=new T.Matrix4(),projection=new T.Matrix4(),frustum=new T.Frustum();
 let stats={eligible:0,batched:0,batches:0,savedDraws:0,fallbacks:0};
 const eligible=m=>m.isMesh&&!m.isInstancedMesh&&!m.isSkinnedMesh&&!m.morphTargetInfluences&&m.children.length===0&&m.geometry&&m.material&&!Array.isArray(m.material)&&(m.material.isMeshStandardMaterial||m.material.isMeshBasicMaterial||m.material.isMeshPhongMaterial||m.material.isMeshLambertMaterial)&&m.material.onBeforeCompile===T.Material.prototype.onBeforeCompile&&m.material.visible!==false&&!m.material.transparent&&m.material.depthWrite&&m.material.opacity===1&&!m.material.isShaderMaterial&&!m.material.isRawShaderMaterial&&!m.material.clippingPlanes?.length&&!m.material.alphaTest&&!m.customDepthMaterial&&!m.customDistanceMaterial&&m.renderOrder===0&&m.layers.mask===1&&!m.castShadow&&!m.receiveShadow&&m.onBeforeRender===T.Object3D.prototype.onBeforeRender&&m.onAfterRender===T.Object3D.prototype.onAfterRender;
 function render(roots,draw,{enabled=true,camera,immutableRoots=[]}={}){
  if(closed||busy)return draw();
  if(!enabled||!camera){for(const b of cache.values())b.dispose();cache.clear();registry.clear();return draw();}
  const begin=clock();const immutable=new Set(immutableRoots);registry.clear();
  busy=true;stats={eligible:0,batched:0,batches:0,savedDraws:0,fallbacks:0};
  const hidden=[],used=new Set(),groups=new Map(),seen=new Set();let visited=0,prepared=false;
  try{
   camera.updateWorldMatrix(true,false);frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   scene.updateWorldMatrix(true,false);root.updateWorldMatrix(true,false);inverse.copy(root.matrixWorld).invert();
   for(const item of roots){
    if(!item||item===root||!item.visible)continue;
    // Reject detached roots and hidden ancestors; producer remains authoritative.
    let p=item,attached=false;while(p){if(!p.visible||p.renderOrder!==0)break;if(p===scene){attached=true;break;}p=p.parent;}
    if(!attached)continue;
    item.updateWorldMatrix(true,true);
    item.traverseVisible(m=>{
     if(visited>=maxMeshes||seen.has(m))return;visited++;seen.add(m);
     if(!eligible(m)||(m.frustumCulled&&!frustum.intersectsObject(m)))return;
     for(let p=m.parent;p&&p!==scene;p=p.parent)if(p.renderOrder!==0)return;
     // Negative determinant matrices are unsupported by Three InstancedMesh.
     if(m.matrixWorld.determinant()<=0)return;
     if(camera.layers&&!camera.layers.test(m.layers))return;
     const canonical=geometryRegistry&&immutable.has(item)?registry.intern(m.geometry):m.geometry;
     const key=id(canonical)+':'+id(m.material);
     if(!groups.has(key))groups.set(key,[]);
     groups.get(key).push(m);stats.eligible++;
    });
    if(visited>=maxMeshes)break;
   }
   for(const [key,meshes] of groups){
    for(let offset=0;offset<meshes.length;offset+=capacity){
     const chunk=meshes.slice(offset,offset+capacity);if(chunk.length<2)continue;
     const k=key+':'+offset;let batch=cache.get(k);
     if(!batch){if(cache.size>=maxGroups)continue;batch=createDynamicInstances(T,root,{capacity,geometry:chunk[0].geometry,material:chunk[0].material});cache.set(k,batch);}
     const records=chunk.map(m=>({id:'mesh:'+id(m),matrix:matrix.multiplyMatrices(inverse,m.matrixWorld).toArray()}));
     batch.update(records);used.add(k);
     for(const m of chunk){hidden.push(m);m.visible=false;}
     stats.batched+=chunk.length;stats.batches++;stats.savedDraws+=chunk.length-1;
    }
   }
   prepared=true;
  }catch(error){stats.fallbacks++;stats.batched=stats.batches=stats.savedDraws=0;for(const m of hidden)m.visible=true;hidden.length=0;for(const b of cache.values())b.clear();}
  stats.prepareMs=clock()-begin;const renderBegin=clock();
  try{return draw();}
  finally{
   stats.drawMs=clock()-renderBegin;const cleanupBegin=clock();
   for(const m of hidden)m.visible=true;
   for(const [k,b] of cache){b.suspend();if(!prepared||!used.has(k)){b.dispose();cache.delete(k);}}
   stats.cleanupMs=clock()-cleanupBegin;stats.registry=registry.stats();registry.clear();busy=false;
  }
 }
 return {render,stats:()=>({...stats,cached:cache.size}),dispose(){if(closed)return;if(busy)throw Error('cannot dispose during draw');closed=true;for(const b of cache.values())b.dispose();cache.clear();registry.clear();scene.remove(root);}};
}
