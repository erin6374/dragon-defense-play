# Evaluation08 — Antigravity Aircraft, Military & Orbital Development Delivery

- **Assignment:** `E08-NARRATIVE-17` (Director Registry `844713a8b575c435f8637a5330279a3786394b20`)
- **Isolated Branch:** `work/evaluation08-ag-aircraft-campaign`
- **Verified Consolidated Base:** `cd89f855f09295c18dd9bebc5a4387dc28ecebf9`
- **No Canonical Writes / Claims Preserved:** Preserves DD03 claim `#7370358579`, DD04 claim `#7470560751`, prior `cd89f855` playtest package, Classic rollback, and `work/evaluation07-*` branches.

## Delivered Batches (Commit Chain on `work/evaluation08-ag-aircraft-campaign`)

1. **Batch A — Rescue Helicopter Realism, Street Wash & W9–12 Progression (`ebdd063f4bfa`)**
   - **`src/rendering/realistic-vehicles.js`**: Model-specific nav/anti-collision mounts (`userData.lightingMounts`):
     - *Single-rotor (`buildHelicopter`)*: Dorsal tailfin red beacon `[-5.65, 1.63, 0]`, belly red strobe `[-1.65, -0.46, 0]`, tailboom white strobe `[-2.35, 0.50, 0]`, horizontal stabilizer red/green navs `[-4.85, 0.32, ±1.04]`, aft white tail nav `[-5.96, 1.08, 0]`.
     - *Tandem Chinook (`buildChinookHelicopter`)*: Forward dorsal beacon `[2.85, 2.54, 0]` & aft pylon beacon `[-3.45, 3.98, 0]` clear of rotor hubs (`(3.8, 3.2)` / `(-4.2, 4.1)`), ventral strobe `[0.35, 0.34, 0]`, nose landing light `[5.38, 1.02, 0]`, sponson wingtip red/green navs `[1.45, 0.96, ±1.52]`.
     - Boosted `STREET_WASH_FRAG` day/night asphalt/curb wash (`mix(1.18, 0.94, uNight)`).
   - **`src/simulation/evacuation-chapter.js` & `src/rendering/showcase-urban-halos.js` & `src/game.js`**: Yaw-rotated beacon/nav additive halos (`pushHalo`), bounded facade/curb rescue light pool (`syncRescueLightPool` intensity `6.4 + 13.2*darkness`, distance `64`), phase-distinct landing/loading/takeoff cues.
   - **`src/simulation/rescue-fleet.js`**: Added `E08_RESCUE_CONFIG` (`W9–12: 1, 2, 3, 4` required transports with `requiredGate: true`; optional W10–16 support cleanly non-gating) + `rescueFleetPlanE08(wave, difficulty)` while preserving E07 defaults.

2. **Batch B — Police Helicopters & Small Police Drones (`c7eee9acaad4`)**
   - **`src/simulation/police-drones.js`**: Tactical quadcopter police drones (`buildPoliceDrone`, `createPoliceDrones`, `POLICE_DRONE_CONFIG`) escalating across Waves 5–8 (`maxCount: 1, 2, 3, 4`), stable hovering/patrol/side-of-target pursuit, active shot & close-dragon evasion, W9+ disengagement climb-out, telegraphed shock pulses, occasional meteor interception (`onMeteorIntercept`), and gas/breath/wind crash physics.
   - **`src/game.js`**: Refined police/ICE helicopter evasive dodge, W5–10 occasional meteor interception, and W11+ departure; wired `policeDrones` into update, gas, wind, breath/shots, reset, and QA telemetry.

3. **Batch C — Ground Military Tanks & Mobile Rocket Launcher Arrays (`c34ba5c8994b`, balanced in `2dfadd6ddf06`)**
   - **`src/simulation/military-occupation.js`**: Upgraded M1 tank geometry (ERA armor, radar dish on advanced tank, muzzle flash) + new 8×8 **12-tube Mobile SAM Rocket Array (`rocket_array`)** (`presentRocketArray`, slewing turret & elevating launcher pod), shared `selectMilitaryTarget(v, meteors)` dual-target selection prioritizing airborne meteors (`y <= 150, dist < 125`), DD04-compatible `onMeteorContact` callback alongside `onMeteorHit`, and varied burning hulks (`wrecks`), tumbling debris, smoke trails, and street ignition on destruction.

4. **Batch D — Military Helicopter Gunships (`a85334649d9c`)**
   - **`src/rendering/realistic-vehicles.js` & `src/simulation/gunships.js`**: Tandem-seat twin-turbine attack gunship (`buildGunshipHelicopter`, `createGunships`, `GUNSHIP_WAVE_CONFIG`) across Waves 15–17 (`1, 2, 3` gunships) with spinning main/tail rotors + blur disc, wingtip navs/beacons, chin turret rockets intercepting meteors & attacking Paulo, gas turbine incapacitation, fire-breath/wind disruption, and `helicopter-crash.js` emergency descent & crash wreckage.

