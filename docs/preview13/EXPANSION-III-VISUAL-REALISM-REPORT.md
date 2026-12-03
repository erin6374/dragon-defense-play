# Preview 13 — Expanded Neighborhood Visual Realism & Game Presentation Report

**Isolated Experimental Visual Branch:** `work/preview13-expansion3-visual-realism`  
**Preserved Rollback Candidate:** `work/preview13-expansion3-game-poc` @ `de804b0da8aafdccd4f9b8908d5a7a60ecbf4fd9`  
**Protected Ownership Preserved:** `staging/preview13-c02@59e63f45`, `work/preview13-visual-world@02ee016a` (T04.4), `work/preview13-performance@9c228548` / `7fe9513d` (DD-13 PERF01), `work/preview13-neighborhood-expansion-v3@0b17fff`  
**Coordination Notice:** [Issue #8 Comment #7369826282](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7369826282)

---

## 1. Completed Milestones (1–8)

### Milestone 1 — Multi-Perspective Gameplay Visual Audit (`docs/preview13/evidence-visual-realism/before/`)
Captured 8 real ANGLE D3D11 views (`1280x720`, `0` errors) from `de804b0d` (`street-level`, `dragon-flight`, `north-facing`, `south-facing`, `park13-midground`, `aerial`, `deep-night flight`, `deep-night aerial`) and diagnosed 6 primary defects:
1. Binary hiding of all 414 West-Broad corridor buildings (`corridorOccluderGroup.visible = false`) left a bare beige wasteland along North/South Broad views (`03-north-facing-broad`, `04-south-facing-broad`).
2. Tall Zone C slabs (`12.5m–24m+`) lacked perimeter window grids, pilasters, cornices, and rooftop penthouses.
3. Exposed Zone B corridor end/flank walls lacked fenestration, leaving blank tan/grey side planes.
4. Neon-green park pads and single-sphere trees created artificial miniature contrast in midground/aerial views.
5. Distant night buildings (`>380m` & `wideOverview`) were dark because lit windows shared `detailGroup` culling.
6. Hard distant edges lacked atmospheric depth compression into the relocated Philadelphia skyline (`Z = -1020`).

### Milestone 2 & 3 — Foreground, Midground & Skyline-Preserving Realism ([philadelphia-rowhouse-system.mjs](../../broad-street/philadelphia-rowhouse-system.mjs), [expanded-neighborhood.mjs](../../broad-street/expanded-neighborhood.mjs))
- **Foreground Corridor & Flanks:** Added exposed flank/end-wall fenestration & stone lintels for Broad/Park-adjacent Zone B buildings (`|cz| < 185`) + dark slate/bronze storefront signboard fascias, preserving all verified foreground `mapped-data` & `park13` destruction geometry.
- **High-Rise & Midground Breakup:** Upgraded Zone C buildings `h >= 12.5m` with multi-bay recessed window grids, ~25% seeded warm/cool night rooms, corner masonry pilasters (`h >= 20m`), belt courses, cornice parapets, and stepped rooftop penthouse/mechanical bulkheads (`h >= 14m`) + varied rooftop HVAC units on Zone C midground blocks (`area >= 95`).
- **Natural Masonry & Roof Palette Normalization:** Clamped saturated pastel wall tones via `normalizeMasonryHex` toward weathered Philadelphia brick, brownstone, limestone, and slate; deepened tar/slate rooftop shades (`[0x32353b .. 0x51413a]`).

### Milestone 4 — Smooth Camera Corridor Sightline System ([expansion3-atmosphere-exp.js](../../src/rendering/expansion3-atmosphere-exp.js), [expansion3-game-adapter.js](../../src/rendering/expansion3-game-adapter.js))
- Replaced the binary `corridorOccluderGroup.visible` cutoff with a perspective-matched **screen-door 4x4 Bayer sightline aperture shader** (`uExp3CorridorEye`) on dedicated `corridorMats` clones:
  - In **North-facing (`03`)** & **South-facing (`04`)** views (`camZ = 46`): `wedgeHalf` narrows to `20m`, keeping **West Broad Street lined with authentic rowhouses, commercial buildings, and high-rises on both sides** (`compare-01-corridors.png`).
  - In **Side-scrolling gameplay (`camZ = 114`)**: `wedgeHalf` smoothly clears the full `16:9` street-camera aperture (`40m–185m`) with zero left/right edge clipping (`01-street-level-day.png`), then smoothly reveals West Broad solidity as Paulo climbs (`56m -> 92m`).

### Milestone 5 & 6 — Environmental Materials, Foliage, Glazing & Isolated Atmospheric Perspective
- **Masonry, Asphalt, Concrete & Urban Turf (`patchExpansion3Material`):** Added world-space brick/limestone coursing & base ground dampness, asphalt aggregate grain, concrete sidewalk expansion joints, Fresnel sky-reflection architectural glazing (`roughness: 0.17, metalness: 0.10`, DD-11 `#7356007865` aligned), multi-lobed organic tree crowns (`createClusteredCrownGeo`) with varied oak/olive shades, and muted organic park turf (`groundPadMat`).
- **Nighttime Window Coherence (0 Extra Dynamic Lights):** Separated `windows-lit` into `sec.litGroup` (visible up to `1,150m` even in aerial views!) with seeded warm amber/warm white/cool office instance tones (`LIT_ROOM_TONES`) and `emissiveIntensity: 1.60 * activeGlow`, plus patched `landmarkSignMats` & `marqueeGlowMat`.
- **Isolated Atmospheric Perspective (`?exp3Atmos=1`, toggling cleanly via `?exp3Atmos=0`):** Distance-banded horizon contrast compression (`170m–520m` midground softening, `520m–1280m` cool-scatter mist synced live to `scene.fog.color`) inside Expansion III materials only—never modifying DD-11's `visual-world.js`, DD-13's `perf01/`, `scene.fog`, or meteor/dragon contrast.

---

## 2. Verified A/B Gameplay Benchmarks & Test Suite (`0` Runtime Errors)

Measured on Windows `msedge.exe` (ANGLE D3D11 WebGL, `1280x720`, `benchmark=1`) via [expansion3-game-benchmark.mjs](../../tools/expansion3-game-benchmark.mjs):

| Scenario | Metric | C02 Baseline (`59e63f45`) | Expansion III Visual Realism | Delta |
| --- | --- | ---: | ---: | --- |
| **Ordinary Flight** | Mean / P95 Frame | `27.66 ms` / `34.9 ms` | **`25.80 ms`** / `37.8 ms` | `-6.7%` faster mean |
| | Max Render Submit | `257.7 ms` | **`76.1 ms`** | **`-70.5%` peak render stall** |
| | Max Draw Calls | `1343` | `1438` (`+95`) | `8,517` buildings + night windows |
| **Meteor Barrages** | Mean / P95 Frame | `204.95 ms` / `1140.6 ms` | **`82.29 ms`** / **`446.8 ms`** | **`-59.8%` faster**, T04.3 water off |
| | Mean / Max Render | `194.41 ms` / `1135.4 ms` | **`72.57 ms`** / **`612.4 ms`** | **`-62.7%` mean** / **`-46.1%` max** |
| **Building Destruction** | Mean / Max Frame | `31.93 ms` / `621.7 ms` | **`22.18 ms`** / **`33.8 ms`** | `0` stalls >= 50ms, School HP `46%` |
| **Cinematic Transitions** | Mean / Max Frame | `23.89 ms` / `320.8 ms` | `25.49 ms` / `478.4 ms` | Night + Aerial `128m` + Subway flood intact |
| | Water Audit | `enabled: false` (`418` blocked) | `enabled: false` (`922` blocked) | T04.3 suppression 100% preserved |

- **Automated Regressions (`7/7 PASS` + Street Surface PASS):** `tests/expansion3-game-poc.mjs`, `tests/park13-integration-audit.mjs`, `tests/preview13-legacy-damage.mjs`, `tests/t01-destruction.mjs`, `tests/t04-visual-world-2.mjs`, `tests/t043-water-visuals.mjs`, `qa/street-surface-contract.mjs`.

---

## 3. Matched Before-and-After Comparison Plates (`docs/preview13/evidence-visual-realism/comparisons/`)
1. [compare-01-corridors.png](evidence-visual-realism/comparisons/compare-01-corridors.png) — North & South Broad St corridors (West corridor restored cleanly via perspective eye-wedge + articulated tall slabs)
2. [compare-02-street-flight.png](evidence-visual-realism/comparisons/compare-02-street-flight.png) — Street-level & Dragon flight masonry, glazing, signage, and foliage upgrades
3. [compare-03-aerial-midground.png](evidence-visual-realism/comparisons/compare-03-aerial-midground.png) — Midground flanks, darker tar/slate rooftops, organic turf & horizon atmospheric depth
4. [compare-04-night-cityscape.png](evidence-visual-realism/comparisons/compare-04-night-cityscape.png) — Warm/cool night window illumination across corridors to the skyline (`0` dynamic lights added)

---

## 4. DD-10 & DD-11 Integration Patches & Coordination Notes
- **Incremental Visual Realism Patch (vs `de804b0d`):** [`handoff/patches/expansion3-dd10-dd11-visual-realism.patch`](../../handoff/patches/expansion3-dd10-dd11-visual-realism.patch)
- **Full Game Integration Patch (vs `staging/preview13-c02@59e63f45`):** [`handoff/patches/expansion3-full-c02-patch.patch`](../../handoff/patches/expansion3-full-c02-patch.patch)
- **DD-11 Coordination:** `uExp3AtmosEnabled` sits exclusively inside Expansion III materials (`expansion3-atmosphere-exp.js`) and syncs `uHazeColor` directly from `scene.fog.color` so `visual-world.js` & `camera` FOV remain 100% under DD-11 ownership.
- **DD-13 Coordination:** `expansion3-game-adapter.js` prewarm hook uses default-framebuffer `1x1` scissor compilation scoped only to `?expansion3=1` and leaves `src/rendering/perf01/` & `qa/perf01/` untouched for unified DD-13 PERF01 wiring.
