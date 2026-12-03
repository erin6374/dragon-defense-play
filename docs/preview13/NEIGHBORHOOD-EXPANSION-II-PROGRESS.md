# Neighborhood Expansion II — Continuous Remote Progress Record

**Repository:** `erin6374/dragon-defense-play`  
**Active Branch:** `work/preview13-neighborhood-expansion-v2`  
**Preserved Base Branches (Unmodified):**
- `work/preview13-environmental-realism` @ `2cc70c8f5c943207d6b5876c7c38bb94b0afbfea`
- `work/preview13-viewer-neighborhood-expansion` @ `491d13baef1a8d68cc0e12c4fe7c06f767e24e15`
- `staging/preview13-c02` (`59e63f4560820f3b7c0a1f3cf3309727bb885b2c`), `work/preview13-visual-world` (`02ee016a5689dcb86931603996f62aa6b9d2402c`), and frozen baselines untouched.

---

## Completed Milestones (`1–10`)

- **Mandatory First Step — Remote Publication:** Published & verified `2cc70c8` and `491d13b` via fresh remote clones; posted Issue `#8` comment `#7363074292`.
- **Milestone 1 — Architectural Audit (`docs/preview13/architectural-audit-v2.json`):** Audited all `2,972` prior records against official City Vacant Land (`5,597` parcels), `LI_BUILDING_FOOTPRINTS` (`15,755`), `assessments.js`, and OSM Overpass. Removed `69` demolished parcels matching verified `VAC LAND`, refined `41` classifications & `466` floor counts, enforced honest 5-tier completeness classifications (zero unverified 100%), and built a `150`-item prioritized Zone A queue.
- **Milestone 2 — Zone A Reconstruction (`616` detailed Zone A buildings):** Individualized storefronts, awnings, raised stoops, iron railings, lintels/sills, basement windows, and rear/alley openings across N Broad, Susquehanna, Dauphin, Diamond, Watts, Park Ave & 13th St.
- **Milestone 3 — Landmark Reconstruction (`broad-street/neighborhood-landmarks-v2.mjs`, `112` landmarks):** Uptown Theater (Art Deco stepped tower, illuminated blade, marquee, auditorium stagehouse), North Broad Street Station (6-column Doric portico & vaulted skylight), Philadelphia Military Academy at Elverson (cupola tower, brick gate piers & wrought-iron perimeter fence), The Liacouras Center, SERC/Engineering, `70` churches/mosques (bell towers/spires/domes/stained-glass lancets), schools & civic structures consolidated into `11` GPU draw batches.
- **Milestone 4 — Philadelphia Rowhouse Architecture System (`broad-street/philadelphia-rowhouse-system.mjs`, `1,838` templated rowhouses):** `7` architectural families (`porch-front-2s`, `bay-window-brownstone-3s`, `italianate-brick-3s`, `trinity-2s`, `stone-front-2s`, `corner-mixed-3s`, `setback-row`) with projecting oriel box bays, covered front porches, bracketed/mansard cornices, iron stoop railings, and rear ells.
- **Milestone 5 & 6 — Geographic, Street, Rail & Terrain Expansion:** Extended bounds to `Viewer X ∈ [-1240, +960], Z ∈ [-780, +780]` (`3.43 km²`, `30` LOD sectors) with **`8,681`** surveyed buildings (`+5,709` net beyond `491d13b`), `2,460` road segments across `101` named streets, `460` SEPTA Regional Rail / viaduct bridge segments, and `2,922` open spaces (`10` parking lots, `2,760` vacant lots, `152` parks/playgrounds/pitches). Preserved existing Philadelphia skyline untouched.
- **Milestone 7 — Major Performance Optimization (`broad-street/viewer-optimizer.mjs`):** Reduced `aerial-facing-south` draw calls by **`91.2%`** (`5,154 -> 454`, warm GPU `12.7 ms -> 2.3 ms`, cold `191.4 ms -> 92.6 ms`), `street-school` by **`91.5%`** (`3,944 -> 335`), `aerial-top-down` by **`87.7%`** (`5,725 -> 703`), and `long-distance-cityscape` by **`87.8%`** (`6,091 -> 743`) via Tech Freire FBX material batching (`3,395 -> 22`), spatial chunk batching, and startup shader prewarm (`52 ms`). Benchmark report & raw evidence: [BENCHMARK-OPTIMIZATION-REPORT-v2.md](./BENCHMARK-OPTIMIZATION-REPORT-v2.md) & [evidence-v2/](./evidence-v2/).
- **Milestone 8 — Game & Unity Portability (`broad-street/architecture-portability-manifest.json`, `broad-street/expanded-t044-manifest.json`, `docs/preview13/dd09-reconciliation-diff.json`, `handoff/DD-10-GAME-UNITY-INTEGRATION.md`):** Exported all `8,681` records with deterministic FNV-1a geometry hashes, LOD tiers, collision proxies, Unity static flags, explicit `Viewer` vs `[255.88, 0, 22.06]` game-space markers (`offsetApplied: false | true`), and `autoAssignDamageOwner: false`.

---

## Inventory & Verification Counters
- **Total Surveyed Added Buildings:** `8,681` (`Zone A: 628`, `Zone B: 1,723`, `Zone C: 6,330`)
- **Refined / Detailed:** `616` Zone A primary structures, `1,838` templated Zone A/B rowhouses, `112` landmark buildings
- **Photo/OSM/GIS Partial-to-Substantial Verified:** `97` (`8` substantial exterior + `89` partial); `2,460` typological; `6,124` surveyed footprint/height (`0` inflated 100%)
- **Automated Verification Suites:** `expanded-neighborhood-audit.mjs`, `full-scene-startup-audit.mjs`, `district-contact-audit.mjs`, `tests/viewer-neighborhood-expansion-v2.mjs`, `tests/environmental-realism.mjs`, `tests/preview13-legacy-damage.mjs`, `tests/t01-destruction.mjs`, `qa/street-surface-contract.mjs`, `tests/t04-visual-world-2.mjs`, `tests/t043-water-visuals.mjs`
- **Known Limitations:** Remaining `92.6 ms` cold first-visit frame on `aerial-facing-south` arises from `19` south-district CanvasTextures uploading lazily (`38 -> 57` textures); non-landmark residential facades beyond surveyed GIS + OSM tags remain typological pending individual Street View captures; bounds outside `[-1240, +960] × [-780, +780]` remain outside scope.
- **Next Recommended Batch (DD-09 / DD-10 / DD-13):** Atlas/pre-upload south-district CanvasTextures; DD-09 reconciliation review of `dd09-reconciliation-diff.json`; DD-10 selective Zone A/B intake on `work/preview13-visual-world` without double-applying `[255.88, 0, 22.06]`.
