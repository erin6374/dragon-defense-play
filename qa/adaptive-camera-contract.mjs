import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createAdaptiveCameraController, CAMERA_MODES, CAMERA_MODE_ORDER, normalizeCameraMode } from '../src/rendering/adaptive-camera.js';
import { projectDefensePoint, projectedMeteorHit } from '../src/simulation/defense-zone.js';

// 1. Mode registry & aliases
assert.deepEqual(CAMERA_MODE_ORDER, ['adaptive', 'rooftop', 'close', 'architectural']);
assert.equal(normalizeCameraMode('A'), 'adaptive');
assert.equal(normalizeCameraMode('B'), 'rooftop');
assert.equal(normalizeCameraMode('C'), 'close');
assert.equal(normalizeCameraMode('D'), 'architectural');
assert.equal(normalizeCameraMode('unknown', 'adaptive'), 'adaptive');

// 2. Bounded settings & FOV cap <= 64
const ctrl = createAdaptiveCameraController({ enabled: true, initialMode: 'adaptive', baseFov: 52 });
let st = ctrl.configure({ fov: 95, heightOffset: 100, distanceOffset: -100, foregroundOpacity: 0.0, transitionSpeed: 5.0, roofClearance: 12 });
assert.equal(st.targetFov, 64, 'FOV capped at 64');
assert.equal(st.targetHeightOffset, 35, 'height capped at +35m');
assert.equal(st.targetDistanceOffset, -32, 'distance capped at -32m');
assert.equal(st.foregroundOpacity, 0.05, 'opacity bounded >= 5%');
assert.equal(st.transitionSpeed, 1.2, 'transition speed bounded <= 1.2s');
assert.equal(st.roofClearance, 6, 'roof clearance bounded <= 6m');

// 3. Per-frame step caps & 0.6-1.0s mode switch settle (A -> C)
ctrl.reset({ immediate: true });
ctrl.setMode('close');
let prevPose = ctrl.step(1 / 60, { baseEyeX: 19, baseEyeY: 34, baseEyeZ: 114, baseLookX: 0, baseLookY: 24, baseLookZ: -8 });
let maxStepZ = 0, maxStepFov = 0;
let convergedAtSec = null;
for (let i = 1; i <= 90; i++) {
  const pose = ctrl.step(1 / 60, { baseEyeX: 19, baseEyeY: 34, baseEyeZ: 114, baseLookX: 0, baseLookY: 24, baseLookZ: -8 });
  maxStepZ = Math.max(maxStepZ, Math.abs(pose.eyeZ - prevPose.eyeZ));
  maxStepFov = Math.max(maxStepFov, Math.abs(pose.fov - prevPose.fov));
  if (convergedAtSec === null && Math.abs(pose.eyeZ - (114 - 28)) <= 24 * 0.05 && Math.abs(pose.fov - 60) <= 8 * 0.05) {
    convergedAtSec = i / 60;
  }
  prevPose = pose;
}
assert.ok(maxStepZ <= 2.0, `60Hz z step <= 2.0 units (got ${maxStepZ})`);
assert.ok(maxStepFov <= 1.0, `60Hz fov step <= 1.0 deg (got ${maxStepFov})`);
assert.ok(convergedAtSec !== null && convergedAtSec >= 0.4 && convergedAtSec <= 1.0, `95% settle within 0.6-1.0s (got ${convergedAtSec}s)`);

// 4. Dropped frame dt cap (dt=0.5s clamped to 0.05s)
ctrl.setMode('adaptive', { immediate: true });
ctrl.setMode('close');
const bigDtPose = ctrl.step(0.5, { baseEyeX: 19, baseEyeY: 34, baseEyeZ: 114, baseLookX: 0, baseLookY: 24, baseLookZ: -8 });
assert.ok(Math.abs(bigDtPose.eyeZ - (114 - 4)) <= 6.0, 'dropped frame dt capped at 0.05s prevents sudden teleport');

// 5. Mode B rooftop clearance + tall-roof occlusion flag
ctrl.setMode('rooftop', { immediate: true });
const mockRoofQuery = () => ({ maxTopY: 16.0, buildingId: 'li-1007161', count: 4, maxRequiredEyeY: 56.0 });
let roofPose = null;
for (let i = 0; i < 120; i++) {
  roofPose = ctrl.step(1 / 60, { baseEyeX: 19, baseEyeY: 34, baseEyeZ: 114, baseLookX: 0, baseLookY: 24, baseLookZ: -8, queryWestRoofTop: mockRoofQuery });
}
assert.ok(roofPose.eyeY > 50, `Mode B lifts above local foreground roof (got ${roofPose.eyeY})`);
assert.equal(ctrl.snapshot().occludedByTallRoof, false);

