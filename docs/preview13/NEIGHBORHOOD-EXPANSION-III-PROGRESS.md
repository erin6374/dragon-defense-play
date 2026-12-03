# Neighborhood Expansion III — Continuous Remote Progress Record

**Repository:** `erin6374/dragon-defense-play`  
**Active Branch:** `work/preview13-neighborhood-expansion-v3`  
**Preserved Rollback Candidate (Untouched):** `work/preview13-neighborhood-expansion-v2` @ `daabb356b1aa7127aa46f1c81a2b2634d91b8590`  
**Preserved Base Branches (Untouched):** `staging/preview13-c02` (`59e63f4560820f3b7c0a1f3cf3309727bb885b2c`), `work/preview13-viewer-neighborhood-expansion` (`491d13baef1a8d68cc0e12c4fe7c06f767e24e15`), `work/preview13-environmental-realism` (`2cc70c8f5c943207d6b5876c7c38bb94b0afbfea`), `work/preview13-visual-world` (`02ee016a5689dcb86931603996f62aa6b9d2402c`).

---

## Milestone Progress

- **Milestone 1 (Branch Setup, 626 vs 616 Reconciliation, Geometry Audit & BEFORE Baseline):**
  - Branched cleanly from `daabb356b1aa7127aa46f1c81a2b2634d91b8590` into `work/preview13-neighborhood-expansion-v3`.
  - Built `broad-street/viewer-cdp-probe.mjs` and captured **18 matched BEFORE views** (`docs/preview13/evidence-v3/before/`) on headless Chrome/Edge ANGLE D3D11 (`1280x720`), confirming the lazy CanvasTexture cold upload stall (`117.3 ms` on `street-west-broad`, `36.6 ms` on `street-uptown-theater`, textures jumping `18 -> 24 -> 43 -> 45 -> 52 -> 57`).
  - Reconciled the **626 vs 616** Zone A discrepancy in `docs/preview13/zone-a-reconciliation-v3.json`: `628` total Zone A records = `616` templated/corridor buildings + `10` Zone A monument churches (excluded from `populateBuildingTemplates` by `isMonumentLandmark` between `4b7805a4` and `daabb356`) + `2` Zone A accessory structures (`li-1004896`, `li-1008734`).
  - Audited visual/geometric defects across landmarks, Zone A facades, sidewalks, Reading viaduct, terrain elevation (`-0.24 m`), and West Broad prop clearance.
- **Milestone 2 (Detailed Landmark Architectural Reconstruction — `broad-street/neighborhood-landmarks-v2.mjs`, `expanded-neighborhood.mjs`, `philadelphia-rowhouse-system.mjs`):**
  - Reconstructed **121** landmarks (adding missed **Shusterman Hall**, **Alliance for Progress Charter School**, and 5 smaller neighborhood churches) with zero double-rendered generic windows.
  - **Uptown Theater (`2240-48 N Broad`):** Art Deco chamfered Broad St prow, cream/green/gold terracotta frieze & pilasters, stepped ziggurat tower with fluted bronze fins, illuminated double-sided `UPTOWN` vertical blade & `UPTOWN THEATER` marquee (lamp pole collision cleared), recessed lobby & 4-story office mullions.
  - **North Broad Street Station (`2601 N Broad`) & Reading Cut:** Milford pink granite base & steps, 6 fluted Doric columns, full entablature, true triangular classical pediment + clock medallion, 3 arched portals, vaulted skylight, and Broad St Reading Main Line underpass cut + viaduct plate-girders/piers.
  - **Philadelphia Military Academy at Elverson (`2118-60 N 13th`):** Late Gothic Revival brick buttresses, multi-pane mullions, polygon-aligned castellated parapet, central Tudor entrance pavilion, cupola, and **open wrought-iron picket perimeter fence** with brick piers & stone curb (replacing solid 2.1m wall).
  - **70 Churches/Mosques & Temple Landmarks:** Pitched slate gable roofs, framed stained-glass lancets with stone tracery, buttresses, rose windows, street-verified single-front steps (party-wall adjacency checked), Liacouras Broad St glass atrium, Shusterman stone bell tower, Sullivan Hall & James S. White Hall.
  - Reconciled Zone A counter (`zoneARefinedCount: 628` = templated + Zone A landmarks + refined Zone A).
