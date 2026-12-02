# Preview 13 Director Assignment — Neighborhood Expansion, Geographic Accuracy & Architectural Completeness

- **Repository**: `erin6374/dragon-defense-play`
- **Candidate Branch**: `work/preview13-viewer-neighborhood-expansion` (branched cleanly from preserved environmental realism commit `2cc70c8f5c943207d6b5876c7c38bb94b0afbfea`, without modifying `work/preview13-environmental-realism`, `staging/preview13-c02`, `work/preview13-visual-world`, or frozen baselines)
- **Preserved Environmental Realism Commit**: `2cc70c8f5c943207d6b5876c7c38bb94b0afbfea` (untouched on `work/preview13-environmental-realism`)

---

## 1. Geographic Completeness Audit & Calibration

### Authoritative Real-World Calibration
- **Reference Origin** (`broad-street/map-accuracy.mjs`): `39.984708102796, -75.1566156804781`, bearing `9.3°`.
- **Affine Similarity Fit Against Existing Surveyed BINs** (`202` matched footprints across `mapped-data.json` + `park13-GIS-precise-20261127.json`):
  - Calibration RMSE: **`0.2741 m`** (`MaxErr = 2.9141 m`).
- **Surveyed Municipal Data Sources Ingested**:
  - City of Philadelphia `LI_BUILDING_FOOTPRINTS` (`3,139` polygons inside bbox `lon ∈ [-75.1620, -75.1518]`, `lat ∈ [39.9802, 39.9922]` -> Viewer `X ∈ [-980, +680]`, `Z ∈ [-560, +560]`)
  - City of Philadelphia `Parking_lot___Vacant_Land_Map_WFL1` (`838` parcels verified so genuinely vacant land/parking lots are NOT filled with fictional buildings)
  - OpenStreetMap Overpass (`23,736` ways/nodes verifying street widths, alley segments, parks, playgrounds, churches, schools, shops, and floor levels)

### Key Audit Findings on Baseline Viewer (`broad-street/mapped.html`)
1. **Entire West Side of North Broad Street (`Z > +6`) Unmodeled**: `mapped-data.json` (40 buildings) and `district.js` (83 buildings) only covered `Z ∈ [-110.63, -19.53]`, leaving the entire West Broad Street frontage (`2000–2534 N Broad St`, Uptown Theater, James S. White Hall, Messiah College, Pavilion) and West neighborhoods (`Carlisle`, `15th`, `Sydenham`, `16th`, `17th`) empty.
2. **East Blocks Beyond N Park Ave (`Z < -110`) & Outer North/South Missing**: While `park13-GIS-precise-20261127.json` existed on disk, `N 13th St`, `N Clarion St`, `N 12th St`, `N Camac St`, North Broad Station (`2601 N Broad`), SERC (`48.7m`), Engineering (`56.15m`), Gladfelter (`53.36m`), Liacouras Center (`27.22m`), Duckrey School, and Stanton MS were unrendered in `mapped.html`.
3. **Preserved Vacant/Parking Parcels Verified**: Official Philadelphia GIS confirms `2213-15 N Broad` (`1508 N 8TH STREET LLC`), `2229 N Broad` (`BLACK UNITED FUND OF PENN`), `2250 N Broad`, `2334 N Broad`, `2340 N Broad` are `VAC LAND COMM.`, and `2319 N Broad`, `2326-30 N Broad` (`KAPPA ALPHA PSI`) are commercial parking lots. None were fabricated into fictional buildings.
4. **Height Audit on Existing Preserved Records (`mapped-data.json`)**: Recorded verbatim in `docs/preview13/neighborhood-geographic-inventory.json` (`preservedExisting.heightAudit`) — e.g. `1005656` (`2101-07 N BROAD ST` Berean Church: Viewer row height `16.76m` vs City L&I spire `max_hgt 27.45m`; `church()` spire already rises to `27.2m`), `1003073` (Tech Freire roof `27.13m` vs bulkhead `28.99m`), `1544523` (`2413-29 N Broad`: `17.37m` vs `20.88m`). Existing IDs and geometry were preserved untouched per Section 8.

---

## 2. Expanded Neighborhood Deliverables & Detail Hierarchy

