# Cinematic Disaster Visual Realism — Implementation & Verification Report

**Branch:** `work/preview13-cinematic-disaster-realism`  
**Rollback Base (Preserved Immutable):** `work/preview13-expansion3-visual-realism` @ [`16fe8e4b598f8c413ec6fea40fb158c68acc7085`](https://github.com/erin6374/dragon-defense-play/commit/16fe8e4b598f8c413ec6fea40fb158c68acc7085)  
**Target Coordination:** DD-00 Director · DD-06 · DD-11 · DD-12 · DD-13 Performance Engineering · DD-10 Architecture Integration · DD-03 Integration & QA  
**Runtime Controls:** Default-on in this isolated visual branch; instant parity rollback via `?disasterRealism=0`; quality tier override via `?disasterQuality=mobile|balanced|cinematic` or live Settings graphics dropdown.

---

## 1. Milestone 1 Visual Audit Summary (Baseline `16fe8e4b`)

Baseline ANGLE D3D11 captures (`docs/preview13/evidence-disaster-realism/before/`) identified five concrete realism gaps:
1. **Static meteor entry geometry:** Descending meteors read as faceted icosahedrons with flat round `threat-corona` sprites and negligible hypersonic ionization wake or aerodynamic bow-shock hugging the leading face.
2. **Flat ground strikes:** Street crater impacts showed only flat radial soot decals and thin concentric wireframe rings, lacking incandescent expanding Mach shockwaves, upward ejecta plumes, and radial ballistic spark/slag streaks.
3. **Weak, low-altitude fire smoke:** Building fire wisps stayed tucked against window aprons without towering, wind-sheared black soot columns lit warmly from below at the fire base and cooling to dark charcoal against the skyline.
4. **Disconnected disaster progression:** Escalating building damage (`schoolDamage`, `northBroadModels`) and multiple craters lacked ambient drifting ash, windblown cinders, and subtle disaster haze escalation across aerial and street perspectives.
5. **Night over-glow in Wave 15 armada:** Dense stacked meteors created an orange wash over the Center City skyline silhouette while ground craters lacked distinct thermal rim definition.

---

## 2. Reversible Modular Architecture & Ownership

All visual enhancements live inside [`src/rendering/disaster-realism-exp.js`](../../src/rendering/disaster-realism-exp.js) with narrow, non-owning event/frame hooks in [`src/game.js`](../../src/game.js):
- **Zero ownership mutation:** Never modifies meteor trajectories, `vel`, `target`, collision sweeps, `schoolMeteorBudget`, `legacyMeteorBudget`, encounter schedules, or T04.3 water suppression (`waterVisualsEnabled === false`).
- **Zero duplicate `perf01` / `visual-world` / C02 rewrites:** Preserves existing DD-12 pooled effect contracts and avoids adding dynamic `PointLight` slots (keeping `MAX_DYNAMIC_LIGHTS = 4`).
- **Bounded GPU draw budget:** Adds at most **5 instanced batches** (`disaster-meteor-wakes`, `disaster-shock-and-rim-rings`, `disaster-ejecta-streaks`, `disaster-smoke-plumes`, `disaster-ash-cinders`) with ring-buffer zero-GC allocation and dynamic range uploads (`clearUpdateRanges` / `addUpdateRange`).

### Key Implemented Systems
1. **Meteor Entry Bow-Shock & Ionized Plasma Wakes (`wakeMesh` + `attachMeteorRimGlow`):**
   - Tight parabolic bow-shock cap hugging the meteor's leading stagnation hemisphere without protruding ahead of the rock, tapering backward along `-velocity` into turbulent advected plasma filaments (`AdditiveBlending`).
   - Preserves full threat color readability (`molten`/`flaming`/`fastImpact` incandescent orange-gold, `blue_plasma` electric cyan, `green_plasma` emerald, `purple_crystal` violet-magenta, `mega_fire_breath` white-gold).
   - Non-destructive `onBeforeCompile` Fresnel ram-heating rim injection on playable meteor materials.
2. **Impact Shockwaves, Crater Thermal Halos & Ballistic Ejecta (`ringMesh` + `streakMesh`):**
   - Supersonic radial ground/air shockwave rings synchronized to exact `emitImpact` and `blast` coordinates.
   - Velocity-aligned incandescent ejecta spark/slag tracers arcing with gravity and ground bounce.
   - Subsurface ember rim glow rings integrated directly around active ground craters inside the shared `ringMesh` batch.
3. **Urban Fire Soot Columns & Aerial Smoke Pillars (`plumeMesh`):**
   - Multi-scale turbulent FBM smoke billboards with Gaussian edge feathering rising `25–60m` above burning buildings (`schoolFire`), active craters, and damaged `targetBuildings` / `northBroadModels` entries.
   - Altitude-attenuated orange fire-belly under-lighting near roof flames cooling smoothly into dark storm soot aloft for high-contrast readability in both bright daylight and deep night.
4. **Neighborhood Disaster Progression & Day/Night Coherence (`ashMesh` + `getAtmosphereAdjustment`):**
   - Ambient drifting ash flakes and windblown embers scaling smoothly with live `disasterLevel` (`schoolDamage`, building damage count, active fires, active craters).
   - Subtle fog density scaling and Wave 14/15 night exposure clamp (`-0.05` max offset) keeping Philadelphia skyline silhouettes and HUD elements crisp.
5. **Mobile / Balanced / Cinematic Scalability (`QUALITY_PROFILES`):**
   - `mobile`: 24 wakes, 8 rings, 48 streaks, 84 plumes, 64 ash, simplified FBM (`detail = 0`).
   - `balanced`: 40 wakes, 14 rings, 96 streaks, 150 plumes, 128 ash, standard FBM (`detail = 1`).
   - `cinematic`: 56 wakes, 20 rings, 144 streaks, 220 plumes, 200 ash, full swirling FBM (`detail = 2`).

---

## 3. Verification & Hardware Benchmark Evidence

### Unit & Regression Tests (`node --import ./qa/register-vendored-three.mjs`)
- `tests/disaster-realism.mjs` — **2/2 PASS** (`mobile`/`balanced`/`cinematic` switching, `disabled` rollback, bounded pools, `reset()`).
- C02 Regression Suite (`tests/t01-destruction-kit.mjs`, `tests/t04-visual-world.mjs`, `tests/t043-water-visuals.mjs`, `tests/park13-expansion.mjs`, `tests/legacy-damage.mjs`, `tests/expansion3-game-poc.mjs`) — **All PASS**.
- `qa/street-surface-contract.mjs` — **PASS**.

### Paired ANGLE D3D11 Hardware Benchmark (`tools/disaster-game-benchmark.mjs`)
Measured in headless Microsoft Edge (`--use-gl=angle --use-angle=d3d11`, `1280x720`) via `window.__DD_BENCHMARK`:

| Mode | Flight p50 / p95 (ms) | Barrages p50 / p95 (ms) | Destruction p50 / p95 (ms) | Night p50 / p95 (ms) | Median Draw Calls (Flight) | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| `disabled` (`16fe8e4b` parity) | 19.6 / 38.2 | 26.5 / 164.0 | 24.6 / 47.6 | 21.1 / 33.5 | 1383 | 0 |
| `mobile` (`detail=0`) | 17.9 / 60.8 | 23.4 / 159.0 | 23.5 / 33.3 | 21.9 / 32.9 | 1386 | 0 |
| `balanced` (`detail=1`) | 18.6 / 66.1 | 26.2 / 168.6 | 25.3 / 33.3 | 22.7 / 46.0 | 1388 | 0 |
| `cinematic` (`detail=2`) | 17.5 / 59.4 | 27.5 / 138.6 | 27.3 / 43.8 | 23.0 / 39.8 | 1387 | 0 |

### Live In-Browser Gameplay Checks (Verified Across All 4 Modes)
- **School Impact & Damage Ownership:** `stageSchoolMeteor()` -> `hp` drops `100 -> 86`, `owner === 'school'` on all 4 modes.
- **Meteor Interception & Fragmentation:** `stagePlayerInterception(0.7, false)` -> cleanly intercepts/removes meteor on all 4 modes.
- **T04.3 Water Suppression:** `waterVisualAudit()` -> `enabled: false`, `waterBillboards: 0` across all 4 modes and all 9 visual audit scenarios.

### Visual Comparison Plates
- `docs/preview13/evidence-disaster-realism/compare-01-meteors-and-impacts.png`
- `docs/preview13/evidence-disaster-realism/compare-02-fires-and-destruction.png`
- `docs/preview13/evidence-disaster-realism/compare-03-aerial-night-finale.png`
- Raw captures & JSON telemetry: `docs/preview13/evidence-disaster-realism/{before,after,benchmark-results.json}`
