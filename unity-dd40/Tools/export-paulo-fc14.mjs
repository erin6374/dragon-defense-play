// Run with extracted FC14 reference root and destination JSON path.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [root,out]=process.argv.slice(2); if(!root||!out)throw Error('usage: node export-paulo.mjs FC14_EXTRACTED_ROOT OUTPUT.json');
const load=p=>import(pathToFileURL(path.resolve(root,p)).href);
const THREE=await load('vendor/three/build/three.module.js');
const {createPauloRig}=await load('src/dragon/paulo-rig.js');
const {collectPauloAnchors}=await load('src/dragon/paulo-rig-export.js');
const rig=createPauloRig(THREE),anchors=collectPauloAnchors(rig),anchorMap=new Map(anchors.map(a=>[a.node,a.id]));
const meshes=[],materials=[],nodes=[],geometryMap=new Map(),materialMap=new Map();
const round=a=>Array.from(a,v=>Number(v.toFixed(6)));
const reflect=(array,stride)=>{const a=round(array);for(let i=2;i<a.length;i+=stride)a[i]=-a[i];return a;};
const q=node=>round([-node.quaternion.x,-node.quaternion.y,node.quaternion.z,node.quaternion.w]);
function geo(g){if(geometryMap.has(g.uuid))return geometryMap.get(g.uuid);
 const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color;
 const index=g.index?Array.from(g.index.array):Array.from({length:p.count},(_,i)=>i);
 // Three and Unity have opposite front-face conventions. Z reflection converts winding
 // from ccw to clockwise, so retain the index order.
 assert.equal(index.length%3,0);
 const idx=meshes.length;geometryMap.set(g.uuid,idx);
 meshes.push({positions:reflect(p.array,3),normals:n?reflect(n.array,3):[],colors:c?round(c.array):[],indices:index});return idx;
}
function mat(m){if(materialMap.has(m.uuid))return materialMap.get(m.uuid);
 const idx=materials.length;materialMap.set(m.uuid,idx);
 materials.push({color:round(m.color.toArray()),emission:round(m.emissive?.toArray()??[0,0,0]),emissionIntensity:m.emissiveIntensity??0,roughness:m.roughness??.8,metalness:m.metalness??0,doubleSided:m.side===THREE.DoubleSide,vertexColors:!!m.vertexColors});return idx;
}
function visit(node,parent){if(!node.visible)return;
 const index=nodes.length;nodes.push({id:anchorMap.get(node)??'visual.'+index,parent,translation:round([node.position.x,node.position.y,-node.position.z]),rotation:q(node),scale:round(node.scale.toArray()),mesh:node.isMesh?geo(node.geometry):-1,material:node.isMesh?mat(node.material):-1});
 for(const child of node.children)visit(child,index);
}
visit(rig.root,-1);
const clips=[];
for(const [name,pose,cue,duration] of [
 ['hover','hover',{},1.2],
 ['glide','glide',{speed:1,glide:1},1.2],
 ['climb','flight',{speed:.55,climb:1,climbEffort:1,climbBlend:1},1.2],
 ['dive','glide',{speed:1,dive:1},1.2],
 ['fire','fire',{speed:.5},1.2],
 ['boost','burst',{speed:1,boost:1},1.2],
 ['bankRight','bank',{speed:.65,bank:1,wingover:.65},1.2],
 ['bankLeft','bank',{speed:.65,bank:-1,wingover:.65},1.2]
]){
 // Export actual source rig poses directly; the exact labels are confirmed from rig implementation.
 rig.resetAnimation();const samples=[];
 for(let i=0;i<=36;i++){const t=duration*i/36;rig.applyPose(t,pose,name==='bankLeft'?-1:1,t,cue);
 samples.push({time:t,translations:anchors.flatMap(a=>round([a.node.position.x,a.node.position.y,-a.node.position.z])),rotations:anchors.flatMap(a=>q(a.node))});}
 clips.push({name,duration,samples});
}
const membranes=rig.membranePanels.map(p=>({mesh:geometryMap.get(p.mesh.geometry.uuid),side:p.side,segments:18,radial:8}));
assert.equal(new Set(membranes.map(p=>p.mesh)).size,membranes.length);
assert(membranes.every(p=>meshes[p.mesh].positions.length===(p.segments+1)*(p.radial+1)*3));
const result={schema:2,membranes,units:'rig-local',axes:'Unity mirror Z, +X forward',nodes,meshes,materials,anchorIds:anchors.map(a=>a.id),clips};
assert.equal(new Set(nodes.map(n=>n.id)).size,nodes.length);
for(const id of result.anchorIds)assert(nodes.some(n=>n.id===id),id);
for(const m of meshes){assert(m.positions.every(Number.isFinite));assert(m.indices.every(i=>i>=0&&i<m.positions.length/3));assert.equal(m.positions.length,m.normals.length);}
for(const c of clips)for(const s of c.samples){assert.equal(s.rotations.length,anchors.length*4);assert.equal(s.translations.length,anchors.length*3);for(let i=0;i<s.rotations.length;i+=4)assert(Math.abs(Math.hypot(...s.rotations.slice(i,i+4))-1)<1e-5);}
fs.writeFileSync(out,JSON.stringify(result));
console.log(JSON.stringify({nodes:nodes.length,meshes:meshes.length,materials:materials.length,anchors:anchors.length,membranes:membranes.length,clips:clips.map(c=>c.name),vertices:meshes.reduce((a,m)=>a+m.positions.length/3,0),triangles:meshes.reduce((a,m)=>a+m.indices.length/3,0)}));
