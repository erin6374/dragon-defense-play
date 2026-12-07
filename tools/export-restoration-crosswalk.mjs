import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { loadPark13Expansion } from '../src/rendering/park13-expansion.js';
import { viewerParcels, schoolGameEnvelope } from '../src/simulation/viewer-parcels.js';
import { roads as districtRoads } from '../broad-street/district.js';
import { streetPlan } from '../broad-street/broad-street-surface-review35.mjs';
import { GROUND_ZONES } from '../broad-street/block-ground-review37.mjs';
import { PUBLIC_REALM } from '../src/rendering/c02-authored-intake.js';
import { selectRealmPatches } from '../src/rendering/c02-a02-intake.js';
import {
  EXPANDED_OFFSET, EXPANDED_GRADE, binAliases, closedRing, rectangle,
  createFootprintIndex, protectedParcels, reconcileRouteConflictPolygons
} from '../src/simulation/expanded-architecture-intake.js';

const root = new URL('../', import.meta.url);
const readJson = async rel => JSON.parse(await readFile(new URL(rel, root), 'utf8'));
const datasetRaw = await readFile(new URL('broad-street/expanded-neighborhood-data.json', root));
const dataset = JSON.parse(datasetRaw.toString('utf8'));
const datasetSha256 = createHash('sha256').update(datasetRaw).digest('hex');

const grid = await readJson('broad-street/mapped-data.json');
const t044 = await readJson('assets/models/t044/placements.json');
const park13 = await loadPark13Expansion(async url => ({ ok: true, json: async () => JSON.parse(await readFile(url, 'utf8')) }));
const viewers = viewerParcels(grid.rows);
const school = schoolGameEnvelope(grid.rows);
const rawSchool = grid.rows.find(r => r.school);

