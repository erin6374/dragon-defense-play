# Preview 13 — Expansion III Game Integration Feasibility & Proof of Concept

**Isolated Experimental Branch:** `work/preview13-expansion3-game-poc`  
**Branched Cleanly From C02 Baseline:** `staging/preview13-c02` @ `59e63f4560820f3b7c0a1f3cf3309727bb885b2c`  
**Expansion III Source Commit:** `work/preview13-neighborhood-expansion-v3` @ `0b17fffa42a178475518c92dc0b2b69c07160b83`  
**Coordination:** DD-00 Director · DD-10 Architecture Integration · DD-13 Performance Engineering · DD-03 Integration & QA

---

## 1. Live Director Manifest & Ownership Compliance

Inspected live Director manifest at `director/preview12-assignments:director/assignments.json` (`9bc7f06c4747adbc5ac71fc3f130084a8f27503d`, blob `20d5fcdddce770e28466fe3fbde268272bbd59e6`, `cycle_id: P13-D05`) before any edit:

- **`staging/preview13-c02` (`59e63f4560820f3b7c0a1f3cf3309727bb885b2c`)**: Untouched (DD-03 C02 integration ownership preserved).
- **`work/preview13-visual-world` (`02ee016a5689dcb86931603996f62aa6b9d2402c`)**: Untouched (`T04.4` bounded C02-A01 5-site asset ownership preserved; zero edits to `src/rendering/viewer-city-models.js` or T04.4 assets).
- **`work/preview13-neighborhood-expansion-v3` (`0b17fff`) & `work/preview13-neighborhood-expansion-v2` (`daabb356`)**: Preserved unmodified.
- **No direct C02 merge or release promotion.** All PoC integration code lives cleanly behind opt-in `?expansion3=1` on the isolated experimental branch `work/preview13-expansion3-game-poc` (plus standalone UI toggle `#c01-expansion3`).

---

## 2. Architecture & Technical Feasibility Analysis

### A. Geographic Alignment, Scale & Damage Ownership (`autoAssignDamageOwner: false`)
- **Single Exact Transform:** `expanded-neighborhood-root` is mounted inside `staticGroup` at `+[255.88, -0.34, 22.06]` (`VIEWER_TO_GAME_X`, matching `nearStatic` street elevation `-0.34`, `VIEWER_TO_GAME_Z`) at **1:1 meter scale**.
- **Strict Separation of Interactive vs Static Architecture:**
  - `mapped-data` (`40` corridor buildings + Tech Freire School): **0** bbox/BIN overlaps with `expanded-neighborhood-data.json`. Remains 100% under `city` (`createStructuralCity`) & `northBroadModels` (`createViewerCityModels`).
  - `district.js` (`83` records): **0** bbox overlaps with `expanded-neighborhood-data.json`.
  - `park13` (`165` Park/13th St records & `T01` destructible interiors): `buildExpansion3ExclusionSet` collects all foreground BINs (`204` IDs, excluding `164` overlapping buildings including Philadelphia Military Academy `1002344`) **before** Expansion III builds shells/landmarks.
  - Result: **`8,517` non-destructible Expansion III static buildings** (`117` non-overlapping landmarks) surround **`40` + `165` interactive destructible foreground structures**, with **`autoAssignDamageOwner: false`**. Zero physics bodies are wasted on the 8.5k distant structures, and zero ghost shells remain when foreground buildings collapse.

### B. Obsolete Placeholder Removal (`longRange` / `RC174`)
- `src/rendering/expansion3-game-adapter.js` visually hides all obsolete procedural blocky placeholder tiers (`DISTANT_NEIGHBORHOOD_outside-playable-block`, `park-camac`, `camac-11th`, `11th-9th`, `9th-8th`, `horizon`) and the procedural grey base plane in `neighborhood.longRange`, while keeping `longRange.combustion` and logical `strike`/`buildingState` QA/gameplay methods intact.

### C. Spatial Sector Loading, 3-Tier LOD & Camera Corridor Sightline Solution
- **Critical Finding — West-of-Broad Camera Occlusion (`414` buildings):**
  In Dragon Defense's street camera (`streetView = { x:19, y:34, z:114 } -> { z:-8 }`), **414 Expansion III buildings** lie between Broad St (`Z = 25`) and behind the camera eye (`Z = 165`), which directly obstructs the view of Broad St traffic, Paulo, pedestrians, and the School in low-altitude play. Meanwhile, **5,423 West-Far buildings (`Z > 165`)** sit behind the camera, and **2,844 East-of-Broad buildings (`Z < 25`)** form the panoramic cityscape toward the Philadelphia skyline (`Z = -1020`, preserved intact; `camera.far` expanded from `1600 -> 2100`).
