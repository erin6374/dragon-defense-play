# Architectural Accuracy & Landmark Refinement Report (Preview 13)

- **Branch:** `work/preview13-architectural-refinement`
- **Base Rollback Checkpoint Preserved Unmodified:** `work/preview13-consolidated-showcase` @ `d08724b7b3908bef7e3df8e29405ad8fc812ed19`
- **DD-09 Audit Addressed:** Coordination Issue #8 comment `7383445304`

## 1. DD-09 Audit Resolutions (Milestone 1)

| Finding | Root Cause Found | Fix Applied | Verification |
|---|---|---|---|
| **Uptown Theater (`li-1000272`, `2240–48 N Broad`) height overrun (`41.17m` vs `32.07m`)** | Main auditorium & office extruded to full `32.07m` then stepped ziggurat stacked `+9.1m` above `b.h` | Stepped main 4-story Broad/Dauphin office & auditorium roof to `23.6m`; Art Deco terracotta ziggurat tower peaks cleanly at `32.07m <= b.h`; removed blank rear auditorium window grid | Verified peakY `<= 32.07m` in `tests/arch-refinement.mjs` & `compare-01` |
| **PMA at Elverson (`li-1002344`, `2118–60 N 13th`) cupola height (`28.64m`) & box fence (`bounds + 2.6m`)** | Fabricated cupola/drum/spire added above `b.h = 20.69m`; NRHP `#88002231` confirms Irwin T. Catharine's school has no cupola; naive `2.6m` box fence ignored parcel setbacks and DD-10 T04.4 `pma` placements | Removed fabricated cupola/spire; replaced with low recessed roof bulkhead & castellated Gothic parapet (`<= 21.31m`); aligned perimeter picket fence to `1.05m` surveyed setback and deferred south rear court `x in [-140, -116]` to T04.4 `pma` | Verified `0` spires & peakY `<= 21.34m` in `tests/arch-refinement.mjs` |
| **Generic church spires (`lines 447–482`)** | Blanket `if (isTall)` emitted box belfries + black spires + crosses across `70` `kind=church` parcels including Hillel Jewish centers, rowhouse storefront churches, mosques & Church of the Advocate | Added property-verified classifier: separates Jewish centers (`1441`/`1437 W Norris`, `Dondill Pl`), Mosque (`1319 W Susquehanna`), confirmed spireless Rayonnant Gothic (`Church of the Advocate`, `li-1000572`), 1964 modernist sanctuary (`Bright Hope`, `li-1537137`), narrow rowhouse churches, and verified corner-tower sanctuaries (`New Psalmist / Triune c.1890`) | Verified `0` spires across Hillel/Advocate/2503 Broad/Mosque/rowhouse subset |
| **Unsupported photo-verified claims (`78/84` partial + `li-1001862`, `li-1004953`, `li-1003184`)** | `build-zone-a-evidence-v3.mjs` carried stale pre-tagged photo tiers without checking external photo sources | Rebuilt via `broad-street/rebuild-arch-catalog-and-manifests.mjs`: `88` unsupported claims downgraded honestly; remaining `9` substantially & `4` partially photo-verified entries cite explicit NRHP/PHC/HABS/Temple/UEDC/Hidden City records | Automated catalog audit in `tests/arch-refinement.mjs` |
| **Game vs Manifest ground datum discrepancy** | `expansion3-game-adapter.js` mounts at `y = -0.34` while manifest reported `gameTransform.y = 0` | Explicit `groundDatumY: -0.34` in `architecture-portability-manifest.json` (`v3.1.0`) & `exclusion-and-owner-crosswalk.json`, plus `baseTerrain` `-0.24` viewer / `-0.58` game | Manifest contract test PASS |
| **164-record exclusion ledger (`8,681 -> 8,517`) & Park `2429`/`2431`** | Crosswalk between `expanded-neighborhood-data.json` (`8,681`), `park13Data` (`165`), `mapped-data` (`122`), and `district` (`39`) not enumerated | Generated `docs/preview13/exclusion-and-owner-crosswalk.json` enumerating all `164` excluded IDs (`165` Park13 minus `park13-1049205` not in `ds`), explicitly preserving Park `2429` (`li-1049207`) & `2431` (`li-1049203`) | Crosswalk & live adapter match `8681 - 164 = 8517` |