const protectedList = protectedParcels(viewers, rawSchool, school, park13);
const owners = new Map();
const reserve = createFootprintIndex();
const routeIndex = createFootprintIndex();
const routePolysById = new Map();
const addReserve = (item, toRoute = false) => {
  if (item.polys?.length) {
    reserve.add(item);
    if (toRoute) routeIndex.add(item);
    if (item.kind === 'protected-route') routePolysById.set(item.id, item.polys);
  }
};
for (const item of protectedList) {
  addReserve(item, false);
  for (const alias of item.aliases ?? []) {
    if (!owners.has(alias)) owners.set(alias, []);
    owners.get(alias).push(item.id);
  }
}
for (const s of park13?.surfaces ?? []) {
  for (const [i, r] of s.items.entries()) {
    routeIndex.add({ id: `park13-${s.kind}:${r.id ?? i}`, kind: s.kind === 'road' ? 'park13-road' : 'protected-route', polys: r.polys });
  }
}
for (const r of t044.records) {
  const m = t044.models[r.asset][0].sourceBounds;
  const a = (r.yawDegrees || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [x, , z] = r.position;
  const coords = [[m.min[0], m.min[2]], [m.max[0], m.min[2]], [m.max[0], m.max[2]], [m.min[0], m.max[2]]].map(([p, q]) => [x + p * c + q * s, z - p * s + q * c]);
  addReserve({ id: r.id, kind: 't044-prop', polys: [[closedRing(coords)]] }, true);
}
addReserve({ id: t044.pavement.id, kind: 't044-apron', polys: [[closedRing(t044.pavement.ring)]] }, true);
for (const [i, [name, [[x, z], [X, Z]]]] of districtRoads.entries()) {
  const dx = X - x, dz = Z - z, d = Math.hypot(dx, dz);
  if (!d) continue;
  const w = name === 'WATTS' ? 3 : 4.5, a = -dz / d * w, b = dx / d * w;
  addReserve({ id: 'district-road:' + i, kind: 'protected-route', polys: [[closedRing([[x + a, z + b], [X + a, Z + b], [X - a, Z - b], [x - a, z - b]])]] }, true);
}
const mainStreetKinds = new Set(['asphalt', 'sidewalk-west', 'sidewalk-east', 'corner-ramp', 'driveway-apron', 'driveway-crossing', 'driveway-ramp', 'junction-approach']);
for (const [i, s] of streetPlan().entries()) {
  if (mainStreetKinds.has(s.kind)) addReserve({ id: 'review35:' + i, kind: 'protected-route', polys: rectangle(s.x0, s.z0, s.x1, s.z1) }, true);
}
for (const [id, , x, z, X, Z] of GROUND_ZONES) {
  addReserve({ id: 'review37:' + id, kind: 'review37-lot', polys: rectangle(x, z, X, Z) }, true);
}

const admittedIds = [];
const excluded = [];
const reconciledRoutes = [];
const reasonCounts = {};
for (const b of dataset.buildings) {
  const aliases = binAliases(b);
  const matchedOwners = [...new Set(aliases.flatMap(a => owners.get(a) ?? []))].sort();
  const overlaps = reserve.conflicts([[closedRing(b.p)]]);
  if (matchedOwners.length || overlaps.length) {
    const rec = matchedOwners.length ? null : reconcileRouteConflictPolygons(b, overlaps, routePolysById, reserve);
    if (rec) {
      admittedIds.push(b.id);
      reconciledRoutes.push({ id: b.id, name: b.name || '', address: b.address || '', zone: b.zone, originalArea: rec.originalArea, reconciledArea: rec.reconciledArea, reconciledAgainst: rec.reconciledAgainst });
    } else {
      const primaryReason = matchedOwners.length ? 'protected-owner-alias' : overlaps[0].kind;
      reasonCounts[primaryReason] = (reasonCounts[primaryReason] || 0) + 1;
      excluded.push({ id: b.id, bin: b.bin, zone: b.zone, primaryReason, matchedOwners, overlaps });
    }
  } else {
    admittedIds.push(b.id);
  }
}

// DD-09 Omitted Roads & OpenSpaces Ledger (including authored A01/A02 realm sites)
const realmReserve = createFootprintIndex();
for (const site of PUBLIC_REALM) realmReserve.add({ id: site.id, kind: 'authored-realm', polys: [[closedRing(site.ground.ring)]] });
for (const site of selectRealmPatches(reserve, () => true).accepted) realmReserve.add({ id: site.id, kind: 'authored-realm', polys: [[closedRing(site.ground.ring)]] });
const inPreservedBroadRoad = (x, z) => x >= -718 && x <= 388 && z >= -16.2 && z <= 6.2;

const omittedRoads = [];
for (const [idx, r] of dataset.roads.entries()) {
  const mx = (r.x0 + r.x1) * 0.5, mz = (r.z0 + r.z1) * 0.5, len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
  let reason = null;
  if (inPreservedBroadRoad(mx, mz)) reason = 'preserved-broad-corridor';
  else if (mz > -120 && mz < 8.5 && mx >= -718 && mx <= 388) reason = 'preserved-aerial-district-bbox';
  else if (len < 0.5) reason = 'degenerate-sub-0.5m';
  else {
    const ux = (r.x1 - r.x0) / len, uz = (r.z1 - r.z0) / len, nx = -uz * (r.w * 0.45), nz = ux * (r.w * 0.45);
    const roadPoly = [[closedRing([[r.x0 + nx, r.z0 + nz], [r.x1 + nx, r.z1 + nz], [r.x1 - nx, r.z1 - nz], [r.x0 - nx, r.z0 - nz]])]];
    if (routeIndex.conflicts(roadPoly).some(c => c.kind === 'park13-road')) reason = 'park13-road-overlap';
  }
  if (reason) omittedRoads.push({ id: r.id || ('road-' + idx), name: r.name || '', lengthMeters: +len.toFixed(3), widthMeters: r.w, reason });
}

const omittedOpenSpaces = [];
for (const [idx, op] of dataset.openSpaces.entries()) {
  const polys = [[closedRing(op.p)]];
  let reason = null;
  if (inPreservedBroadRoad(op.cx, op.cz)) reason = 'preserved-broad-corridor';
  else {
    const hits = [
      ...reserve.conflicts(polys).filter(h => ['authored-realm', 't044-apron', 't044-prop', 'park13-owner', 'protected-route', 'review37-lot', 'mapped-owner', 'district-owner', 'school'].includes(h.kind) || h.kind.startsWith('protected')),
      ...realmReserve.conflicts(polys)
    ];
    if (hits.length) reason = hits.map(h => `${h.kind}:${h.id}(${h.area}m2)`).slice(0, 3).join('; ');
  }
  if (reason) {
    let a = 0;
    for (let i = 0; i < op.p.length; i++) { const [x0, z0] = op.p[i], [x1, z1] = op.p[(i + 1) % op.p.length]; a += x0 * z1 - x1 * z0; }
    omittedOpenSpaces.push({ id: op.id || ('open-' + idx), kind: op.kind, areaSqMeters: +Math.abs(a * 0.5).toFixed(3), reason });
  }
}

const estNow = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hour12: false,
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
}).format(new Date()).replace(/^(\d+)\/(\d+)\/(\d+),\s*/, '$3-$1-$2 ') + ' EST';

// Evidence-backed PMA Chain-Link Fence Geometric Audit (coordinate only; no unsupported mutation)
const pmaOwner = park13.records.find(r => r.id === 'park13-1002344');
const pmaPierSouth = t044.records.find(r => r.id === 'p13-c02-pma-rear-pier-south');
const pmaChainlinks = t044.records.filter(r => r.asset === 'dd-arch-pma-fence-chainlink-3m');
const pmaStall03 = t044.records.find(r => r.id === 'p13-c02-pma-court-stall-03');
const chainlinkBounds = t044.models['dd-arch-pma-fence-chainlink-3m'][0].sourceBounds;
const pierSouthBounds = t044.models['dd-arch-pma-pier-masonry'][0].sourceBounds;
const northEdgeSlopeDeg = +(Math.atan2(t044.pavement.ring[1][1] - t044.pavement.ring[0][1], t044.pavement.ring[1][0] - t044.pavement.ring[0][0]) * 180 / Math.PI).toFixed(3);