- **Implemented 3-Tier Hierarchical Culling (`expanded-neighborhood.mjs` + `expansion3-game-adapter.js`):**
  1. **Foreground Interactive Tier:** Existing C02 destructible School, `40` Broad St parcels, `165` Park13/T01 records.
  2. **Midground Detailed Tier (`dist < detailDist` inside camera `THREE.Frustum`):** Sector shells + instanced sashes, mullions, stoops, porches, awnings, roof equipment + landmarks (`mobile: 260m`, `balanced: 380m`, `cinematic: 480m`).
  3. **Background Static Tier (`detailDist <= dist < maxDist` inside `THREE.Frustum`):** `detailGroup.visible = false`, rendering consolidated vertex-colored sector shells only (1 draw call per active sector; behind-camera sectors frustum-culled to **0 draw calls** — **17–20 of 30 sectors culled** during play!).
  4. **Sightline-Safe Corridor Cutout:** Splits the `414` West-corridor buildings (`25 <= Z_game <= 165`) into `expanded-west-camera-corridor-occluder`, automatically hidden when `camZ >= 35 && camY < 85` and automatically re-enabled in high-altitude / aerial cameras (`camY >= 85 || camZ < 35`, verified in `aerialExpStats.corridorOccluderVisible: true`).

### D. Traffic, Pedestrians, Terrain, Water Suppression & Prewarming
- **Traffic & Pedestrians (`preserveBroadCorridor: true`):** Skips Expansion III Broad St road slabs, West Broad continuous sidewalk, parked fleet (`west-broad-parked-vehicles`), and streetlamp/tree strips inside `[-718, 388] x [-16.5, +12.0]` viewer space so `BROAD_LANES = [10, 13.5, 19, 23]` traffic, `crowd` pedestrians (`z = 4, 29, -34, -40`), `review35-40` public realm, and `park13` roads/markings have **zero** collision or duplication.
- **Subway Chasm & T04.3 Water Suppression Preserved:** `expanded-urban-terrain-base` leaves a central corridor opening around Broad St craters + applies `patchCraterDiscardShader` to Expansion III ground/road materials, preserving subterranean flooded SEPTA subway views (`subway-expansion3.png`) and keeping `waterVisualsEnabled: false` (`blockedWaterCalls: 1143`).
- **Day/Night Sync:** `neighborhood.setAtmosphere(phase, darkness, brownout)` smoothly modulates Expansion III `litGlassMat`, landmark stained glass/lit windows, Uptown marquee, luminaires, and ground luminance in sync with C02 brownout.
- **Shader & Texture Prewarm:** Startup `prewarm()` calls `renderer.initTexture()` across all **121** scene textures and executes default-framebuffer `1x1` scissor passes (`1940.9 ms` total boot prewarm) across daytime, nighttime, and aerial frustums.

---

## 3. Actual Game Hardware Benchmarks (Baseline vs Expansion III PoC)

Measured on Windows `msedge.exe` (ANGLE D3D11 WebGL, `1280x720`, seeded RNG `benchmark=1`, `0` console/page errors on both runs) via `tools/expansion3-game-benchmark.mjs` and `window.__DD_BENCHMARK`.

