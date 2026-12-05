import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const MAX_GROUPS = 128;
const MAX_BYTES = 48 * 1024 * 1024;

// Road vehicles are built from immutable kit geometry. Interning the fitted
// buffers keeps each vehicle's materials, lights and articulated pivots local.
export function createVehicleGeometryCache() {
  const entries = new Map();
  const borrowed = new WeakSet();
  let hits = 0, misses = 0, bytes = 0;

  function obtain(key, create) {
    const cached = entries.get(key);
    if (cached) {hits++;return cached;}
    misses++;
    const geometry = create();
    const cost = geometry.index.array.byteLength +
      Object.values(geometry.attributes).reduce((n,attribute)=>n+attribute.array.byteLength,0);
    if (entries.size < MAX_GROUPS && bytes+cost <= MAX_BYTES) {
      entries.set(key,geometry);
      borrowed.add(geometry);
      bytes+=cost;
    }
    return geometry;
  }

  function bake(T,root,{exclude=[],minGroupSize=1,batchName='batched-vehicle-material'}={}) {
    const excluded = new Set(exclude);
    const groups = new Map();
    let sourceMeshes=0,batches=0,saved=0,failed=0;
    for (const mesh of root.children) {
      if (!mesh.isMesh || excluded.has(mesh) || !mesh.visible || !mesh.geometry || !mesh.material || Array.isArray(mesh.material)) continue;
      if (!groups.has(mesh.material)) groups.set(mesh.material,[]);
      groups.get(mesh.material).push(mesh);
      sourceMeshes++;
    }
    for (const [material,meshes] of groups) {
      if (meshes.length < minGroupSize) continue;
      for (const mesh of meshes) mesh.updateMatrix();
      // Geometry IDs identify the already fitted, cached kit parts. The only
      // new repeated cylinders are wheel hubs built without geometry edits by
      // buildRoadVehicle. The caller keeps this opt-in path scoped to that kit.
      const key = meshes.map(mesh=>{
        const g=mesh.geometry;
        const shape=g.type==='CylinderGeometry' ? 'cylinder:'+JSON.stringify(g.parameters) : 'geometry:'+g.id;
        return [shape,...mesh.matrix.elements].join(',');
      }).join('|');

      try {
        const geometry = obtain(key,()=>{
          const copies=[];
          try {
            for (const mesh of meshes) {
              const source=mesh.geometry;
              const copy=source.index&&!source.attributes.normal?source.toNonIndexed():source.clone();
              copies.push(copy);
              copy.applyMatrix4(mesh.matrix);
              if (!copy.attributes.normal) copy.computeVertexNormals();
              const count=copy.attributes.position.count;
              if (!copy.attributes.uv) copy.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2));
              for (const attr of Object.keys(copy.attributes)) {
                if (attr!=='position' && attr!=='normal' && attr!=='uv') copy.deleteAttribute(attr);
              }
              if (!copy.index) {
                const Index=count<=65536?Uint16Array:Uint32Array;
                const index=new Index(count);
                for(let i=0;i<count;i++)index[i]=i;
                copy.setIndex(new T.BufferAttribute(index,1));
              }
              copy.clearGroups();
              copy.setDrawRange(0,Infinity);
            }
            const combined=mergeGeometries(copies,false);
            if (!combined) throw Error('Vehicle geometry layouts could not merge');
            combined.computeBoundingSphere();
            return combined;
          } finally {for (const copy of copies) copy.dispose();}
        });
        const combined = new T.Mesh(geometry,material);
        combined.name=batchName;
        combined.matrixAutoUpdate=false;
        root.add(combined);
        for (const mesh of meshes) root.remove(mesh);
        batches++;
        saved+=meshes.length;
      } catch(error) {
        failed+=meshes.length;
        console.warn('PERF01 vehicle bake kept source geometry',error);
      }
    }
    return {sourceMeshes,batches,drawCallsSaved:Math.max(0,saved-batches),failed};
  }

  return {
    bake,
    isBorrowed:geometry=>borrowed.has(geometry),
    stats:()=>({hits,misses,groups:entries.size,bytes})
  };
}
