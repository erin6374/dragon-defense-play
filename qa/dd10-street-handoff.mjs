import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {EXPANDED_OFFSET} from '../src/simulation/expanded-architecture-intake.js';

const source = await readFile(new URL('../broad-street/expanded-neighborhood-data.json',import.meta.url));
const exportBytes = await readFile(process.argv[2]);
const runtime = JSON.parse(source);
const handoff = JSON.parse(exportBytes);
const digest = createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex');
assert.equal(handoff.sourceBlob,digest);
assert.equal(handoff.coordinateSpace,'viewer-local');
assert.deepEqual(handoff.rootOffset,EXPANDED_OFFSET);
const [offsetX,offsetY,offsetZ] = EXPANDED_OFFSET;

const toWorld = ([x,z]) => [x+offsetX,z+offsetZ];
const routeKeys = new Set();
for (const route of handoff.routes) {
  assert.match(route.id,/^road-\d+$/);
  assert.ok(!routeKeys.has(route.id));
  routeKeys.add(route.id);
  const road = runtime.roads[Number(route.id.slice(5))];
  assert.deepEqual(route.points,[[road.x0,road.z0],[road.x1,road.z1]]);
  assert.equal(route.width,road.w);
  assert.equal(route.liveAdmissionRequired,true);
}
assert.equal(handoff.roads.length,routeKeys.size);
const lots = new Map(runtime.openSpaces.map(lot=>[lot.id,lot]));
const parking = handoff.parking.map(slot=>{
  const lot = lots.get(slot.sourceId);
  assert.equal(lot?.kind,'parking-lot');
  assert.equal(slot.status,'candidate');
  assert.ok(slot.requires.includes('driveway verification') && slot.requires.includes('measured terrain'));
  return {id:slot.id, lot:slot.sourceId, positionXZ:toWorld(slot.positionXZ),
    footprint:slot.footprint.map(toWorld), disposition:'held pending live lot, grade and driveway verification'};
});
assert.equal(new Set(parking.map(slot=>slot.id)).size,parking.length);
assert.equal(handoff.unity.parkingElevation,null);
console.log(JSON.stringify({sourceBlob:digest,geometryOffset:[offsetX,offsetY,offsetZ],
  exportSha256:createHash('sha256').update(exportBytes).digest('hex'),matchedRoutes:routeKeys.size,
  sidewalkTransforms:handoff.sidewalks.length,roadHolds:handoff.roadHolds.length,lotHolds:handoff.lotHolds.length,
  parking},null,2));
