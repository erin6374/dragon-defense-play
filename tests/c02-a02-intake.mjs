import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FACADES} from '../src/rendering/authored-corridor-geometry.mjs';
import {ROWHOUSE_DETAILS,COMMERCIAL_DETAILS} from '../src/rendering/authored-corridor-a02.mjs';
import {matchA02,matchingSign,signGeometry,selectRealmPatches,recordRanges} from '../src/rendering/c02-a02-intake.js';
test('A02 exact matches, stable static groups and sign meshes',()=>{
 for(const p of [...ROWHOUSE_DETAILS,...COMMERCIAL_DETAILS]){const b={id:p.id,p:p.sourceRing,h:p.sourceHeight};assert.equal(matchA02(b),p);assert.equal(matchA02({...b,h:b.h+.01}),null);assert.ok(p.parts.every(x=>x.occlusionGroup===p.id));}
 let triangles=0;for(const p of FACADES){assert.equal(matchingSign(p,false),null);const s=matchingSign(p,true);assert.ok(s);const geo=signGeometry(T,s);triangles+=geo.attributes.position.count/3;assert.ok(Array.from(geo.attributes.position.array).every(Number.isFinite));geo.dispose();}
 assert.equal(triangles,7034);
});
test('A02 clearance and sector range preservation',()=>{
 let added=0;const index={conflicts:()=>[],add:()=>added++};const all=selectRealmPatches(index,()=>true);assert.equal(all.accepted.length,86);assert.equal(added,86);assert.equal(selectRealmPatches(index,()=>false).held.length,86);assert.equal(selectRealmPatches({conflicts:()=>[{}],add:()=>assert.fail()},()=>true).held.length,86);
 const a=new T.BoxGeometry().toNonIndexed(),b=new T.BoxGeometry().toNonIndexed();a.userData.occlusionGroup='one';b.userData.occlusionGroup='two';assert.deepEqual(recordRanges([a,b]),[{group:'one',first:0,count:36},{group:'two',first:36,count:36}]);a.dispose();b.dispose();
});
