# Dragon Defense — Consolidated Visual Showcase & Stabilization Report

- **Branch:** `work/preview13-consolidated-showcase`
- **Base Rollback Preserved:** `ef51058c0b7f8c564f135c0a6fdc9e00d47e00f5` (`work/preview13-urban-life-realism`)
- **Cumulative Experimental Chain Preserved:**
  - `8dac333ecaa65d9de39220b5f84e655b5836b65a` (`work/preview13-cinematic-disaster-realism`)
  - `16fe8e4b598f8c413ec6fea40fb158c68acc7085` (`work/preview13-expansion3-visual-realism`)
  - `de804b0da8aafdccd4f9b8908d5a7a60ecbf4fd9` (`work/preview13-expansion3-game-poc`)

---

## Milestone Summary

### 1. Consolidated Visual Audit (`tools/consolidated-visual-audit.mjs`)
Inspected 11 gameplay camera perspectives (`before/` vs `after/`) with 0 console/runtime exceptions across Tech Freire, North/South Broad Street transitions, Park 13 west corridor, close traffic, sidewalk curbs, helicopters, disaster plumes, Wave 14 night blockade, aerial skyline overview, and Wave 15 Colossus finale:
- Identified sidewalk SEPTA bus shelter / USPS mailbox placement overlapping projecting doorway stairs (`2235-37 N Broad` at `x = -46`) and steel streetlamp / wooden utility poles standing inside Eastbound traffic lanes (`z = 13..13.5`).
- Diagnosed `+122` to `+283` draw-call overhead driven by `16` un-consolidated `parkedCars` groups (`10–12` materials each), `90`-draw `police-intersections-blockade`, and `30+` per-vehicle `ShaderMaterial` / lightbar allocations.

### 2. Architectural & Streetscape Consistency
- **Sidewalk Furniture Clearance (`src/rendering/urban-life-realism-exp.js`):** Relocated SEPTA shelters (`SHELTER_XS = [-218, -68, 29, 192]`, curb-aligned `zBase = 5.65`), USPS boxes (`MAILBOX_XS = [-198, -53, 60, 168]`), hydrants, and `EXTRA_PARKED_SPECS` clear of doorway steps, crosswalks (`>= 12m`), lamp/utility poles, and Tech Freire apron (`|x| >= 35m`).
- **Curb Pole Alignment (`src/game.js`, `src/rendering/power-grid.js`):** Aligned steel streetlamp poles (`z = 13 -> 6.35` with roadway overhang `z = 6.75`) and North Broad wooden utility poles (`curbs[0].z = 13.5 -> 6.1`) onto the north sidewalk curb edge without altering `lights`, `powerGrid` sparks, or roadway collision lanes.

### 3. Visual Optimization (`vehicle-batch.js`, `realistic-vehicles.js`, `urban-life-realism-exp.js`)
- **`batchStaticParkedCar(THREE, root)`:** Bakes static parked vehicle opaque components into **1 vertex-colored `MeshStandardMaterial`** + **1 batched glass mesh** (`2` draw calls total per parked car instead of `10–11`), and skips steering pivots & unused night headlight shader meshes on static parked cars.
- **Shared Material & GLSL Program Cache:** Cached `tailBright`, `amberLamp`, bus `destSign`, and helicopter nav materials in `kit(T)`; assigned `customProgramCacheKey` (`dd-vehicle-headlight-beam-v1`, `dd-heli-rotor-disc-v1`, `dd-heli-searchlight-v1`) so moving vehicles & helicopters share compiled GLSL programs cleanly without duplicating DD-13's `src/rendering/perf01/`.
- **Distance Culling:** Camera-X distance culling (`mobile: 75m`, `balanced: 105m`, `cinematic: 150m`) on `parkedCars` and `policeBlockades` plus headlight beam LOD suppression beyond detail range.

### Hardware Benchmark Comparison (`tools/consolidated-benchmark.mjs`, Headless Edge ANGLE D3D11)

