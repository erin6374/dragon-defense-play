# Cross-System Compatibility & Integration Review — Preview 13 Consolidated Showcase

This document defines exact interfaces, shared edit sites, conflict boundaries, and non-destructive integration instructions across all active Preview 13 engineering tracks without merging unrelated production branches.

---

## 1. Tracked Upstream Checkpoints Reviewed

| Workstream | Owner | Remote Ref | Exact Commit Reviewed | Primary Touched Runtime Files |
|---|---|---|---|---|
| **C02 Gameplay & Encounters** | DD-03 / DD-08 | `staging/preview13-c02` | `18931995ba70e119b9c3466995692d7e9d6d7496` | `index.html`, `src/core/build-info.js`, `src/game.js` (`+379/-199`), `src/simulation/evacuation-chapter.js`, `src/simulation/helicopter-crash.js` (new), `src/simulation/meteor-encounters.js` (new) |
| **T04.4 Architectural GLBs** | DD-10 | `work/preview13-visual-world` | `847461259e8874edeb88684b70f7e5c7bc` (`847461259e8874edeb88684b70f7e5c7bc`) | `src/game.js` (`+6/-0`), `src/rendering/t044-architecture.js` (new), `assets/models/t044/placements.json` (25 records, 5 sites) |
| **PERF01 Startup & Static Batch** | DD-13 | `work/preview13-performance` | `7fe9513db393a20eb20a73783003f0898458693c` | `src/game.js` (`+18/-1`), `src/rendering/perf01/startup.js`, `render-warmup.js`, `static-cells.js` |
| **Consolidated Experimental Visual Showcase** | DD-00 | `work/preview13-consolidated-showcase` | Continues `ef51058c` (`8dac333e`, `16fe8e4b`, `de804b0d`) | `index.html`, `src/game.js`, `src/neighborhood.js`, `src/rendering/power-grid.js`, `realistic-vehicles.js`, `expansion3-game-adapter.js`, `expansion3-atmosphere-exp.js`, `disaster-realism-exp.js`, `urban-life-realism-exp.js`, `crowd-renderer.js` |

---

## 2. Exact Conflict & Interface Matrix in `src/game.js`

### A. Shared Boot & Initialization Zone (`src/game.js` top imports & scene setup)
- **T04.4 (`84746125`):** Adds `createT044Architecture(staticGroup, new URLSearchParams(location.search).get('t044')!=='0')` immediately after `buildNeighborhood(...)`.
  - **Showcase compatibility:** Non-conflicting adjacent lines. Note: T04.4 mounts at `(VIEWER_TO_GAME_X, 0, VIEWER_TO_GAME_Z)` while `expansion3` mounts inside `neighborhood` at `(VIEWER_TO_GAME_X, -0.34, VIEWER_TO_GAME_Z)` with explicit foreground parcel ID exclusion (`buildExpansion3ExclusionSet`), preventing duplicate overlapping site meshes.
  - **Corridor prop spacing verified against `assets/models/t044/placements.json`:** T04.4 places only two North Broad frontage street props near `z >= -5`: `dd-arch-furn-bike-rack-u` (`x = -10.0, z = 3.2`) and `dd-arch-furn-bigbelly-dual` (`x = -249.7, z = 3.1`). Consolidated Showcase `SHELTER_XS = [-218, -68, 29, 192]`, `MAILBOX_XS = [-198, -53, 60, 168]`, `HYDRANT_XS = [-256, -116, -88, -22, 22, 64, 92, 242]`, and `parkedCars` (`z = 7.3 / 25.8`) maintain `>= 6.3m` horizontal clearance and separate sidewalk Z bands.
- **PERF01 (`7fe9513d`):** Wraps `animate()` startup at the tail of `src/game.js`: if `?perf01=1`, `createPerf01(...).ready.then(animate)`.
  - **Showcase compatibility:** Consolidated Showcase leaves `animate()` unwrapped and does **not** touch `src/rendering/perf01/`. When merging downstream onto PERF01, keep `createDisasterRealism` and `createUrbanLifeRealism` initialized *before* `createPerf01(...)` so `perf01`'s `render-warmup.js` `scene.traverseVisible(...)` automatically captures `haloMesh` and pooled furniture shaders on startup without duplicating warmup code. Also optionally include `t044Architecture.warmupObjects()` and shared vehicle beam/rotor materials when integrating all tracks together.
