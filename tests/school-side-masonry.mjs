import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from '../vendor/three/build/three.module.js';
import {createSchoolSideMasonry} from '../src/rendering/school-side-masonry.js';

const meshes=createSchoolSideMasonry(THREE);
const triangleCount=meshes.reduce((total,mesh)=>total+mesh.geometry.index.count/3,0);
for(const mesh of meshes)mesh.updateMatrixWorld(true);
const hits=(origin,direction)=>new THREE.Raycaster(
 new THREE.Vector3(...origin),new THREE.Vector3(...direction)).intersectObjects(meshes,false);
for(const [y,z] of [[14,0],[42,-70],[57,-50],[72,-20]]){
 assert.ok(hits([-60,y,z],[1,0,0]).length,`North side seam at ${y}, ${z}`);
 assert.ok(hits([75,y,z],[-1,0,0]).length,`South side seam at ${y}, ${z}`);
}
for(const x of [-26,0,43]){
 assert.equal(hits([x,15,44.6],[0,0,1]).length,0,'Preserve Broad Street glazing plane');
 assert.equal(hits([x,15,-106],[0,0,-1]).length,0,'Preserve rear service plane');
}
assert.equal(hits([-60,-.1,-50],[1,0,0]).length,0,'Keep foundation datum');

const asset=readFileSync(new URL('../assets/tech-freire-play-mesh-v1.bin',import.meta.url));
const decoded=gunzipSync(asset);
const metadataSize=decoded.readUInt32LE();
const info=JSON.parse(decoded.subarray(4,4+metadataSize));
const build=JSON.parse(readFileSync(new URL('../build-info.json',import.meta.url)));
assert.equal(info.sideMasonry,meshes.length);
assert.equal(info.triangles,173317+triangleCount);
assert.equal(info.triangles,info.batches.reduce((total,batch)=>total+batch.count/3,0));
assert.equal(info.triangles,build.sources.schoolPlayMesh.triangles);
assert.equal(createHash('sha256').update(asset).digest('hex'),build.sources.schoolPlayMesh.sha256);
assert.equal(info.sourceSha256,build.sources.schoolFBX.sha256);
assert.ok(info.triangles<250000);
console.log('School masonry, front and rear clearance, and packed game asset passed.');
