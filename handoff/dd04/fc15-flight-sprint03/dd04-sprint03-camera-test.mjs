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
import {createCityView,visualScale,needsCover} from './src/dragon/fc15-flight.js';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const original=process.argv[2]?await import(pathToFileURL(resolve(process.argv[2],'src/dragon/fc15-flight.js'))):null;
function check(create,old){
 const view=create(CENTER_CITY_FLIGHT_FLOOR_Y),floor=CENTER_CITY_FLIGHT_FLOOR_Y;
 let maxOffset=0,maxLeadChange=0,samples=0,cover=0,transitions=0,missed=0,lo=Infinity,hi=0;
 camera.fov=56;camera.zoom=.9;camera.updateProjectionMatrix();
 for(const hz of [30,60,120])for(const dir of [-1,1])for(const origin of [-200,-80,0,70,200]){
  let z=15,prevLead,prevCovered=false;
  view.reset();
  for(let i=0;i<6*hz;i++){
   // Identical dive into a low bank followed by level flight and a climb.
   const t=i/hz,u=Math.max(0,1-t/2),v=Math.max(0,t-4);
   const x=origin+dir*96*Math.sin(.67*t),vx=dir*96*.67*Math.cos(.67*t);
   const y=floor+120*u*u+8*v*v,vy=-120*u+16*v;
   z=map.routeFlight({x,y,z,vx,vy,dt:1/hz}).z;
   assert(map.isFlightClear(x,y,z));
   const c=view.track({x,y},vx,vy,1/hz);
   camera.position.set(c.x,c.y+23,181);camera.lookAt(c.x,c.y,15);camera.updateMatrixWorld();
   const pos=new T.Vector3(x,y,z),ndc=pos.clone().project(camera);
   maxOffset=Math.max(maxOffset,Math.abs(ndc.x),Math.abs(ndc.y));
   const width=new T.Vector3(x+(old?original.visualScale(z):visualScale(z,camera.position.y-y)),y,z).project(camera).x-ndc.x;
   lo=Math.min(width,lo);hi=Math.max(width,hi);
   const lead=c.y-y;if(i)maxLeadChange=Math.max(maxLeadChange,Math.abs(lead-prevLead)*hz);
   prevLead=lead;
   let center=false,edge=false;
   if(y<=110)for(let j=1;j<32;j++){
    const a=j/32,point=pos.clone().lerp(camera.position,a);
    center||=!map.isFlightClear(point.x,point.y,point.z);
    edge||=[-4,4].some(dx=>!map.isFlightClear(point.x+dx*(1-a),point.y,point.z));
   }
   const visible=old?center:needsCover(camera,pos,map,1/hz);
   if(!visible&&(edge||center))missed++;
   if(visible!==prevCovered)transitions++;
   prevCovered=visible;if(visible)cover++;
   assert(Math.abs(ndc.z)<1&&maxOffset<.35);samples++;
  }
 }
 const metrics={samples,maxOffset,maxLeadChange,transitions,cover,missed,widthRangePct:(hi/lo-1)*100};
 console.log(old?'integration.27':'Sprint03',metrics);
 return metrics;
}
const prior=original&&check(original.createCityView,true),result=check(createCityView,false);
assert.equal(result.missed,0);
if(prior)assert(result.maxLeadChange<prior.maxLeadChange);
assert(result.widthRangePct<1e-7);
