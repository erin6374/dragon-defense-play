# Live Street Explorer 0.3.0 — LSE-03 driving checkpoint

Owner/DD-00 driving continuation receipt #7454630191. Previous 0.2.0 exact rollback 4ef0e47420749b85230a07209cd5b9995d2f21f4 retained. Architecture unchanged: C01 BSV21.1.69 + 165 Park13 records + 139 DD-10 source shells. All changes isolated to this experiment.

## Driving and time trial
Start the existing Windows launcher from the full checkout and open http://127.0.0.1:8778/experiments/live-street-explorer/. Select Drive (E); this explicitly seats the player in the parked player vehicle. Walk (E) exits at a checked clear position. W/up accelerates, S/down brakes and reverses, A/D or left/right steer, Space brakes, C switches camera, R recovers. Android: simultaneous direction buttons and separate Brake button, camera/mode/recovery buttons. Speedometer in mph, gear, surface and contact count; chase camera or approximate driver-eye view with a simple dashboard overlay. Existing procedural sedan renderer reused, no detailed cockpit or tire rigid-body model. Four fixed parked cars selected against actual source collision and road surfaces; no live traffic simulation. 120Hz bounded fixed-step bicycle model, speed-dependent steering, simplified traction, curb step rejection/slowing, spring-damped grade heave and body pitch/roll, sampled capsule collision, stop on collision, recovery clears race. Max forward 25 m/s and reverse 7 m/s; arcade defaults, not calibrated vehicle dynamics.

Start time trial in Drive mode: reset to safe start, five sequential checkpoint gates, current gate visible, elapsed and session best time. Approximate 433m Broad Street out-and-back loop with lane changes at both ends; free driving remains available. Race is disabled if actual loaded map/parked-car centerline checks fail. No opponents, timing server or persistent record. Straight segment sampling is not proof of steering feasibility at turns; no completed user-driven lap yet.

## Tests actually executed
- Initial integrated V8 source tests: 21/21 including actual full-map spawn, four parked-car clearance placements, and 873 oriented vehicle samples at <=0.5m spacing along the five course legs; all road/collision samples passed against 429 source collision polygons. HTML module body parsed with imports stripped. Pure source geometry checks, not a browser test.
- Final exact driving.mjs plus driving.test.mjs: 21/21 in connector V8 with Node assert replaced by equivalent throw-on-failure and imports stripped. Covers acceleration/braking/reverse, forward/reverse steering, capped speed, swept wall stop, sustained-contact latch, high curb stop, offroad cap, spring settling, parked car/boundary, recovery failure, race gate order/finish/cancel, deterministic step and timestep clamp. Initial contact-latch test failed, corrected and passed. To reproduce locally: node experiments/live-street-explorer/driving.test.mjs. Original walking harness retained: node experiments/live-street-explorer/collision.test.cjs.
- No actual WebGL/browser, physical Windows/Android, launcher, GPU or LAN run. No verified playable hosted preview or performance numbers.

## Browser verification checklist
1. Use full exact checkout, start server; check version 0.3.0, ready status, 165 Park13 / 139 shells, school loaded, no console errors. Inspect window.__LSE_INSPECT() for warnings, raceAvailable, parked count.
2. Walk and look, enter Drive, drive 100m on Broad, stop, reverse, steer in both directions, switch driver/chase, exit and resume walking. Check vehicle follows road grade and chase camera does not cross walls. Confirm collision with one parked car and a building; sustained contact increments once. Test curb transitions, recovery, race cancellation. Try Watts, Park, 13th where physical road/clearance permits; report blocked routes explicitly.
3. Start time trial, complete all five gates without recovery or teleport, verify best time and retry; check race rejects out-of-order gates. Record video or screenshots and exact commit.
4. Android: same-LAN opt-in server, Chrome landscape/portrait, simultaneous steer/throttle/brake and touch cancellation on backgrounding. Windows: keyboard focus and mouse lock recovery. Capture FPS, p50/p95, draws and triangles for both modes; target 30/60 FPS remains unverified.
5. Only after browser evidence improve actual route turns, collision details and camera handling. Live networking and dynamic traffic remain future work, no changes to main game.

## Previous documentation (preserved)

# Live Street Explorer 0.2.0 — LSE-02

Independent experiment; continuation receipt #7454436699; original checkpoint and rollback 3031142ea1c1ab8ff652cf3115c74aabf451c510 retained. Current scope walking only; no release promotion.

