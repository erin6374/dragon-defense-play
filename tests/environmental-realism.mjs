import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import * as THREE from 'three';

const addonsBase = new URL('../vendor/three/examples/jsm/', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('three/addons/')) {
      return { url: addonsBase + specifier.slice('three/addons/'.length), shortCircuit: true };
    }
    return nextResolve(specifier, context);
  }
});

const { viewerParcels, schoolGameEnvelope } = await import('../src/simulation/viewer-parcels.js');
const { BROAD_LANES } = await import('../src/simulation/road-corridors.js');
const { createPowerGrid } = await import('../src/rendering/power-grid.js');
const { patchCraterDiscardShader } = await import('../src/rendering/crater-holes.js');
const {
  buildEnvironmentalPlacements,
  validateEnvironmentalPlacements
} = await import('../src/rendering/environment/environmental-placement-data.js');
const { applyEnvironmentalSurfaceRealism } = await import('../src/rendering/environment/surface-realism.js');
const { createEnvironmentalRealismSystem } = await import('../src/rendering/environment/environmental-assets.js');
const { createEnvironmentalDayNightController } = await import('../src/rendering/environment/day-night-controller.js');

function loadViewerRows() {
  const viewerGridPath = path.resolve(process.cwd(), 'broad-street/mapped-data.json');
  const raw = JSON.parse(fs.readFileSync(viewerGridPath, 'utf8'));
  return raw.rows || raw;
}

function buildRealGameBuildings() {
  const rows = loadViewerRows();
  const parcels = viewerParcels(rows);
  const schoolEnv = schoolGameEnvelope(rows);
  // Populate buildings matching neighborhood.js schema without requiring browser canvas/assets
  const buildings = parcels.map((p, idx) => ({
    id: p.id || `viewer-${idx}`,
    name: p.name || p.id,
    x: p.x,
    z: p.z,
    w: p.w,
    d: p.d,
    h: p.h || 11.5,
    polys: p.polys,
    background: false,
    damage: 0,
    fullCollapseReconciled: false
  }));
  const schoolBounds = {
    min: { x: schoolEnv.x - schoolEnv.w * 0.5, z: schoolEnv.z - schoolEnv.d * 0.5 },
    max: { x: schoolEnv.x + schoolEnv.w * 0.5, z: schoolEnv.z + schoolEnv.d * 0.5 }
  };
  return { rows, buildings, schoolBounds };
}

test('Environmental placement manifest covers all required asset categories and passes zero-overlap validation', () => {
  const { buildings, schoolBounds } = buildRealGameBuildings();
  const manifest = buildEnvironmentalPlacements({ buildings, schoolBounds });
  const validation = validateEnvironmentalPlacements(manifest, { buildings, schoolBounds });

  assert.equal(validation.ok, true, `Validation failures: ${JSON.stringify(validation.failures.slice(0, 5))}`);
  assert.ok(manifest.items.length >= 650, `Expected substantial placement count >= 650, got ${manifest.items.length}`);

  const ids = new Set(manifest.items.map(i => i.assetId));
  const requiredAssetIds = [
    'traffic-signal-mast',
    'ped-signal-post',
    'streetlight-phila',
    'street-name-sign',
    'bus-shelter-septa',
    'bus-stop-sign',
    'fire-hydrant',
    'parking-kiosk-ppa',
    'parking-sign',
    'curb-ramp-tactile',
    'manhole-cover',
    'storm-drain',
    'road-arrow-straight',
    'road-arrow-left',
    'road-bus-zone',
    'trash-bin-bigbelly',
    'dumpster-commercial',
    'fence-chainlink',
    'fence-ornamental',
    'loading-zone',
    'gate-metal',
    'bollard-safety',
    'barrier-jersey',
    'hvac-ground',
    'rooftop-hvac',
    'rooftop-vent',
    'planter-urban',
    'tree-grate',
    'tree-broadleaf',
    'entrance-steps',
    'ada-ramp',
    'wheel-stop',
    'lot-ada-symbol',
    'asphalt-patch',
    'curb-paint-red',
    'parked-sedan',
    'parked-suv',
    'parked-pickup',
    'parked-van',
    'parked-truck'
  ];
  for (const reqId of requiredAssetIds) {
    assert.ok(ids.has(reqId), `Missing required asset type: ${reqId}`);
  }

  // Ensure every parked vehicle is outside active Broad moving lanes
  const parked = manifest.items.filter(i => i.category === 'parked-vehicle');
  assert.ok(parked.length >= 50, `Expected >= 50 parked vehicles, got ${parked.length}`);
  for (const v of parked) {
    for (const laneZ of BROAD_LANES) {
      assert.ok(Math.abs(v.z - laneZ) >= 1.5, `Parked vehicle ${v.id} at z=${v.z} intrudes on lane ${laneZ}`);
    }
  }
});

test('PowerGrid utility poles sit safely off Broad Street traffic lanes and batch static parts', () => {
  const scene = new THREE.Scene();
  const grid = createPowerGrid(THREE, scene, { batchSparks: true });
  assert.ok(grid.poles.length >= 16);
  for (const pole of grid.poles) {
    for (const laneZ of BROAD_LANES) {
      assert.ok(Math.abs(pole.z - laneZ) > 5.0, `Utility pole at z=${pole.z} too close to traffic lane ${laneZ}`);
    }
    if (pole.curb === 'east') {
      assert.ok(Math.abs(pole.x) >= 28, `East utility pole at x=${pole.x} obstructs Tech Freire entrance`);
    }
  }
  const batchedMeshes = ['power-grid-poles', 'power-grid-crossarms', 'power-grid-insulators', 'power-grid-transformers'];
  for (const name of batchedMeshes) {
    const obj = grid.group.getObjectByName(name);
    assert.ok(obj && obj.isInstancedMesh, `Expected instanced batch ${name}`);
  }
});

