# Evaluation08 — Final-Quality Targeted Development Report

- **Branch:** `work/evaluation08-ag-final-quality`
- **Verified Base:** `2cc133a80cae85fbb6865c39434945b82cf10692` (`work/evaluation08-ag-integration-support`)
- **Preserved Checkpoints (Unmodified):** `ca20eabce4102ec38aeb035c4fdc5bf5585d2ea5`, `2cc133a80cae85fbb6865c39434945b82cf10692`, `933420af89397be8578f63fde2892d70107de7ab`, `f571baf12874b970849fcdc0d7a3a9363504fa1b`, `cd89f855`, canonical & Classic refs.
- **Sibling Scope Boundary:** Did not touch sibling rubble or `building-electrical-shorts.js` utility-noise work.

---

## 1. Colossus, Mega-Fire & Buffer Churn Spike Elimination (Item 1)
- **Root Causes Identified:**
  1. `shoot()` (`src/game.js`) allocated 1 new `Mesh` + 3 `Sprite`s per breath shot during `mega_fire_breath` / `fire_stream`.
  2. `blast()` and `procedural-crater.js` (`512x512` `CanvasTexture` decals, vertex-color bowls, magma fissure shaders) + `barrageFlameMaterial` were compiled/uploaded lazily on first Wave 12–17 crater or Colossus impact.
  3. `fragmentMeteor(m)` emitted two consecutive `emitMeteorShrapnel(...)` bursts on `m.boss` shatter, and `cinematic-effects.js` re-uploaded static particle buffers on sub-epsilon camera quaternion noise.
- **Fixes Applied:**
  - Added reusable `playerShotMeshPool` (`acquirePlayerShotMesh` / `retireProjectile`) + pre-seeded 12-slot `blastMeshPool` with `sharedBlastWarmMaterial`.
  - Added `getWarmupCraterObjects()` (`src/rendering/procedural-crater.js`) and wired crater meshes + `barrageFlameMaterial` + `sharedBlastWarmMaterial` into `perf01` startup warmup.
  - Coalesced Colossus shatter shrapnel into a single capped burst in `fragmentMeteor(m)`.
  - Added quaternion dot-product epsilon (`< 0.9999995`) before re-uploading unchanged billboard pools in `src/rendering/cinematic-effects.js`, and added `array`-missing mock fallback in `src/rendering/instanced-particles.js`.
- **Measured Native RTX 3060 Spike Reduction (`1280x720 Balanced`):**
  - Wave 4 Night/Storm matched benchmark (`night-storm-w4`): **`maxMs = 740.8 ms` (`stalls100 = 1`)** on `2cc133a` -> **`maxMs = 45.1 ms` (`stalls100 = 0`, -93.9%)**.
  - Wave 15 Colossus/Fighters+BG stress (`stress-fighters-bg-w15`): prior `2cc133a` `maxMs = 363.8 ms` -> **`maxMs = 48.1 ms` (-86.8%)** (`p95 = 38.9 ms`, `0` runtime errors).

## 2. School & Parcel Damage-Mask Upload Audit (Item 2)
- **Verification of Prior Work:** Confirmed `createSchoolSourceDamage` (`src/rendering/school-source-damage.js`) and `createParcelDamageMask` (`src/rendering/parcel-damage-mask.js`) already gate `texture.needsUpdate = true` behind `changed > 0` (`unchangedStamps`) and guard clean `reset()` calls.
- **Remaining Redundancies Fixed:**
  - `school-source-damage.js`: `restore(saved)` now performs a byte-wise equality check before uploading the `1,006,848`-byte `Data3DTexture`.
  - `src/game.js` (`carveSchool`): skipped redundant `stampPermanentDamage('front', ...)` redraws & vector allocation when `sourceDamage.stamp(...)` reports no voxel change (after initial strike) while keeping `if(schoolDamagePlanes.front){` intact.
  - `src/rendering/mirrored-neighborhood.js`: coalesced `texture.needsUpdate = true` outside the `for (const cell of animating)` loop to fire at most once per `step(dt)`.

## 3. Nighttime & Storm Readability (Item 3)
- Preserved dark cinematic sky/city levels while increasing selective edge/threat separation:
  - `src/game.js` (`updateNight`): scaled lunar rim light (`moonLight.intensity = darkness * (1.92 + stormSurfaceWetness * 0.38)`), kept dark-preserving `ambience.intensity = 1.32 - darkness * 0.44`, and lifted `threatCoronaMat.opacity` during overcast storms (`0.88 + darkness * 0.07 + stormSurfaceWetness * 0.10`).
  - `src/rendering/cinematic-lighting.js`: raised night grazing `envMapIntensity` on vehicles (`0.96`) and Paulo (`0.96`) while keeping horizontal roofs strictly at `0.0` (zero sky glare).
  - `src/rendering/world-storm.js`: boosted meteor wake lighting (`light * 0.88`) and cloud-cutout wisp rim contrast (`wisp * 0.32`).
