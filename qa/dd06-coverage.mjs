import * as T from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {viewerParcels,schoolGameEnvelope} from '../src/simulation/viewer-parcels.js';
import {interiorProfile} from '../src/simulation/interior-profiles.js';
import {oppositeBroadStreetParcels} from '../src/rendering/opposite-frontage-destruction.js';
import {preparePark13Expansion} from '../src/rendering/park13-expansion.js';
import {EXPANDED_OFFSET,EXPANDED_FOUNDATION,binAliases,protectedParcels,reconcileExpandedBuildings} from '../src/simulation/expanded-architecture-intake.js';
import {BROAD_EXTENTS} from '../broad-street/broad-street-grid-data.mjs';
import {buildColoredExtrusion} from '../src/rendering/expanded-architecture-shell.js';
const read=name=>JSON.parse(readFileSync('broad-street/'+name+'.json'));
const {rows}=read('mapped-data'),viewers=viewerParcels(rows),school=schoolGameEnvelope(rows);
const park=preparePark13Expansion(...['GIS-precise','southern','public-realm','southern-realm-full','diamond-seam','campus-links'].map(n=>read('park13-integration/park13-'+n+'-20261127')));
const {buildings}=read('expanded-neighborhood-data');
const protectedList=protectedParcels(viewers,rows.find(r=>r.school),school,park);
const {excluded}=reconcileExpandedBuildings(buildings,protectedList,new Set());
const {buildProtectedRoutes,classifyGeography}=await import('../src/rendering/expanded-architecture.js');
const routes=buildProtectedRoutes(JSON.parse(readFileSync('assets/models/t044/placements.json')));
const host=classifyGeography(buildings,{viewers,schoolRow:rows.find(r=>r.school),school,park13:park},routes);
const [minX,maxX]=BROAD_EXTENTS.map(x=>x+EXPANDED_OFFSET[0]);
const opposite=oppositeBroadStreetParcels(host.admitted,{minX,maxX,existingOwners:viewers});
assert.deepEqual([viewers.filter(b=>b.sourceRow).length,opposite.length],[39,46]);
const owners=[...viewers.filter(b=>b.sourceRow),...opposite].map(b=>{
 const s=b.geometrySource;
 if(s){
  const g=buildColoredExtrusion(T,s.p,s.h-EXPANDED_FOUNDATION,s.c,s.roofColor,EXPANDED_FOUNDATION,s.tc,s.seed);
  g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.max.y+EXPANDED_OFFSET[1]-b.h)<.001);
  g.dispose();
 }
 return {id:b.id,aliases:binAliases(s??b),name:b.name,profile:interiorProfile(b).kind,
  bounds:[b.x,b.z,b.w,b.d,b.h],status:s?'requires-host-admission':'viewer',
  hostGeography:s?(host.excluded.find(e=>e.id===b.id)??host.reconciled.find(e=>e.id===b.id)??'accepted'):null,
  reservationConflict:excluded.find(e=>e.id===b.id)??null};
});
owners.push({id:school.sourceId,status:'school-source',school});
assert.equal(new Set(owners.map(o=>o.id)).size,86);
console.log(JSON.stringify({parkRecords:park.records.length,offset:EXPANDED_OFFSET,owners},null,2));
