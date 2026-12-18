import fs from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const source=fs.readFileSync(process.argv[2]||'src/simulation/police-drones.js','utf8');
const start=source.indexOf('      // Fictional readable shock attack toward Paulo');
const end=source.indexOf('\n  function applyGas(',start);
assert.ok(start>0&&end>start);
const block=source.slice(start,end);
const simulate=new Function(`let totalShocks=0, nextShockAt=0;const result=[];
const vector={set(){return this},copy(){return this},add(){return this}};
const _from=vector,_to=vector,THREE={Vector3:class{}},onSound=()=>{},updateShockArc=()=>{};
const cfg={shockReach:16,shockCharge:.7,shockCooldown:3.5};let elapsed=0,dt=.05;
const dragonPos={};const drones=Array.from({length:4},(_,id)=>({id:id+1,model:{telegraphRing:{visible:false,scale:{setScalar(){}},material:{}},arcLines:{visible:false},root:{position:{x:id}}},shockCooldown:0,chargeTime:0,evadeTimer:0}));
const onDragonShock=(reason,d)=>result.push({id:d.id,t:+elapsed.toFixed(2)});
function update(){
 const readyShocks=[];
 for(let i=drones.length-1;i>=0;i--){const d=drones[i];const pos=d.model.root.position;const distToDragon=1;d.shockCooldown=Math.max(0,d.shockCooldown-dt);
 ${block}
 for(let i=0;i<200;i++){elapsed=i*dt;update();}
 return result;`);
test('four simultaneously charging drones stagger damage and all get a turn',()=>{
 const events=simulate();console.log(JSON.stringify(events));
 assert.ok(events.length>=4);assert.equal(new Set(events.map(e=>e.id)).size,4);
 for(let i=1;i<events.length;i++)assert.ok(events[i].t-events[i-1].t>=1.8-1e-8,'overlapping shock pulses');
});