| Scenario | Metric | C02 Baseline (`59e63f45`) | Expansion III PoC (`expansion3=1`) | Delta / Assessment |
| --- | --- | ---: | ---: | --- |
| **Ordinary Flight** | Mean / P95 Frame Time | `24.11 ms` / `33.5 ms` | **`23.62 ms`** / `34.1 ms` | `-2.0%` mean (`~42 FPS` vsync/ANGLE) |
| | Max Frame Time | `258.5 ms` | **`120.2 ms`** | **`-53.5%` spike reduction** (prewarm) |
| | Mean / Max Render Submit | `5.96 ms` / `237.2 ms` | **`5.16 ms`** / **`31.7 ms`** | **`-86.6%` max render stall** |
| | Max Draw Calls / Stalls>=100ms | `1339` / `2` | `1370` (`+31`) / **`1`** | Only `+31` draws for `8,517` buildings |
| **Meteor Barrages** | Mean / P95 Frame Time | `75.41 ms` / `296.7 ms` | **`60.29 ms`** / **`287.5 ms`** | **`-20.0%` faster** during heavy bolides |
| | Max Frame Time | `843.2 ms` | **`543.4 ms`** | **`-35.6%` lower worst barrage frame** |
| | Mean / Max Render Submit | `65.84 ms` / `836.4 ms` | **`43.75 ms`** / **`538.3 ms`** | **`-33.5%` / `-35.6%` render gain** |
| | Max Draw Calls / Water Off | `1591` / `false` | `1749` / `false` | T04.3 water suppression preserved |
| **Building Destruction** | Mean / Max Frame Time | `22.15 ms` / `34.8 ms` | **`22.27 ms`** / **`34.6 ms`** | **`+0.12 ms`** negligible overhead |
| | Mean / Max Render Submit | `6.71 ms` / `13.1 ms` | `6.95 ms` / **`12.2 ms`** | Zero stalls (`0` >=50ms) |
| | Max Draw Calls | `1611` | `1672` (`+61`) | School HP damaged to `34%`, Park13 isolated |
| **Cinematic Transitions** | Mean / Max Frame Time | `23.26 ms` / `223.0 ms` | **`23.16 ms`** / `223.3 ms` | Night + Aerial `128m` + Subway chasm parity |
| | Mean / Max Render Submit | `5.04 ms` / `218.8 ms` | **`5.01 ms`** / `220.3 ms` | `+66` max draws (`1293 -> 1359`) |
| | Subway Chasm & Water Audit | `flooded: true`, `water: off` | `flooded: true`, `water: off` | `1143` water calls blocked cleanly |

---

## 4. Visual Comparison & Evidence Screenshots

Captured cleanly in [`docs/preview13/evidence-game-poc/`](evidence-game-poc/):
- **Ordinary Flight:** [flight-baseline.png](evidence-game-poc/flight-baseline.png) vs [flight-expansion3.png](evidence-game-poc/flight-expansion3.png)
- **Meteor Barrages:** [barrage-baseline.png](evidence-game-poc/barrage-baseline.png) vs [barrage-expansion3.png](evidence-game-poc/barrage-expansion3.png)
- **Building Destruction:** [destruction-baseline.png](evidence-game-poc/destruction-baseline.png) vs [destruction-expansion3.png](evidence-game-poc/destruction-expansion3.png)
- **Night & Skyline Corridor:** [night-baseline.png](evidence-game-poc/night-baseline.png) vs [night-expansion3.png](evidence-game-poc/night-expansion3.png)
- **High-Altitude Aerial & Subway Chasm Preservation:** [aerial-expansion3.png](evidence-game-poc/aerial-expansion3.png) & [subway-expansion3.png](evidence-game-poc/subway-expansion3.png)

---

## 5. DD-10 Integration Instructions & Reusable Patches

Reusable patch exported to [`handoff/patches/expansion3-dd10-integration.patch`](../../handoff/patches/expansion3-dd10-integration.patch) (clean diff against `staging/preview13-c02@59e63f45` covering `index.html`, `src/neighborhood.js`, `src/game.js`, and `src/rendering/expansion3-game-adapter.js`).

### Exact Integration Steps for DD-10 (Once Director Approves Pin):
1. Copy the self-contained Expansion III builder & data assets from `work/preview13-neighborhood-expansion-v3@0b17fff` (`broad-street/expanded-neighborhood-data.json`, `broad-street/neighborhood-landmarks-v2.mjs`, `broad-street/philadelphia-rowhouse-system.mjs`) and the game-adapted `broad-street/expanded-neighborhood.mjs` (removes `src/rendering/environment/*` imports) from `work/preview13-expansion3-game-poc`.
2. Apply `handoff/patches/expansion3-dd10-integration.patch` (adds `src/rendering/expansion3-game-adapter.js` plus opt-in `?expansion3=1` hooks in `src/neighborhood.js`, `src/game.js`, and `#c01-expansion3` in `index.html`).
3. Keep `autoAssignDamageOwner: false` and preserve `buildExpansion3ExclusionSet` so `mapped-data` (40 buildings + School) and `park13` (`165` records + `T01` interiors) retain exclusive destruction & collision ownership.
4. Coordinate with **DD-13** to unify `prewarm()` (`initTexture()` + default-framebuffer `1x1` scissor passes) with C02's global meteor/explosion shader prewarm, further reducing the remaining `538 ms` meteor barrage compilation spike seen on first heavy bolide detonation.
5. Verify with:
   - `node --import ./qa/register-vendored-three.mjs --test tests/expansion3-game-poc.mjs tests/park13-integration-audit.mjs tests/preview13-legacy-damage.mjs tests/t01-destruction.mjs tests/t04-visual-world-2.mjs tests/t043-water-visuals.mjs`
   - `node tools/expansion3-game-benchmark.mjs`
