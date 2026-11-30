// Offline prototype audit only. Run: node tests/park13-roof-prototype.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three/build/three.module.js';
import {provisionalRoofSolid,inspectRoofSolid} from '../qa/park13-roof-profile-prototype.mjs';
import {createPark13BreachTracer,buildPark13Breach} from '../src/rendering/park13-breach.js';
import {park13DamageHeight} from '../src/rendering/park13-expansion.js';
const data=JSON.parse(readFileSync(new URL('../broad-street/park13-integration/park13-GIS-precise-20261127.json',import.meta.url),'utf8'));
const records=data.records.filter(r=>['2300-60 N 13TH ST','2212-60 N 13TH ST'].includes(r.address));
const area=r=>Math.abs(r.slice(1).reduce((s,p,i)=>s+r[i][0]*p[1]-p[0]*r[i][1],0)/2);
assert.equal(records.length,22);
let triangles=0,maxAreaError=0,collisionProbes=0,maxHitError=0;
for(const record of records)for(const poly of record.polys){
 const drop=Math.min(1.8,record.height*.2);
 const solid=provisionalRoofSolid(T,poly,record.height,{ridgeAxis:'x',eaveDrop:drop});
 const audit=inspectRoofSolid(solid.solidPositions);
 const error=Math.abs(solid.projectedArea-(area(poly[0])-poly.slice(1).reduce((n,p)=>n+area(p),0)));
 assert.ok(error<1e-6,record.id);
 assert.equal(audit.openEdges,0,record.id);
 assert.equal(audit.degenerate,0,record.id);
 assert.ok(audit.volume>0,record.id);
 assert.ok(solid.solidPositions.every(Number.isFinite),record.id);
 const ys=solid.solidPositions.filter((_,i)=>i%3===1);
 assert.equal(Math.min(...ys),0,record.id);
 assert.ok(Math.abs(Math.max(...ys)-record.height)<1e-8,record.id);
 // The game renders Float32 positions and its triangle tracer uses the
 // same precision. Probe the rendered surface rather than double GIS
 // centroids: one source sliver is only 0.000029 units wide.
 const rendered=Float32Array.from(solid.positions),trace=createPark13BreachTracer(solid.solidPositions,255.88,22.06);
 for(let i=0;i<rendered.length;i+=9){
  const a=rendered.subarray(i,i+9),x=(a[0]+a[3]+a[6])/3+255.88,z=(a[2]+a[5]+a[8])/3+22.06,y=(a[1]+a[4]+a[7])/3;
  const start={x,y:record.height+10,z},end={x,y:0,z},expected=(start.y-y)/start.y,t=trace(start,end);
  assert.notEqual(t,null,record.id);
  const hitError=Math.abs(t-expected)*start.y;assert.ok(hitError<1e-5,record.id);
  assert.equal(trace(start,end,expected-.001),null,record.id+' earlier hit cap');
  collisionProbes++;maxHitError=Math.max(maxHitError,hitError);
 }
 triangles+=audit.triangles;maxAreaError=Math.max(maxAreaError,error);
}
const courtyard=[[[0,0],[10,0],[10,10],[0,10],[0,0]],[[4,4],[4,6],[6,6],[6,4],[4,4]]];
for(const ridgeAxis of ['x','z']){
 const solid=provisionalRoofSolid(T,courtyard,8,{ridgeAxis,eaveDrop:2});
 assert.ok(Math.abs(solid.projectedArea-96)<1e-8);
 const audit=inspectRoofSolid(solid.solidPositions);
 assert.equal(audit.openEdges,0);assert.equal(audit.degenerate,0);
 assert.ok(Math.abs(audit.volume-668.8)<1e-6);
 assert.equal(createPark13BreachTracer(solid.solidPositions)({x:5,y:20,z:5},{x:5,y:0,z:5}),null,'open courtyard');
}
assert.equal(triangles,1444);
assert.equal(collisionProbes,430);
console.log(JSON.stringify({records:records.length,triangles,maxAreaError,collisionProbes,maxHitError,closed:true,prototypeOnly:true}));

 // This is a prototype compatibility test, not a production impact test.
 // Use one deterministic largest roof triangle per parcel and real breach
 // logic. Keep baseline buffers immutable for the repair path.
let breached=0,removed=0,damagedTriangles=0,maxTriangles=0,lowerHits=0,openHits=0;
for(const record of records){
 const solid=provisionalRoofSolid(T,record.polys[0],record.height,{ridgeAxis:'x',eaveDrop:Math.min(1.8,record.height*.2)});
 const p=Float32Array.from(solid.positions);let biggest=0,a;
 for(let i=0;i<p.length;i+=9){
  const v=p.subarray(i,i+9),area=Math.abs((v[3]-v[0])*(v[8]-v[2])-(v[6]-v[0])*(v[5]-v[2]));
  if(area>biggest){biggest=area;a=v;}
 }
 const x=(a[0]+a[3]+a[6])/3,y=(a[1]+a[4]+a[7])/3,z=(a[2]+a[5]+a[8])/3;
 const xs=record.polys.flat(2).map(v=>v[0]),zs=record.polys.flat(2).map(v=>v[1]);
 const owner={record,collision:{w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs)},damage:.15,impacts:[{x,y,z,radius:3.5,budget:.15}],volumes:[{original:Float32Array.from(solid.positions),color:0x737471},{original:Float32Array.from([...solid.wallPositions,...solid.basePositions]),color:0x9a9285}],details:[]};
 const before=owner.volumes.map(v=>v.original.slice());
 const deform=(yy,xx,zz)=>park13DamageHeight(yy,xx,zz,record.height,owner.damage,owner.impacts);
 const damaged=buildPark13Breach(T,owner,deform);
 assert.ok(damaged?.removed>0,record.id);
 assert.ok(damaged.positions.every(Number.isFinite),record.id);
 assert.equal(damaged.positions.length,damaged.colors.length,record.id);
 owner.volumes.forEach((v,i)=>assert.deepEqual(v.original,before[i],record.id+' pristine restore buffer'));
 const start={x,y:record.height+10,z},end={x,y:0,z};
 const intact=createPark13BreachTracer(solid.solidPositions)(start,end),after=createPark13BreachTracer(damaged.positions)(start,end);
 assert.notEqual(intact,null,record.id);
 assert.ok(after===null||after>intact+1e-4,record.id+' no original roof obstruction');
 if(after===null)openHits++;else lowerHits++;
 breached++;removed+=damaged.removed;damagedTriangles+=damaged.positions.length/9;
 maxTriangles=Math.max(maxTriangles,damaged.positions.length/9);
}
assert.equal(breached,22);assert.equal(lowerHits+openHits,22);
assert.ok(maxTriangles<500,'bounded per-parcel prototype mesh budget');
console.log(JSON.stringify({breached,removed,damagedTriangles,maxTriangles,lowerHits,openHits,prototypeOnly:true}));
