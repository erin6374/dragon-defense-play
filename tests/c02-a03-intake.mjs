import test from 'node:test';
import assert from 'node:assert/strict';
import {NEW_PROFILES,ENHANCEMENTS} from '../src/rendering/authored-corridor-a03.mjs';
import {matchA03Profile,selectA03Parts} from '../src/rendering/c02-a03-intake.js';
import {partBox} from '../src/rendering/c02-authored-intake.js';
test('A03 exact source and active A02 dependencies',()=>{
 for(const f of NEW_PROFILES){const b={id:f.id,h:f.sourceHeight,p:f.sourceRing};assert.equal(matchA03Profile(b,null,false)?.profile,f);assert.equal(matchA03Profile({...b,h:b.h+.01},null,false),null);assert.equal(matchA03Profile(b,f,true),null);}
 for(const f of ENHANCEMENTS){const b={id:f.id,h:f.sourceHeight,p:f.sourceRing};assert.equal(matchA03Profile(b,null,false),null);assert.equal(matchA03Profile(b,f,true)?.profile,f);assert.equal(matchA03Profile(b,{...f,edgeIndex:-1},true),null);}
 assert.equal([...NEW_PROFILES,...ENHANCEMENTS].reduce((n,f)=>n+f.parts.length,0),1339);
});
test('A03 transactional new profile and entry/porch support',()=>{
 const f=NEW_PROFILES[0],match={profile:f,enhancement:false};
 assert.equal(selectA03Parts(match,{clear:()=>true,support:()=>true}).accepted.length,f.parts.length);
 assert.equal(selectA03Parts(match,{clear:p=>p!==f.parts[0],support:()=>true}).accepted.length,0);
 const e=ENHANCEMENTS.find(f=>f.parts.some(p=>p.role==='entry-step')),m={profile:e,enhancement:true};
 const x=selectA03Parts(m,{clear:()=>true,support:()=>false});
 assert.ok(x.held.some(h=>h.group==='entry-and-porch'));assert.ok(x.accepted.every(p=>!/^(entry-|rail-|porch-)/.test(p.role)));
 const y=selectA03Parts(m,{clear:()=>true,support:()=>true,priorBoxes:[partBox(e.parts[0],e)]});assert.ok(y.held.some(h=>h.reason==='prior detail overlap'));
});
