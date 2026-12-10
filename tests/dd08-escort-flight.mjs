import test from 'node:test';
import assert from 'node:assert/strict';
import {stepEscortFlight,reachedSafeSky} from '../src/simulation/escort-flight.js';
const zone={minX:-275,maxX:275,altitude:95};
test('continuous climb reaches world safe zone in both directions',()=>{for(const dir of [-1,1]){let p={x:0,y:1,z:18},g={x:0,y:0,z:0};let count=0;while(!reachedSafeSky(p,dir,zone)&&count++<400){const f=stepEscortFlight(p,dir,g,.1);p=f.position;g=f.gust;}assert.ok(count<400);assert.ok(p.x*dir>0);assert.ok(p.y>=20);}});
test('ground crossing is not safe departure',()=>assert.equal(reachedSafeSky({x:300,y:1},1,zone),false));
test('gust decays and timestep partition is stable',()=>{const p={x:0,y:30,z:18},g={x:4,y:2,z:-3};const a=stepEscortFlight(p,1,g,1);const b=stepEscortFlight(p,1,g,.5);const c=stepEscortFlight(b.position,1,b.gust,.5);for(const k of ['x','y','z'])assert.ok(Math.abs(a.position[k]-c.position[k])<1e-9);assert.ok(a.gust.x<g.x);});
test('pause step does not advance',()=>{const p={x:0,y:30,z:18};assert.deepEqual(stepEscortFlight(p,1,{},0).position,p);});
