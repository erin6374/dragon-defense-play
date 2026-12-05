import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  createExpansion3VisualUniforms,
  patchExpansion3Material,
  unpatchExpansion3Materials
} from '../src/rendering/expansion3-atmosphere-exp.js';
import {
  createExpansion3GameAdapter,
  resolveExp3AtmosOptIn
} from '../src/rendering/expansion3-game-adapter.js';
import { createDisasterRealism } from '../src/rendering/disaster-realism-exp.js';
import { patchCraterDiscardShader } from '../src/rendering/crater-holes.js';

const ds = JSON.parse(readFileSync('broad-street/expanded-neighborhood-data.json', 'utf8'));

test('DD-11: Atmosphere opt-in resolution honors absent / 0 / 1 / showcase states', () => {
  assert.equal(resolveExp3AtmosOptIn(''), false);
  assert.equal(resolveExp3AtmosOptIn('?c02=1&expansion3=1'), false);
  assert.equal(resolveExp3AtmosOptIn('?c02=1&expansion3=1&exp3Atmos=0'), false);
  assert.equal(resolveExp3AtmosOptIn('?c02=1&expansion3=1&exp3Atmos=1'), true);
  assert.equal(resolveExp3AtmosOptIn('?c02=1&expansion3=1&showcase=1'), true);
  assert.equal(resolveExp3AtmosOptIn('?c02=1&expansion3=1&showcase=1&exp3Atmos=0'), false);
});

test('DD-11: Shader has monotonic smoothstep edges, composes cache keys & binds receiver, and unpatches cleanly', () => {
  const mat = new THREE.MeshStandardMaterial({ color: 0x885544 });
  const callLog = [];
  const origCompile = function (shader, renderer) {
    callLog.push({ self: this, renderer, tag: 'base' });
    shader.vertexShader += '\n// base-vert';
    shader.fragmentShader += '\n// base-frag';
  };
  const origKey = () => 'base-mat-v1';
  mat.onBeforeCompile = origCompile;
  mat.customProgramCacheKey = origKey;

  const uniforms = createExpansion3VisualUniforms(THREE);
  patchExpansion3Material(mat, 'masonry', uniforms, { corridorFade: true });
  const keyAfterPatch = mat.customProgramCacheKey();
  assert.ok(keyAfterPatch.includes('base-mat-v1|exp3-masonry-corridor-v2'), `Unexpected cache key: ${keyAfterPatch}`);

  const mockShader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <worldpos_vertex>\n',
    fragmentShader: '#include <common>\n#include <color_fragment>\n#include <fog_fragment>\n'
  };
  const mockRenderer = { isMock: true };
  mat.onBeforeCompile.call(mat, mockShader, mockRenderer);

  assert.equal(callLog.length, 1);
  assert.equal(callLog[0].self, mat, 'Original compile callback must preserve material `this` receiver');
  assert.equal(callLog[0].renderer, mockRenderer, 'Original compile callback must receive renderer arg');
  assert.ok(!mockShader.fragmentShader.includes('smoothstep(34.0, 18.0'), 'Must NOT contain reversed GLSL smoothstep edges');
  assert.ok(mockShader.fragmentShader.includes('1.0 - smoothstep(18.0, 34.0'), 'Expected valid monotonic eastReveal smoothstep');
  assert.ok(mockShader.uniforms.uExp3CorridorForward, 'Expected quaternion-derived forward uniform');
  assert.ok(mockShader.uniforms.uExp3CorridorProj, 'Expected FOV/aspect projection uniform');

  // Unpatch restores exact original compile hook & cache key
  const restored = unpatchExpansion3Materials(uniforms);
  assert.equal(restored, 1);
  assert.equal(mat.onBeforeCompile, origCompile);
  assert.equal(mat.customProgramCacheKey(), 'base-mat-v1');
});

