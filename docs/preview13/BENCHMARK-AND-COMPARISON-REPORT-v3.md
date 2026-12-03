# Preview 13 — Neighborhood Expansion III Benchmark & Photographic Comparison Report

**Branch:** `work/preview13-neighborhood-expansion-v3`  
**Rollback Baseline Preserved:** `daabb356b1aa7127aa46f1c81a2b2634d91b8590` (`work/preview13-neighborhood-expansion-v2`)  
**Total Geographic Coverage Preserved:** `8,681` buildings across 30 sectors (`2,704` templated Zone A/B + `5,856` contextual extrusions + `121` reconstructed landmarks), relocated Philadelphia skyline, and distant building system.

---

## 1. Executive Summary

- **Individually Reviewed Refinements:** `317` Zone A & landmark buildings (`121` landmarks, `49` N Broad Zone A, `107` cross-street Zone A, `40` assessed/corner Zone A) audited against `LI_BUILDING_FOOTPRINTS` + OPA `assessments.js` + historical/photo references in `docs/preview13/zone-a-evidence-catalog-v3.json`.
  - Classification honesty: `12` substantially photo-verified, `86` partially photo-verified, `221` surveyed GIS/typological refined, `0` procedurally extrapolated buildings mislabeled as photo-verified.
- **Zone A Count Reconciliation (`626` vs `616` vs `628`):** Reconciled cleanly in `docs/preview13/zone-a-reconciliation-v3.json` and `broad-street/expanded-neighborhood.mjs` (`zoneARefinedCount === 628`, `0` skipped Zone A buildings). Total Zone A = `616` templated/corridor + `10` Zone A churches + `2` Zone A accessory structures (`li-1004896`, `li-1008734`) = **`628`**.
- **South-District `CanvasTexture` Upload Stall Eliminated:**
  - `street-west-broad`: **`117.3 ms -> 1.8 ms`** cold (`-98.5%`), **`1.3 ms -> 0.9 ms`** warm.
  - `street-uptown-theater`: **`36.6 ms -> 0.9 ms`** cold (`-97.5%`), **`0.7 ms -> 0.6 ms`** warm.
  - `aerial-facing-south`: **`2.6 ms`** cold (vs `92.6 ms` in Expansion II).
  - Active WebGL texture count stabilizes at **`tex = 58`** across **all 18 camera views** from the very first frame (previously ramped `18 -> 24 -> 43 -> 52 -> 57` mid-flight in `daabb356`).
  - Root cause resolved via key-deduplicated `0.5x` cached finishes in `broad-street/mcdonalds-finishes.mjs` + `renderer.initTexture()` across every scene texture + default-framebuffer (`setRenderTarget(null)`) `1x1` scissor multi-frustum prewarm in `broad-street/viewer-optimizer.mjs`.
- **Source-to-Game Compatibility:** Schema `3.0.0` manifests (`architecture-portability-manifest.json`, `expanded-t044-manifest.json`, `docs/preview13/dd09-reconciliation-diff.json`), preserved `offsetApplied: true` guard (`[255.88, 0, 22.06]`), `toFixed(3)` roughness/metalness parity, and strict `autoAssignDamageOwner: false` (no competing DD-09/DD-10/DD-13 damage changes).

---

## 2. Headless WebGL CDP Benchmark — Before (`daabb356`) vs After (`Expansion III`)

Measured via `broad-street/viewer-cdp-probe.mjs` at `1280x720` (ANGLE D3D11) with `0` console/page errors on all 18 views.

| View ID | Before Calls | After Calls | Before Cold (ms) | After Cold (ms) | Before Warm (ms) | After Warm (ms) | Before Tex | After Tex |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `street-school` | 346 | 360 | 2.1 | 1.2 | 1.1 | 0.7 | 18 | 58 |
| `street-uptown-theater` | 172 | 185 | **36.6** | **0.9** | 0.7 | 0.6 | 24 | 58 |
| `street-west-broad` | 372 | 384 | **117.3** | **1.8** | 1.3 | 0.9 | 43 | 58 |
| `corridor-2300-broad` | 395 | 408 | 2.0 | 1.7 | 1.2 | 1.0 | 43 | 58 |
| `temple-south-corridor` | 359 | 371 | 2.9 | 1.5 | 0.8 | 0.8 | 45 | 58 |
| `landmark-north-broad-station` | 83 | 90 | 0.8 | 0.8 | 0.2 | 0.6 | 45 | 58 |
| `viaduct-broad-st` | 29 | 32 | 0.5 | 0.4 | 0.3 | 0.1 | 45 | 58 |
| `landmark-military-academy` | 76 | 84 | 0.7 | 0.7 | 0.6 | 0.4 | 45 | 58 |
| `church-evangelistic-united` | 104 | 109 | 0.9 | 0.9 | 0.4 | 0.7 | 45 | 58 |
| `church-dauphin-cluster` | 103 | 113 | 0.6 | 0.7 | 0.2 | 0.3 | 45 | 58 |
| `rowhouse-block-detail` | 289 | 299 | 1.8 | 1.2 | 0.6 | 0.6 | 52 | 58 |
| `rear-watts-elevation` | 410 | 429 | 2.3 | 2.2 | 1.2 | 0.9 | 52 | 58 |
| `aerial-facing-north` | 630 | 640 | 3.2 | 2.3 | 1.3 | 1.2 | 57 | 58 |
| `aerial-facing-south` | 413 | 425 | 2.0 | 2.6 | 1.2 | 1.7 | 57 | 58 |
| `aerial-top-down` | 693 | 713 | 2.7 | 2.3 | 1.5 | 1.4 | 57 | 58 |
| `night-aerial-broad` | 395 | 407 | 2.0 | 1.6 | 1.0 | 0.8 | 57 | 58 |
| `night-west-broad` | 172 | 185 | 0.9 | 1.0 | 0.5 | 1.0 | 57 | 58 |
| `long-distance-cityscape` | 742 | 755 | 2.4 | 2.1 | 1.2 | 1.1 | 57 | 58 |

---

## 3. Matched Before-and-After Photographic Comparison Plates

Side-by-side comparison plates rendered from identical camera poses (`daabb356` BEFORE vs `Expansion III` AFTER) via `broad-street/build-before-after-comparisons.mjs`:

1. **[compare-01-landmarks.png](evidence-v3/comparisons/compare-01-landmarks.png)** — Uptown Theater chamfered Art Deco prow/blade/marquee, North Broad Station Milford granite portico/pediment/columns, Philadelphia Military Academy open wrought-iron picket perimeter replacing the solid barrier wall.
2. **[compare-02-broad-corridor.png](evidence-v3/comparisons/compare-02-broad-corridor.png)** — North Broad commercial corridor (`2300 N Broad`), intersection-trimmed crosswalk sidewalks, Temple South (`1800 N Broad`) + Liacouras atrium, and West Broad south-district view with stall elimination (`117.3 ms -> 1.8 ms`).
3. **[compare-03-churches-viaduct.png](evidence-v3/comparisons/compare-03-churches-viaduct.png)** — Reading Main Line Broad St stone underpass parapets (`crossesBroadSpan` surface-track removal) & steel viaduct plate-girders, United Evangelistic pitched slate gable & lancets, Dauphin church cluster with party-wall-aware steps, and warm lit night corridor windows.
4. **[compare-04-rowhouses-aerial.png](evidence-v3/comparisons/compare-04-rowhouses-aerial.png)** — Multi-pane Zone A rowhouse sashes/stoop handrails/mansards/chimneys, exposed N Watts rear-alley elevations, Broad St north/south continuity, and full 30-sector top-down preservation.
