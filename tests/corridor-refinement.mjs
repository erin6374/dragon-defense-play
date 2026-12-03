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
import { CORRIDOR_COMMERCIAL_SPECS, buildCorridorStreetscapeExtras } from '../broad-street/corridor-architecture-v4.mjs';
import { renderPass18 } from '../broad-street/broad-frontage-pass18.mjs';

const ctx = new Proxy(
  {
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    measureText: (txt) => ({ width: (txt?.length || 4) * 10 })
  },
  { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } }
);
globalThis.document = { createElement: () => ({ width: 512, height: 512, getContext: () => ctx }) };

const ds = JSON.parse(readFileSync('broad-street/expanded-neighborhood-data.json', 'utf8'));
const mapped = JSON.parse(readFileSync('broad-street/mapped-data.json', 'utf8'));
const inventory = JSON.parse(readFileSync('docs/preview13/corridor-building-inventory-v1.json', 'utf8'));

test('Corridor building inventory classifies playable Broad corridor parcels with zero approximate gaps', () => {
  assert.ok(inventory.expandedCorridorAndZoneACount >= 640);
  assert.equal(inventory.auditStateSummary.approximate, 0, 'All corridor buildings must be promoted out of approximate state');
  assert.ok(inventory.priorityBreakdown['P0-broad-commercial'] >= 50);
});

test('West Broad commercial storefronts emit translucent shop glass, warm interiors, and upper window blinds', () => {
  const sampleIds = new Set(Object.keys(CORRIDOR_COMMERCIAL_SPECS).slice(0, 8));
  const subset = {
    ...ds,
    buildings: ds.buildings.filter((b) => sampleIds.has(b.id)),
    roads: [],
    railways: [],
    openSpaces: []
  };
  const scene = new THREE.Scene();
  const layer = buildExpandedNeighborhoodLayer(THREE, scene, subset);

  let shopGlass = 0;
  let shopInteriors = 0;
  let blindBackings = 0;
  layer.root.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.name.startsWith('shop-glass-')) {
      shopGlass += obj.count;
      assert.equal(obj.material.transparent, true);
      assert.equal(obj.material.depthWrite, false);
    }
    if (obj.name.startsWith('shop-interiors-')) shopInteriors += obj.count;
    if (obj.name.startsWith('window-blinds-')) blindBackings += obj.count;
  });

  assert.ok(shopGlass > 0, 'Expected translucent shop-glass instances for corridor storefronts');
  assert.ok(shopInteriors > 0, 'Expected illuminated shop-interior instances behind shop glass');
  assert.ok(blindBackings > 0, 'Expected upper-floor recessed blind/drape backings');
  layer.dispose();
});

test('Sunoco pump canopy avoids Broad St roadway and Carnell Hall respects <= 66.49m surveyed peak', () => {
  const targetIds = new Set(['li-1071545', 'li-1005865', 'li-1071658']);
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

  const sunoco = subset.buildings.find((b) => b.id === 'li-1071545');
  const carnell = subset.buildings.find((b) => b.id === 'li-1005865');
  assert.ok(sunoco && carnell);

  const m4 = new THREE.Matrix4();
  const box = new THREE.Box3();
  let sunocoPumpMinZ = Infinity;
  let sunocoPropsCount = 0;
  let carnellMaxY = -Infinity;

  layer.root.traverse((obj) => {
    if (!obj.isMesh || !obj.isInstancedMesh) return;
    const geo = obj.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    for (let i = 0; i < obj.count; i++) {
      obj.getMatrixAt(i, m4);
      box.copy(geo.boundingBox).applyMatrix4(m4);
      if (box.max.x >= -1012 && box.min.x <= -985 && box.max.z >= 0 && box.min.z <= 42) {
        if (box.min.y < 1.0 && box.max.y < 3.0 && box.min.z > 10.0) {
          sunocoPropsCount++;
          sunocoPumpMinZ = Math.min(sunocoPumpMinZ, box.min.z);
        }
      }
      if (box.max.x >= carnell.cx - 50 && box.min.x <= carnell.cx + 50 && box.max.z >= carnell.cz - 30 && box.min.z <= carnell.cz + 30) {
        carnellMaxY = Math.max(carnellMaxY, box.max.y);
      }
    }
  });

  assert.ok(sunocoPropsCount >= 4, `Expected Sunoco forecourt canopy/dispenser props, got ${sunocoPropsCount}`);
  assert.ok(sunocoPumpMinZ >= 10.5, `Sunoco props leaked too close to Broad St (minZ=${sunocoPumpMinZ})`);
  assert.ok(carnellMaxY <= carnell.h + 0.15, `Carnell Hall peak ${carnellMaxY.toFixed(2)}m exceeded surveyed ${carnell.h}m`);
  layer.dispose();
});

