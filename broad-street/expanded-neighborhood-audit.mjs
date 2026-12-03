/**
 * Expanded Neighborhood Automated Spatial, Geometric, LOD, and Compatibility Audit
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as T from './vendor/three.module.js';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') {
      return { url: new URL('./vendor/three.module.js', import.meta.url).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  }
});

const ctx = new Proxy(
  { createLinearGradient: () => ({ addColorStop: () => {} }), createRadialGradient: () => ({ addColorStop: () => {} }) },
  { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } }
);
globalThis.document = { createElement: () => ({ width: 512, height: 512, getContext: () => ctx }) };

const mapped = JSON.parse(readFileSync(new URL('./mapped-data.json', import.meta.url), 'utf8'));
const dataset = JSON.parse(readFileSync(new URL('./expanded-neighborhood-data.json', import.meta.url), 'utf8'));
const { buildings: districtBuildings } = await import('./district.js');
const { buildExpandedNeighborhoodLayer } = await import('./expanded-neighborhood.mjs');

// 1. Verify geographic completeness, Milestone 1 5-tier accuracy, & unique stable IDs
assert.ok(dataset.buildings.length >= 4972, `Expected substantial expansion >= 4972 buildings (+2000 over 2972), got ${dataset.buildings.length}`);
assert.ok(dataset.counts.zones.A >= 600, `Expected Zone A >= 600 buildings, got ${dataset.counts.zones.A}`);
assert.ok(dataset.counts.zones.B >= 800, `Expected Zone B >= 800 buildings, got ${dataset.counts.zones.B}`);
assert.ok(dataset.counts.zones.C >= 2000, `Expected Zone C >= 2000 buildings, got ${dataset.counts.zones.C}`);
assert.equal(dataset.counts.zones.A + dataset.counts.zones.B + dataset.counts.zones.C, dataset.buildings.length);

const ids = new Set();
const bins = new Set();
for (const b of dataset.buildings) {
  assert.ok(!ids.has(b.id), `Duplicate building ID: ${b.id}`);
  assert.ok(!bins.has(b.bin), `Duplicate municipal BIN: ${b.bin}`);
  ids.add(b.id);
  bins.add(b.bin);
  assert.ok([b.cx, b.cz, b.h, b.w, b.d].every(Number.isFinite) && b.h > 2.0, `Invalid dims for ${b.id}`);
  assert.ok(Array.isArray(b.p) && b.p.length >= 3, `Invalid polygon for ${b.id}`);
  if (b.tier) assert.ok(b.pct < 100 || b.tier === 'final-reviewed-architectural-model', `Non-final building ${b.id} inflated to 100%`);
}

// 2. Verify zero overlap / duplication against existing mapped-data.json and district.js
const mappedBins = new Set(mapped.rows.map(r => String(r.id)));
for (const b of dataset.buildings) {
  assert.ok(!mappedBins.has(b.bin), `Expanded building ${b.id} duplicates mapped-data BIN ${b.bin}`);
}
const pointInRing = (x, z, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) inside = !inside;
  }
  return inside;
};
const preservedRings = [
  ...mapped.rows.map(r => ({ name: r.address, ring: r.polys[0][0] })),
  ...districtBuildings.map(d => ({ name: d[2], ring: d[0][0][0] }))
];
let overlaps = 0;
for (const b of dataset.buildings) {
  for (const pr of preservedRings) {
    if (pointInRing(b.cx, b.cz, pr.ring)) { overlaps++; break; }
  }
}
assert.equal(overlaps, 0, `Detected ${overlaps} expanded building centroids inside preserved buildings`);

// 3. Verify signature landmarks exist in expected Zones
const textOf = b => `${b.address} ${b.name}`.toUpperCase();
assert.ok(dataset.buildings.some(b => /UPTOWN/.test(textOf(b)) && b.h > 28), 'Uptown Theater present with surveyed height');
assert.ok(dataset.buildings.some(b => /JAMES S\. WHITE HALL/.test(textOf(b))), 'James S. White Hall present');
assert.ok(dataset.buildings.some(b => /DUCKREY/.test(textOf(b))), 'Tanner G. Duckrey School present');
assert.ok(dataset.buildings.some(b => /STANTON/.test(textOf(b))), 'Edwin M. Stanton MS present');
assert.ok(dataset.buildings.some(b => /NORTH BROAD STREET STATION/.test(textOf(b))), 'North Broad Station present');
assert.ok(dataset.buildings.some(b => b.cz > 10 && b.cz < 45 && b.cx > -400 && b.cx < 0), 'West Broad corridor populated');

// 4. Mount into Three.js scene and check finite transforms, instancing, LOD, night toggle
const scene = new T.Scene();
const expanded = buildExpandedNeighborhoodLayer(T, scene, dataset);
scene.updateMatrixWorld(true);

let meshCount = 0, instancedCount = 0, totalInstances = 0, nonFinite = 0;
const m4 = new T.Matrix4();
scene.traverse(obj => {
  if (!obj.isMesh) return;
  meshCount++;
  if (!obj.matrixWorld.elements.every(Number.isFinite)) nonFinite++;
  if (obj.isInstancedMesh) {
    instancedCount++;
    totalInstances += obj.count;
    for (let i = 0; i < obj.count; i++) {
      obj.getMatrixAt(i, m4);
      if (!m4.elements.every(Number.isFinite)) nonFinite++;
    }
  }
});
assert.equal(nonFinite, 0, `Found ${nonFinite} non-finite matrices`);
assert.ok(meshCount < 420, `Expected tight 30-sector batching < 420 meshes across ${dataset.buildings.length} buildings, got ${meshCount}`);

const st = expanded.stats();
assert.ok(st.zoneARefinedCount >= 150, `Milestone 2 requires >= 150 refined Zone A buildings, got ${st.zoneARefinedCount}`);
assert.ok(st.landmarksReconstructedCount >= 30, `Milestone 3 requires >= 30 reconstructed landmarks, got ${st.landmarksReconstructedCount}`);
assert.ok(st.rowhousesTemplatedCount >= 500, `Milestone 4 requires >= 500 templated rowhouses, got ${st.rowhousesTemplatedCount}`);

// LOD overview & night toggle checks
expanded.updateLOD(-256, 0, 800);
const wideStats = expanded.stats();
assert.ok(wideStats.visibleSectors > 0);
expanded.updateLOD(-256, 0, 90);
const closeStats = expanded.stats();
assert.ok(closeStats.detailedSectors >= 1 && closeStats.detailedSectors < closeStats.sectorCount);
expanded.setNight(true, true);
expanded.setNight(false, true);

// 5. Generate T04.4 Game-Coordinate Source Manifest (`expanded-t044-manifest.json`)
const VIEWER_TO_GAME_X = 255.88;
const VIEWER_TO_GAME_Z = 22.06;
const t044Manifest = {
  schemaVersion: '3.0.0',
  purpose: 'T04.4 / DD-10 Game-Side Integration Placement Manifest (Expansion III)',
  coordinateSpace: 'game-offset-applied',
  offsetApplied: true,
  viewerToGameOffset: [VIEWER_TO_GAME_X, 0, VIEWER_TO_GAME_Z],
  doubleApplyWarning: 'Coordinates in buildingsGameCoords already include [255.88, 0, 22.06]. Do NOT re-add offset.',
  calibration: dataset.calibration,
  summary: {
    totalAddedBuildings: dataset.buildings.length,
    zones: dataset.counts.zones,
    zoneARefinedCount: st.zoneARefinedCount,
    landmarksReconstructedCount: st.landmarksReconstructedCount,
    roadSegments: dataset.roads.length,
    openSpaces: dataset.openSpaces.length
  },
  buildingsGameCoords: dataset.buildings.map(b => ({
    id: b.id,
    bin: b.bin,
    address: b.address,
    name: b.name || undefined,
    zone: b.zone,
    kind: b.kind,
    gameX: +(b.cx + VIEWER_TO_GAME_X).toFixed(2),
    gameZ: +(b.cz + VIEWER_TO_GAME_Z).toFixed(2),
    w: b.w,
    d: b.d,
    h: b.h,
    stories: b.stories,
    colorHex: b.c,
    confidence: b.confidence
  }))
};
writeFileSync(new URL('./expanded-t044-manifest.json', import.meta.url), JSON.stringify(t044Manifest));

expanded.dispose();

console.log(JSON.stringify({
  pass: true,
  addedBuildings: dataset.buildings.length,
  zones: dataset.counts.zones,
  zoneARefinedCount: st.zoneARefinedCount,
  rowhousesTemplatedCount: st.rowhousesTemplatedCount,
  landmarksReconstructedCount: st.landmarksReconstructedCount,
  roadSegments: dataset.roads.length,
  railSegments: (dataset.railways || []).length,
  openSpaces: dataset.openSpaces.length,
  meshCount,
  instancedCount,
  totalInstances,
  nonFinite,
  overlapsPreserved: overlaps,
  t044ManifestCount: t044Manifest.buildingsGameCoords.length
}, null, 2));
