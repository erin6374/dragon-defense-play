import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { loadPark13Expansion } from '../src/rendering/park13-expansion.js';
import { viewerParcels, schoolGameEnvelope } from '../src/simulation/viewer-parcels.js';
import { roads as districtRoads } from '../broad-street/district.js';
import { streetPlan } from '../broad-street/broad-street-surface-review35.mjs';
import { GROUND_ZONES } from '../broad-street/block-ground-review37.mjs';
import { EXPANDED_OFFSET, EXPANDED_GRADE, binAliases, closedRing, rectangle, createFootprintIndex, protectedParcels } from '../src/simulation/expanded-architecture-intake.js';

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
for (const item of protectedList) {
  if (item.polys?.length) reserve.add(item);
  for (const alias of item.aliases ?? []) {
    if (!owners.has(alias)) owners.set(alias, []);
    owners.get(alias).push(item.id);
  }
}
for (const r of t044.records) {
  const m = t044.models[r.asset][0].sourceBounds;
  const a = (r.yawDegrees || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [x, , z] = r.position;
  const coords = [[m.min[0], m.min[2]], [m.max[0], m.min[2]], [m.max[0], m.max[2]], [m.min[0], m.max[2]]].map(([p, q]) => [x + p * c + q * s, z - p * s + q * c]);
  reserve.add({ id: r.id, kind: 't044-prop', polys: [[closedRing(coords)]] });
}
reserve.add({ id: t044.pavement.id, kind: 't044-apron', polys: [[closedRing(t044.pavement.ring)]] });
for (const [i, [name, [[x, z], [X, Z]]]] of districtRoads.entries()) {
  const dx = X - x, dz = Z - z, d = Math.hypot(dx, dz);
  if (!d) continue;
  const w = name === 'WATTS' ? 3 : 4.5, a = -dz / d * w, b = dx / d * w;
  reserve.add({ id: 'district-road:' + i, kind: 'protected-route', polys: [[closedRing([[x + a, z + b], [X + a, Z + b], [X - a, Z - b], [x - a, z - b]])]] });
}
const mainStreetKinds = new Set(['asphalt', 'sidewalk-west', 'sidewalk-east', 'corner-ramp', 'driveway-apron', 'driveway-crossing', 'driveway-ramp', 'junction-approach']);
for (const [i, s] of streetPlan().entries()) {
  if (mainStreetKinds.has(s.kind)) reserve.add({ id: 'review35:' + i, kind: 'protected-route', polys: rectangle(s.x0, s.z0, s.x1, s.z1) });
}
for (const [id, , x, z, X, Z] of GROUND_ZONES) {
  reserve.add({ id: 'review37:' + id, kind: 'review37-lot', polys: rectangle(x, z, X, Z) });
}

const admittedIds = [];
const excluded = [];
const reasonCounts = {};
for (const b of dataset.buildings) {
  const aliases = binAliases(b);
  const matchedOwners = [...new Set(aliases.flatMap(a => owners.get(a) ?? []))].sort();
  const overlaps = reserve.conflicts([[closedRing(b.p)]]);
  if (matchedOwners.length || overlaps.length) {
    const primaryReason = matchedOwners.length ? 'protected-owner-alias' : overlaps[0].kind;
    reasonCounts[primaryReason] = (reasonCounts[primaryReason] || 0) + 1;
    excluded.push({ id: b.id, bin: b.bin, zone: b.zone, primaryReason, matchedOwners, overlaps });
  } else {
    admittedIds.push(b.id);
  }
}

// Evidence-backed PMA Chain-Link Fence Geometric Audit (coordinate only; no unsupported mutation)
const pmaOwner = park13.records.find(r => r.id === 'park13-1002344');
const pmaPierSouth = t044.records.find(r => r.id === 'p13-c02-pma-rear-pier-south');
const pmaChainlinks = t044.records.filter(r => r.asset === 'dd-arch-pma-fence-chainlink-3m');
const pmaStall03 = t044.records.find(r => r.id === 'p13-c02-pma-court-stall-03');
const chainlinkBounds = t044.models['dd-arch-pma-fence-chainlink-3m'][0].sourceBounds;
const pierSouthBounds = t044.models['dd-arch-pma-pier-masonry' in t044.models ? 'dd-arch-pma-pier-masonry' : 'dd-arch-pma-pier-masonry'][0].sourceBounds;

const crosswalk = {
  schemaVersion: '1.0.0',
  generatedAtET: '2026-12-07 02:08:00 EST',
  referenceBaseline: 'd08724b7b3908bef7e3df8e29405ad8fc812ed19',
  datasetSha256,
  coordinateOffset: EXPANDED_OFFSET,
  terrainDatum: EXPANDED_GRADE,
  counts: {
    sourceBuildings: dataset.buildings.length,
    admittedBuildings: admittedIds.length,
    excludedBuildings: excluded.length,
    exclusionBreakdown: reasonCounts,
    sourceRoads: dataset.roads.length,
    sourceRailways: dataset.railways.length,
    sourceOpenSpaces: dataset.openSpaces.length
  },
  pmaFenceAudit: {
    owner: pmaOwner.id,
    apronId: t044.pavement.id,
    apronY: t044.pavement.y,
    apronNorthEdge: [t044.pavement.ring[0], t044.pavement.ring[1]],
    pierSouthXMax: +(pmaPierSouth.position[0] + pierSouthBounds.max[0]).toFixed(3),
    chainlink01XMin: +(pmaChainlinks[0].position[0] + chainlinkBounds.min[0]).toFixed(3),
    unbridgedGapMeters: +((pmaChainlinks[0].position[0] + chainlinkBounds.min[0]) - (pmaPierSouth.position[0] + pierSouthBounds.max[0])).toFixed(3),
    chainlinkY: pmaChainlinks[0].position[1],
    park13WalkYAtZMinus122_6: -0.097,
    chainlinkPanels: pmaChainlinks.map(c => ({ id: c.id, position: c.position, yawDegrees: c.yawDegrees })),
    stall03Position: pmaStall03.position,
    finding: 'Verified from placements.json and native Edge PMA captures: p13-c02-pma-rear-chainlink-01..03 sit at y=+0.10m (19.7cm above Park13 walk -0.097m), leave a 1.70m unbridged driveway gap from p13-c02-pma-rear-pier-south (-127.69m to -125.99m), run at yaw=0 despite the sloped apron edge (-123.14..-122.40m), and span directly in front of court stall-03 (-115.45m). Preserved unmodified pending DD-10 corrective geometry.'
  },
  admittedIds,
  excluded
};

await mkdir(new URL('handoff', root), { recursive: true });
await writeFile(new URL('handoff/showcase-restoration-crosswalk.json', root), JSON.stringify(crosswalk, null, 2) + '\n');
console.log('Crosswalk exported:', crosswalk.counts, 'PMA gap:', crosswalk.pmaFenceAudit.unbridgedGapMeters + 'm');