- **Matched Evidence:**
  - [night-storm-w4-before-2cc133a.png](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-final-quality/docs/evidence/e08-final-quality/night-storm-w4-before-2cc133a.png) vs [night-storm-w4-after-final-quality.png](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-final-quality/docs/evidence/e08-final-quality/night-storm-w4-after-final-quality.png)
  - [night-w15-colossus-before-2cc133a.png](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-final-quality/docs/evidence/e08-final-quality/night-w15-colossus-before-2cc133a.png) vs [night-w15-colossus-after-final-quality.png](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-final-quality/docs/evidence/e08-final-quality/night-w15-colossus-after-final-quality.png)

## 4. Audio Mix Clipping, Cue Flooding & Helicopter Spatial Sound (Item 4)
- **Changes in `src/audio/sound-engine.js`** (non-overlapping with sibling `building-electrical-shorts.js`):
  - Rebalanced mix buses (`masterGain: 0.88`, `sfxBus: 0.78`, `ambientBus: 0.65`, `percussionBus: 0.88`) and chained a brickwall peak safety limiter (`threshold: -3.5 dB`, `ratio: 18`, `attack: 1 ms`) onto `masterOutput`.
  - Added anti-flooding cooldowns (`electric: 180ms`, `electricSpark/spark: 150ms`, `shock: 160ms`, `satLaser: 150ms`, `satShield/clang: 160ms`, `helicopter: 480ms`, `megaFire: 115ms`, `fire: 80ms`, `steam: 120ms`) and per-category polyphony caps (`MAX_CATEGORY_VOICES: { electric: 3, satellite: 3, helicopter: 2 }`).
  - Enabled horizontal distance attenuation by default whenever `opt.x` is provided (`distScale = 1 / (1 + (dx/72)^2)` clamped `[0.10, 1.0]`), applied cleanly across helicopter, electrical, satellite, and impact cues, plus exposed `getMixStats()` on `window.__DD_AUDIO`.

## 5. Benchmark Recording Completeness, A/V Alignment & Evidence Retention (Item 5)
- `src/core/capture-lab.js` & `src/game.js` (`__DD_BENCHMARK.videoStart / videoStop`):
  - Pings `requestFrame()` and `recorder.requestData()` + renders one explicit trailing WebGL frame prior to stopping, eliminating final-frame truncation.
  - Attaches active `soundEngine.recordOutput()` audio track cleanly when `AudioContext.state === 'running'` (`video/webm;codecs=vp8,opus`, `audioVideoDeltaMs: 0`) without deadlocking muted/suspended headless runs.
  - Retains full metadata in bounded evidence history (`captureLab.retainEvidence` / `window.__DD_CAPTURE.evidence()`).
- **Verified RTX 3060 Recording Telemetry (`final-quality-verification.json`):**
  - `ok: true`, `mime: "video/webm;codecs=vp8,opus"`, `bytes: 132,653`, `durationMs: 1965.3`, `renderedFrames: 85`, `finalFrameFlushed: true`, `audioAttached: true`, `audioVideoDeltaMs: 0`, `evCount: 1`, `limiterEnabled: true`, `recErrors: []`.

## 6. Full 17-Wave Native RTX 3060 Acceptance & Stress Summary (`e08-final-quality-acceptance-report.json`)
Zero `pageerror`s and zero console errors across all 12 scenarios (`1280x720 Balanced`, `ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)`):

| Scenario | FPS | p50 (ms) | p95 (ms) | Max (ms) | Draws |
|---|---:|---:|---:|---:|---:|
| `e08-ch1-storm` | 48.54 | 20.0 | 25.8 | 27.9 | 1,306 |
| `e08-ch2-police-drones` | 47.57 | 20.8 | 28.8 | 40.1 | 1,403 |
| `e08-ch3-rescue-convoy` | 35.62 | 26.3 | 39.3 | 138.1 | 1,510 |
| `e08-ch4-military-armor` | 38.62 | 25.5 | 30.9 | 51.0 | 1,359 |
| `e08-ch5-gunships-orbital` | 30.54 | 31.4 | 43.8 | 54.1 | 1,801 |
| `stress-4-transports-w12` | 37.12 | 26.2 | 33.5 | 49.0 | 1,556 |
| `stress-ground-military-w13` | 36.63 | 26.5 | 37.8 | 43.2 | 1,508 |
| `stress-gunships-w16` | 28.39 | 33.3 | 50.3 | 56.0 | 1,789 |
| `stress-fighters-bg-w15` | 31.70 | 31.9 | 38.9 | 48.1 | 1,782 |
| `stress-orbital-w17` | 59.68 | 16.7 | 18.5 | 28.6 | 713 |
| `W17 Finale recOFF` | 31.50 | 31.6 | 38.6 | 42.2 | 1,881 |
| `W17 Finale recON` | 31.10 | 31.8 | 38.3 | 66.9 | 1,939 |

## 7. Item 7 — DD03 Consolidated E08 Candidate Status
- Issue `#8` (`#7776393626`) and remote branch refs show DD03 has not yet published its consolidated Evaluation08 candidate branch. The portable runner `node qa/e08-native-acceptance.mjs <dd03-candidate> docs/evidence/e08-dd03-candidate dd03-combined` remains ready for immediate execution upon publication.