## December 6 continuation
- Base C01 7c742f75d38bd4e02a4f4f5c021d7d877302f637 / BSV 21.1.69 unchanged. Existing Park13 renderer and six source manifests (source 8c101b70d6771ac50a0a9f7dc70af6696ff94f9e) now load: 165 buildings, 343 roads, 686 sidewalks, 51 paths. Exact footprint comparison: no positive-area overlap with mapped or district records.
- DD-10 pack d957a457c028530ad2b9bb6d972d22d23c2030dc at cb6bfe4e38582858a7bed8ec07c04b614f93270a, exact shell module blob 2941eac0b98ed825b25772c0c7c4de6afd48e1e8 reused. 2,627 eligible source records: 2,471 outside bounded scope, 17 protected conflicts, 139 retained (98 opposite side, 41 modeled side). Reserved 1,471 existing footprint and route polygons. Source subset and rejection ledger in expanded-shells.json. No new architectural authoring or game staging changes. This is not the full 974-shell game selection or latest authored storefront layer. T04.4 and later authored geometry held for compatibility.
- 64m static shell sectors, offset [255.88,-.34,22.06] once; original Viewer/Park13 offset [255.88,0,22.06]. Expanded walking bounds reach 13th Street; source road/walk/path grade and road priority, approximate remaining terrain. 1.65m eye height. Combined 429 collision polygon pieces. Safe selectable Broad, Watts, Park, 13th destinations. Focus and pointer-lock exit clear inputs. Wall-clock FPS, p50/p95 frame timing, draws and triangles exposed through __LSE_INSPECT.
- 26/26 actual V8 source and logic checks passed: module-body syntax with imports stripped, real Park13 preparation, counts, IDs/census, coordinate offset, spawn and school collision, radius/hole/sliding/tunneling/bounds/movement, road grades and three destination clearances. Tested Watts (-12.34,-53.38), Park (76.65535,-93.74), 13th (3.80470,-169.89624), in game metres. No continuous route, actual browser, Android, Windows, GPU, LAN or launcher verification. No performance results. Optional layer failure is labeled with reduced destinations.
- Next: physical browser boot, continuous walking routes, grade seams, mobile multitouch, measured frame times, then isolated driving. No live network or main-game host adapter until separately approved.

## Original setup, provenance and verification instructions (0.1.0 preserved below)

# Live Street Explorer 0.1.0 — LSE-01
Independent experiment; not a Preview 13 release dependency. Owner assignment December 3, 2026. Coordination receipt #7384564396 in issue #8.
 
## Run locally
Clone or download the **experiment/live-street-explorer** branch, extract the entire checkout, and open `experiments/live-street-explorer/Start-Street-Explorer.cmd` on Windows (requires Python 3). Open http://127.0.0.1:8778/experiments/live-street-explorer/ in Chrome or Edge. Alternatively, from the repository root run `python -m http.server 8778 --bind 127.0.0.1`.
For Android on a trusted local network, run the launcher with the `lan` argument from Command Prompt. Find the PC's IPv4 LAN address using ipconfig and open http://PC-IP:8778/experiments/live-street-explorer/ on the phone. Do not expose port 8778 to the public internet. The LAN server serves the repository checkout, not just the experiment. This is not an authenticated host or a public deployment.
 
## Provenance
- Immutable delivered C01 base: 7c742f75d38bd4e02a4f4f5c021d7d877302f637; game 5.5.0-integration.11, preview13-c01-rc174-bsv21.1.69 (Director delivery #7334776804).
- C02 a66d95f1f79eb5a09ed4d0084c70f8b4b30d354d is a more recent regression candidate, not a fully accepted/delivered release.
- Existing mapped-data.json blob bf8cfeb1cba91afc042862c87fc48e6148a67856; existing mapped geometry, district assets, Review35 street surface, Review36 junctions, Review37 ground; school play mesh from base. Viewer to game offset [255.88,0,22.06] applied once. Native game rendering and the standalone Viewer assembly differ: no pixel-identical game-world claim.
- Later T04.4 and neighborhood expansion intentionally excluded pending approved source pins and compatibility gates. No main-game or shared-interface files edited.
 
## Features and boundaries
WASD/arrows, mouse lock or drag, mobile multi-pointer direction buttons and drag-look; 1.65m eye above approximate surface plan, constrained walking with 0.32m radius, footprint and courtyard collision, swept substeps, sliding, bounded corridor, 3 quality levels and wall-clock FPS/draw count, school reset. School mesh loader has a clearly labeled envelope fallback. Collision is exterior-only, not detailed stair/door/prop collision. No vehicle, traffic, simulated disaster, interiors traversal, or networking yet. Performance unknown until physical-device testing; whole pinned Viewer scene is assembled at startup. Lower quality changes framebuffer and visibility distance, not source geometry.
 
## Actual tests vs required tests
Eleven pure JavaScript checks executed in connector V8 against the exact initial inline pure functions (synthetic polygons, holes, edge buffer, wall slide, tunneling, bound clamp, diagonal normalization, forward direction, actual mapped spawn and school polygon). All passed. No WebGL browser, Android, LAN, or native Windows test executed. The repository Node harness reproduces those checks; run `node experiments/live-street-explorer/collision.test.cjs` from root. Harness not executed in Node in this batch.
 
Next verification: load page in Edge/Chrome, verify status and school mesh, walk at least 100m north/south, turn at Dauphin and Susquehanna, approach exterior wall and slide, reset and exercise quality; confirm pointer-lock recovery, simultaneous mobile look/walk, cancellation on focus loss. Record cold load time, FPS p50/p95 frame time and draws on Windows and physical Android; target 30 FPS Android and 60 FPS Windows as goals, not measured claims. Add screenshot and exact SHA evidence. Test LAN access with explicitly opted-in local server.
 
## Future isolated synchronization
Keep versioned geometry loaded independently. World identity currently exposes the exact map commit/blob, axis, offset and units; no shared interface is installed. First implement a separate local WebSocket relay with a synthetic host and observer. Proposed handshake validates protocol and map versions; reject mismatches; host snapshots include tick/time and stable entity ID/type/pose/animation; interpolation on the observer; sequenced reliable event messages for impacts/damage/craters; periodic full state for recovery. Start with dragon and day/night, then traffic and meteors, then damage/emergency state. Use local network only, bounded payloads, measured bandwidth/RTT and stale snapshot recovery. Main-game host adapter requires explicit Director approval; observer has no authority to mutate simulation. Phase 2 driving begins only after walking/browser acceptance.
