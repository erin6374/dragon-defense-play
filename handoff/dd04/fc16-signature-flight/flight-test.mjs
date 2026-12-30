// Run from the patched game root with node /path/to/flight-test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const get=p=>import(pathToFileURL(resolve(p)));
const {createAdvancedFlight}=await get('src/dragon/advanced-flight.js');
const {supportAt,settleFlight}=await get('src/dragon/idle-landing.js');
const {trimThrust}=await get('src/dragon/fc15-flight.js');
const source=readFileSync('src/game.js','utf8');
const start=source.indexOf('const radial=Math.min(1,Math.hypot(stick.x,stick.y))');
const end=source.indexOf('\n }',start);
assert(start>0&&end>start);
const trim=Function('stick','rise','dt','trimThrust',`
 let dragonVelX=36,dragonVelY=rise>0?38:-100;
 const previousFlightX=20,priorVertical=0,flightProfile='assisted';
 ${source.slice(start,end)}
 return [dragonVelX,dragonVelY];`);
for(const hz of [30,60,120]){
 const dt=1/hz;
 for(const dir of [-1,1]){
  for(const rise of [-1,1]){
   const axis=trim({x:dir*Math.SQRT1_2,y:rise*Math.SQRT1_2},rise,dt,trimThrust);
   assert.equal(axis[1],rise>0?38:-100);
   // A shallow angle must not enable the full vertical thrust.
   assert(Math.abs(trim({x:dir*.95,y:rise*.2},rise,dt,trimThrust)[1])<11);
  }
 }
 const f=createAdvancedFlight();
 let gap=1.8,vx=10,vy=-.45,seconds=0,entry;
 for(;seconds<3&&gap>0;seconds+=dt){
  const {x,y}=settleFlight(vx,vy,10+gap,dt);
  const s={enabled:true,airFloor:false,move:0,rise:0,neutral:true,hover:false,x,y,vx,vy,energy:0,alt:10+gap,ceiling:680,gap,facing:1};
  f.prepare(dt,s);
  const out=f.step(dt,s);
  if(!seconds){entry=out;assert(out.x>10*Math.exp(-5*dt));assert.equal(out.y,y);}
  assert(out.y<0&&out.x>=0&&out.x<=vx);
  gap+=out.y*dt;vx=out.x;vy=out.y;
 }
 assert(gap<=0&&seconds<2&&Math.abs(vy)<1.5&&vx<1);
 console.log({hz,entry,seconds,touchdown:[vx,vy]});
}
const same={x:0,w:12,h:9,z:-3,d:6};
assert.equal(supportAt(0,20,0,null,[same,{...same,oppositeFrontage:true,h:12}]).owner,same);
for(const delta of [{destroyed:true},{oppositeFrontage:true},{background:true},{damage:.9},{z:27}]){
 assert.equal(supportAt(0,20,0,null,[{...same,...delta}]),null);
}
const T=await get('vendor/three/build/three.module.js');
const {createFirelight}=await get('src/rendering/paulo-firelight.js');
const style=createFirelight(T),mesh=new T.Mesh();
mesh.userData.pooledShot={sprites:[]};
const shot={mesh,mega:true,baseSize:2,vel:new T.Vector3(130,0,0),directional:true,age:0};
style(shot,1);const width=mesh.scale.x;
shot.age=.14;style(shot,1);
assert(Math.abs(width/mesh.scale.x-.48)<1e-6);
assert.equal(shot.vel.x,130);assert.equal(shot.baseSize,2);
console.log('PASS host analog mapping, shallow trim, idle approach, roof eligibility and powered plume');
