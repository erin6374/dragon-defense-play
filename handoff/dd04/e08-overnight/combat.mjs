import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {stepAirFlight} from '../../../src/dragon/paulo-flight.js';
import {shotProfile,shotLifetime} from '../../../src/dragon/paulo-fire.js';
import {createFinaleObjectives} from '../../../src/simulation/e08-finale-objectives.js';
const host=fs.readFileSync('src/game.js','utf8');
test('forward carry caps without changing range, cooldown or special weapons',()=>{
 for(const speed of [-40,0,30,70]){
  const p=shotProfile({forwardSpeed:speed});
  assert.equal(p.speed,128+Math.max(0,Math.min(16,.35*speed)));
  assert.equal(p.cooldown,.09);
  assert.ok(Math.abs(p.speed*shotLifetime(p)-243.2)<1e-8);
  for(const k of ['wet','mega','stream','blue'])assert.deepEqual(shotProfile({[k]:true,forwardSpeed:speed}),shotProfile({[k]:true}));
 }
});
test('Guardian brake, dive and reversal across tick rates',()=>{
 for(const hz of [30,60,120]){
  const step=(vx,vy,e,x,y,h)=>stepAirFlight('assisted',vx,vy,e,x,y,false,0,h,1/hz,true);
  let vx=36;
  for(let i=0;i<hz/5;i++)vx=step(vx,0,0,-1,0,80).x;
  assert.ok(vx<0);
  assert.ok(step(36,0,20,0,0,80).x>step(36,0,0,0,0,80).x);
  assert.ok(step(0,0,0,0,-1,130).y<step(0,0,0,0,-1,15).y);
  assert.ok(step(0,-60,0,0,-1,4).y===0);
 }
});
test('ordinary orbital sweep crosses endpoints, selects nearest visible defender and credits once',()=>{
 const a=host.indexOf('let defender=null,entry=Infinity;'),b=host.indexOf('\n   }\n  }\n }',a);
 assert.ok(a>0&&b>a);
 const run=new Function('orbitalTheater','finaleObjectives','shotScratchDelta','shotScratchPath','lengthSquared',`
 let score=0,elapsed=1,shotPrevious={},s={life:1};${host.slice(a,b)};return [score,s.life]`);
 const obj=createFinaleObjectives();obj.start({warships:['near','far']});
 const seen=[],theater={orbitalCraft:[['hidden',2],['miss',8,9],['far',23],['near',10]].map(([id,x,y=0])=>({id,root:{visible:id!=='hidden',position:{x,y}}})),hitOrbitalCraft(o){seen.push(o.id);return true}};
 const delta={subVectors(p){Object.assign(this,p);return this},lengthSq(){return this.x**2+this.y**2},dot(v){return this.x*v}};
 assert.deepEqual(run(theater,obj,delta,32,1024),[750,0]);
 assert.deepEqual(run(theater,obj,delta,32,1024),[0,0]);
 assert.deepEqual(run(theater,obj,delta,0,0),[0,1]);
 assert.deepEqual(seen,['near','near']);
});
test('orbital prompt follows verified counts and altitude, diagnostic retirement fails closed',()=>{
 const o=createFinaleObjectives(),ids=n=>Array.from({length:n},(_,i)=>n+'-'+i);
 o.start({armada:['central-colossus',...ids(4).map(i=>'a'+i)],satellites:ids(12),warships:ids(4)});
 o.retire('12-0','projectile',true,1);
 const a=host.indexOf("if(gate==='satellites'||gate==="),b=host.indexOf("if(gate==='final-threat-drain')",a);
 const prompt=new Function('finaleObjectives','gate','dragon','message',host.slice(a,b));
 const out=[];for(const y of [100,310])prompt(o,'satellites',{position:{y}},s=>out.push(s));
 assert.match(out[0],/ASCEND.*11 SATELLITES/);assert.match(out[1],/11 SATELLITES.*HOLD FIRE/);
 o.retire('12-1','diagnostic',false,2);assert.equal(o.gate({bossDefeated:true}),'final-objective-failed');
});
