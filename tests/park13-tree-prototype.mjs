import assert from 'node:assert/strict';
import * as T from '../vendor/three/build/three.module.js';
import {planPark13TreeBatches,createPark13TreePrototype} from '../src/rendering/park13-tree-prototype.js';
const tree=(i,form='broadleaf')=>({id:'synthetic-'+i,x:i*10,z:-150,groundY:-.5,heightM:8,canopyDiameterM:5,trunkDiameterM:.3,form});
const manifest={renderApproved:true,trees:[tree(1),tree(2,'conifer')]};
assert.throws(()=>planPark13TreeBatches({...manifest,renderApproved:false}),/Approved/);
assert.throws(()=>planPark13TreeBatches({...manifest,trees:[tree(1),tree(1)]}),/Duplicate/);
assert.throws(()=>planPark13TreeBatches({...manifest,trees:[{...tree(1),heightM:NaN}]}),/Invalid/);
assert.throws(()=>planPark13TreeBatches({...manifest,trees:Array.from({length:301},(_,i)=>tree(i))}),/budget/);
const plan=planPark13TreeBatches(manifest);assert.equal(plan.treeCount,2);assert.equal(plan.trunks.length,2);assert.equal(plan.broadleaf.length,3);assert.equal(plan.conifer.length,1);
for(const t of manifest.trees){
 const trunk=plan.trunks.find(r=>r.id===t.id),crowns=[...plan.broadleaf,...plan.conifer].filter(r=>r.id===t.id);
 assert.ok(Math.abs(trunk.y-trunk.h/2-t.groundY)<1e-9);
 assert.ok(Math.abs(Math.max(...crowns.map(r=>r.y+r.h/2))-t.groundY-t.heightM)<1e-9);
 assert.ok(trunk.y+trunk.h/2>crowns[0].y-crowns[0].h/2);
 for(const c of crowns){assert.ok(Math.abs(c.x-t.x)+c.w/2<=t.canopyDiameterM/2+1e-9);assert.ok(c.y-c.h/2>t.groundY);}
}
const layer=createPark13TreePrototype(T,manifest);
assert.equal(layer.stats.drawObjects,3);assert.equal(layer.stats.instances,6);assert.equal(layer.stats.trees,2);
for(const mesh of layer.root.children){assert.ok(mesh.isInstancedMesh&&mesh.boundingSphere.radius>0);assert.ok(mesh.instanceColor);}
// One tree inside a localized gust and another behind its origin.
const before=layer.root.children.map(mesh=>Array.from(mesh.instanceMatrix.array));
const gust=layer.updateWind(.1,{x:15,z:-150},1,0,1);
assert.equal(gust.updated,2);assert.equal(gust.dirtyBatches,2);assert.ok(gust.peak>0);
const trunkMatrix=new T.Matrix4(),basePoint=new T.Vector3(0,-.5,0);
layer.root.children[0].getMatrixAt(1,trunkMatrix);
assert.ok(basePoint.applyMatrix4(trunkMatrix).distanceTo(new T.Vector3(20,-.5,-150))<1e-5);
assert.deepEqual(Array.from(layer.root.children[0].instanceMatrix.array.slice(0,16)),before[0].slice(0,16));
assert.deepEqual(Array.from(layer.root.children[1].instanceMatrix.array),before[1]);
for(let i=0;i<120;i++)layer.updateWind(1/60);
assert.equal(layer.updateWind(1/60).updated,0);
for(const [i,mesh] of layer.root.children.entries())assert.deepEqual(Array.from(mesh.instanceMatrix.array),before[i]);
assert.equal(layer.stats.drawObjects,3);
const stress=createPark13TreePrototype(T,{renderApproved:true,trees:Array.from({length:203},(_,i)=>tree(i,i%5===0?'conifer':'broadleaf'))});
assert.equal(stress.stats.trees,203);assert.equal(stress.stats.drawObjects,3);assert.ok(stress.stats.triangles<60000);
assert.ok(stress.stats.instances<=812);
console.log('PARK13_TREE_PROTOTYPE '+JSON.stringify({fixture:layer.stats,stress:stress.stats,synthetic:true,liveIntegration:false,wind:{updated:gust.updated,dirtyBatches:gust.dirtyBatches,peak:gust.peak,recovered:true}}));
layer.dispose();stress.dispose();assert.equal(layer.root.children.length,0);assert.equal(stress.root.children.length,0);
