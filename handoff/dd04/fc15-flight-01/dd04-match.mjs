// Evaluate the actual host flight and trim blocks with a deterministic input tape.
// Usage from package root: node dd04-match.mjs [path-to-unpatched-tree]
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import * as T from './vendor/three/build/three.module.js';
import {trimThrust,createCityView} from './src/dragon/fc15-flight.js';
import {settleFlight} from './src/dragon/idle-landing.js';
async function run(root,hz,patched){
 const source=readFileSync(resolve(root,'src/game.js'),'utf8');
 function part(start,end){const i=source.indexOf(start),j=source.indexOf(end,i);assert(i>=0&&j>i);return source.slice(i,j);}
 const lib=name=>import(pathToFileURL(resolve(root,'src/dragon/'+name+'.js')));
 const {stepAirFlight}=await lib('paulo-flight'),{createAdvancedFlight}=await lib('advanced-flight');
 const fly=Function('THREE','aerobatics','stepAirFlight','trimThrust','settleFlight','dt','move','rise','stickInput','vx','vy','energy','powered',`
  const ccFlight=true,flightProfile='assisted',isBoosting=false,dashDirection=0,guardianActive=()=>true,
  dragon={position:{x:0,y:420}},elapsed=1,superSpeedUntil=powered?2:0,previousFlightX=vx,priorVertical=vy,beforeY=420,
  neutral=!move&&!rise,aerobaticEnabled=true,CENTER_CITY_FLIGHT_FLOOR_Y=12.346666666666668,CENTER_CITY_CEILING_Y=680,
  gamepad={stick:stickInput},poweredHover=false,facing=1;
  const launchCue=aerobatics.prepare(dt,{enabled:true,move,rise,facing});
  let dragonVelX=vx,dragonVelY=vy,diveEnergy=energy;
  ${part('const next=stepAirFlight(flightProfile',' if(prevDragonVelY<-13')}
  ${part(' if(neutral&&!\u005b\u0027vault\u0027','const nextFlightX=')}
  return [dragonVelX,dragonVelY,diveEnergy];`);
 const f=createAdvancedFlight();
 let v=[0,0,0],dt=1/hz;
 function step(m,r,p=false,stick={x:0,y:0}){
  v=fly(T,f,stepAirFlight,trimThrust,settleFlight,dt,m,r,stick,...v,p);
  assert(v.every(Number.isFinite)&&Math.abs(v[0])<=70&&Math.abs(v[1])<=126);
 }
 function hold(n,...args){for(let i=0;i<Math.round(n*hz);i++)step(...args);}
 const metrics={hz};
 hold(.2,1,0);metrics.accel=v[0];
 hold(.8,1,0);let ticks=0;
 do{step(-1,0);ticks++;assert(ticks<hz);}while(v[0]>0);
 metrics.reverseMs=1000*ticks/hz;
 f.reset();v=[60,0,0];hold(.5,1,1,true,{x:Math.SQRT1_2,y:Math.SQRT1_2});metrics.diagonal=v[0];
 f.reset();v=[60,0,0];hold(1,0,0);metrics.coast=v[0];
 f.reset();v=[36,0,0];hold(1,1,-1);metrics.dive=v[1];metrics.forward=v[0];
 hold(.3,1,1);metrics.pullout=v[0];metrics.climb=v[1];
 // Same unoccluded route at fixed x/z with no shake. Use the host camera branch.
 const view=createCityView(),cam=new T.PerspectiveCamera(56,16/9,.1,6000);
 const frame=Function('THREE','camera','cityView','dragon','cameraDt',`
 const ccGpuReady=true,centerCityMap=null,cameraScrollX=0,dragonVelX=0,dragonVelY=0;
 let ccAscentBlend=1,ccCamClearY=0,targetZoom;
 ${part('  if(ccGpuReady&&ccAscentBlend<1','\n }\n else if(t01Pose)')}
 camera.zoom=targetZoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();`);
 const widths=[],depth=[];
 for(let y=13;y<=680;y++){
  frame(T,cam,view,{position:{x:0,y,z:15}},dt);
  widths.push(new T.Vector3(5,y,15).project(cam).x-new T.Vector3(-5,y,15).project(cam).x);
  depth.push(cam.position.z);
 }
 metrics.eyeTravel=Math.max(...depth)-Math.min(...depth);
 metrics.widthChangePct=100*(Math.max(...widths)/Math.min(...widths)-1);
 if(patched){
  assert(metrics.accel>25&&metrics.reverseMs<=300&&metrics.diagonal>59&&metrics.coast>48);
  assert(metrics.dive<-100&&metrics.pullout>=metrics.forward-1&&metrics.climb>0);
  assert(metrics.eyeTravel===0&&metrics.widthChangePct<1e-7);
 }
 return Object.fromEntries(Object.entries(metrics).map(([k,v])=>[k,+v.toFixed(3)]));
}
for(const hz of [30,60,120]){
 if(process.argv[2])console.log('baseline',JSON.stringify(await run(process.argv[2],hz,false)));
 console.log('DD04',JSON.stringify(await run('.',hz,true)));
}
