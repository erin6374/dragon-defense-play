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