test('DD-11/DD-13: Adapter composes crater shader keys, exposes PERF01 warmup inputs without local prewarm, and sweeps camera continuously', () => {
  const scene = new THREE.Scene();
  const staticGroup = new THREE.Group();
  scene.add(staticGroup);

  const adapter = createExpansion3GameAdapter({
    THREE,
    scene,
    staticGroup,
    neighborhood: { buildings: [], longRange: { root: new THREE.Group(), tiers: [] } },
    dataset: { ...ds, buildings: ds.buildings.slice(0, 20), roads: [], railways: [], openSpaces: [] },
    park13Data: null,
    patchCraterDiscardShader
  });

  // Verify default opt-in is false without ?exp3Atmos=1
  assert.equal(adapter.stats().atmosEnabled, false);
  adapter.setAtmosEnabled(true);
  assert.equal(adapter.stats().atmosEnabled, true);

  // Verify crater + expansion3 cache key composition on ground terrain mesh inside expanded-urban-terrain-base
  let groundKey = '';
  const terrainGroup = adapter.root.getObjectByName('expanded-urban-terrain-base');
  terrainGroup?.traverse((obj) => {
    if (obj.isMesh && obj.material?.customProgramCacheKey && !groundKey) {
      groundKey = obj.material.customProgramCacheKey();
    }
  });
  assert.ok(groundKey.includes('exp3-ground-std-v2') && groundKey.includes('expanded-terrain-crater'),
    `Expected composed cache key for ground + crater, got: ${groundKey}`);

  // Verify adapter-local prewarm is removed and pure PERF01 inputs are exposed cleanly
  assert.equal(adapter.prewarm, undefined, 'Adapter must not run a competing local prewarm routine');
  assert.equal(adapter.stats().prewarmMode, 'perf01-inputs');

  const cam = new THREE.PerspectiveCamera(52, 9 / 16, 1, 1600); // Portrait aspect sweep
  cam.position.set(19, 64, 48);
  cam.lookAt(50, 20, -10);
  cam.updateMatrixWorld(true);

  adapter.updateFrame({ camera: cam, visualPreset: 'mobile', darkness: 0.72, brownout: 0.8 });
  const warmupInputs = adapter.warmupInputs();
  assert.ok(Array.isArray(warmupInputs.objects) && warmupInputs.objects.length > 0, 'Expected PERF01 warmupObjects');
  assert.ok(Array.isArray(warmupInputs.textures), 'Expected PERF01 warmupTextures array');
  assert.ok(Array.isArray(warmupInputs.readiness) && warmupInputs.readiness.length === 1, 'Expected PERF01 readiness promise');
  for (const obj of warmupInputs.objects) {
    assert.ok(obj.material && obj.geometry, 'Every warmup object must carry material + geometry for PERF01 probes');
  }

  // Reversible visibility disables warmup contribution
  adapter.setVisible(false);
  assert.equal(adapter.warmupObjects().length, 0);
  assert.equal(adapter.warmupTextures().length, 0);
  adapter.setVisible(true);
  assert.ok(adapter.warmupObjects().length > 0);

  // Continuous sweep altitude 54 -> 92 & Z 18 -> 34
  let prevClimb = -1;
  for (const y of [54, 65, 76, 86, 92, 110]) {
    cam.position.set(0, y, 45);
    cam.lookAt(0, 18, -10);
    cam.updateMatrixWorld(true);
    adapter.updateFrame({ camera: cam, visualPreset: 'balanced', darkness: 0.3 });
    const c = adapter.stats().corridorClimbReveal;
    assert.ok(c >= prevClimb, `climbReveal regressed at y=${y}: ${c} < ${prevClimb}`);
    prevClimb = c;
  }

  adapter.dispose();
});

