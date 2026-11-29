// Offline prototype audit only. Run: node tests/park13-roof-prototype.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three/build/three.module.js';
import {provisionalRoofSolid,inspectRoofSolid} from '../qa/park13-roof-profile-prototype.mjs';
const data=JSON.parse(readFileSync(new URL('../broad-street/park13-integration/park13-GIS-precise-20261127.json',import.meta.url),'utf8'));
const records=data.records.filter(r=>['2300-60 N 13TH ST','2212-60 N 13TH ST'].includes(r.address));
const area=r=>Math.abs(r.slice(1).reduce((s,p,i)=>s+r[i][0]*p[1]-p[0]*r[i][1],0)/2);
assert.equal(records.length,22);
let triangles=0,maxAreaError=0;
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
 triangles+=audit.triangles;maxAreaError=Math.max(maxAreaError,error);
}
const courtyard=[[[0,0],[10,0],[10,10],[0,10],[0,0]],[[4,4],[4,6],[6,6],[6,4],[4,4]]];
for(const ridgeAxis of ['x','z']){
 const solid=provisionalRoofSolid(T,courtyard,8,{ridgeAxis,eaveDrop:2});
 assert.ok(Math.abs(solid.projectedArea-96)<1e-8);
 const audit=inspectRoofSolid(solid.solidPositions);
 assert.equal(audit.openEdges,0);assert.equal(audit.degenerate,0);
 assert.ok(Math.abs(audit.volume-668.8)<1e-6);
}
assert.equal(triangles,1444);
console.log(JSON.stringify({records:records.length,triangles,maxAreaError,closed:true,prototypeOnly:true}));
