# Evaluation08 — Compatibility, Visual Polish, Gameplay Interception & Stress Audit

- **Workstream Branch:** `work/evaluation08-ag-integration-support` (branched cleanly from frozen `933420af89397be8578f63fde2892d70107de7ab`)
- **Preserved Frozen Delivery Refs (Unmodified):**
  - Aircraft/Military/Orbital: `933420af89397be8578f63fde2892d70107de7ab` (`work/evaluation08-ag-aircraft-campaign`) — Receipt `#7762697167`
  - Performance Optimization: `f571baf12874b970849fcdc0d7a3a9363504fa1b` (`work/evaluation07-ag-perf`) — Receipt `#7761934720`
- **Canonical Integration Owner:** DD03 remains sole integration authority; no canonical branches touched.

---

## 1. Compatibility Audit: E08 (`933420af`) vs Perf (`f571baf1`)

All changes across `cd89f855..f571baf1` (12 files) and `cd89f855..933420af` (11 runtime/test files) intersect on **3 overlapping files**, leaving **9 perf-only** and **8 runtime E08-only** modules cleanly disjoint.

### File Matrix
| Scope | Paths | Interaction Status |
|---|---|---|
| **Overlapping (3 files)** | `src/game.js`, `src/rendering/realistic-vehicles.js`, `src/simulation/military-occupation.js` | Harmonized in `ca20eab` (see functional dependency notes below) |
| **Perf-Only (9 files)** | `src/rendering/rigid-batch.js`, `cinematic-effects.js`, `debris-render-batch.js`, `disaster-realism-exp.js`, `instanced-particles.js`, `power-grid.js`, `procedural-crater.js`, `vehicle-batch.js`, `src/simulation/chapter-staging.js` | Imported cleanly into `work/evaluation08-ag-integration-support` with zero conflict |
| **E08-Only (8 runtime + 5 test files)** | `src/rendering/background-battle.js`, `orbital-theater.js`, `showcase-urban-halos.js`, `src/simulation/evacuation-chapter.js`, `final-squadron.js`, `gunships.js`, `police-drones.js`, `rescue-fleet.js`, `tests/e08-*.test.mjs` | Extended cleanly (`tests/e08-compatibility-and-attribution.test.mjs` verifies cross-layer invariants) |

### Functional Dependencies & Harmonized Fixes
1. **`batchRigidOpaqueVehicle` (`rigid-batch.js`) vs Aircraft & Military Dynamic Meshes:**
   - *Risk if merged naively:* `batchRigidOpaqueVehicle` merges direct opaque `Mesh` children into a single vertex-colored `MeshStandardMaterial` batch and detaches original child meshes. Unlit `MeshBasicMaterial` nav/strobe/landing lights on helicopters/gunships (`navPort`, `navStarboard`, `navAftWhite`, `bellyStrobe`, `landingLight`, `noseSensor`), spinning radar dishes (`radarDish`), `muzzleFlash`, SAM warhead tips (`samTips`), and gas-tintable `hull` meshes would either lose emissive colors, freeze rotation, or stop accepting material swaps!
   - *Fix in `ca20eab`:*
     - Excluded all nav/strobe/landing/sensor meshes across `buildHelicopter`, `buildChinookHelicopter`, and `buildGunshipHelicopter`, while still batching hulls/rotors/tails (`batched-gunship-hull`, `batched-gunship-rotor`, `batched-gunship-tail`).
     - In `military-occupation.js`, kept `hull` in `exclude` (so gas green tint & half-HP scorch swaps continue working), excluded spinning `radarDish` & `beacon`/`searchlight` on `turret`, and excluded `muzzleFlash` + `samTips` on `cannonGroup`, while batching all wheels/armor/tubes.
