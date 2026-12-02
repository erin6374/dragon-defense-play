# Preview 13 Director Assignment — North Broad Street Environmental Realism

- **Candidate Branch**: `work/preview13-environmental-realism` (branched from `origin/staging/preview13-c02` @ `59e63f4560820f3b7c0a1f3cf3309727bb885b2c`)
- **Ownership / Overlap Check**:
  - Verified against `origin/director/preview12-assignments:director/assignments.json` (`P13-D05`, `9bc7f06c`) and Coordination Issue `#8`.
  - `T04.4` GLB derivative work on `work/preview13-visual-world` (`02ee016a`, Claim `#7337383770`) is preserved untouched and un-duplicated.
  - Review35/37/38/39/40 public-realm geometry, active traffic simulation (`roads-corridors.js`), water suppression (`waterVisualsEnabled === false`), and damage/crater ownership (`patchCraterDiscardShader`) are preserved intact.

---

## 1. Reusable Modules & Integration Points

1. [src/rendering/environment/environmental-placement-data.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/src/rendering/environment/environmental-placement-data.js)
   - `buildEnvironmentalPlacements({ buildings, schoolBounds })`: Deterministic seeded manifest anchored to `VIEWER_TO_GAME_X = 255.88`, `VIEWER_TO_GAME_Z = 22.06`, `curbAt`, Review35 `DRIVEWAY_MOUTHS`, Review37 lot coordinates, Review38 exclusions, and active `BROAD_LANES = [10, 13.5, 19, 23]`.
   - `validateEnvironmentalPlacements(manifest, { buildings, schoolBounds })`: Spatial validator checking finite coordinates, building/school clearances, active traffic lane bounds, driveway mouths, and elevations (`validationOk: true`).
2. [src/rendering/environment/environmental-atlases.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/src/rendering/environment/environmental-atlases.js)
   - Procedural 512x512 signage/marking canvas atlas (Philadelphia green street blades, PPA permit/loading signs, accessible stall icon, yellow loading zones), chain-link diamond alpha map, radial streetlight ground pool map, and shared `bank.mats` material bank.
3. [src/rendering/environment/surface-realism.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/src/rendering/environment/surface-realism.js)
   - `applyEnvironmentalSurfaceRealism(...roots)`: World-space `onBeforeCompile` shaders chained onto existing `patchCraterDiscardShader` hooks for `asphalt` (tar crack seams, tire-track lane wear, gutter grime, roughness variation), `concrete` (1.5m x 1.7m slab joints, organic discoloration), `curb` (granite joint seams and base grime), and `paint` (scuff/fade weathering).
4. [src/rendering/environment/parked-vehicles.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/src/rendering/environment/parked-vehicles.js)
   - Instanced & LOD0/LOD1 parked fleet (`parked-sedan`, `parked-suv`, `parked-pickup`, `parked-van`, `parked-truck` with `modern`/`classic`/`crossover`/`boxy`/`crew`/`work`/`cargo`/`utility`/`box`/`freight` profiles, 12-color palette, emissive headlamps/taillamps at night).
5. [src/rendering/environment/environmental-assets.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/src/rendering/environment/environmental-assets.js)
   - `createEnvironmentalRealismSystem(THREE, scene, manifest, { buildings })`: 4-sector (`S0-north`, `S1-dauphin`, `S2-susquehanna`, `S3-south`) `InstancedMesh` renderer with `lod0`, `lod0Small` (<=135m), `lod1` (>165m or altitude >=105m), sector distance culling (>460m / >420m vehicles), and `syncBuildingVisibility` for rooftop/ground HVAC collapse sync.
6. [src/rendering/environment/day-night-controller.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/src/rendering/environment/day-night-controller.js)
   - Hooks into `updateNight(dt)` (`darkness`, `powerGrid.getBrownoutFactor()`), `updateSignals()`, `setCitySceneVisible(visible)`, `reset()`, `repairAllBuildings()`, and `renderFrame` in [src/game.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/src/game.js). Supports `?envRealism=0` opt-out flag (enabled by default).
