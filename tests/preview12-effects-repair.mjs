import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/build/three.module.js';
import {createCinematicEffects} from '../src/rendering/cinematic-effects.js';
function fixture(source){
 const start=source.indexOf("export function createEffectDescriptors("),end=source.indexOf("\nexport function createCinematicEffects",start);
 const make=new Function(source.slice(start,end).replace("export function","function")+"\nreturn createEffectDescriptors;")();
 const assert=(v,m)=>{if(!v)throw Error(m)},checks=[],test=(n,f)=>{f();checks.push(n);};
 const seed=()=>{const d=make(5);for(const [i,owner] of [[1,"school"],[2,null],[3,"building:2"],[4,"school"],[5,null]])d.add({x:i,y:0,z:0},1,1,.5,0,null,owner);return d;};
 test("owner removal compacts without changing order or unowned records",()=>{const d=seed();assert(d.removeOwned("school")===2&&d.count()===3,"count");assert([d.values[0],d.values[10],d.values[20]].join()==="2,3,5","compaction");});
 test("unknown owner and repeat are inert",()=>{const d=seed();assert(d.removeOwned("missing")===0,"unknown");assert(d.removeOwned("school")===2&&d.removeOwned("school")===0,"repeat");});
 test("block repair removes only tagged descriptors",()=>{const d=seed();assert(d.removeOwned()===3&&d.count()===2&&d.values[0]===2&&d.values[10]===5,"all");});
 test("reused slots and clear do not inherit stale owners",()=>{const d=seed();d.clear();d.add({x:6,y:0,z:0},1,1,1,0);assert(d.removeOwned()===0&&d.count()===1,"stale");});
 test("capacity and rejected descriptors stay bounded",()=>{const d=seed();assert(!d.add({x:6,y:0,z:0},1,1,1,0,null,"school"),"capacity");assert(d.removeOwned("school")===2&&d.count()===3,"count");});
 return checks;
}
for(const c of fixture(readFileSync(new URL('../src/rendering/cinematic-effects.js',import.meta.url),'utf8')))console.log('PASS '+c);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(),tex=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1),fx=createCinematicEffects(T,scene,cam,{images:{smoke:tex,flame:tex,dust:tex}},{waterVisuals:true}),a=new T.Vector3(0,2,0),b=new T.Vector3(10,2,0);
fx.demolitionDustWave(a,b,1,{owner:'school'});fx.burst(a,1,'school');fx.dustBurst(b,1,{count:4,owner:'building:2'});fx.burst(b,1,'building:2');fx.steamBurst(a,1);fx.waterJet(a,.1,{rate:2});fx.begin(.1);fx.fire(a,3,1,0,'structure',0,'school');fx.fire(b,3,1,0,'structure',0,'building:2');fx.flush();
const other=fx.ownedEffects('building:2'),water=fx.getWaterParticleCount(),prior=fx.stats();assert.ok(prior.activeDustPuffs>4&&prior.smokePuffs>0&&water>0);assert.ok(fx.clearBuildingEffects('school').persistent>0);assert.deepEqual(fx.ownedEffects('school'),{smoke:0,dust:0});assert.deepEqual(fx.ownedEffects('building:2'),other);assert.equal(fx.getWaterParticleCount(),water);assert.ok(fx.stats().submittedBillboards<prior.submittedBillboards);assert.deepEqual(fx.clearBuildingEffects('school'),{persistent:0,submitted:0});fx.clearBuildingEffects();assert.deepEqual(fx.ownedEffects(),{smoke:0,dust:0});assert.ok(fx.stats().smokePuffs>0);assert.equal(fx.getWaterParticleCount(),water);fx.reset();assert.equal(fx.stats().submittedBillboards,0);assert.equal(fx.getWaterParticleCount(),0);console.log('PASS actual Three.js pool lifecycle and owner isolation (no WebGL)');
