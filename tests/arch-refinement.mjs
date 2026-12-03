import { registerHooks } from 'node:module';
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') {
      return { url: new URL('../vendor/three/build/three.module.js', import.meta.url).href, shortCircuit: true };
    }
    if (specifier.startsWith('three/addons/')) {
      return { url: new URL('../vendor/three/examples/jsm/' + specifier.slice('three/addons/'.length), import.meta.url).href, shortCircuit: true };
    }
    return next(specifier, context);
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildExpandedNeighborhoodLayer } from '../broad-street/expanded-neighborhood.mjs';
import { buildExpansion3ExclusionSet } from '../src/rendering/expansion3-game-adapter.js';
import { viewerParcels } from '../src/simulation/viewer-parcels.js';
import { preparePark13Expansion } from '../src/rendering/park13-expansion.js';

const ctx = new Proxy(
  { createLinearGradient: () => ({ addColorStop: () => {} }), createRadialGradient: () => ({ addColorStop: () => {} }) },
  { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } }
);
globalThis.document = { createElement: () => ({ width: 512, height: 512, getContext: () => ctx }) };

const ds = JSON.parse(readFileSync('broad-street/expanded-neighborhood-data.json', 'utf8'));
const mapped = JSON.parse(readFileSync('broad-street/mapped-data.json', 'utf8'));
const catalog = JSON.parse(readFileSync('docs/preview13/zone-a-evidence-catalog-v3.json', 'utf8'));
const crosswalk = JSON.parse(readFileSync('docs/preview13/exclusion-and-owner-crosswalk.json', 'utf8'));
const portability = JSON.parse(readFileSync('broad-street/architecture-portability-manifest.json', 'utf8'));

test('Uptown Theater, PMA Elverson, North Broad Station, and E.A. Wright peak strictly within verified architectural bounds', () => {
  const targetIds = new Set(['li-1000272', 'li-1002344', 'li-1067440', 'li-1067443']);
  const subset = {
    ...ds,
    buildings: ds.buildings.filter((b) => targetIds.has(b.id)),
    roads: [],
    railways: [],
    openSpaces: []
  };
  const scene = new THREE.Scene();
  const layer = buildExpandedNeighborhoodLayer(THREE, scene, subset);
  layer.root.updateMatrixWorld(true);

  const checkPeak = (b, maxAllowedPeak) => {
    const minX = Math.min(...b.p.map((p) => p[0])) - 5;
    const maxX = Math.max(...b.p.map((p) => p[0])) + 5;
    const minZ = Math.min(...b.p.map((p) => p[1])) - 5;
    const maxZ = Math.max(...b.p.map((p) => p[1])) + 5;
    let peakY = -Infinity;
    const m4 = new THREE.Matrix4();
    const box = new THREE.Box3();
    layer.root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.isInstancedMesh) {
        const geo = obj.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, m4);
          box.copy(geo.boundingBox).applyMatrix4(m4);
          if (box.max.x >= minX && box.min.x <= maxX && box.max.z >= minZ && box.min.z <= maxZ) {
            peakY = Math.max(peakY, box.max.y);
          }
        }
      } else if (obj.geometry) {
        const pos = obj.geometry.attributes.position;
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
            peakY = Math.max(peakY, y);
          }
        }
      }
    });
    assert.ok(peakY <= maxAllowedPeak, `${b.id} (${b.name}) peakY=${peakY.toFixed(2)}m exceeds maxAllowedPeak=${maxAllowedPeak}m`);
  };

  for (const b of subset.buildings) {
    if (b.id === 'li-1002344') checkPeak(b, b.h + 0.65); // PMA Elverson castellated parapet ONLY (no 28.6m cupola)
    else checkPeak(b, b.h + 0.15); // Uptown (<= 32.07), Station (<= 23.99), E.A. Wright (<= 36.17)
  }

  // Also check PMA has NO landmarks-spires instances anywhere near Elverson
  let pmaSpires = 0;
  layer.root.traverse((obj) => {
    if (obj.name === 'landmarks-spires') pmaSpires += obj.count;
  });
  assert.equal(pmaSpires, 0, 'PMA, Uptown, North Broad Station, and E.A. Wright must have 0 church spires');
  layer.dispose();
});

