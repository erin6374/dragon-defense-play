# Visual System Corrections & Stabilization Report (`P13-D06-AG-VISUAL-CORRECTIONS`)

- **Generated:** 2026-12-04T05:33:40Z
- **Assignment:** `P13-D06-AG-VISUAL-CORRECTIONS` (`#7398483518`, Auth `5d730126dfae6ddfb966713e1363e9af23acf142`)
- **Branch:** `work/preview13-visual-corrections`
- **Base Commit Preserved:** `73de5046265a4992b567024ad7e9d44327969193` (`work/preview13-corridor-refinement`)
- **Protected Targets Untouched:** `staging/preview13-c02`, `work/preview13-corridor-refinement`, `d6d66b34`, DD-10 T04.4 `placements.json`, `src/rendering/crater-holes.js`, `src/rendering/park13-expansion.js`.

---

## Milestone 1 — Camera & Atmospheric Shader Corrections (`DD-11 #7385240467`)

| Finding / Requirement | Correction Implemented | Primary Files & Symbols |
| --- | --- | --- |
| **Reversed GLSL `smoothstep(34.0, 18.0, z)`** | Replaced undefined reversed edges with monotonic `1.0 - smoothstep(18.0, 34.0, uExp3CorridorEye.z)`. | `src/rendering/expansion3-atmosphere-exp.js` (`patchExpansion3Material`) |
| **Shader cache key & callback receiver clobbering** | Preserved and composed `prevCacheKey.call(mat)` with `${prevKey}\|${cacheTag}`, bound `prevCompile.call(this, shader, renderer)`, added adapter-level `composedCraterPatchFn` preserving crater discard + Expansion III shader composition without modifying base `crater-holes.js`, plus `unpatchExpansion3Materials()` on `dispose()`. | `src/rendering/expansion3-atmosphere-exp.js`, `src/rendering/expansion3-game-adapter.js` |
| **`prewarm()` state restoration & uniform coverage** | Saved/restored prior `renderer.getScissor()`, `renderer.getScissorTest()`, `getRenderTarget()`, `autoClear`, camera state, and prior `updateFrame` args; drove full `updateFrame()` across day/night/aerial poses inside `prewarm()` without adding a global prewarm. | `src/rendering/expansion3-game-adapter.js` (`prewarm`) |
| **Default-on vs opt-in inconsistency & misleading `|| true`** | Fixed `resolveExp3AtmosOptIn()` (`absent -> false`, `?exp3Atmos=0 -> false`, `?exp3Atmos=1 / showcase=1 -> true`) + removed `|| true` in `expansion3-game-adapter.js` and `expanded-neighborhood.mjs:updateLOD`; exposed runtime `setAtmosEnabled(on)` & `__DD_QA.setExp3Atmos`. | `src/rendering/expansion3-game-adapter.js`, `broad-street/expanded-neighborhood.mjs`, `src/game.js` |
| **Camera quaternion / FOV / aspect / altitude sweeps & double grading** | Replaced fixed world-Z cutout & hard `y=95` `viewSpan` jump with quaternion-derived camera basis (`uCorridorForward`, `uCorridorRight`, `uCorridorUp`) + `tanHalfH`/`tanHalfV` FOV/aspect projection (`uCorridorProj`), smooth `climbBlend` (`y=54..92`), yaw `crossAxis` reveal, Broad St front-plane clamping, `t04Weight` anti-double-grading, and soft long-range `litGlass` attenuation. | `src/rendering/expansion3-atmosphere-exp.js`, `src/rendering/expansion3-game-adapter.js`, `src/game.js` |

---

## Milestone 2 — Cinematic Effects Corrections (`DD-12 #7385244084`)

| Finding / Requirement | Correction Implemented | Primary Files & Symbols |
| --- | --- | --- |
| **Production default-off parity & opt-in showcase gate** | Changed `createDisasterRealism(..., { enabled = false })` and `src/game.js` lines `90–94` (`disasterRealismEnabled`, `urbanLifeRealismEnabled`) from `!== '0'` default-ON to strict opt-in (`=== '1'` or `showcase=1`). Preserved opt-in showcase in `showcase/launch-showcase.ps1` (`?c02=1&t01=1&expansion3=1&exp3Atmos=1&disasterRealism=1&urbanLifeRealism=1`). | `src/rendering/disaster-realism-exp.js`, `src/game.js`, `showcase/launch-showcase.ps1` |
| **Live shader uniform toggle (`uDrEnabled`) & callback composition** | Tracked all patched materials in `rimPatches` Map sharing per-patch `enabledUniform`; `setEnabled(on)` updates every compiled `uDrEnabled` uniform live (`0 <-> strength`). Preserved `prevCacheKey` & `prevCompile.call(this, shader, renderer)`. | `src/rendering/disaster-realism-exp.js` (`attachMeteorRimGlow`, `setEnabled`) |
| **Tier switch cleanup, full `reset()`, & `dispose()` restoration** | `setQuality(next)` deactivates excess pool slots & clamps mesh counts immediately so downgraded bursts cannot reappear on re-upgrade. `reset()` zeros `clock`, `darkness`, `disasterLevel`, `cityScarScore`, dedup caches & re-seeds ash RNG. `dispose()` unpatches every material's original `onBeforeCompile`/`customProgramCacheKey` and frees all 5 geometries/materials. | `src/rendering/disaster-realism-exp.js` (`setQuality`, `reset`, `dispose`) |
| **Surface-anchored coordinates, meteor classes & duplicate blast/impact dedup** | Forwarded structured `meta` (`kind`, `surfaceType`: `ground` / `road` / `roof` / `building` / `expansion` / `air`, `surfaceY`, `eventId`) from `src/game.js` (`damage()`, `emitImpact()`, `blast()`, airborne intercepts); implemented per-meteor `IMPACT_SPECS` palettes and spatial/eventId deduplication (`seenEventIds` + `recentSpatialEvents`). | `src/rendering/disaster-realism-exp.js`, `src/game.js` |
| **Zero-GC wakes, single-pass damage scan & frustum culling** | Replaced per-frame palette arrays with frozen lookup tables, merged double building/entry damage scans into reusable `_damagedCache`, and enabled `frustumCulled = true` with dynamic `syncBatchSphere()`. | `src/rendering/disaster-realism-exp.js` |

