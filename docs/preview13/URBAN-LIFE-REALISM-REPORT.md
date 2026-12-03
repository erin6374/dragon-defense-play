# Urban Life & Emergency Response Visual Realism — Implementation & Verification Report

**Branch:** `work/preview13-urban-life-realism`  
**Rollback Base (Preserved Immutable):** `work/preview13-cinematic-disaster-realism` @ [`8dac333ecaa65d9de39220b5f84e655b5836b65a`](https://github.com/erin6374/dragon-defense-play/commit/8dac333ecaa65d9de39220b5f84e655b5836b65a)  
**Target Coordination:** DD-00 Director · DD-08 (H01 / Traffic / Crowd / Helicopter Gameplay) · DD-10 Architecture Integration · DD-12 Effects · DD-13 Performance Engineering · DD-03 Integration & QA  
**Runtime Controls:** Enabled cleanly on this isolated branch; instant visual rollback via `?urbanLifeRealism=0`; LOD & light-halo tier scaling via `?disasterQuality=mobile|balanced|cinematic` or Settings graphics dropdown.  
**Source Assets & Licenses:** 100% original procedural Three.js geometry, shaders, and materials created in-repo with zero third-party asset downloads or external license encumbrances.

---

## 1. Audit Findings (`8dac333` Baseline)

Close-up gameplay camera captures (`docs/preview13/evidence-urban-life/before/`) revealed six concrete visual realism gaps:
1. **Truck/Van/Bus/Ambulance Block Silhouettes & Hidden Markings:** Box trucks and ambulances shared a uniform extruded block silhouette, and `realistic-vehicles.js` placed the ambulance cross at `z = ±0.91` inside the beveled `±0.93` mesh body so ambulances rendered as blank white bricks.
2. **Flat Emergency Identity:** Police cruisers had plain cream paint with a small roof cube, and fire engines had an inaccurate blue beacon cube rather than Philadelphia-authentic PPD (white/midnight-navy/gold) and PFD (crimson/white/gold + red/white aero lightbars) identities.
3. **Glazing Clearance & Chalky Clearcoat:** Bevel extrusion (`bevelSize: 0.055`) clipped side/windshield glass on sedans, SUVs, and vans while unmapped `MeshPhysicalMaterial.clearcoat` turned car paint overly bright pale pastel in sunlit gameplay.
4. **Static Helicopter Rotors & Hard-Edged Searchlight Cones:** Spinning blades rendered as four thin sticks without rotor motion-blur discs, and night searchlights rendered crisp geometric cone silhouettes.
5. **Uniform Metallic Pedestrians & Bare Curbsides:** `crowdRenderer` used `metalness: 0.15` across clothes and skin, pedestrians shared identical `1.55m` height and 4 muted coats, and Broad Street sidewalks had only 6 uniform parked cars with zero transit shelters or streetscape hydrants/mailboxes.

---

## 2. Architecture & DD-08 Gameplay Preservation

- **DD-08 Gameplay Authority Preserved:** Zero edits to lane planning, traffic speeds, crater evasion, responder dispatch (`dispatchFirefighters`, `fireTruckService`), helicopter rescue/ICE/crash logic (`spawnHelicopter`, `crashHelicopter`), pedestrian panic movement (`panicCrowdAt`), damage ownership (`schoolMeteorBudget`, `legacyMeteorBudget`), or T04.3 water suppression (`waterVisualsEnabled === false`).
- **Modular Files Updated / Added:**
  - [`src/rendering/realistic-vehicles.js`](../../src/rendering/realistic-vehicles.js): Distinct two-piece box trucks (`cargoGrey` body + contrast cab), SEPTA 40ft transit buses (white upper, navy lower, red/blue livery, amber LED destination sign, roof HVAC pods), Sprinter delivery vans, SUVs/wagons/sedans with recessed alloy wheels & tinted clear exterior glazing, PPD cruisers (navy hood/doors, gold beltline, push bumper, A-pillar spotlights), Type-I modular PFD Medic ambulances (step-down cab + exposed EMS box cross/stripes), PFD red/white/gold fire engines with red/white aero lightbars, sculpted news/PPD/PFD helicopters with translucent spinning `rotorBlurDisc` & feathered volumetric `searchlightCone`, and height/outfit/backpack pedestrian variety with panic crouch animation.
  - [`src/rendering/crowd-renderer.js`](../../src/rendering/crowd-renderer.js): Switched instanced pedestrian material from metallic sheen (`metalness: 0.15`) to realistic fabric (`metalness: 0.03, roughness: 0.84`).
  - [`src/rendering/urban-life-realism-exp.js`](../../src/rendering/urban-life-realism-exp.js): Static instanced Philadelphia North Broad sidewalk furniture (**6** `InstancedMesh` draws total for 4 SEPTA bus shelters, 8 curb fire hydrants, 4 USPS blue mailboxes + bike racks), 10 extra varied curb-parked vehicles (`getExtraParkedVehicleSpecs`) registered into existing `parkedCars` destruction hooks, **1 single pooled `InstancedMesh`** (`urban-vehicle-light-halos`) for alternating emergency lightbar strobes, night headlights/taillights, and helicopter anti-collision beacons with distance LOD culling (`mobile` `95m`, `balanced` `145m`, `cinematic` `190m`) and zero added `PointLight` instances.
  - [`src/game.js`](../../src/game.js): Narrow integration hooks excluding multi-pod emergency lightbar lenses from chassis batching, spawning extra curb-parked cars when `?urbanLifeRealism!=0`, syncing feathered searchlight `uOpacity`, updating `urbanLifeRealism` per frame, and exposing `window.__DD_QA.urbanLifeStats` / `setUrbanLifeRealism`.

---

## 3. Verification, Benchmarks & Before/After Evidence

### Unit & Regression Suite (`node --import ./qa/register-vendored-three.mjs`)
- `tests/urban-life-realism.mjs` — **4/4 PASS** (vehicle silhouettes & emergency lightbar pods, helicopter blur disc & feathered searchlight shader, pedestrian height/panic posture variation, furniture batching/crosswalk clearance/LOD/disabled rollback).
- Existing suite (`tests/disaster-realism.mjs`, `tests/t01-destruction-kit.mjs`, `tests/t04-visual-world.mjs`, `tests/t043-water-visuals.mjs`, `tests/park13-expansion.mjs`, `tests/legacy-damage.mjs`, `tests/expansion3-game-poc.mjs`, `qa/street-surface-contract.mjs`) — **100% PASS (10/10)**, zero skips.

### Paired ANGLE D3D11 Hardware Benchmark (`tools/urban-life-benchmark.mjs`)
Measured in headless Microsoft Edge (`--use-gl=angle --use-angle=d3d11`, `1280x720`):

| Mode | Street Traffic p50 / p95 (ms) | Emergency & Helis p50 / p95 (ms) | Night Emergency p50 / p95 (ms) | Draws (Traffic med/peak) | Errors |
| --- | --- | --- | --- | --- | --- |
| `baseline` (`8dac333` untouched) | 19.1 / 35.5 | 18.9 / 33.5 | 21.3 / 448.8 | 1434 / 1478 | 0 |
| `mobile` (`lodCap=95m`) | 20.3 / 38.6 | 22.3 / 34.8 | 23.2 / 443.7 | 1556 / 1622 | 0 |
| `balanced` (`lodCap=145m`) | 21.6 / 37.8 | 23.5 / 34.7 | 22.9 / 293.2 | 1557 / 1623 | 0 |
| `cinematic` (`lodCap=190m`) | 20.5 / 38.4 | 20.4 / 34.6 | 22.9 / 447.6 | 1555 / 1623 | 0 |

- **Live In-Browser Checks Across All 4 Modes:** `trafficActive: true`, `laneCheckRan: true`, `stageSchoolMeteor()` (`hp: 100 -> 86`, `owner: 'school'`), `stagePlayerInterception()` (`interceptWorked: true`), `waterVisualAudit()` (`enabled: false`, `waterBillboards: 0`).

### Matched Before/After Comparison Plates
- `docs/preview13/evidence-urban-life/compare-01-vehicles-and-emergency.png`
- `docs/preview13/evidence-urban-life/compare-02-pedestrians-and-curb.png`
- `docs/preview13/evidence-urban-life/compare-03-helicopters-and-night.png`
- Raw captures & JSON telemetry: `docs/preview13/evidence-urban-life/{before,after,benchmark-results.json}`
