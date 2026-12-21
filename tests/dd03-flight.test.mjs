import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {stepAirFlight} from '../src/dragon/paulo-flight.js';
import {shotProfile,shotLifetime} from '../src/dragon/paulo-fire.js';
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
import * as THREE from '../vendor/three/build/three.module.js';
test('host projects airborne velocity onto aim and preserves campaign reach',()=>{
 const block=host.slice(host.indexOf('const isWet=waterDisable>0;',host.indexOf('function shoot(')),host.indexOf('cooldown=profile.cooldown;'));
 const fire=new Function('THREE','shotProfile','dragonVelX','dragonVelY','paved','guardianActive',`
 const waterDisable=0,elapsed=1,megaFireBreathUntil=0,fireStreamUntil=0,blueFireballUntil=0,rapidFireUntil=0,easyMode=()=>false,getBreathMouthWorld=v=>v,pointer=new THREE.Vector3(3,4,0);
 ${block}
 return profile;`);
 for(const [x,y,ground,on,speed] of [[30,40,false,true,144],[-30,-40,false,true,128],[0,25,false,true,135],[30,40,true,true,128],[30,40,false,false,128]]){
 const profile=fire(THREE,shotProfile,x,y,ground,()=>on);
 assert.equal(profile.speed,speed);
 assert.ok(Math.abs(profile.speed*shotLifetime(profile,{campaignReach:99})-99)<1e-8);
 }
});