| Deliverable File | Role |
| --- | --- |
| [broad-street/expanded-neighborhood-data.json](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/broad-street/expanded-neighborhood-data.json) | Complete calibrated `2,972`-building + `1,048`-road + `844`-open-space Viewer source dataset (`1,510 KB`) |
| [broad-street/expanded-neighborhood.mjs](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/broad-street/expanded-neighborhood.mjs) | 12-sector spatial renderer (`Zones A/B/C`), vertex-colored masonry/roof extrusions, instanced windows/lintels/cornices/doors/stoops, landmarks, distance LOD, Night/Room toggle, reusing `environmental-atlases.js` and `surface-realism.js` |
| [broad-street/mapped.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/broad-street/mapped.js) | Integrated `buildExpandedNeighborhoodLayer` (enabled by default; `?expanded=0` A/B opt-out), `setNight`, `updateLOD`, and `window.__BSV_QA` inspection camera API |
| [broad-street/expanded-neighborhood-audit.mjs](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/broad-street/expanded-neighborhood-audit.mjs) | Automated geometry, ID, overlap, landmark, finite-matrix, LOD, night-mode, and `T04.4` exporter audit |
| [broad-street/expanded-t044-manifest.json](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/broad-street/expanded-t044-manifest.json) | Pre-transformed game-coordinate placement export (`Viewer + [255.88, 0, 22.06]`) for `T04.4` intake |
| [docs/preview13/neighborhood-geographic-inventory.json](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/docs/preview13/neighborhood-geographic-inventory.json) | Complete address, BIN, stable ID (`li-<bin>`), zone, coordinates, confidence, and completion estimate inventory |

### Three-Zone Coverage (`2,972` Newly Added Buildings, `1,048` Road Segments across `53` Named Streets, `844` Open Spaces)
- **ZONE A — Primary Gameplay Area (`600` buildings)**: Complete West Side of N Broad Street (`2100–2500` even), Uptown Theater (`2240-48 N Broad`, `32.07m` + Art Deco pylon tower, vertical glowing blade & marquee), James S. White Hall (`2112-50 N Broad`, `18.25m`), New Psalmist Baptist, Moore's Memorial Baptist, Greater Agape Church, Church of God at Mt Sinai, Rosen Hillel Center, Susquehanna–Dauphin, Diamond, Watts, Park Ave & 13th St infill. Individual polygon footprints, masonry shading, window/lintel grids, cornices, storefronts, doors/stoops, and rooftop units.
- **ZONE B — Surrounding Neighborhood (`834` buildings)**: `12th`, `13th`, `15th`, `16th`, `Cumberland`–`Berks` residential rowhouses & institutional anchors: Tanner G. Duckrey Public School (`14.74m`), Edwin M. Stanton MS (`20.65m`), Winchester Playground Building, SERC (`48.7m`), Biology-Life Sciences (`23.66m`), Shusterman Hall (`13.83m`), Temple Pavilion (`13.85m`), Evangelistic United Church (`12.18m`), Highway Temple of Love.
- **ZONE C — Distant Urban Landscape (`1,538` buildings)**: Broader North Philadelphia & Temple context out to `[-980..+680] x [-560..+560]`, including North Broad Street Station (`24.0m` + limestone portico), Engineering Building (`56.15m`), Gladfelter Hall (`53.36m`), Liacouras Center (`27.22m`), Liacouras/Montgomery/Bell Garages, Epiphany Fellowship Church (`24.02m`), Foster Memorial Baptist (`16.15m`), and Police 22nd District. Merged per-sector vertex-colored shells with distant detail culling.
- **Preserved Skyline**: Main game Philadelphia Skyline (`src/game.js`) remains untouched as the separate artistic backdrop.
- **Open Spaces & Environmental Reuse**: Renders **Winchester**, **Penrose**, and **Amos Playgrounds** (lawns, courts, pitches), **Founder's Garden**, **803** surveyed vacant parcels, **5** parking lots, West Broad sidewalks (`6.2..10.6`), streetlamp/tree/parked-car instances reusing `environmental-atlases.js` and `surface-realism.js`.

---

## 3. Verification & Rendering Performance (NVIDIA GTX 1070 / ANGLE D3D11, `1280x720`)

Measured directly via Chrome CDP against `?scene=1&expanded=0` (Baseline Viewer) vs `?scene=1` (Expanded Viewer):

