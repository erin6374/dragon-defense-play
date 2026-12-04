import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {binAliases,rectangle,reconcileExpandedBuildings,EXPANDED_OFFSET,EXPANDED_GRADE} from '../src/simulation/expanded-architecture-intake.js';

const square=(id,x,z,size,bin)=>({id,bin,p:[[x,z],[x+size,z],[x+size,z+size],[x,z+size]]});
const owner=[
  {id:'school',kind:'school',aliases:['1003073'],polys:[[
    rectangle(0,0,10,10)[0][0],rectangle(3,3,7,7)[0][0],
  ]]},
  {id:'route',kind:'road',polys:rectangle(20,0,22,10)},
];
const {accepted,excluded}=reconcileExpandedBuildings([
  square('li-1003073',90,90,1),square('unrelated-alias',1,1,2),
  square('courtyard',4,4,1),square('shared-edge',10,2,1),
  square('road-overlap',21,3,2),square('courtyard-copy',4,4,1),
],owner,new Set());
assert.deepEqual(accepted.map(r=>r.id),['courtyard','shared-edge']);
assert.deepEqual(excluded[0].matchedOwners,['school']);
assert.deepEqual(excluded[1].overlaps,[{id:'school',kind:'school',area:4}]);
assert.equal(excluded[2].overlaps[0].id,'route');
assert.equal(excluded[3].overlaps[0].id,'courtyard');
assert.deepEqual(binAliases({id:'park13-li-456',bin:'123',sourceRow:{bin:'001'}}),['456','123','001']);

const open=async path=>JSON.parse(await readFile(new URL(path,import.meta.url)));
const audit=await open('../handoff/expanded-architecture-exclusions.json');
const intake=await open('../assets/models/expanded-architecture/buildings.json');
const rejected=new Set(audit.exclusions.map(r=>r.id));
const held=new Set(audit.deferred.map(r=>r.id));
assert.deepEqual(audit.counts,intake.counts);
assert.equal(audit.legacyMatches.length,164);
assert.ok(audit.legacyMatches.every(r=>rejected.has(r.id)));
assert.ok(rejected.has('li-1002344'));
assert.ok(intake.buildings.every(r=>!rejected.has(r.id)&&!held.has(r.id)&&!binAliases(r).includes('1003073')));
assert.equal(new Set(intake.buildings.map(r=>r.id)).size,audit.counts.eligible);
assert.equal(audit.counts.mappedForeground+audit.counts.districtBackground,122);
assert.deepEqual(intake.offset,EXPANDED_OFFSET);
assert.equal(intake.grade,EXPANDED_GRADE);
console.log('Expanded intake positive and negative controls passed', audit.counts);