- **Milestone 3 (Evidence-Backed Refinement of 317 Zone A & Landmark Buildings — `broad-street/build-zone-a-evidence-v3.mjs`, `docs/preview13/zone-a-evidence-catalog-v3.json`, `philadelphia-rowhouse-system.mjs`):**
  - Individually audited and refined **317** buildings (`121` landmarks + `49` primary N Broad Zone A + `107` cross-street Zone A + `40` assessed/corner Zone A) against `LI_BUILDING_FOOTPRINTS`, OPA `assessments.js`, and researched historical/photo sources — strictly enforcing honest provenance (`12` substantially photo-verified, `86` partially photo-verified, `221` surveyed GIS/typological refined, `0` inflated).
  - Added multi-pane double-hung **window sashes & mullions** (`window-sashes`), **storefront granite bulkheads, transoms & bronze mullions**, grounded **porch piers, steps, balustrades & fascia**, slender tubular **wrought-iron stoop handrails**, **mansard dormers**, **brick chimneys**, vertex-colored **stone plinths & horizontal masonry coursing**, and **exposed corner/rear-alley elevations** across all `628` Zone A structures.
- **Milestone 4 (Ground-Level Street Realism, Sidewalks, Terrain Continuity & Overlap Fixes — `broad-street/expanded-neighborhood.mjs`, `philadelphia-rowhouse-system.mjs`, `neighborhood-landmarks-v2.mjs`):**
  - Grounded all `8,681` building extrusions (`baseY = -0.26 m` foundation plinths), `2,460` road slabs, sidewalks, and `2,922` open spaces directly into `baseTerrain` (`y = -0.24 m`), eliminating floating ground gaps while preserving exact surveyed roof elevations.
  - Built intersection-aware sidewalk trimming (`roadEndGrid` + `crossRoadHalfWidthAt`) so concrete sidewalks terminate cleanly at perpendicular curb lines without cutting across asphalt intersections, plus Zone A crosswalk striping.
  - Added building-polygon & marquee clearance filtering (`propClearOfBuildings` + Uptown Theater span exclusion) for West Broad streetlamps and trees, plus Uptown Carlisle St stagehouse brick pilasters & stage-exit doors.
  - Reconciled `zoneARefinedCount` to exact **`628 / 628`** (`608` templated/corridor + `19` Zone A landmarks + `1` rooftop skylight/parapet).
- **Milestone 5 (South-District CanvasTexture Stall Elimination & Source-to-Game Compatibility — `broad-street/viewer-optimizer.mjs`, `mcdonalds-finishes.mjs`, `portability-export.mjs`, `expanded-neighborhood-audit.mjs`, `handoff/DD-10-GAME-UNITY-INTEGRATION.md`, `tests/viewer-neighborhood-expansion-v3.mjs`):**
  - Eliminated the south-district `CanvasTexture` upload stall (`street-west-broad`: **`117.3 ms -> 1.6 ms`** cold `-98.6%`; `street-uptown-theater`: **`36.6 ms -> 0.9 ms`** cold `-97.5%`; `aerial-facing-south`: **`1.7 ms`** cold vs `92.6 ms` in Expansion II) by deduplicating/caching `mcdonalds-finishes.mjs` textures at 0.5x canvas scale and pre-uploading all `58` scene textures via `renderer.initTexture()` + multi-frustum default-framebuffer `1x1` scissor prewarm (`tex = 58` across all 18 views).
  - Removed coarse `roughness * 10` quantization in `optimizeStaticSubtree` (`toFixed(3)` parity per DD-13).
  - Upgraded `architecture-portability-manifest.json`, `expanded-t044-manifest.json` (`schemaVersion: 3.0.0`, `offsetApplied: true` guard), and `docs/preview13/dd09-reconciliation-diff.json` with `317` individually reviewed Expansion III records, `foundationBaseY: -0.26`, sash/roof colors, and strict `autoAssignDamageOwner: false`.
  - Added `tests/viewer-neighborhood-expansion-v3.mjs` (`13/13` tests passing across v2 + v3 + env realism + legacy damage + T01 destruction).
- **Milestone 6 (In Progress):** Matched Before-and-After photographic comparisons, full regression suite & final remote verification.