test('DD-12: Default-off gating, live rim shader uniform toggle, tier downgrade cleanup, reset, dedup, and dispose unpatch', () => {
  const scene = new THREE.Scene();
  const dr = createDisasterRealism(scene, { quality: 'cinematic' });
  assert.equal(dr.stats().enabled, false, 'createDisasterRealism must default OFF when enabled omitted');
  assert.equal(dr.stats().drawBatches, 0);
  assert.equal(dr.warmupObjects().length, 0, 'Disabled disaster realism must contribute 0 PERF01 warmup objects');

  // Compile patched meteor material while enabled=false -> enable live -> verify uniform updates cleanly
  const moltenMat = new THREE.MeshStandardMaterial({ color: 0xff4400 });
  const baseKey = () => 'meteor-molten-base';
  moltenMat.customProgramCacheKey = baseKey;
  let origCalled = false;
  moltenMat.onBeforeCompile = function (shader) {
    origCalled = this === moltenMat;
    shader.vertexShader += '\n';
    shader.fragmentShader += '\n';
  };

  dr.attachMeteorRimGlow(moltenMat, 0xff6a14, 1.25);
  assert.ok(moltenMat.customProgramCacheKey().includes('meteor-molten-base|dr-rim-v2'));

  const shader = {
    uniforms: {},
    vertexShader: '#include <begin_vertex>\n',
    fragmentShader: '#include <emissivemap_fragment>\n'
  };
  moltenMat.onBeforeCompile.call(moltenMat, shader, {});
  assert.equal(origCalled, true, 'rim glow compiler must bind original material receiver');
  assert.equal(shader.uniforms.uDrEnabled.value, 0.0, 'rim uniform starts 0 while disabled');

  dr.setEnabled(true);
  assert.equal(shader.uniforms.uDrEnabled.value, 1.25, 'setEnabled(true) must update live compiled uDrEnabled uniform');
  assert.equal(dr.warmupObjects().length, 5, 'Enabled disaster realism exposes 5 instanced batches to PERF01');
  dr.setEnabled(false);
  assert.equal(shader.uniforms.uDrEnabled.value, 0.0, 'setEnabled(false) must zero live compiled uDrEnabled uniform');
  assert.equal(dr.warmupObjects().length, 0, 'Disabling disaster realism zeroes PERF01 warmup objects');
  dr.setEnabled(true);

  // Spawn cinematic bursts exceeding mobile tier cap -> downgrade to mobile -> upgrade back -> zero stale bursts
  for (let k = 0; k < 16; k++) {
    dr.onImpact(k * 5, 14.0, -10, 1.5, { kind: 'blue_plasma', surfaceType: 'roof', surfaceY: 14.0, eventId: `ev-${k}` });
  }
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 1, 1600);
  dr.update(0.05, { camera, darkness: 0.4, buildings: [{ damage: 0.6, x: 0, h: 14, w: 10, d: 10, z: -10 }], schoolDamage: 0.5, wave: 8 });
  assert.ok(dr.stats().ringsAndCraterHalos >= 12);

  dr.setQuality('mobile');
  assert.ok(dr.stats().ringsAndCraterHalos <= 8);
  dr.setQuality('cinematic');
  dr.update(0.05, { camera, darkness: 0.4, buildings: [], schoolDamage: 0.1, wave: 8 });
  assert.ok(dr.stats().ringsAndCraterHalos <= 8, 'Stale downgraded tail slots must NOT reappear after re-upgrade');

  // Event deduplication prevents double/triple blast or impact stacking
  const beforeRings = dr.stats().dedupedEvents;
  dr.onImpact(40, 0.2, 5, 1.2, { kind: 'iron', surfaceType: 'ground', surfaceY: 0.12, eventId: 'dup-1' });
  dr.onImpact(40, 0.2, 5, 1.2, { kind: 'iron', surfaceType: 'ground', surfaceY: 0.12, eventId: 'dup-1' });
  dr.onBlast(40, 0.2, 5, 6.0, false, { kind: 'iron', surfaceType: 'ground', surfaceY: 0.12, eventId: 'dup-1' });
  dr.onBlast(40, 0.2, 5, 6.0, false, { kind: 'iron', surfaceType: 'ground', surfaceY: 0.12, eventId: 'dup-1' });
  assert.equal(dr.stats().dedupedEvents, beforeRings + 2);
  assert.equal(dr.stats().lastSurfaceType, 'ground');

  // Complete reset zeroes clock, disasterLevel, damaged count, and particle counts
  dr.reset();
  const rs = dr.stats();
  assert.equal(rs.clock, 0);
  assert.equal(rs.disasterLevel, 0);
  assert.equal(rs.damagedBuildingsTracked, 0);
  assert.equal(rs.wakes + rs.ringsAndCraterHalos + rs.streaks + rs.plumes + rs.ash, 0);

  // Complete dispose unpatches all materials and restores original cache keys
  dr.dispose();
  assert.equal(dr.stats().disposed, true);
  assert.equal(dr.stats().patchedMaterialsCount, 0);
  assert.equal(moltenMat.customProgramCacheKey(), 'meteor-molten-base');
});