5. **Batches E & F — Fighter Circuits, Instanced Background Battle & Orbital Confrontation (`21be9c6d99f4`)**
   - **`src/simulation/final-squadron.js`**: Fixed YXZ Euler pitch/rotation order and tangent-space echelon wingman offset across full Broad Street circuits (`-255..+255`), added wingtip navs & dorsal strobe, and wired dual-target meteor interception (`meteors`, `onMeteorIntercept`).
   - **`src/rendering/background-battle.js`**: Strictly non-authoritative citywide background battle (`InstancedMesh` pools capped at `<= 9` draw calls: distant fighters, gunships, tanks, meteors, tracers, fireballs, smoke plumes, debris, street fires) with mid-air shootdowns and distant vehicle meteor strikes.
   - **`src/rendering/orbital-theater.js`**: Added commercial-spaceflight-inspired **Reusable Star-Lifter Boosters (`STAR-LIFTER-1/2`)** and **Orbital Spacecraft Gunships (`ORBITAL-GUNSHIP-1/2`)** active alongside the existing 12 satellites (`hitOrbitalCraft`, `applyGasToOrbital`, `stats()`) during orbital finale (`wave >= 15`), preserving DD03's satellite/shield/ascent interfaces.

## Asset & License Statement
All geometry, shaders, and materials added in `src/rendering/realistic-vehicles.js`, `src/simulation/police-drones.js`, `src/simulation/gunships.js`, `src/rendering/background-battle.js`, and `src/rendering/orbital-theater.js` are **100% procedurally constructed using existing in-repo Three.js primitives**. No third-party external models, textures, or paid assets were introduced.

## Verification & Native Benchmarks

### Node Unit Tests (`node --import ./tests/three-vendor-hook.mjs`)
- `tests/e08-rescue-lighting.test.mjs`: **38/38 passed**
- `tests/e08-police-drones.test.mjs`: **18/18 passed**
- `tests/e08-military-rockets.test.mjs`: **8/8 passed**
- `tests/e08-gunships.test.mjs`: **14/14 passed**
- `tests/e08-squadron-orbital.test.mjs`: **15/15 passed**
- `tests/rescue-fleet.test.mjs`: **127/127 passed**

### Browser QA Gates (Chromium 1255 SwiftShader against packaged `2dfadd6ddf06`)
- `qa/integration-scene-profile.mjs`: **PASS** (`intact: 876 calls`, `damage: 1136 calls`, `south-end: 309 calls`)
- `qa/dd03-rescue-fleet.mjs`: **PASS** across all waves (`wave 3 peak 1`, `wave 7 peak 2`, `wave 9 peak 3`, `wave 12 peak 4`, `wave 13 peak 6`)

### Matched Native RTX 3060 D3D11 Benchmarks (`1280x720`, Wave 12 Night Balanced, Edge Headless D3D11)
| Build | Mode | FPS | p50 Frame (ms) | p95 Frame (ms) | max Frame (ms) | p50 Draw Calls | Console/Page Errors |
|---|---|---:|---:|---:|---:|---:|---:|
| Baseline `cd89f855` | `recOFF` | 31.90 | 29.8 | 36.4 | 213.2 | 1981 | 0 |
| Baseline `cd89f855` | `recON` | 27.28 | 29.1 | 35.6 | 1337.0 | 2025 | 0 |
| E08 HEAD `2dfadd6d` (solo) | `recOFF` | 31.95 | 29.6 | 36.5 | 206.3 | 2044 | 0 |
| E08 HEAD `2dfadd6d` (solo) | `recON` | 34.88 | 28.2 | 33.6 | 45.5 | 2019 | 0 |

### Packaged Windows Build
- Archive: `Dragon-Defense-5.5.0-integration.13-2dfadd6ddf06.zip` (`41,721,900` bytes, `540` files, `sha256: f72564f5b111ea13db827a8d1d6c6eeea5292628e3257b4a7878e4fe738fc8a0`)
- Verified via `tools/package-integration-preview.py` + `PLAY-DRAGON-DEFENSE.cmd --verify-only`.

## Evidence Index (`docs/evidence/e08/`)
- Screenshots: `e08-rescue-day-w9-f075.png`, `e08-rescue-tanks-night-w12-f045.png`, `e08-police-drones-w7-f024.png`, `e08-final-gunship-action-w15.png`, `e08-final-orbital-ceiling-w15.png`
- Recordings (VP9 WebM, 24fps): `e08-rescue-day-w9.webm`, `e08-rescue-tanks-night-w12.webm`, `e08-police-drones-w7.webm`, `e08-gunships-fighters-bg-w15.webm`, `e08-orbital-w15.webm`
- Reports: `base-cd89f855-w12-report.json`, `e08-2dfadd6d-w12-solo-report.json`, `e08-visual-summary.json`, `e08-qa-rescue-fleet-report.json`, `e08-package-report.json`
