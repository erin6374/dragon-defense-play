import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import * as T from './vendor/three/build/three.module.js';
import {FINAL_CHAPTER,finalChapterStatus,atmosphericVertical,nearestImpact} from './src/simulation/final-chapter04.js';
import {E08_CHAPTERS,E08_TOTAL_WAVES,e08PhaseRules} from './src/simulation/e08-campaign-schedule.js';
import {breakup} from './src/simulation/meteor-mass.js';
import {createCinematicEffects} from './src/rendering/cinematic-effects.js';
import {createCenterCityDestruction} from './src/rendering/center-city-destruction.js';
registerHooks({resolve(s,c,next){
 if(s==='three')return next(new URL('./vendor/three/build/three.module.js',import.meta.url).href,c);
 if(s.startsWith('three/addons/'))return next(new URL('./vendor/three/examples/jsm/'+s.slice(13),import.meta.url).href,c);
 return next(s,c);
}});
const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData:()=>({data:new Uint8ClampedArray(4)})},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx}),createElementNS:()=>({getContext:()=>ctx})};
T.TextureLoader.prototype.load=function(){return new T.Texture()};
const {GLTFLoader}=await import('./vendor/three/examples/jsm/loaders/GLTFLoader.js');
GLTFLoader.prototype.loadAsync=function(){const b=readFileSync('./CenterCity/CenterCity.glb');return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')};
globalThis.fetch=async(path)=>({json:async()=>JSON.parse(readFileSync(path,'utf8'))});
const {createCenterCityMap,CENTER_CITY_FLOOR_Y,CENTER_CITY_FLIGHT_FLOOR_Y,CENTER_CITY_CEILING_Y}=await import('./src/rendering/center-city-map.js');
assert.equal(E08_TOTAL_WAVES,22);assert.deepEqual(E08_CHAPTERS.slice(0,4).map(c=>[c.start,c.end]),[[1,4],[5,8],[9,12],[13,16]]);
assert.deepEqual([9,10,11,12].map(w=>e08PhaseRules(w).requiredRescueCount),[1,2,3,4]);
assert.deepEqual(FINAL_CHAPTER.flatMap(w=>w.sats),[0,1,2,3]);
for(const c of FINAL_CHAPTER){
 const g={wave:c.wave,loaded:true,spawned:c.meteors,satellites:0,craft:0,chunks:0,coreDestroyed:true,sectors:0,integrity:100,crushed:false};
 assert(finalChapterStatus(g).complete);assert(!finalChapterStatus({...g,chunks:1}).complete);assert(!finalChapterStatus({...g,loaded:false}).complete);assert(finalChapterStatus({...g,integrity:0}).failed);
 if(c.wave===22){assert(!finalChapterStatus({...g,sectors:1}).complete);assert(!finalChapterStatus({...g,coreDestroyed:false}).complete);}
 else {assert(!finalChapterStatus({...g,spawned:c.meteors-1}).complete);assert(!finalChapterStatus({...g,satellites:1}).complete);}
}
let y=300,vy=-120;
for(let i=0;i<600;i++){({y,vy}=atmosphericVertical(y,vy,1/60,CENTER_CITY_FLIGHT_FLOOR_Y,CENTER_CITY_CEILING_Y));assert(y>=CENTER_CITY_FLIGHT_FLOOR_Y);}
assert(y<CENTER_CITY_FLIGHT_FLOOR_Y+1);assert.equal(atmosphericVertical(200,-120,1/60,72,435).vy,-120);
assert.equal(nearestImpact({x:10,z:10},[{node:'a',x:0,z:0},{node:'b',x:11,z:10}],5).node,'b');
assert.equal(nearestImpact({x:100,z:100},[{x:0,z:0}],5),null);
let rock={size:14,breaksLeft:5},depth=0;
while(rock.breaksLeft>0){const split=breakup(rock,{position:{x:0,y:10,z:0},velocity:{x:2,y:-20,z:0}});assert(Math.abs(split.mass-split.live-split.grit)<1e-8);rock=split.children[0];depth++;}
assert.equal(depth,5);
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(60,16/9,.1,6000);
const tex=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat);
const fx=createCinematicEffects(T,scene,camera,{images:{flame:tex,smoke:tex,dust:tex,flash:tex}});
const destruction=createCenterCityDestruction(T,{cinematicFX:fx});
const map=createCenterCityMap({THREE:T,scene,destruction,createPlayableRock:size=>{const m=new T.Mesh(new T.DodecahedronGeometry(size),new T.MeshStandardMaterial());m.userData.testRock=true;return m;}});
map.setActive(true);await map.ensureLoaded();
import {visualScale,createCityView} from './src/dragon/fc15-flight.js';
assert.equal(CENTER_CITY_CEILING_Y,680);assert(Math.abs(CENTER_CITY_FLIGHT_FLOOR_Y-12.346666666666668)<1e-9);
const view=createCityView();
camera.fov=56;camera.zoom=.9;camera.updateProjectionMatrix();
let steps=0,maxJump=0,maxOffset=0,minZ=Infinity,maxZ=-Infinity;
for(const hz of [30,60,120])for(const dir of [-1,1])for(const altitude of [CENTER_CITY_FLIGHT_FLOOR_Y,22,38,60,100,680]){
 let z=15;view.reset();
 for(let i=0;i<=10*hz;i++){
  const x=dir*(-320+i*64/hz),y=altitude;
  const r=map.routeFlight({x,y,z,vx:dir*64,dt:1/hz});
  if(i)maxJump=Math.max(maxJump,Math.abs(z-r.z));
  z=r.z;steps++;
  minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
  assert(map.isFlightClear(x,y,z),JSON.stringify({x,y,z,hz}));
  const c=view.track({x,y},dir*64,0,1/hz);
  camera.position.set(c.x,c.y+23,181);camera.lookAt(c.x,c.y,15);camera.updateMatrixWorld();
  const p=new T.Vector3(x,y,z).project(camera);
  maxOffset=Math.max(maxOffset,Math.abs(p.x),Math.abs(p.y));
  assert(Math.abs(p.x)<.7&&Math.abs(p.y)<.7&&Math.abs(p.z)<1&&visualScale(z)>0);
 }
}
console.log({footprints:map.getFlightFootprintCount(),steps,maxJump,maxOffset,minZ,maxZ});
assert(maxJump<7);
