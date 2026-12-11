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
