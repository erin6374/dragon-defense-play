import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';

test('Item 2: school-source-damage skips redundant restore uploads and preserves byte-identical stamp gating', async () => {
  const { createSchoolSourceDamage } = await import('../src/rendering/school-source-damage.js');
  const dmg = createSchoolSourceDamage();
  dmg.stamp(0, 5, -2, 3.0);
  const firstUpdates = dmg.stats().textureUpdates;
  assert.equal(dmg.stamp(0, 5, -2, 3.0), false);
  assert.equal(dmg.stats().textureUpdates, firstUpdates);
  assert.ok(dmg.stats().unchangedStamps >= 1);

  const saved = dmg.save();
  dmg.restore(saved);
  assert.equal(dmg.stats().textureUpdates, firstUpdates, 'restore() with unchanged pixels must skip upload');

  dmg.reset();
  assert.equal(dmg.stats().textureUpdates, firstUpdates + 1);
  dmg.reset();
  assert.equal(dmg.stats().textureUpdates, firstUpdates + 1, 'reset() when already clean must skip upload');
});

test('Item 2: mirrored-neighborhood coalesces DataTexture upload once per step()', async () => {
  const { createMirroredNeighborhood } = await import('../src/rendering/mirrored-neighborhood.js');
  const mn = createMirroredNeighborhood(THREE);
  const patchMat = {
    onBeforeCompile: () => {},
    customProgramCacheKey: () => 'base'
  };
  mn.patch(patchMat);
  const shader = {
    uniforms: {},
    vertexShader: '#include <project_vertex>',
    fragmentShader: '#include <color_fragment>'
  };
  patchMat.onBeforeCompile(shader);
  const tex = shader.uniforms.ddNeighborhood.value;
  const beforeResetVersion = tex.version;
  for (let i = 0; i < 4; i++) mn.register(-500 + i * 60, -120, 20);
  for (let i = 0; i < 4; i++) {
    const cell = mn.reserve(0.9, -500 + i * 60);
    if (cell) mn.land(cell);
  }
  const beforeStepVersion = tex.version;
  mn.step(0.25);
  assert.equal(tex.version, beforeStepVersion + 1, 'step() must set texture.needsUpdate at most once across animating cells');
  assert.ok(beforeStepVersion >= beforeResetVersion);
});

test('Item 1: procedural-crater getWarmupCraterObjects prebuilds scorch decals and shader variants', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement() {
      const grad = { addColorStop() {} };
      const ctx = {
        clearRect() {}, createRadialGradient: () => grad, beginPath() {}, arc() {}, fill() {},
        moveTo() {}, lineTo() {}, stroke() {}, fillStyle: '', strokeStyle: '', lineWidth: 1, globalCompositeOperation: 'source-over'
      };
      return { width: 0, height: 0, getContext: () => ctx };
    }
  };
  try {
    const { getWarmupCraterObjects } = await import('../src/rendering/procedural-crater.js');
    const objs = getWarmupCraterObjects();
    assert.ok(objs.length >= 6);
    assert.ok(objs.every(o => o.isMesh && o.geometry && o.material));
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Item 1: cinematic-effects skips buffer re-uploads on sub-epsilon camera jitter', async () => {
  const { createCinematicEffects } = await import('../src/rendering/cinematic-effects.js');
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 1, 1000);
  const bank = {
    images: { flame: new THREE.Texture(), smoke: new THREE.Texture() },
    ring: new THREE.PlaneGeometry(1, 1),
    glow: new THREE.MeshBasicMaterial()
  };
  const fx = createCinematicEffects(THREE, scene, cam, bank);
  fx.begin(0.016);
  fx.fire(new THREE.Vector3(0, 4, 0), 0.2, 2.0, 0, 'structure', 0);
  fx.flush(cam);
  const flameMesh = scene.children.find(c => c.isInstancedMesh && c.count > 0);
  assert.ok(flameMesh);
  const initialVersion = flameMesh.instanceMatrix.version;
  cam.quaternion.x += 1e-7;
  cam.quaternion.normalize();
  fx.flush(cam);
  assert.equal(flameMesh.instanceMatrix.version, initialVersion, 'tiny quaternion noise must not re-upload static pool');
});

test('Item 4: sound-engine enforces anti-flooding cooldowns, spatial helicopter rolloff, and safety limiter headroom', async () => {
  const src = fs.readFileSync(new URL('../src/audio/sound-engine.js', import.meta.url), 'utf8');
  for (const key of ['electric:', 'electricSpark:', 'satLaser:', 'satShield:', 'helicopter:', 'megaFire:']) {
    assert.ok(src.includes(key), `Missing cooldown entry for ${key}`);
  }
  assert.match(src, /ratio\.setValueAtTime\(18/);
  assert.match(src, /MAX_CATEGORY_VOICES/);

  const prevWindow = globalThis.window;
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {}
  };
  try {
    const { createSoundEngine } = await import('../src/audio/sound-engine.js');
    const engine = createSoundEngine();
    assert.equal(typeof engine.getMixStats, 'function');
    const stats = engine.getMixStats();
    assert.equal(stats.maxActiveVoices, 36);
    assert.ok(stats.cooldowns.electric >= 150);
    assert.ok(stats.cooldowns.satLaser >= 140);
    assert.ok(stats.cooldowns.helicopter >= 400);
  } finally {
    globalThis.window = prevWindow;
  }
});

test('Item 3: world-storm and cinematic-lighting preserve dark atmosphere while lifting rim/wake legibility', async () => {
  const stormSrc = fs.readFileSync(new URL('../src/rendering/world-storm.js', import.meta.url), 'utf8');
  const lightSrc = fs.readFileSync(new URL('../src/rendering/cinematic-lighting.js', import.meta.url), 'utf8');
  assert.match(stormSrc, /light\s*\*\s*\.88/);
  assert.match(lightSrc, /m\.envMapIntensity\s*=\s*0\.96/);
  assert.match(lightSrc, /if\s*\(isRoof\)[\s\S]*?m\.envMapIntensity\s*=\s*0\.0/);
});

test('Item 5: capture-lab retains evidence records cleanly and game exposes pooled mega-fire + audio-video flush', () => {
  const capSrc = fs.readFileSync(new URL('../src/core/capture-lab.js', import.meta.url), 'utf8');
  const gameSrc = fs.readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  assert.match(capSrc, /requestFrame/);
  assert.match(capSrc, /retainEvidence/);
  assert.match(gameSrc, /acquirePlayerShotMesh/);
  assert.match(gameSrc, /getWarmupCraterObjects/);
  assert.match(gameSrc, /finalFrameFlushed:\s*true/);
  assert.match(gameSrc, /audioAttached:\s*Boolean\(current\.audioRecorder\)/);
});
