import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDisasterRealism} from '../src/rendering/disaster-realism-exp.js';
import {createPowerGrid} from '../src/rendering/power-grid.js';
const src=readFileSync(new URL('../src/rendering/disaster-realism-exp.js',import.meta.url),'utf8');
const a=src.indexOf('  function onElectricalArc('),b=src.indexOf('  function onBlast(',a);
if(a<0||b<a)throw Error('missing source');
const body="let isEnabled=true,isDisposed=false,profile={detail:0},seen=new Set(),calls=[];const isDuplicateEvent=(kind,x,y,z,id)=>{if(seen.has(id))return true;seen.add(id);return false};const spawnStreaks=(...a)=>calls.push(a);__ARC_SOURCE__let n=0;const check=v=>{if(!v)throw Error('assert '+n);n++};for(const detail of [0,1,2]){profile.detail=detail;for(let i=0;i<100;i++){const id=detail+':'+i;check(onElectricalArc(1,2,3,99,id));check(!onElectricalArc(1,2,3,99,id));check(calls.at(-1)[3]<=(detail===0?7:13));check(calls.at(-1)[4]===2)}}check(!onElectricalArc(NaN,0,0,1,'bad'));check(!onElectricalArc(0,0,0,0,'bad'));isEnabled=false;check(!onElectricalArc(0,0,0,1,'off'));return n;";
console.log('assertions passed',new Function(body.replace('__ARC_SOURCE__',src.slice(a,b)))());

const scene=new THREE.Scene();
const effects=createDisasterRealism(scene,{enabled:true});
const outages=[];
const grid=createPowerGrid(THREE,scene,{onOutage:event=>{
 outages.push(event);
 assert.equal(effects.onElectricalArc(event.x,event.y,event.z,event.power,event.id),true);
}});
const pole=grid.poles.find(item=>item.hasTransformer);
grid.sparkTransformer(pole);
grid.sparkTransformer(pole);
assert.equal(outages.length,1);
assert.deepEqual([outages[0].x,outages[0].y,outages[0].z],pole.transformerPos.toArray());
grid.reset();
grid.sparkTransformer(pole);
assert.equal(outages.length,2);
assert.notEqual(outages[0].id,outages[1].id);
effects.dispose();
console.log('Authoritative grid outage and renderer admission passed');
