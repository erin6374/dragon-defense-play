import assert from 'node:assert/strict';
import {admitMeteorBatch,classifyWaveGates} from '../src/simulation/meteor-admission.js';
const scene={children:[],add(m){this.children.push(m);m.parent=this;},remove(m){this.children.splice(this.children.indexOf(m),1);m.parent=null;}};
const meteors=[];
function add(){const mesh={};scene.add(mesh);meteors.push({mesh});}
assert.equal(admitMeteorBatch(meteors,scene,1,add),true);
const original=meteors[0];
for(const launch of [()=>{},()=>{add();add();},()=>{add();throw Error('fault');},()=>{scene.add({});throw Error('orphan');},()=>meteors.push({mesh:{}})]){
 assert.equal(admitMeteorBatch(meteors,scene,1,launch),false);
 assert.deepEqual(meteors,[original]);assert.deepEqual(scene.children,[original.mesh]);
}
assert.equal(admitMeteorBatch(meteors,scene,2,()=>{add();add();}),true);
assert.deepEqual(classifyWaveGates([{}, {isPowerup:'blue'}, {grounded:true}],true),{threats:1,pickups:1,escort:true});
console.log('meteor admission fault cases passed');

const prior=meteors.slice(), children=scene.children.slice();
for(const [expected,launch] of [
 [2,()=>{add();meteors.push({mesh:meteors.at(-1).mesh});}],
 [1,()=>{add();scene.add({});}],
 [1,()=>{scene.remove(children[0]);throw Error('prior removed');}],
 [1,()=>{add();meteors.at(-1).plume=meteors.at(-1).mesh;}]
]){
 assert.equal(admitMeteorBatch(meteors,scene,expected,launch),false);
 assert.deepEqual(meteors,prior);assert.deepEqual(scene.children,children);
 assert.ok(children.every(c=>c.parent===scene));
}