test('Synagogues/Hillel, Spireless Church of the Advocate, Evangelistic United, Mosques, and rowhouse churches never receive spires', () => {
  const spirelessIds = new Set([
    'li-1001862', 'li-1004953', // Temple Rosen Hillel Jewish Centers
    'li-1531408', 'li-1003781', // Chabad at Temple
    'li-1000572',               // Church of the Advocate (confirmed spireless by NRHP/NPS)
    'li-1067441',               // Evangelistic United Church 2503 N Broad
    'li-1000916',               // Makkah Masjid
    'li-1003577', 'li-1019259', 'li-1005301', 'li-1015887' // Narrow storefront / rowhouse churches
  ]);
  const subset = {
    ...ds,
    buildings: ds.buildings.filter((b) => spirelessIds.has(b.id)),
    roads: [],
    railways: [],
    openSpaces: []
  };
  const scene = new THREE.Scene();
  const layer = buildExpandedNeighborhoodLayer(THREE, scene, subset);
  let spires = 0;
  layer.root.traverse((obj) => {
    if (obj.name === 'landmarks-spires') spires += obj.count;
  });
  assert.equal(spires, 0, `Expected 0 spires across Hillel/Advocate/Mosque/rowhouse subset, found ${spires}`);
  layer.dispose();
});

test('Evidence catalog enforces zero unsupported photo-verified claims & reconciles exact 8681 -> 8517 game exclusions', () => {
  for (const r of catalog.records) {
    if (/photo/i.test(r.completenessTier || '')) {
      assert.ok(
        !/^LI_BUILDING_FOOTPRINTS \+ OSM Overpass/i.test(r.evidenceSource || '') &&
        !/^LI_BUILDING_FOOTPRINTS \+ Philadelphia OPA/i.test(r.evidenceSource || ''),
        `Record ${r.id} claims ${r.completenessTier} without photographic/archival citation: ${r.evidenceSource}`
      );
    }
  }
  assert.equal(crosswalk.sourceTotalBuildings, 8681);
  assert.equal(crosswalk.gameAdapterExcludedCount, 164);
  assert.equal(crosswalk.gameAdapterRenderedCount, 8517);
  assert.equal(crosswalk.groundDatumAlignment.gameAdapterRootOffset[1], -0.34);

  // Verify live buildExpansion3ExclusionSet matches crosswalk count strictly
  const park13Files = [
    'park13-GIS-precise-20261127.json', 'park13-southern-20261127.json',
    'park13-public-realm-20261127.json', 'park13-southern-realm-full-20261127.json',
    'park13-diamond-seam-20261127.json', 'park13-campus-links-20261127.json'
  ];
  const park13Data = preparePark13Expansion(...park13Files.map((f) => JSON.parse(readFileSync(`broad-street/park13-integration/${f}`, 'utf8'))));
  const excl = buildExpansion3ExclusionSet({ buildings: viewerParcels(mapped.rows).filter((b) => !b.school), park13Data });
  const actualExclCount = ds.buildings.filter((b) => excl.has(String(b.id).replace(/^li-/, '')) || excl.has(String(b.bin || ''))).length;
  assert.equal(actualExclCount, 164);

  // Verify exact reconciliation between catalog records & dataset refined tiers (no 698 vs 699 drift)
  const refinedTiers = new Set([
    'substantially-photo-verified-exterior',
    'partially-photo-verified-architecture',
    'surveyed-gis-and-assessment-refined',
    'surveyed-gis-typological-refined'
  ]);
  const preservedIds = new Set(['li-1049207', 'li-1049203']);
  const datasetRefinedSum = ds.buildings.filter((b) => refinedTiers.has(b.tier) && !preservedIds.has(b.id)).length;
  assert.equal(catalog.individuallyReviewedRefinedCount, datasetRefinedSum, 'Catalog count must equal sum of non-preserved refined tiers in dataset');
  assert.equal(catalog.downgradedUnsupportedPhotoClaims, 0);

  // Verify portability manifest reflects v3.1 ground datum & preserved Park 2429/2431
  assert.equal(portability.schemaVersion, '3.1.0');
  assert.equal(portability.coordinateContract.gameSpace.groundDatumY, -0.34);
  const uptownPort = portability.records.find((r) => r.id === 'li-1000272');
  assert.equal(uptownPort.dimensionsMeters.envelopeShellMeters, 23.6);
  assert.equal(uptownPort.dimensionsMeters.peakRenderedMeters, 32.07);
});