| Mode / Scenario | Median Draws / Peak Draws | Frame P50 (ms) | Frame P95 (ms) | Render P95 (ms) | Errors |
|---|---|---|---|---|---|
| **Baseline `8dac333` — Street Traffic** | 1436 / 1478 | 18.9 | 50.5 | 15.9 | 0 |
| **Baseline `ef51058` — Street Traffic** | 1555 / 1623 | 21.7 | 38.6 | 22.2 | 0 |
| **Showcase `balanced` — Street Traffic** | **1484 / 1522** (`-71/-101` vs `ef51058`) | **19.1** | 50.3 | 18.8 | **0** |
| **Baseline `ef51058` — Emergency Response** | 1697 / 1734 | 21.1 | 35.7 | 19.5 | 0 |
| **Showcase `balanced` — Emergency Response** | **1538 / 1573** (`-159/-161` vs `ef51058`) | 23.3 | **34.8** | 22.0 | **0** |
| **Baseline `ef51058` — Night Emergency** | 1975 / 1993 | 23.7 | 431.4 | 424.3 | 0 |
| **Showcase `balanced` — Night Emergency** | **1912 / 1924** | **22.6** | **399.6** | **378.7** | **0** |
| **Showcase `cinematic` — Night Emergency** | **1838 / 1858** (`-137` vs `ef51058`) | **22.2** | 423.8 | 414.9 | **0** |

*11-Perspective Audit Draw Reduction (`before -> after`):*
- `01-tech-freire-corridor-day`: `1658 -> 1412` (`-246` draws)
- `03-south-broad-transition-day`: `2127 -> 1804` (`-323` draws)
- `06-pedestrians-parked-curb`: `1630 -> 1433` (`-197` draws)
- `09-night-emergency-blockade`: `1979 -> 1827` (`-152` draws)
- `11-wave15-colossus-finale`: `1908 -> 1808` (`-100` draws)

*Note on Night Emergency P95 (`~399–424ms`):* Observed across all three branches (`8dac333` `424.5ms`, `ef51058` `431.4ms`, `showcase-balanced` `399.6ms`) on Wave 14 first-frame transition due to base campaign military/barrage/window shaders initializing without DD-13's `perf01/` startup warmup (intentionally not duplicated here). Steady-state Wave 14 P50 runs at `22.2–22.6ms` (`~44–45 FPS`).

### 4. Cross-System Compatibility (`docs/preview13/CROSS-SYSTEM-COMPATIBILITY.md`)
Documented exact merge interfaces & spatial verification against `staging/preview13-c02` (`18931995`), `work/preview13-visual-world` (`84746125`), and `work/preview13-performance` (`7fe9513d`).

### 5. Real-Input Campaign Playability Audit (`tools/consolidated-playability-audit.mjs`)
- **Wave 1 Opening Campaign (Pure Showcase URL, ZERO `?qa=1`):** Clicked `#start`, flew Paulo (`W/A/D/S` + `Shift`), breathed fire (`Space` + cursor aim), gas (`KeyF`), gale (`KeyE`), verified `KeyP` Pause/Resume (`40.4 FPS`, `1498` draws, `0` errors).
- **Wave 6 Dusk/Night Transition:** Started via `?wave=6`, clicked `#cinematic-skip` on Chapter cutscene, verified real controls, active roadblocks (`2`), and night emergency response (`0` errors).
- **Wave 15 Finale + Defeat + `#again` Retry:** Started via `?wave=15`, fought with real controls, triggered defeat cleanly via documented harness `hitSchool(100)`, verified `GAME OVER` overlay and real click on `#again` resetting `schoolDamage = 0`, `hp = 100%`, and `0` errors.
- **Observed Upstream HUD Layout Quirk (Reported Only):** On chapter waves (`6`/`15`), `#model-status` (`top:115px`) slightly overlaps `#campaign-chapter-label` (`top:112px`). Reported cleanly to C02/HUD owner without modifying unrelated UI CSS.

### 6. Deliverable Package & One-Click Launcher
- **One-Click Windows Launcher:** [`showcase/LAUNCH-SHOWCASE.bat`](../../showcase/LAUNCH-SHOWCASE.bat) & [`showcase/launch-showcase.ps1`](../../showcase/launch-showcase.ps1) serving localhost over an open ephemeral port with `?c02=1&t01=1&expansion3=1&disasterRealism=1&urbanLifeRealism=1`.
- **Modular Patches:** [`handoff/patches/`](../../handoff/patches/) (`01-consolidated-stabilization-delta.patch` and `02-cumulative-experimental-visual-chain.patch`).