7. [src/rendering/power-grid.js](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/src/rendering/power-grid.js)
   - Relocated utility poles off active traffic lane `z=13.5` onto inner sidewalk margins (`z=3.05` east skipping school frontage `|x| < 28`, `z=31.45` west), and consolidated static poles, crossarms, insulators, and transformers into 4 `InstancedMesh` objects while preserving `poles[]`, `lines[]`, and spark batching.

---

## 2. Asset Inventory Summary

Exact verified runtime totals inside Chrome (`window.__DD_QA.envRealismStats()`):
- **Total Placements**: `870` across `40` unique asset types (`1,968` total rendered instances across multi-material batches; `946` placements in standalone Viewer parcel build documented in [docs/preview13/environmental-asset-inventory.json](file:///C:/Users/12672/.gemini/antigravity/scratch/dragon-defense-play/docs/preview13/environmental-asset-inventory.json)):
  - **Street Infrastructure (`360`)**: Philadelphia dual-luminaire bannered streetlights (`streetlight-phila`), diagonal signal mast arms (`traffic-signal-mast`), pedestrian crossing signals (`ped-signal-post`), green street name blades (`street-name-sign`), SEPTA glass transit shelters & route poles (`bus-shelter-septa`, `bus-stop-sign`, `road-bus-zone`), fire hydrants (`fire-hydrant`), PPA pay kiosks & regulatory parking signs (`parking-kiosk-ppa`, `parking-sign`), ADA tactile curb ramps (`curb-ramp-tactile`), cast-iron manholes & gutter storm drains (`manhole-cover`, `storm-drain`), lane turn arrows (`road-arrow-straight`, `road-arrow-left`).
  - **Neighborhood Details (`346` runtime / `420` full parcel manifest)**: BigBelly solar trash/recycling stations (`trash-bin-bigbelly`), commercial dumpsters (`dumpster-commercial`), striped commercial loading zones (`loading-zone`), chain-link & ornamental metal fences (`fence-chainlink`, `fence-ornamental`), gates (`gate-metal`), safety bollards (`bollard-safety`), Jersey concrete barriers (`barrier-jersey`), ground HVAC condensers (`hvac-ground`), rooftop HVAC & rotary vents (`rooftop-hvac`, `rooftop-vent`), entrance steps & ADA ramps (`entrance-steps`, `ada-ramp`), cast-iron tree grates, broadleaf street trees & urban planters (`tree-grate`, `tree-broadleaf`, `planter-urban`), lot wheel stops & ADA bay stencils (`wheel-stop`, `lot-ada-symbol`).
  - **Surface Realism (`70` placed decals/patches + world-space shaders)**: asphalt repair patches (`asphalt-patch`), red no-parking hydrant curb paint (`curb-paint-red`), plus chained GLSL world-space weathering shaders on road, lot, sidewalk, curb, and paint meshes.
  - **Parked Vehicles (`94` runtime / `96` full parcel manifest)**: sedans, SUVs, pickup trucks, commercial cargo vans, and box delivery trucks aligned along North Broad east/west curb lanes and off-street parking lots (ArchWell Health, McDonald's, AutoZone), completely outside active traffic lanes (`BROAD_LANES = [10, 13.5, 19, 23]`).

---

## 3. Performance & Rendering Measurements (NVIDIA GeForce GTX 1070 / ANGLE D3D11)

Captured via headless Chrome CDP (`1280x720`, `?qa=1&motion=1&park13=1&visualWorld=1`) before (`origin/staging/preview13-c02` @ `59e63f45`) vs after (`work/preview13-environmental-realism`):

| View | Baseline Calls | After Calls | Baseline Tris | After Tris | Baseline p50 (ms) | After p50 (ms) | Notes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `day-school-broad` | 1,359 | 1,426 (+67) | 824,738 | 908,356 | 6.3 | 6.6 | 4/4 visible, 3 LOD0 sectors |
| `day-dauphin-west` | 1,084 | 1,105 (+21) | 704,155 | 738,555 | 4.4 | 8.2 | 4/4 visible, 3 LOD0 sectors |
| `day-susquehanna-east` | 1,165 | 1,224 (+59) | 663,887 | 789,301 | 5.6 | 11.6 | 4/4 visible, 3 LOD0 sectors |
| `day-street-close` | 556 | 669 (+113) | 543,154 | 610,546 | 3.1 | 3.7 | Close street/curb view |
| `day-lots-archwell` | 240 | 308 (+68) | 259,057 | 285,241 | 1.9 | 2.5 | Lot details + parked cars |
| `night-school-broad` | 1,640 | 1,660 (+20) | 820,316 | 865,530 | 6.3 | 7.3 | Night lamps, pools, shelters |
| `night-street-close` | 777 | 834 (+57) | 594,942 | 645,776 | 4.5 | 4.4 | Night close-up |
| `night-susquehanna-east` | 1,312 | 1,462 (+150) | 661,373 | 807,835 | 9.0 | 7.0 | Night corridor east |
| `day-high-altitude-lod1` | — | 1,159 | — | 847,223 | — | 4.2 | 0 LOD0 sectors (`lod0Sectors=0`) |

- **WebGL Runtime / Shader Errors**: `0` (`runtimeErrors: []`).
- **Water Visuals Check**: `waterAudit.waterVisualsEnabled === false` across all 11 views.
- **Draw-Call Efficiency**: Replacing legacy unbatched `cityLighting()`, `streetGlows`, and `trafficSignals` plus consolidating `power-grid.js` (~166 meshes -> 4 `InstancedMesh`es) funded 1,968 environmental instances across 381 draw objects with only +20 to +67 net draw calls in broad daytime/nighttime campus views.

---

## 4. Verification Summary

- `tests/environmental-realism.mjs`: `4/4` PASS (manifest validation against Viewer parcels & school envelope, `PowerGrid` lane clearance & instancing, chained crater + surface-realism shaders, LOD/day-night/brownout/building-collapse sync).
- `tests/preview13-legacy-damage.mjs`: PASS.
- `tests/t01-destruction.mjs`: PASS (`2186` checks).
- `qa/street-surface-contract.mjs`: PASS.
- `tests/t04-visual-world-2.mjs`: PASS (`260/260`).
- `tests/t043-water-visuals.mjs`: PASS (`waterVisualsEnabled === false` contract).
- Known pre-existing baseline failure: `tests/integration-preview-regressions.mjs` line 46 (`createFlightBurst is not defined` inside `clampDragonX..perchDragon` string slice, already present on upstream `origin/staging/preview13-c02` because `const flightBurst = createFlightBurst()` lies between lines 1221 and 1233 of `src/game.js`).

---

## 5. Integration & Opt-Out Instructions

- Enabled by default; append `?envRealism=0` to the URL query string to revert strictly to legacy streetlights, legacy traffic signals, and unpatched road shaders for A/B diagnostics.
- Do not call `applyEnvironmentalSurfaceRealism` before `patchCraterDiscardShader` on any dynamically added terrain group; chaining order ensures crater discard uniforms (`uCraterHoles`) remain active.
- Known limitations:
  - Parked vehicles are static props placed in curb lanes (`z ≈ 7.11`, `z ≈ 26.71`) and off-street parking lots; unlike active `cars[]`, parked vehicles do not deform under meteor impacts in this batch (intentionally isolated from gameplay collision ownership).
  - Rooftop mechanical props (`rooftop-hvac`, `rooftop-vent`) hide automatically on full building collapse (`damage >= 1 && fullCollapseReconciled`) and restore on `reset()` / `repairAllBuildings()`, rather than fracturing piecewise mid-damage.