2. **`createRescueStreetWash` (`realistic-vehicles.js`) Shader Optimization vs Day/Night Wash:**
   - *Harmony:* Kept Perf's `CircleGeometry(1, 32)` scaled `(23, 16, 1)`, `FrontSide`, and algebraic `cos2t`/`sin2t` double-angle trig (eliminating per-pixel `atan` + `pow`), while retaining E08's brighter day/night `dayBoost = mix(1.24, 0.98, uNight)` and wider curb/facade apron splash bands (`curbBand * 0.92`).
3. **`landHelicopter(h)` (`game.js`):** Retained Perf's null-safe guard `if (h.rotor.children[1]) ... if (h.rotor.children[2]) ...`.
4. **Lighting & Effects Budgets (`game.js`):** Harmonized `cityLighting` sliding 2-lamp + 1 spill `PointLight` window, `trafficPoleGroup` static batching, `debrisRenderBatch` `isMotionProfileRun` option, `flashAt` altitude/corridor culling (`y > 95 || |x - camX| > 105`), and bounded `syncRescueLightPool` facade/curb reuse.

---

## 2. Visual Audit & Improvements (Items 3 & 4)

### Rescue Beacon Placement & Red Facade/Ground Illumination (Item 3)
- **Findings from `933420af` renders (`e08-rescue-day-w9-f075.png`, `e08-rescue-tanks-night-w12-f045.png`):**
  - Single point light at `z ~ 14.6` left 2nd–4th story North Broad masonry dark behind the bright ground LZ wash, and single-frame alternating blink toggles caused occasional frames with zero visible halo over the helicopter fin/pylon.
- **Fixes Applied in `ca20eab`:**
  - `syncRescueLightPool` (`src/game.js`) now allocates up to 2 spare pooled `PointLight`s for nearby `approach`/`loading`/`ready` aircraft: one low curb/street light (`y = 3.6..6.4`, `decay = 0.95`, `distance = 68`) plus one elevated **facade/rooftop splash light** hugged toward North Broad masonry (`z = 4.8`, `y = 9.2..13.5`, `decay = 0.85`, `distance = 74`) so storefronts and upper brick cornices glow crimson without adding new shader lights.
  - `showcase-urban-halos.js` switches rescue beacons to continuous dual-phase alternating intensity (never zeroed between frames) and adds crisp halo coverage for police drones, gunship beacons/wingtips, and fighter wingtips.

### Vehicle, Aircraft, Drone & Spacecraft Audit (Item 4)
| Unit | Issue Found in `933420af` Audit | Fix Implemented in `ca20eab` |
|---|---|---|
| **Police Drone** (`police-drones.js`) | `1.32m` span (~15px wide from normal camera) read as dark speck at night | Scaled tactical frame to `2.22m` span, high-contrast white/cyan cowling & skids, yaw-tracking toward Paulo, plus top strobe & shock-charge halos |
| **Gunship** (`gunships.js`) | Chin chain-gun turret stayed at static `(0,0)` angle; dark matte hull blended at night | Actively slews `model.turret.rotation.z` toward target meteor/dragon; added bright amber canopy HUD glow + wingtip/fin halos + rotor/hull/tail rigid batching |
| **Tank & SAM Array** (`military-occupation.js`) | `fire()` spawned projectiles from hull origin `(0, +2.6, 0)` instead of elevated muzzle tip | `fire()` now reads `v.muzzleFlash.getWorldPosition(origin)` so rounds launch from actual barrel/pod muzzle |
| **Fighter Jets** (`final-squadron.js`) | Afterburner smoke offset wasn't rotated by jet quaternion during climbs/banks | Rotated `(-3.85, 0, ±0.38)` exhaust offset via `f.g.quaternion` so trails align cleanly behind nozzles |
| **Background Battle** (`background-battle.js`) | `BoxGeometry` fighters & gunships read as floating dark bricks against skyline | Built merged multi-part silhouettes (`mergePartBoxes`: delta wings/fin, gunship rotors/tailboom, tank turret/barrel) in same single `InstancedMesh` draw call per class |
| **Orbital Rocket / Craft** (`orbital-theater.js`) | Pale orange Star-Lifter exhaust blended into molten orange Titan rim | Switched rocket plume to crisp methalox electric blue (`0x6ce2ff`) + inner white Mach core (`0xffffff`), oriented conical plasma projectiles (`ConeGeometry`), and wired `applyBreathToOrbital` |

