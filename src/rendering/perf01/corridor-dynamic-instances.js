// Dynamic visual derivatives only. Do not use as collision or entity authority.
export function createDynamicInstances(T,root,{capacity,geometry,material,castShadow=false,receiveShadow=false}){
 if(!Number.isInteger(capacity)||capacity<1||!geometry||!material||Array.isArray(material)||material.transparent)throw Error("invalid dynamic batch");
 const mesh=new T.InstancedMesh(geometry,material,capacity),matrix=new T.Matrix4();mesh.name="perf07-dynamic-instances";mesh.count=0;mesh.castShadow=castShadow;mesh.receiveShadow=receiveShadow;mesh.frustumCulled=false;
 if(T.DynamicDrawUsage!==undefined)mesh.instanceMatrix.setUsage?.(T.DynamicDrawUsage);
 root.add(mesh);
 let ids=[],closed=false,uploads=0,skipped=0,last=[];
 return {update(records){if(closed)throw Error("disposed dynamic batch");if(records.length>capacity)throw Error("capacity exceeded: caller must preserve critical overflow on original path");const seen=new Set();for(const r of records){if(typeof r.id!=="string"||!r.id||seen.has(r.id)||!Array.isArray(r.matrix)||r.matrix.length!==16||!r.matrix.every(Number.isFinite))throw Error("invalid dynamic record");seen.add(r.id);}
 let dirty=false;for(let i=0;i<records.length;i++){const r=records[i],old=last[i];if(!old||old.id!==r.id||r.matrix.some((v,j)=>v!==old.matrix[j])){mesh.setMatrixAt(i,matrix.fromArray(r.matrix));dirty=true;uploads++;}else skipped++;}
 mesh.count=records.length;ids=records.map(r=>r.id);last=records.map(r=>({id:r.id,matrix:r.matrix.slice()}));if(dirty)mesh.instanceMatrix.needsUpdate=true;return {active:ids.length,dirty};},idAt(i){return ids[i]??null;},suspend(){if(!closed)mesh.count=0;},clear(){if(closed)return;mesh.count=0;ids=[];last=[];},dispose(){if(closed)return;this.clear();closed=true;root.remove(mesh);mesh.dispose?.();},stats(){return {active:ids.length,capacity,uploads,skipped,closed};}};
}
