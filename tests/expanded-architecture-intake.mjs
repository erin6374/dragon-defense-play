import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {binAliases,closedRing,rectangle,reconcileExpandedBuildings,createTerrainSupport,
  EXPANDED_OFFSET,EXPANDED_GRADE} from '../src/simulation/expanded-architecture-intake.js';
import {loadPark13Expansion} from '../src/rendering/park13-expansion.js';
import {intersectionArea,AREA_TOLERANCE} from '../broad-street/park13-integration/park13-polygon-overlap.mjs';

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

const [ox,,oz]=EXPANDED_OFFSET;
const pad=(x,z,X,Z,top)=>({minX:x+ox,minZ:z+oz,maxX:X+ox,maxZ:Z+oz,top});
const left=pad(0,0,5,10,-.53),right=pad(5,0,10,10,-.57);
const joined=createTerrainSupport([left,right]);
assert.equal(joined(rectangle(4,3,6,7)),true);
assert.equal(joined(rectangle(4,3,6,11)),false);
assert.equal(createTerrainSupport([left,pad(5.2,0,10,10,-.57)])(rectangle(4,3,6,7)),false);
assert.equal(createTerrainSupport([left,{...right,top:-.85}])(rectangle(4,3,6,7)),false);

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
assert.equal(intake.schema,2);
const confirmedTerrain=createTerrainSupport(audit.terrainSurfaces);
assert.ok(intake.buildings.every(b=>confirmedTerrain([[closedRing(b.p)]])));
const park13=await loadPark13Expansion(async url=>({ok:true,json:async()=>JSON.parse(await readFile(url))}));
const pma=park13.records.find(r=>r.id==='park13-1002344');
const t044=await open('../assets/models/t044/placements.json');
const pmaProps=t044.records.filter(r=>r.site==='pma');
const overlaps=pmaProps.map(r=>{
  const {min,max}=t044.models[r.asset][0].sourceBounds;
  const yaw=r.yawDegrees*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw),[x,,z]=r.position;
  const corners=[[min[0],min[2]],[max[0],min[2]],[max[0],max[2]],[min[0],max[2]]]
    .map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]);
  return intersectionArea(pma.polys,[[closedRing(corners)]]);
});
assert.equal(pmaProps.length,11);
assert.ok(overlaps.every(area=>area<=AREA_TOLERANCE));
console.log('Expanded intake positive and negative controls passed',
  {...audit.counts,pmaProps:pmaProps.length,maxPmaOwnerOverlap:Math.max(...overlaps)});