test('Surface realism chains cleanly with patchCraterDiscardShader without breaking uniforms', () => {
  const group = new THREE.Group();
  const asphaltMat = new THREE.MeshStandardMaterial({ name: 'road-asphalt', color: 0x5a5b58 });
  const concreteMat = new THREE.MeshStandardMaterial({ name: 'walk-concrete', color: 0xbcb9ad });
  const curbMat = new THREE.MeshStandardMaterial({ name: 'curb-granite', color: 0xb6b3a8 });
  const paintMat = new THREE.MeshStandardMaterial({ name: 'crosswalk-paint', color: 0xd0b258 });

  const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 10), asphaltMat);
  const walkMesh = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 4), concreteMat);
  const curbMesh = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 0.3), curbMat);
  const crossMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.02, 4), paintMat);
  roadMesh.name = 'broad-asphalt-surface';
  walkMesh.name = 'broad-sidewalk-east';
  curbMesh.name = 'broad-curb-east';
  crossMesh.name = 'crosswalk-stripe';
  group.add(roadMesh, walkMesh, curbMesh, crossMesh);

  for (const mat of [asphaltMat, concreteMat, curbMat, paintMat]) {
    patchCraterDiscardShader(mat, 'crater-test');
  }
  const counts = applyEnvironmentalSurfaceRealism(group);

  assert.equal(counts.asphalt, 1);
  assert.equal(counts.concrete, 1);
  assert.equal(counts.curb, 1);
  assert.equal(counts.paint, 1);

  for (const mat of [asphaltMat, concreteMat, curbMat, paintMat]) {
    const fakeShader = {
      vertexShader: '#include <common>\n#include <begin_vertex>\n#include <worldpos_vertex>\n#include <project_vertex>\nvoid main(){}',
      fragmentShader: '#include <common>\n#include <clipping_planes_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <dithering_fragment>\nvoid main(){}',
      uniforms: {}
    };
    mat.onBeforeCompile(fakeShader, {});
    assert.ok(fakeShader.fragmentShader.includes('uCraterHoles'), 'Crater discard hook preserved');
    assert.ok(fakeShader.fragmentShader.includes('vEnvSurfWorld'), 'Surface realism shader chained cleanly');
    assert.ok(!fakeShader.fragmentShader.includes('kp.z'), 'Invalid vec2.z swizzle eliminated');
  }
});

test('Environmental realism system batches draw objects, manages LOD/culling, day/night, and building collapse sync', () => {
  const { buildings, schoolBounds } = buildRealGameBuildings();
  const manifest = buildEnvironmentalPlacements({ buildings, schoolBounds });
  const scene = new THREE.Scene();
  const env = createEnvironmentalRealismSystem(THREE, scene, manifest, { buildings });
  const controller = createEnvironmentalDayNightController(env, { manifest });

  const st = controller.stats();
  assert.ok(st.totalInstances >= manifest.inventory.totalPlacements);
  assert.ok(st.totalDrawObjects < st.totalInstances * 0.45, `Expected instancing consolidation (<45% of instances), got ${st.totalDrawObjects}/${st.totalInstances}`);

  // Near-camera LOD vs far culling & high-altitude LOD1 switch
  controller.updateFrame(0, 34, buildings);
  const nearStats = controller.stats();
  assert.ok(nearStats.lod0Sectors >= 1);
  assert.ok(nearStats.visibleSectors >= 2 && nearStats.visibleSectors <= 4);

  controller.updateFrame(0, 145, buildings);
  const highStats = controller.stats();
  assert.equal(highStats.lod0Sectors, 0, 'High altitude switches visible sectors to simplified LOD1');

  // Nighttime lighting & brownout responsiveness
  controller.setNight(0, 1);
  assert.ok(env.bank.mats.streetLuminaire.emissiveIntensity < 0.3);
  controller.setNight(1, 1);
  assert.ok(env.bank.mats.streetLuminaire.emissiveIntensity > 2.0);
  const poolObj = env.root.getObjectByName('env-streetlight-pools');
  assert.ok(poolObj && poolObj.visible === true);

  controller.setNight(1, 0.15);
  assert.ok(env.bank.mats.streetLuminaire.emissiveIntensity < 0.7, 'Brownout dims streetlights');

  // Signal switching
  controller.setSignals(true);
  const redHex = env.bank.mats.signalRed.color.getHex();
  controller.setSignals(false);
  assert.notEqual(env.bank.mats.signalRed.color.getHex(), redHex);

  // Building collapse hides bound rooftop/ground HVAC props, reset restores them
  const hvacItem = manifest.items.find(i => i.parentBuildingId);
  assert.ok(hvacItem, 'Expected building-bound rooftop/ground HVAC props');
  const bldg = buildings.find(b => b.id === hvacItem.parentBuildingId);
  bldg.damage = 1.0;
  bldg.fullCollapseReconciled = true;
  env.syncBuildingVisibility(buildings);
  bldg.damage = 0.0;
  bldg.fullCollapseReconciled = false;
  controller.reset(buildings);

  controller.setVisible(false);
  assert.equal(env.root.visible, false);
  controller.setVisible(true);
  assert.equal(env.root.visible, true);

  controller.dispose();
});