| View | Baseline Calls | After Calls | Net Calls | Baseline Tris | After Tris | Baseline ms | After ms | Textures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `street-school` | 3,870 | 3,917 | +47 | 704,867 | 1,076,897 | 10.1 | 11.7 | 18 -> 18 |
| `street-west-broad` | 74 | 135 | +61 | 77,080 | 467,074 | 2.2 | 3.7 | 18 -> 18 |
| `street-uptown-theater` | 645 | 720 | +75 | 142,028 | 549,358 | 55.1 | 53.4 | 26 -> 26 |
| `aerial-facing-north` | 4,953 | 4,991 | +38 | 791,507 | 898,521 | 21.1 | 19.1 | 38 -> 38 |
| `aerial-facing-south` | 5,114 | 5,137 | +23 | 1,143,966 | 1,246,340 | 192.4 | 207.1 | 57 -> 57 |
| `aerial-facing-east` | 4,504 | 4,563 | +59 | 762,747 | 1,282,121 | 15.3 | 12.4 | 57 -> 57 |
| `aerial-facing-west` | 362 | 435 | +73 | 94,398 | 590,816 | 2.8 | 3.0 | 57 -> 57 |
| `rear-watts-elevation` | 219 | 256 | +37 | 98,164 | 440,854 | 1.8 | 2.4 | 57 -> 57 |
| `aerial-top-down` | 5,691 | 5,721 | +30 | 1,130,858 | 1,260,488 | 13.6 | 14.2 | 57 -> 57 |
| `night-aerial-broad` | 5,040 | 5,119 | +79 | 794,209 | 1,304,495 | 12.9 | 15.7 | 57 -> 57 |
| `night-west-broad` | 2,106 | 2,183 | +77 | 201,492 | 617,206 | 6.6 | 8.0 | 57 -> 57 |

- Notice: Adding **2,972 buildings, 1,048 street segments, 844 open spaces, and 53,144 instanced architectural details** increased Viewer draw calls by only **`+23` to `+79` calls** with **zero additional textures** (`57 -> 57`) and **`11.7ms`–`15.7ms`** typical GPU frame time on GTX 1070 (existing `aerial-facing-south` high draw time `~192ms->207ms` stems from existing baseline `mapped-geometry` draw call volume toward Temple/South).
- **Automated Audits Passed**:
  - `broad-street/expanded-neighborhood-audit.mjs`: `pass: true` (`overlapsPreserved: 0`, `nonFinite: 0`, `meshCount: 116`, `instancedCount: 78`, `totalInstances: 53144`, `t044ManifestCount: 2972`)
  - `broad-street/full-scene-startup-audit.mjs`: `pass: true` (`nonfinite: 0`)
  - `broad-street/district-contact-audit.mjs`: `secondaryFailures: 0`, `invalid: 0`

---

## 4. Integration Instructions for T04.4 & Known Limitations

1. **Viewer Opt-Out Flag**: Pass `?expanded=0` to `broad-street/mapped.html` to revert strictly to the pre-expansion 123-record Viewer for isolated visual comparisons.
2. **T04.4 Game-Side Intake**: Consume `broad-street/expanded-t044-manifest.json` (which pre-applies `[255.88, 0, 22.06]` Viewer-to-game translation) or batch Zone A/B/C footprints from `broad-street/expanded-neighborhood-data.json` into `src/rendering/` sector groups on top of `2cc70c8` (`src/rendering/environment/`) without altering `T01` destructible owners (`park13`) or `T04.3` water gating.
3. **Remaining Gaps / Limitations**:
   - **Coverage Bounds**: Area beyond `[-980, +680] x [-560, +560]` (north of Lehigh Ave / south of Girard / east of 11th / west of 18th) remains outside this neighborhood bbox.
   - **Facade Specificity**: Building outlines and heights for all `2,972` added parcels are **surveyed municipal GIS geometry (`max_hgt`)**, and landmarks (`Uptown Theater`, `White Hall`, churches, schools, Temple halls) carry typological detailing; individual non-landmark Zone A/B rowhouse window pane arrangements remain typological approximations until individual street-level photo matching completes.
   - **Existing Baseline 40/83 Deltas Preserved**: Existing `mapped-data.json` / `district.js` structures were intentionally preserved untouched (`heightAudit` notes eave vs municipal roof `max_hgt` differences).
