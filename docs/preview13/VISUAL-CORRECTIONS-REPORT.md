# Visual System Corrections & Stabilization Report (`P13-D06-AG-VISUAL-CORRECTIONS`)

- **Branch:** `work/preview13-visual-corrections`
- **Resumed From:** `e98367fabef3725e28c329e087c87d5f25de5ccb`
- **Base Commit Preserved:** `73de5046265a4992b567024ad7e9d44327969193` (`work/preview13-corridor-refinement`)
- **Director Authorization / Receipts:** `#7398483518` (Manifest `ac0332c5a1efebe38bf8b2ea9cdd6502e6d5de40`), initial receipt `#7402283909`, restart continuation receipt `#7428141527`
- **Protected Targets Untouched:** `staging/preview13-c02`, `work/preview13-corridor-refinement`, `d6d66b34`, DD-10 `work/preview13-expanded-architecture`/`work/preview13-visual-world`, DD-13 `work/preview13-performance`, `src/rendering/crater-holes.js`, `src/rendering/park13-expansion.js`.

---

## Finalization Corrections (`DD-06 #7405636776` & `DD-13 #7404108627`)

| Finding / Requirement | Correction Implemented | Primary Files & Symbols |
| --- | --- | --- |
| **DD-06 F02: Suppressed fire heated smoke (`disaster-realism-exp.js:970-971`)** | Removed `Math.max(0.2, ...)` floor that made `power <= 0.15` unreachable; added exported pure `fireEmissionPower(suppression)` (`clamp [0,1]`, `1 - clamped <= 0.15 + 1e-9 -> 0`) and excluded suppressed fires from `activeFireCount` / `rawDisaster` / `targetAsh` while preserving existing plumes to decay as cool residual smoke. | `src/rendering/disaster-realism-exp.js` (`fireEmissionPower`, `update`) |
| **DD-06 F02: Duplicate damage-owner emissions (`disaster-realism-exp.js:754-763`)** | Replaced combined `buildings` + `northBroadEntries` push with canonical `buildings` (`targetBuildings`) deduplicated by owner key (`_seenDamageOwners`); indexed `northBroadEntries` into `_viewerGeoById` strictly for geometry bounds/anchor lookup, never as extra emitters. | `src/rendering/disaster-realism-exp.js` (`update`) |
| **DD-06 F02: Recurring heated damage-only plumes (`disaster-realism-exp.js:1011-1037`)** | Removed recurring `underGlow = 0.64` damage-only plume loop; added finite cool dust (`underGlow = 0`, `heatedDamage = 0`) triggered solely on live upward damage deltas of tracked canonical owners, plus `spawnCounts` (`fire`, `crater`, `impact`, `damageDust`, `heatedDamage`) reset in `reset()`. | `src/rendering/disaster-realism-exp.js` (`spawnPlume`, `update`, `reset`, `stats`) |
| **DD-13 #7403892941 / #7404108627: Replace adapter-local startup prewarm with PERF01 inputs** | Removed adapter-local `prewarm()` (`renderer.initTexture` / `renderer.compile` / `renderer.render` / scissor state) and removed `src/game.js:6277` startup invocation; exposed pure `warmupObjects()`, `warmupTextures()`, and `warmupInputs()` on `expansion3` adapter and `disasterRealism`, plus `collectVisualWarmupInputs()` / `__DD_QA.getVisualWarmupInputs()` returning empty arrays when default-off. | `src/rendering/expansion3-game-adapter.js`, `src/rendering/disaster-realism-exp.js`, `src/game.js` |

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

## Paired Hardware WebGL Verification (`tools/visual-corrections-verify.mjs`, Edge ANGLE D3D11)

| Mode | Opt-In Flags (`dr` / `ul` / `exp3Atmos`) | Warmup Inputs (`obj` / `tex`) | FPS Est | Frame P50 (ms) | Frame P95 (ms) | Render P95 (ms) | Draw Calls Med / Peak | Checks (`traffic` / `school` / `intercept` / `waterOff` / `resetZero` / `resetSpawns`) | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `default-off` (`?c02=1&expansion3=1`) | `false / false / false` | `59 / 2` | **46.5** | 21.5 | 97.2 | 20.1 | 1428 / 1473 | `true / true / true / true / true / true` | **0** |
| `showcase-mobile` | `true / true / true` | `64 / 2` | **47.6** | 21.0 | 89.9 | 20.1 | 1364 / 1400 | `true / true / true / true / true / true` | **0** |
| `showcase-balanced` | `true / true / true` | `64 / 2` | **45.7** | 21.9 | 80.5 | 21.7 | 1372 / 1405 | `true / true / true / true / true / true` | **0** |
| `showcase-cinematic` | `true / true / true` | `64 / 2` | **48.3** | 20.7 | 64.9 | 21.4 | 1365 / 1405 | `true / true / true / true / true / true` | **0** |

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
- `tests/disaster-realism.mjs` (**3 / 3 PASS**, including DD-06 suppressed fire `suppression=1.0 / 0.9 / 0.85` zero heated smoke, duplicate owner dedup, active fire positive control, mid-run suppression with cool decay, finite cool `damageDust` with `heatedDamage === 0`, and full `reset()`)
- `tests/visual-corrections.mjs` (**4 / 4 PASS**, including `exp3Atmos` absent/`0`/`1`/showcase, monotonic smoothstep & composed cache keys + receiver + unpatch, crater key composition + PERF01 `warmupInputs` without local prewarm + continuous portrait/altitude sweep, DD-12 default-off + live uniform toggle + tier downgrade cleanup + dedup + `reset()` + `dispose()` unpatch)
- `tests/expansion3-game-poc.mjs` (**2 / 2 PASS**), `tests/urban-life-realism.mjs` (**4 / 4 PASS**), `tests/consolidated-showcase.mjs` (**3 / 3 PASS**), `tests/arch-refinement.mjs` (**3 / 3 PASS**), `tests/corridor-refinement.mjs` (**5 / 5 PASS**) -> **24 / 24 PASS**
- `qa/frontage-contract.mjs` (**8 / 8 PASS**), `qa/facade-atlas-contract.mjs` (**PASS**), `qa/street-surface-contract.mjs` (**PASS**), `qa/skyline-ignition-contract.mjs` (**PASS**), `qa/smoke-plume-contract.mjs` (**PASS**), `qa/frame-governor-test.mjs` (**PASS**), `qa/check-build-info.mjs` (**PASS**), `tests/t043-water-visuals.mjs` (**PASS**), `broad-street/expanded-neighborhood-audit.mjs` (**PASS**, `addedBuildings: 8681`, `meshCount: 320`, `nonFinite: 0`), `qa/windows-preview-server-test.py` (**8 / 8 PASS**)

---

## Modular Patches (`73de5046..HEAD`)
- `handoff/patches/visual-corrections-runtime-only.patch`: narrow code-only patch (`src/game.js`, `src/rendering/disaster-realism-exp.js`, `src/rendering/expansion3-atmosphere-exp.js`, `src/rendering/expansion3-game-adapter.js`, `broad-street/expanded-neighborhood.mjs`, `showcase/launch-showcase.ps1`) for DD-03 / DD-10 / DD-13 composition.
- `handoff/patches/visual-corrections-dd11-dd12.patch`: full text diff including focused unit tests (`tests/disaster-realism.mjs`, `tests/visual-corrections.mjs`) and verification tooling (`tools/corridor-visual-audit.mjs`, `tools/visual-corrections-verify.mjs`).