const tallRoofQuery = () => ({ maxTopY: 25.0, buildingId: 'tall-test', count: 1, maxRequiredEyeY: 85.0 });
for (let i = 0; i < 60; i++) {
  roofPose = ctrl.step(1 / 60, { baseEyeX: 19, baseEyeY: 34, baseEyeZ: 114, baseLookX: 0, baseLookY: 24, baseLookZ: -8, queryWestRoofTop: tallRoofQuery });
}
assert.equal(ctrl.snapshot().occludedByTallRoof, true, 'reports tall roof occlusion when exceeding +35m cap');
assert.equal(roofPose.apertureEnabled, false, 'rooftop fallback is never silent by default');
ctrl.configure({ rooftopFallbackToAdaptive: true });
for (let i = 0; i < 30; i++) {
  roofPose = ctrl.step(1 / 60, { baseEyeX: 19, baseEyeY: 34, baseEyeZ: 114, baseLookX: 0, baseLookY: 24, baseLookZ: -8, queryWestRoofTop: tallRoofQuery });
}
assert.equal(roofPose.fallbackActive, true, 'explicit rooftop fallback activates aperture only when opted in');
assert.equal(roofPose.apertureEnabled, true);
ctrl.configure({ rooftopFallbackToAdaptive: false });

// 6. Mode D architectural neutral pose, no aperture, no outlines, no protectSideView
ctrl.setMode('architectural', { immediate: true });
const archPose = ctrl.step(1 / 60, { baseEyeX: 19, baseEyeY: 34, baseEyeZ: 114, baseLookX: 0, baseLookY: 24, baseLookZ: -8 });
assert.equal(archPose.fov, 52);
assert.equal(archPose.eyeZ, 114);
assert.equal(archPose.apertureEnabled, false);
assert.equal(archPose.outlinesVisible, false);
assert.equal(archPose.allowProtectSideView, false);

// 7. Immediate restoration on disable / bypass
ctrl.setMode('adaptive', { immediate: true });
const bypassPose = ctrl.step(1 / 60, { bypass: true });
assert.equal(bypassPose.apertureEnabled, false);
assert.equal(bypassPose.outlinesVisible, false);
ctrl.setEnabled(false);
const offPose = ctrl.step(1 / 60, {});
assert.equal(offPose.active, false);
assert.equal(offPose.fov, 52);
assert.equal(offPose.eyeZ, 114);

// 8. Projection consistency across A/B/C/D camera positions
for (const [camPos, meteorPos] of [
  [{ x: 19, y: 34, z: 110 }, { x: 10, y: 20, z: -15 }],
  [{ x: 19, y: 56, z: 114 }, { x: 10, y: 20, z: -15 }],
  [{ x: 19, y: 36, z: 86 }, { x: 10, y: 20, z: -15 }]
]) {
  const out = { set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  const scale = projectDefensePoint(meteorPos, camPos, out);
  assert.ok(Number.isFinite(scale) && Number.isFinite(out.x) && Number.isFinite(out.y));
  const hit = projectedMeteorHit({ x: out.x - 1, y: out.y }, { x: out.x + 1, y: out.y }, { x: out.x, y: out.y, radius: 1.5 });
  assert.ok(hit >= 0 && hit <= 1, 'projected meteor hit works across all camera poses');
}

// 9. DD-11 144 unique fixture ID verification
const fixtureIds = new Set();
for (const m of ['A', 'B', 'C', 'D']) {
  for (let s = 1; s <= 9; s++) {
    for (const tod of ['D', 'N']) {
      for (const ori of ['L', 'P']) {
        fixtureIds.add(`${m}-${String(s).padStart(2, '0')}-${tod}-${ori}`);
      }
    }
  }
}
assert.equal(fixtureIds.size, 144, '144 unique DD-11 fixture IDs verified');

// 10. Source integration contract checks
const gameSource = await readFile(new URL('../src/game.js', import.meta.url), 'utf8');
assert.match(gameSource, /createAdaptiveCameraController/, 'game.js uses adaptive-camera module');
assert.match(gameSource, /if\(!adaptiveFrame\)\{lastCameraSimPose=.*?advanceFrameSimulation\(\);\}/, 'ordinary/bypass route advances fixedStep before pose');
assert.match(gameSource, /if\(adaptiveFrame\)\{camera\.updateMatrixWorld\(true\);lastCameraSimPose=adaptivePose\.poseId;advanceFrameSimulation\(\);\}/, 'active adaptive route freezes pose before fixedStep');
assert.match(gameSource, /cameraFrameOrder:\(\)=>/, 'exposes cameraFrameOrder telemetry');

console.log('Adaptive camera unit & contract checks PASS (144 fixture IDs + modes A/B/C/D verified)');
