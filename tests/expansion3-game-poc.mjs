import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as THREE from 'three';

import {
  buildExpansion3ExclusionSet,
  createExpansion3GameAdapter
} from '../src/rendering/expansion3-game-adapter.js';
import { VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z } from '../src/simulation/viewer-parcels.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadJson(rel) {
  return JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
}

test('Expansion III game exclusion set preserves foreground mapped & Park13 damage ownership', () => {
  const park13 = loadJson('broad-street/park13-integration/park13-GIS-precise-20261127.json');
  const excluded = buildExpansion3ExclusionSet({
    buildings: [
      { id: '1007130', background: false },
      { id: 'district-0', background: true }
    ],
    park13Data: { records: park13.records }
  });

  assert.equal(excluded.has('1007130'), true, 'foreground mapped parcel must be excluded');
  assert.equal(excluded.has('district-0'), false, 'procedural background tag must not suppress parcels');
  assert.equal(excluded.has('1002344'), true, 'PMA 1002344 in Park13 must stay under Park13 damage ownership');
  assert.ok(excluded.size >= park13.records.length, 'all Park13 records included in exclusion set');
});

test('Expansion III game adapter mounts at exact single offset, retires placeholders, and separates corridor/distant LOD', () => {
  const dataset = loadJson('broad-street/expanded-neighborhood-data.json');
  const park13 = loadJson('broad-street/park13-integration/park13-GIS-precise-20261127.json');

  const scene = new THREE.Scene();
  const staticGroup = new THREE.Group();
  scene.add(staticGroup);

  const mockTierA = new THREE.Group();
  const mockTierB = new THREE.Group();
  const mockLrRoot = new THREE.Group();
  const mockBasePlane = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial());
  const mockCombustion = new THREE.Group();
  mockLrRoot.add(mockTierA, mockTierB, mockBasePlane, mockCombustion);

  const craterPatched = [];
  const adapter = createExpansion3GameAdapter({
    THREE,
    scene,
    staticGroup,
    neighborhood: {
      buildings: [{ id: '1007130', background: false }],
      longRange: {
        root: mockLrRoot,
        tiers: [{ group: mockTierA }, { group: mockTierB }]
      }
    },
    dataset,
    park13Data: { records: park13.records },
    patchCraterDiscardShader: (mat, tag) => {
      craterPatched.push(tag);
      return mat;
    }
  });

  // 1. Exact alignment offset
  assert.equal(adapter.root.position.x, VIEWER_TO_GAME_X);
  assert.equal(adapter.root.position.y, -0.34);
  assert.equal(adapter.root.position.z, VIEWER_TO_GAME_Z);

  // 2. Placeholder retirement keeps combustion group visible while hiding boxy tiers & base plane
  assert.equal(mockTierA.visible, false);
  assert.equal(mockTierB.visible, false);
  assert.equal(mockBasePlane.visible, false);
  assert.equal(mockCombustion.visible, true);

  // 3. Crater discard shader patched onto Expansion III surfaces
  assert.ok(craterPatched.includes('expanded-terrain-crater'));
  assert.ok(craterPatched.includes('expanded-road-crater'));

  // 4. Stats confirm 162 overlapping Park13 BINs excluded + autoAssignDamageOwner: false
  const st0 = adapter.stats();
  assert.equal(st0.autoAssignDamageOwner, false);
  assert.equal(st0.excludedDestructibleCount, 162);
  assert.equal(st0.addedBuildings, 8681 - 162);
  assert.equal(st0.parkedWestBroad, 0, 'West Broad parked fleet skipped in preserved C02 corridor');

  // 5. Low street camera enables smooth sightline wedge dissolve on West corridor and frustum-culls behind camera
  const cam = new THREE.PerspectiveCamera(52, 16 / 9, 1, 2100);
  cam.position.set(19, 34, 114);
  cam.lookAt(0, 24, -8);
  cam.updateMatrixWorld(true);
  adapter.updateFrame({ camera: cam, visualPreset: 'balanced', darkness: 0, brownout: 1 });
  const stStreet = adapter.stats();
  assert.equal(stStreet.corridorSightlineFadeActive, true, 'West corridor uses smooth perspective wedge dissolve in street play');
  assert.equal(stStreet.corridorClimbReveal, 0);
  assert.ok(stStreet.frustumCulledSectors > 0, 'Sectors behind street camera are frustum-culled');

  // 6. High-altitude / aerial camera smoothly restores full West corridor solidity
  cam.position.set(0, 125, 95);
  cam.lookAt(0, 0, -40);
  cam.updateMatrixWorld(true);
  adapter.updateFrame({ camera: cam, visualPreset: 'cinematic', darkness: 0.85, brownout: 0.9 });
  const stAerial = adapter.stats();
  assert.equal(stAerial.corridorSightlineFadeActive, false, 'West corridor sightline cutout disabled above 92m aerial altitude');
  assert.equal(stAerial.corridorClimbReveal, 1);

  // 7. Visibility toggle & dispose cleanly restore placeholders
  adapter.setVisible(false);
  assert.equal(adapter.root.visible, false);
  assert.equal(mockTierA.visible, true);
  adapter.setVisible(true);
  assert.equal(adapter.root.visible, true);
  assert.equal(mockTierA.visible, false);
  adapter.dispose();
  assert.equal(mockTierA.visible, true);
});