const pmaFenceProposal = {
  schemaVersion: '1.0.0',
  generatedAtET: estNow,
  ownerParcel: pmaOwner.id,
  apronId: t044.pavement.id,
  apronY: t044.pavement.y,
  park13WalkYAtZMinus122_6: -0.097,
  northApronEdge: {
    startXZ: t044.pavement.ring[0],
    endXZ: t044.pavement.ring[1],
    bearingDegreesFromPlusX: northEdgeSlopeDeg
  },
  observedDefects: {
    unbridgedGapMeters: +((pmaChainlinks[0].position[0] + chainlinkBounds.min[0]) - (pmaPierSouth.position[0] + pierSouthBounds.max[0])).toFixed(3),
    pierSouthXMax: +(pmaPierSouth.position[0] + pierSouthBounds.max[0]).toFixed(3),
    chainlink01XMin: +(pmaChainlinks[0].position[0] + chainlinkBounds.min[0]).toFixed(3),
    chainlinkY: pmaChainlinks[0].position[1],
    gradeOffsetVsWalkMeters: +(pmaChainlinks[0].position[1] - (-0.097)).toFixed(3),
    currentYawDegrees: pmaChainlinks[0].yawDegrees,
    stall03Position: pmaStall03.position
  },
  recommendedDd10Actions: [
    'Seat p13-c02-pma-rear-chainlink-01..03 down to park13WalkY (-0.097m to 0.00m plinth top) so fence posts do not hover +19.7cm above Park13 walk.',
    `Rotate chainlink panels by ${(-northEdgeSlopeDeg).toFixed(3)} deg (matching apron edge bearing ${northEdgeSlopeDeg} deg) and translate along the rear boundary behind stall-03 (z >= -122.4m / apron north curb) so stall-03 parking maneuver clearance is preserved.`,
    'Bridge or extend the 1.696m gap between p13-c02-pma-rear-pier-south (-127.69m) and chainlink-01 (-125.99m) with either a rear pier extension / sliding driveway gate leaf in T04.4 placements owned by DD-10.'
  ]
};

const crosswalk = {
  schemaVersion: '1.1.0',
  generatedAtET: estNow,
  referenceBaseline: 'd08724b7b3908bef7e3df8e29405ad8fc812ed19',
  datasetSha256,
  coordinateOffset: EXPANDED_OFFSET,
  terrainDatum: EXPANDED_GRADE,
  counts: {
    sourceBuildings: dataset.buildings.length,
    admittedBuildings: admittedIds.length,
    reconciledRouteBuildings: reconciledRoutes.length,
    excludedBuildings: excluded.length,
    exclusionBreakdown: reasonCounts,
    sourceRoads: dataset.roads.length,
    mountedRoadsEstimate: dataset.roads.length - omittedRoads.length,
    omittedRoadsCount: omittedRoads.length,
    sourceRailways: dataset.railways.length,
    sourceOpenSpaces: dataset.openSpaces.length,
    mountedOpenSpacesEstimate: dataset.openSpaces.length - omittedOpenSpaces.length,
    omittedOpenSpacesCount: omittedOpenSpaces.length
  },
  reconciledRoutes,
  pmaFenceAudit: pmaFenceProposal,
  admittedIds,
  excluded
};

const omittedLedger = {
  schemaVersion: '1.0.0',
  generatedAtET: estNow,
  roads: {
    sourceTotal: dataset.roads.length,
    mountedCount: dataset.roads.length - omittedRoads.length,
    omittedCount: omittedRoads.length,
    omittedTotalLengthMeters: +omittedRoads.reduce((s, r) => s + r.lengthMeters, 0).toFixed(2),
    omitted: omittedRoads
  },
  openSpaces: {
    sourceTotal: dataset.openSpaces.length,
    mountedCount: dataset.openSpaces.length - omittedOpenSpaces.length,
    omittedCount: omittedOpenSpaces.length,
    omittedTotalAreaSqMeters: +omittedOpenSpaces.reduce((s, o) => s + o.areaSqMeters, 0).toFixed(2),
    omitted: omittedOpenSpaces
  }
};

await mkdir(new URL('handoff', root), { recursive: true });
await writeFile(new URL('handoff/showcase-restoration-crosswalk.json', root), JSON.stringify(crosswalk, null, 2) + '\n');
await writeFile(new URL('handoff/showcase-restoration-omitted-features.json', root), JSON.stringify(omittedLedger, null, 2) + '\n');
await writeFile(new URL('handoff/pma-fence-dd10-proposal.json', root), JSON.stringify(pmaFenceProposal, null, 2) + '\n');
console.log('Crosswalk exported:', crosswalk.counts);
console.log('Reconciled routes:', reconciledRoutes.map(r => `${r.id}(${r.name || r.address}): ${r.originalArea}->${r.reconciledArea}`));
console.log('Omitted roads:', omittedLedger.roads.omittedCount, 'len(m):', omittedLedger.roads.omittedTotalLengthMeters);
console.log('Omitted openSpaces:', omittedLedger.openSpaces.omittedCount, 'area(m2):', omittedLedger.openSpaces.omittedTotalAreaSqMeters);
console.log('PMA gap:', pmaFenceProposal.observedDefects.unbridgedGapMeters + 'm');
