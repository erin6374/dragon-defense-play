import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const checkout = process.argv[2];
const load = name => import(pathToFileURL(join(checkout, name)).href);
const json = async name => JSON.parse(await readFile(join(checkout, name), 'utf8'));
const { binAliases, EXPANDED_OFFSET } = await load('src/simulation/expanded-architecture-intake.js');
const { BROAD_EXTENTS } = await load('broad-street/broad-street-grid-data.mjs');
const { viewerParcels, containsParcel, schoolGameEnvelope } = await load('src/simulation/viewer-parcels.js');
const { traceMeteorCollision } = await load('src/simulation/meteor-collision.js');
const { oppositeBroadStreetParcels } = await load('src/rendering/opposite-frontage-destruction.js');
const { createPark13Expansion, loadPark13Expansion } = await load('src/rendering/park13-expansion.js');
const { AREA_TOLERANCE, intersectionArea } = await load('broad-street/park13-integration/park13-polygon-overlap.mjs');
const THREE = await load('vendor/three/build/three.module.js');

const grid = await json('broad-street/mapped-data.json');
const expanded = await json('broad-street/expanded-neighborhood-data.json');
const legacy = viewerParcels(grid.rows);
const opposite = oppositeBroadStreetParcels(expanded.buildings, {
  minX: BROAD_EXTENTS[0] + EXPANDED_OFFSET[0], maxX: BROAD_EXTENTS[1] + EXPANDED_OFFSET[0],
  existingOwners: legacy,
});
const school = schoolGameEnvelope(grid.rows);
const parkSource = await loadPark13Expansion(async url => ({
  ok: true, json: async () => JSON.parse(await readFile(url, 'utf8')),
}));
const parkOwners = createPark13Expansion(THREE, parkSource).collisionParcels;
const all = [...legacy, ...opposite];
const identities = new Map();
const duplicateAliases = [];
const owners = [];
function reserve(alias, id) {
  const previous = identities.get(alias);
  if (previous && previous !== id) duplicateAliases.push({ alias, owners: [previous, id] });
  else identities.set(alias, id);
}
reserve(school.sourceId, `school:${school.sourceId}`);
const parkAliases = new Map();
for (const park of parkOwners) for (const alias of [park.id, ...binAliases(park)]) parkAliases.set(alias, park.id);
const crossLayerConflicts = [];
for (const owner of opposite) {
  const aliases = [owner.id, ...binAliases(owner.geometrySource)];
  for (const park of parkOwners) {
    const sharedAlias = aliases.find(alias => parkAliases.get(alias) === park.id);
    const close = Math.abs(park.x - owner.x) < (park.w + owner.w) / 2 &&
      Math.abs(park.z - owner.z) < (park.d + owner.d) / 2;
    const overlap = close ? intersectionArea(park.polys, owner.polys) : 0;
    if (sharedAlias || overlap > AREA_TOLERANCE) crossLayerConflicts.push({
      owner: owner.id, park13: park.id, alias: sharedAlias ?? null, overlap: Math.round(overlap * 1e4) / 1e4,
    });
  }
}
for (const owner of [...legacy.filter(row => !row.background), ...opposite]) {
  const id = owner.id;
  const aliases = [...new Set([id, ...binAliases(owner.sourceRow ?? owner.geometrySource ?? owner)])].sort();
  for (const alias of aliases) reserve(alias, id);
  let contact;
  // Footprint centers can lie in courtyards. Sample interior points of the real source polygon.
  for (const offsetX of [0, -.2, .2, -.4, .4]) {
    for (const offsetZ of [0, -.2, .2, -.4, .4]) {
      const x = owner.x + offsetX * owner.w, z = owner.z + offsetZ * owner.d;
      if (!containsParcel(owner, x, z)) continue;
      const hit = traceMeteorCollision({ x, z, y: owner.h + 35 }, { x, z, y: 0 }, all, null, false);
      contact = { x, z, hit_id: hit?.building?.id ?? null, surface: hit?.surface ?? null };
      if (hit?.building === owner) break;
    }
    if (contact?.hit_id === id) break;
  }
  owners.push({
    id, aliases, address: owner.name,
    frontage: owner.geometrySource ? 'opposite-candidate' : 'viewer',
    position: [owner.x, owner.z], contact: contact ?? null,
    independently_traceable: contact?.hit_id === id,
  });
}

// Repeated damage and repair through the actual isolated Park13 module. The two-component
// supplied footprint is an assisted fixture, whereas the preceding matrix uses authored geometry.
const footprint = x => [[[[x, 0], [x + 8, 0], [x + 8, 12], [x, 12], [x, 0]]]];
const layer = createPark13Expansion(THREE, { surfaces: [], held: [], records: [0, 10].map((x, i) => ({
  id: `park13-audit-${i}`, address: `Audit frontage ${i}`, height: 10.5, replaceable: true, polys: footprint(x),
})) });
const [target, adjacent] = layer.collisionParcels;
const point = { x: target.x, z: target.z, y: 8.8 };
const first = layer.ownerState(target.id);
layer.strikeTarget(target.id, 1, point, .17);
layer.strikeTarget(target.id, 1, point, .20);
const partial = layer.ownerState(target.id);
layer.setDamage(target.id, .8);
const threshold = layer.ownerState(target.id);
layer.strikeTarget(target.id, 1, point, .02);
const collapsed = layer.ownerState(target.id);
const neighbor = layer.ownerState(adjacent.id);
const loaded = layer.stats();
layer.repairOwner(target.id);
const repaired = layer.ownerState(target.id);
const after = layer.stats();
const lifecyclePassed = first.damage === 0 && partial.damage < .8 && partial.interiorTriangles > 0
  && partial.missingDeckTriangles > 0 && threshold.damage === .8 && collapsed.damage === 1
  && collapsed.proxy === 'terminal-disabled' && neighbor.damage === 0 && repaired.damage === 0
  && repaired.fragments === 0 && after.rubble.owners === 0
  && loaded.fragments.active <= loaded.fragments.capacity && loaded.rubble.pieces <= loaded.rubble.capacity;

console.log(JSON.stringify({
  owners, duplicate_aliases: duplicateAliases, school: { source_id: school.sourceId, position: [school.x, school.z] },
  park13_collision_owners_checked: parkOwners.length, opposite_park13_conflicts: crossLayerConflicts,
  lifecycle: { method: 'assisted-two-footprint-fixture', passed: lifecyclePassed,
    first, partial, threshold, collapsed, neighbor, repaired,
    at_collapse: { fragments: loaded.fragments, rubble: loaded.rubble, breach_draws: loaded.breachDrawObjects },
    after_repair: { fragments: after.fragments, rubble: after.rubble, breach_draws: after.breachDrawObjects } },
}));
