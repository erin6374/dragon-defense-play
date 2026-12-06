import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const MAX_GROUPS = 128;
const MAX_BYTES = 48 * 1024 * 1024;

function floatLayout(attribute, width) {
  return attribute?.itemSize===width && attribute.array instanceof Float32Array &&
    !attribute.normalized && !attribute.isInterleavedBufferAttribute;
}

function buildVehicleBuffers(T,meshes) {
  let vertices=0,indices=0;
  for (const {geometry} of meshes) {
    const {position,normal,uv}=geometry.attributes;
    if (!floatLayout(position,3)||!floatLayout(normal,3)||position.count!==normal.count||
        (uv&&(!floatLayout(uv,2)||uv.count!==position.count))) return null;
    vertices+=position.count;
    indices+=geometry.index?.count??position.count;
  }
  const position=new Float32Array(vertices*3),normal=new Float32Array(vertices*3),uv=new Float32Array(vertices*2);
  const index=vertices>65535?new Uint32Array(indices):new Uint16Array(indices);
  const point=new T.Vector3(),direction=new T.Vector3(),normalMatrix=new T.Matrix3();
  let vertexStart=0,indexStart=0;
  for (const mesh of meshes) {
    const source=mesh.geometry,attrs=source.attributes,count=attrs.position.count;
    normalMatrix.getNormalMatrix(mesh.matrix);
    for (let i=0;i<count;i++) {
      const offset=(vertexStart+i)*3;
      point.fromBufferAttribute(attrs.position,i).applyMatrix4(mesh.matrix).toArray(position,offset);
      direction.fromBufferAttribute(attrs.normal,i).applyNormalMatrix(normalMatrix).toArray(normal,offset);
    }
    if (attrs.uv) uv.set(attrs.uv.array,vertexStart*2);
    if (source.index) {
      for (let i=0;i<source.index.count;i++) index[indexStart++]=vertexStart+source.index.getX(i);
    } else {
      for (let i=0;i<count;i++) index[indexStart++]=vertexStart+i;
    }
    vertexStart+=count;
  }
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.BufferAttribute(position,3));
  result.setAttribute('normal',new T.BufferAttribute(normal,3));
  result.setAttribute('uv',new T.BufferAttribute(uv,2));
  result.setIndex(new T.BufferAttribute(index,1));
  result.computeBoundingSphere();
  return result;
}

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
          // The normal vehicle kit can write straight into the final buffers.
          // Keep the existing general path for other attribute layouts.
          const fitted=buildVehicleBuffers(T,meshes);
          if(fitted)return fitted;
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