- **C02 (`18931995`):**
  - Imports `createMeteorEncounter`, `meteorBarrageWarning`, `encounterFragmentPlan` and `createHelicopterRescue`, `releaseHelicopterWreck`.
  - **Direct `src/game.js` Hunk Overlap:**
    1. `startChapterOneCombat()`, `newWave()`, `updateWaveProgress()`, `reset()`, `gameOver()`, `togglePause()`: C02 replaces `remaining`/`spawnTimer` loops with `beginMeteorEncounter()` / `updateMeteorEncounter(dt)` and adds `meteorAlert.hidden` UI guards. Our experimental hook in `reset()` (`disasterRealism?.reset?.()` and restoring `parkedCars` visibility) stays strictly additive right after `cinematicFX.reset();`.
    2. `spawnHelicopter()` / `crashHelicopter()` / `landHelicopter()` / `retireHelicopter()`: C02 introduces `helicopterRescue.begin / fly / land / render` and removes `spawnHelicopterWreck` / `spawnSurvivingPilot`.
       - **Verified interface contract with `realistic-vehicles.js` & `urban-life-realism-exp.js`:**
         - `landHelicopter(h)` indexes `h.rotor.children[1].visible = false` and `h.rotor.children[2].rotation.z = .38`, and traverses `o.isMeshStandardMaterial` to clone & darken materials.
         - `realistic-vehicles.js` `buildHelicopter` exposes `rotor` with >= 4 blade children plus `rotorBlurDisc` (`ShaderMaterial`, unaffected by `isMeshStandardMaterial`), `userData.searchlightCone` (`visible = false` on crash cleanly respected), and `userData.cockpitGlow`.
         - `urban-life-realism-exp.js` checks `if (h.root.userData?.rotorBlurDisc)` and skips anti-collision strobes when `h.crashing` is true, so C02 crash/rescue handoff operates cleanly without material disposal conflicts.
    3. `renderFrame(captureCamera, forcedDt)`:
       - **Exact execution order for merged integration:**
         1. `crowdRenderer.update(...)`
         2. `helicopterRescue.render(renderCamera, !trainingMissions?.isActive())` (C02)
         3. `t044Architecture.update(renderCamera)` (T04.4)
         4. `disasterRealism.update(...)` (Experimental)
         5. `urbanLifeRealism.update(...)` (Experimental — pass `parkedCars`)
         6. `neighborhood.expansion3?.updateFrame?.(...)` (Experimental)
         7. `renderer.render(...)` via `northBroadModels.renderCuller` + `debrisRenderBatch`
    4. `index.html`:
       - C02 inserts `#meteor-barrage-alert` CSS/HTML (`+8/-1`).
       - Experimental PoC inserts `c01-expansion3` link button (`+1/-1`) inside preview controls. Keep both non-conflicting elements when combining `index.html`.

---

## 3. Reusable Compatibility Patch Boundaries

- **Experimental modules remain additive and runtime-togglable via query flags:**
  - `?expansion3=0` cleanly restores procedural RC174 context without altering C02 gameplay.
  - `?disasterRealism=0` disables atmospheric/meteor/fire enhancement overlays without touching fireball damage/collision.
  - `?urbanLifeRealism=0` removes extra street furniture, pooled halos, and extra parked specs, restoring original 6 parked cars (`parkedCars.forEach(p => p.root.visible = !p.destroyed)`).
- **Protected gameplay invariants preserved:**
  - `waterVisuals` / T04.3 suppression (`enabled === false`, `waterBillboards === 0`) untouched.
  - `schoolMeteorBudget`, `legacyMeteorBudget`, `park13` damage ownership, and C02 encounter schedules untouched.
  - `power-grid.js` north curb moved from `z = 13.5` (inside Eastbound Lane 2) to `z = 6.1` (sidewalk curb); zero impact on `sparkBatch` / `checkMeteorInterception` or C02 power tests, while cleanly aligning overhead spans with sidewalk poles.
- **Note reported from military occupation simulation (`src/simulation/military-occupation.js`, left unmodified per ownership rules):**
  - Line 70 assigns `launcher: turret`, causing line 124 (`v.launcher.rotation.z = Math.atan2(dy, dx) * .45`) to pitch the entire tank turret mesh during target tracking rather than elevating only `cannonGroup`. Reported cleanly to simulation owner (DD-08/C02) rather than altering simulation code outside showcase scope.