---

## 3. Meteor Interception Interface & Attribution Audit (Item 5)

- **Found Bug in `933420af`:** `removeMilitaryInterceptedMeteor` immediately spliced any hit meteor (`hp = 0; remove(...)`), and `finalSquadron` / `policeDrones` / `helicopters` did not filter `meteor.boss === true` — meaning an AI fighter/gunship hit in Wave 15+ could vaporize a 120 HP Colossus Boss meteor! Additionally `sessionStats.militaryInterceptions` lacked per-faction breakdown for DD04 diagnostics.
- **Unified Interface (`handleMilitaryMeteorContact` + `removeMilitaryInterceptedMeteor` in `src/game.js`):**
  - Strictly skips `m.isPowerup`.
  - Guards `m.boss`: AI interceptors deal bounded chip damage (`-12 HP`, clamping `>= 1`) instead of bypassing boss victory authority.
  - Forwards `meteor.onContact?.({ projectile, point, velocity, isRocket, source })` whenever DD04 attaches a contact/fracture hook.
  - Attributes kills cleanly to `sessionStats.militaryInterceptions` and `sessionStats.militaryInterceptionsBySource` (`tank`, `rocket_array`, `police_heli`, `police_drone`, `gunship`, `fighter`, `other`) without ever granting player streak, score, or school shield.
  - Background battle (`background-battle.js`) remains 100% isolated from foreground `meteors` / `damage()` arrays.

---

## 4. Chapters 1–5 Acceptance, Stress Suite & DD03 Candidate Runner (Items 6–10)

- **Scenario Corpus:** [qa/scenarios/e08-17wave-scenarios.json](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-integration-support/qa/scenarios/e08-17wave-scenarios.json)
  - Supported by [qa/fc-scenario-library.mjs](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-integration-support/qa/fc-scenario-library.mjs) (`maxWave: 17` opt-in while keeping 1..15 default validation).
- **Executable RTX 3060 D3D11 Suite:** [qa/e08-native-acceptance.mjs](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-integration-support/qa/e08-native-acceptance.mjs)
  - Runs all 5 E08 chapters (`W1..W17`), 6 focused stress loads (4 transports, combined armor, gunships, fighters+BG, orbital combat, full Wave 17 `recOFF`/`recON`), and can be pointed directly at DD03's combined candidate once published:
    ```bash
    node qa/e08-native-acceptance.mjs <dd03-candidate-dir-or-url> docs/evidence/e08-dd03-candidate dd03-combined
    ```

### Matched Before/After Rescue Facade & Ground Lighting Comparison (Item 3)
Captured on native `ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)` at `1280x720 Balanced`:
- **Wave 12 Night Rescue:**
  - Before (`933420af`): [rescue-w12-night-before-933420af.png](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-integration-support/docs/evidence/e08-acceptance/rescue-w12-night-before-933420af.png) — `2,056` draws, `activeRescues: 2`; lower street LZ lit, upper North Broad brick stories dark.
  - After (`ca20eab`): [rescue-w12-night-after-ca20eab.png](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-integration-support/docs/evidence/e08-acceptance/rescue-w12-night-after-ca20eab.png) — **`1,509` draws (-26.6%)**, `activeRescues: 4`; crimson street apron wash + full upper brick masonry/storefront red wash active.