---

## Scoped DD-09 Foreground Definition Reconciliation (`#7395639091`)
- Clarified the `40` vs `122` foreground parcel count reported against `73de504`: `broad-street/mapped-data.json` stores `40` composite building rows (`mapped.rows.length`), while `viewerParcels(mapped.rows)` in `src/simulation/viewer-parcels.js` explodes multi-polygon / multi-lot rows into `122` destructible/renderable foreground parcels (`viewerParcels`). Both figures represent the same C02 dataset at raw-row vs exploded-parcel granularity.

---

## Paired Hardware WebGL Verification (`tools/visual-corrections-verify.mjs`, ANGLE D3D11)

| Mode | Opt-In Flags (`dr` / `ul` / `exp3Atmos`) | FPS Est | Frame P50 (ms) | Frame P95 (ms) | Render P95 (ms) | Draw Calls Med / Peak | Checks (`traffic` / `school` / `intercept` / `waterOff` / `resetZero`) | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `default-off` (`?c02=1&expansion3=1`) | `false / false / false` | **54.3** | 18.4 | 35.7 | 15.9 | 1421 / 1473 | `true / true / true / true / true` | **0** |
| `showcase-mobile` | `true / true / true` | **47.2** | 21.2 | 67.1 | 19.4 | 1360 / 1400 | `true / true / true / true / true` | **0** |
| `showcase-balanced` | `true / true / true` | **49.5** | 20.2 | 67.0 | 20.3 | 1367 / 1405 | `true / true / true / true / true` | **0** |
| `showcase-cinematic` | `true / true / true` | **52.6** | 19.0 | 61.2 | 18.0 | 1365 / 1405 | `true / true / true / true / true` | **0** |

### Live Browser Sweep Screenshots (`docs/preview13/evidence-visual-corrections/`)
- `01-street-landscape-day.png` — Default 16:9 street combat view (`1280x720`)
- `02-street-portrait-mobile.png` — Portrait aspect `9:16` (`540x960`, FOV `56`) with aspect-matched sightline aperture
- `03-altitude-75-transition.png` — Continuous altitude blend at `y = 75m` (`climbReveal = 0.553`)
- `04-yaw-corridor-angled.png` — Angled yaw rotation along North Broad keeping foreground West corners solid
- `05-night-disaster-meteors-rim.png` — Night combat (`Wave 12`) with `blue_plasma`, `molten`, and `purple_crystal` rim glows & wakes ON
- `05b-night-disaster-live-off.png` — Same frame immediately after live `setDisasterRealism({ enabled: false })` toggle (wakes & rim glow cleanly zeroed)
- `06-roof-vs-ground-impacts.png` — Explicitly surface-anchored roof (`14.5m`) and street ground (`0.12m`) impacts (`errors: 0`)

---

## Automated Unit & Regression Suites (Post-Final-Edit)
- `tests/visual-corrections.mjs`: **4 / 4 PASS** (`exp3Atmos` absent/`0`/`1`/showcase, monotonic smoothstep & composed cache keys + receiver + unpatch, crater key composition + `prewarm` scissor/pose restore + continuous portrait/altitude sweep, DD-12 default-off + live uniform toggle + tier downgrade cleanup + dedup + `reset()` + `dispose()` unpatch)
- `tests/expansion3-game-poc.mjs`: **2 / 2 PASS**
- `tests/disaster-realism.mjs`: **2 / 2 PASS**
- `tests/urban-life-realism.mjs`: **4 / 4 PASS**
- `tests/consolidated-showcase.mjs`: **3 / 3 PASS**
- `tests/arch-refinement.mjs`: **3 / 3 PASS**
- `tests/corridor-refinement.mjs`: **5 / 5 PASS**
- `qa/frontage-contract.mjs`: **8 / 8 PASS**
- `tests/t043-water-visuals.mjs`: **PASS**
- `broad-street/expanded-neighborhood-audit.mjs`: **PASS** (`addedBuildings: 8681`, `meshCount: 320`, `nonFinite: 0`)