test('Pass 18 signs (AutoZone/Shell/Ruth Williams) use light-responsive MeshStandardMaterial without washed-out bloom', () => {
  const autozoneRow = mapped.rows.find((r) => String(r.id) === '1073318');
  assert.ok(autozoneRow, 'Expected AutoZone (1073318) in mapped-data rows');
  const autozoneScene = new THREE.Group();
  const handled = renderPass18(autozoneRow, {
    T: THREE,
    box: () => {},
    block: () => {},
    mesh: () => new THREE.Mesh(),
    scene: autozoneScene
  });
  assert.equal(handled, true);
  let signStdMats = 0;
  let signBasicMats = 0;
  autozoneScene.traverse((obj) => {
    if (obj.isMesh && obj.name.startsWith('pass18-photo-sign-') && obj.material) {
      if (obj.material.isMeshStandardMaterial) signStdMats++;
      else if (obj.material.isMeshBasicMaterial) signBasicMats++;
    }
  });
  assert.ok(signStdMats > 0, 'Expected AutoZone signage to use MeshStandardMaterial');
  assert.equal(signBasicMats, 0, 'AutoZone signage should not use unlit MeshBasicMaterial');
});

test('West Broad 2400-2458 vacant parcels and streetscape curbs seat cleanly clear of Broad roadway', () => {
  const extrasRoot = new THREE.Group();
  let greenPadCount = 0;
  const pushTr = (arr, x, y, z, sx, sy, sz, yaw = 0, hex = null) => {
    arr.push({ m: new THREE.Matrix4(), c: hex == null ? null : new THREE.Color(hex), minY: y - sy * 0.5, minZ: z - sz * 0.5, maxZ: z + sz * 0.5 });
  };
  const makeBatch = (T, name, geo, mat, trList) => {
    if (!trList.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, trList.length);
    im.name = name;
    im.userData.trList = trList;
    return im;
  };
  const buildGroundPatch = (T, ring, color, y) => {
    greenPadCount++;
    const g = new THREE.BoxGeometry(1, 0.08, 1);
    g.userData = { ring, y, color };
    return g;
  };
  const mergeColoredGeometries = (T, geos) => geos[0] || new THREE.BufferGeometry();
  const res = buildCorridorStreetscapeExtras(THREE, extrasRoot, ds, {
    buildGroundPatch,
    pushTr,
    makeBatch,
    mergeColoredGeometries,
    patchMat: (m) => m,
    unitBox: new THREE.BoxGeometry(1, 1, 1)
  });

  assert.equal(greenPadCount, 3, 'Expected 3 West Broad 2400-2458 fenced green vacant lots');
  let sawCurbs = false;
  let sawFences = false;
  extrasRoot.traverse((obj) => {
    if (obj.name === 'corridor-vac-curbs' || obj.name === 'corridor-lot-wheelstops') {
      sawCurbs = true;
      assert.ok(obj.count > 0);
      for (const tr of obj.userData.trList) {
        assert.ok(tr.maxZ <= -10.0 || tr.minZ >= 9.6, `Curb/wheelstop overlaps Broad traffic lane: [${tr.minZ}, ${tr.maxZ}]`);
      }
    }
    if (obj.name === 'corridor-vac-fences') {
      sawFences = true;
      assert.ok(obj.count >= 12);
    }
  });
  assert.ok(sawCurbs && sawFences);
  res.dispose();
});