- **Wave 9 Day Rescue:**
  - Before (`933420af`): [rescue-w9-day-before-933420af.png](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-integration-support/docs/evidence/e08-acceptance/rescue-w9-day-before-933420af.png) — `1,862` draws, `activeRescues: 0`.
  - After (`ca20eab`): [rescue-w9-day-after-ca20eab.png](file:///H:/Downloads/1.Dragons%20Defence/evaluation08-ag-integration-support/docs/evidence/e08-acceptance/rescue-w9-day-after-ca20eab.png) — **`1,459` draws (-21.6%)**, `activeRescues: 4`; strong daytime curb band & warm crimson masonry splash during loading banner.

### Native RTX 3060 D3D11 Acceptance, Stress & 17-Wave `recOFF`/`recON` Results (`e08-compat-ca20eab-acceptance-report.json`)
Zero runtime `pageerror`s and zero console errors across all 12 scenarios (`1280x720 Balanced`):

| Scenario | Kind / Wave | FPS | p50 (ms) | p95 (ms) | Max (ms) | Draws | Tris |
|---|---|---:|---:|---:|---:|---:|---:|
| `e08-ch1-storm` | Ch 1 (`W1,3,4`) | 58.89 | 16.7 | 16.8 | 72.1 | 1,412 | 2,087,186 |
| `e08-ch2-police-drones` | Ch 2 (`W5..8`) | 59.94 | 16.7 | 16.8 | 20.7 | 1,436 | 2,015,958 |
| `e08-ch3-rescue-convoy` | Ch 3 (`W9..12`) | 59.98 | 16.7 | 16.8 | 17.1 | 1,512 | 2,095,605 |
| `e08-ch4-military-armor` | Ch 4 (`W13,14`) | 60.01 | 16.7 | 16.8 | 16.9 | 1,534 | 2,009,367 |
| `e08-ch5-gunships-orbital` | Ch 5 (`W15..17`) | 59.93 | 16.7 | 16.8 | 17.0 | 1,766 | 2,056,781 |
| `stress-4-transports-w12` | Stress (`W12`) | 59.89 | 16.7 | 16.8 | 17.0 | 1,580 | 2,073,433 |
| `stress-ground-military-w13` | Stress (`W13,14`) | 59.89 | 16.7 | 16.8 | 16.8 | 1,413 | 1,991,511 |
| `stress-gunships-w16` | Stress (`W16`) | 60.06 | 16.7 | 16.8 | 19.1 | 1,897 | 2,073,608 |
| `stress-fighters-bg-w15` | Stress (`W15`) | 59.96 | 16.7 | 16.8 | 17.0 | 1,765 | 2,056,508 |
| `stress-orbital-w17` | Stress (`W17`) | 59.77 | 16.7 | 16.8 | 16.9 | 709 | 990,120 |
| `stress-combined-finale-w17` | **W17 `recOFF`** | **59.98** | **16.7** | **16.8** | **19.8** | **1,905** | **2,095,736** |
| `stress-combined-finale-w17` | **W17 `recON`** | **60.00** | **16.7** | **16.8** | **17.0** | **1,839** | **2,079,390** |

*Note (Item 9 performance investigation):* While uncontended steady-state throughput sits locked at 60 FPS across all 12 loads, an earlier diagnostic (`w15-diag`, `seed 20268015`) observed occasional `147–364 ms` frame spikes when heavy Wave 15 Colossus explosions, `mega_fire_breath`, and high `bufferSubData` churn coincided during first-burst allocations. Pre-warming explosion shaders/buffers and throttling burst `bufferSubData` rebuilds remains a valuable future optimization without altering gameplay or visual fidelity.

### Item 10 — DD03 Combined Candidate Readiness
- Checked Issue `#8` (up to comment `#7762697167`, total `650` comments) and remote heads: DD03 has not yet published a combined Evaluation08 integration branch/commit.
- `qa/e08-native-acceptance.mjs` and `qa/scenarios/e08-17wave-scenarios.json` are ready for single-command RTX 3060 `recOFF`/`recON` validation the moment DD03 publishes.

