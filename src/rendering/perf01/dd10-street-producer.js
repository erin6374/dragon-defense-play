import {createInstanceCells} from './corridor-static-instances.js';
// DD10 schema 1: historical export is not a live admission grant.
// Caller supplies current approved IDs and owned asset resolver; no parking elevation inference.
export function createDD10StreetProducer(T,root,manifest,{resolveAsset,cellSize=128,maxPerCell=256}={}){
 if(manifest.schema!==1||manifest.units!=='metres'||manifest.coordinateSpace!=='viewer-local'||!Array.isArray(manifest.rootOffset)||manifest.rootOffset.length!==3||!manifest.rootOffset.every(Number.isFinite)||typeof resolveAsset!=='function')throw Error('invalid DD10 manifest');
 const holds=new Set((manifest.roadHolds??[]).map(r=>r.id)),records=new Map(),assets=new Map();
 for(const [kind,list] of [['road',manifest.roads],['sidewalk',manifest.sidewalks]]){
  if(!Array.isArray(list))throw Error('missing geometry records');
  for(const r of list){
   if(!r.id||records.has(r.id)||r.meshId!=='unit-box'||!Object.hasOwn(manifest.materials,r.materialId)||![r.position,r.scale].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))||r.scale.some(v=>v<=0)||!Number.isFinite(r.yaw))throw Error('invalid DD10 record');
   records.set(r.id,{...r,kind});
  }
 }
 const adapter=createInstanceCells(T,root,{cellSize,maxPerCell});
 const matrix=new T.Matrix4(),position=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion(),axis=new T.Vector3(0,1,0);
 let active=new Set();
 function replace(admitted){
  if(!(admitted instanceof Set))throw Error('explicit live admission required');
  const next=[];
  for(const id of admitted){
   const r=records.get(id);if(!r||holds.has(id)||(r.kind==='sidewalk'&&(!admitted.has(id.split(':walk:')[0])||holds.has(id.split(':walk:')[0]))))throw Error('unadmitted or held DD10 record '+id);
   const [x,y,z]=r.position.map((n,i)=>n+manifest.rootOffset[i]);
   const asset=JSON.stringify([r.meshId,r.materialId]);
   if(!assets.has(asset)){const a=resolveAsset(r.meshId,r.materialId,manifest.materials[r.materialId]);if(!a?.geometry||!a.material||a.material.transparent||Array.isArray(a.material))throw Error('unsupported DD10 asset');assets.set(asset,a);}
   matrix.compose(position.set(x,y,z),rotation.setFromAxisAngle(axis,r.yaw),scale.set(...r.scale));
   next.push({id,asset,x,y,z,matrix:matrix.toArray()});
  }
  const s=adapter.replace(next,k=>assets.get(k));active=new Set(admitted);return {...s,estimatedSavedDraws:s.instances-s.batches};
 }
 return {replace,stats:()=>({...adapter.stats(),admitted:active.size,assets:assets.size}),clear(){adapter.clear();active.clear();assets.clear();},dispose(){adapter.dispose();active.clear();assets.clear();}};
}