## 2. Landmark, Rowhouse & Street-Level Refinements (Milestones 2–4)

- **North Broad Street Station (`li-1067440`, `2601 N Broad`) & Reading Underpass:** Classical waiting room stepped to `15.2m` matching 1-story Doric colonnade & pediment (`<= 23.99m` upper concourse); Broad Street Reading rail underpass flanked with carved stone parapet portals & pylons.
- **E.A. Wright Bank Note Company Building (`li-1067443`, `2527–37 N Broad`):** Upgraded to 6-story Philadelphia Register brick & reinforced concrete industrial loft (`24.8m`) with cream concrete piers, industrial sash grids, and east circular tan-brick `"WRIGHT"` smokestack (`<= 36.17m`).
- **James S. White Hall (`li-1002635`, `2112–50 N Broad`) & Temple Corridor:** Updated facade palette from erroneous red brick to verified white/cream brick (`#d8d3c8`), muted Shusterman Hall leaded glazing, and gave Sullivan Hall brick/limestone penthouse trim.
- **Rowhouse & Lot Fidelity:** Aligned 2nd-story Oriel box-bay glazing to exact `bayT` offsets, added glazed door transoms + limestone entry lintels + half-brick porch knee walls across Zone A rowhouses, extended Zone B Broad/Park corridor side/rear openings to `|cz| < 260`, and added parking-lot concrete curb bumpers/stall striping plus vacant-lot street perimeter fencing.

## 3. Portability, Evidence & Verification Summary (Milestones 5–6)

- **Catalog Completeness (`698` individually reviewed records):** `9` `substantially-photo-verified-exterior`, `4` `partially-photo-verified-architecture`, `686` `surveyed-gis-typological-refined` (with zero unsupported photo-verified claims).
- **Regenerated Artifacts:** `broad-street/architecture-portability-manifest.json` (`v3.1.0`, updated `geometryHash` & `groundDatumY: -0.34`), `broad-street/expanded-t044-manifest.json`, `docs/preview13/zone-a-evidence-catalog-v3.json`, `docs/preview13/dd09-reconciliation-diff.json`, and `docs/preview13/exclusion-and-owner-crosswalk.json`.
- **Automated Tests:** `15 / 15` unit/integration tests PASS (`tests/arch-refinement.mjs`, `tests/consolidated-showcase.mjs`, `tests/expansion3-game-poc.mjs`, `tests/t043-water-visuals.mjs`, `tests/urban-life-realism.mjs`, `tests/disaster-realism.mjs`), `3 / 3` QA contracts PASS (`qa/facade-atlas-contract.mjs`, `qa/frontage-contract.mjs`, `qa/street-surface-contract.mjs`), and `broad-street/expanded-neighborhood-audit.mjs` PASS (`meshCount: 282`, `nonFinite: 0`, `overlapsPreserved: 0`).
- **Hardware WebGL Benchmark (`ANGLE D3D11`, `1280x720`):**
  - `baseline-balanced` (`d08724b7`): `46.5 FPS` (`p50=21.5ms`, `renderMsP95=23.5ms`, `draws=1442`)
  - `refinement-balanced`: **`54.6 FPS`** (`p50=18.3ms`, `renderMsP95=16.3ms`, `draws=1456`, `waterSuppressed=true`, `errors=0`)
  - `refinement-mobile`: `49.8 FPS` (`p50=20.1ms`, `draws=1450`, `waterSuppressed=true`, `errors=0`)
  - `refinement-cinematic`: `41.0 FPS` (`p50=24.4ms`, `draws=1455`, `waterSuppressed=true`, `errors=0`)
