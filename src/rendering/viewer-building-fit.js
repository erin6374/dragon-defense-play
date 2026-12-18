import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFrontages } from '../../broad-street/mapped-geometry.js';
import { renderBereanRose } from '../../broad-street/landmark-fidelity-21.mjs';
import { VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z } from '../simulation/viewer-parcels.js';

const masonry = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
// The Viewer authors most glazing as opaque color panels. Preserve their
// explicit source palette in the merged parcel without splitting extra draws.
const viewerGlazingColors=new Set([
  0x465960,0x526875,0x536970,0x53747f,0x546e78,0x536d75,0x4c666c,
  0x34484a,0x383d3a,0x405b64,0x435961,0x46606a,0x46616e,0x4a5960,
  0x4d6d72,0x50616b,0x526771,0x526b75,0x536870,0x536e7a,0x537079,
  0x55717a,0x5f7a7f,0x607378,0x647d82,0x65818e,0x52646a
]);

// Bake opaque relief into one mesh per parcel. Keep signs, transparent
// glazing, and textured materials as authored. All pieces retain source coordinates.
// Preserve exact source vertex attributes and triangle order. Non-indexed
// inputs receive identity indices so mixed geometry can be merged without
// expanding every indexed mesh. No approximate welding or simplification.
export function cloneIndexedRelief(source){
  // Without source normals the previous expansion generated flat face normals.
  // Preserve that fallback rather than introducing smoothing at shared vertices.
  const geometry=source.index&&!source.attributes.normal?source.toNonIndexed():source.clone();
  if(!geometry.index){
    const n=geometry.attributes.position.count;
    const index=n>65535?new Uint32Array(n):new Uint16Array(n);
    for(let i=0;i<n;i++)index[i]=i;
    geometry.setIndex(new THREE.BufferAttribute(index,1));
  }
  return geometry;
}

export function batchOpaqueRelief(group,{preserveNamed=false,parcelGlazing=false}={}) {
  group.updateMatrixWorld(true);
  const geometries=[];
  const matrix=new THREE.Matrix4(), transform=new THREE.Matrix4();
  const inverse=new THREE.Matrix4().copy(group.matrixWorld).invert();
  for(const object of [...group.children]){
    const material=object.material;
    if(!object.isMesh || !material?.isMeshStandardMaterial || material.map || material.transparent ||
      (preserveNamed&&(object.name||material.emissive?.getHex())))continue;
    const count=object.isInstancedMesh?object.count:1;
    for(let i=0;i<count;i++){
      transform.multiplyMatrices(inverse,object.matrixWorld);
      if(object.isInstancedMesh){object.getMatrixAt(i,matrix);transform.multiply(matrix);}
      const geo=cloneIndexedRelief(object.geometry);
      for(const key of Object.keys(geo.attributes))if(key!=='position'&&key!=='normal')geo.deleteAttribute(key);
      if(!geo.attributes.normal)geo.computeVertexNormals();
      geo.applyMatrix4(transform);
      const color=new Float32Array(geo.attributes.position.count*3);
      for(let j=0;j<color.length;j+=3)material.color.toArray(color,j);
      geo.setAttribute('color',new THREE.BufferAttribute(color,3));
      if(parcelGlazing){
        const glazing=new Uint8Array(geo.attributes.position.count);
        if(object.userData.parcelGlazing===true||material.userData.parcelGlazing===true||viewerGlazingColors.has(material.color.getHex()))glazing.fill(1);
        geo.setAttribute('parcelGlazing',new THREE.BufferAttribute(glazing,1));
      }
      geometries.push(geo);
    }
    group.remove(object);
  }
  if(!geometries.length)return;
  const merged=mergeGeometries(geometries);
  for(const geometry of geometries)geometry.dispose();
  group.add(new THREE.Mesh(merged,preserveNamed?masonry.clone():masonry));
}

export function makeViewerBuilding(target) {
  const row=target.sourceRow;
  const model=new THREE.Group();
  makeFrontages(model,row?[row]:[],[],{
    hideTrees:true,auditOnly:true,buildingOnly:true,districtRecord:target.record??null
  });
  if(target.id==='1005656'){
    const offset=(13.5+1.78)*Math.SQRT1_2;
    renderBereanRose(THREE,model,{x:row.x+offset,y:9.9,z:row.front-16.1+offset,angle:Math.PI/4});
  }
  model.traverse(node=>{
    if(node.isMesh&&(viewerGlazingColors.has(node.material?.color?.getHex())||
       node.parent?.userData.bsvFeature==='berean-five-pointed-rose'&&node.geometry.type==='CircleGeometry'))
      node.userData.parcelGlazing=true;
  });
  // The authored 2255 window inserts and Pass 16 arch infill use
  // owner-specific colors. Avoid interpreting other dark trim as glass.
  const paneColors={'3000691':[0x617b85,0x4c5350,0x263a43],'1051327':[0x2a3433]}[target.id];
  if(paneColors)model.traverse(m=>{
    if(paneColors.includes(m.material?.color?.getHex()))m.userData.parcelGlazing=true;
  });
  batchOpaqueRelief(model,{parcelGlazing:true});
  model.position.set(VIEWER_TO_GAME_X,0,VIEWER_TO_GAME_Z);
  model.updateMatrixWorld(true);
  model.matrixAutoUpdate=false;
  const bounds=new THREE.Box3().setFromObject(model);
  if(bounds.isEmpty())throw new Error(`No Viewer geometry for ${target.id} ${target.name}`);
  return {model,bounds};
}
