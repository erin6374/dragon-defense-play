import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]||'.');
const {stepAirFlight}=await import(pathToFileURL(path.join(root,'src/dragon/paulo-flight.js')));
const src=fs.readFileSync(path.join(root,'src/game.js'),'utf8');
const start=src.indexOf('const previousFacing=facing;\nconst preFlipSpeed=');
const end=src.indexOf('const groundRear=',start);
assert.ok(start>=0&&end>start);
const apply=new Function('s','THREE','dt',`let {facing,previousFlightX,dragonVelX,paved,move,turnTime,wingoverTime,wingoverStrength,groundTurnTime,pavementPhase,landingTime,takeoffTime,pulloutFlareTime,pavementBlend}=s;
${src.slice(start,end)}
return {facing,turnTime,wingoverTime,wingoverStrength,groundTurnTime,pavementPhase,landingTime,takeoffTime,pulloutFlareTime,pavementBlend};`);
function reverse(profile,initial=55){
 const dt=1/120,math={MathUtils:{clamp:(x,a,b)=>Math.min(b,Math.max(a,x))}};
 let state={facing:1,turnTime:0,wingoverTime:0,wingoverStrength:0,groundTurnTime:0,pavementPhase:0,landingTime:0,takeoffTime:0,pulloutFlareTime:0,pavementBlend:0};
 let vx=initial,vy=0,e=0,flips=0,restarts=0,t=0,max=0;
 for(let i=0;i<120;i++){
  const v=stepAirFlight(profile,vx,vy,e,-1,0,false,0,80,dt,true);
  const next=apply({...state,paved:false,move:-1,dragonVelX:v.x,previousFlightX:vx},math,dt);
  if(next.facing!==state.facing)flips++;
  if(next.wingoverTime>state.wingoverTime)restarts++;
  max=Math.max(max,next.wingoverTime);state=next;vx=v.x;vy=v.y;e=v.energy;t+=dt;
 }
 return {profile,flips,restarts,facing:state.facing,finalVx:vx,remaining:state.wingoverTime,max};
}
test('high-speed reversal does not flip facing back and forth or continually restart the wingover',()=>{
 const rows=['assisted','momentum','classic'].map(profile=>reverse(profile));
 rows.forEach(r=>console.log(JSON.stringify(r)));
 for(const r of rows){
  assert.equal(r.flips,1);assert.equal(r.restarts,1);assert.equal(r.facing,-1);
  assert.ok(r.finalVx<0);assert.equal(r.remaining,0);
 }
});
