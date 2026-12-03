# T04.4 five-site architecture

The native test ran at 01:52 EST on December 3, 2026. It compared [the Director’s baseline](https://github.com/erin6374/dragon-defense-play/commit/02ee016a5689dcb86931603996f62aa6b9d2402c) with [the tested runtime](https://github.com/erin6374/dragon-defense-play/commit/4c25052684c0bb1c28e7e5b8a154f85af789ae4e) on the Preview 13 visual-world work branch. [Raw telemetry](telemetry.zip) · [Matched captures](captures) · [Results](results.json)

## Placement and compatibility

- The importer verified the archive SHA-256 `7761935446eff76c44d71bf146512666dbd18290632e52e8a5af73e1dce1170a`, the export SHA-256 `88093bf67e7a91a7ca2d0f9ccab10bf3334e7740fd9b3914623b656155167413` and each of the 42 GLB source digests. The derivative contains 25 placements, 14 asset types, and three LODs for each asset. All 42 triangle counts matched, and the maximum GLB bounds difference was 0.0000493 m. Separate images retained their original PNG bytes and reduced the selected payload from 21.96 MB to 3.91 MB. [Viewer source](https://github.com/erin6374/tech-freire-dragon-defense/commit/f34875e7f1f788b704ab1d8f5caabe47fa0f5121) · [Source evidence](https://github.com/erin6374/tech-freire-dragon-defense/commit/37ad06340521899a3d7adcd2ec79cf53a6fa5b52) · [Asset archive](https://github.com/erin6374/tech-freire-dragon-defense/commit/a88645becbc07b101c762775f0916c7483fd53c4)
- The game applies `[255.88, 0, 22.06]` on one render root. The assets keep their source metre scale and yaw. Review35 and Review37 use the existing game street grade, and PMA uses the rendered court grade with a 34 mm apron step. All 25 support probes matched to within 1 mm. The sampled road edges and driveways stayed clear. Tech and York retained modeled clear sidewalk strips of 2.50 m and 1.94 m, with 0.765 m and 0.470 m to the active pedestrian centerline.
- The commercial vehicle placeholders seen in the Viewer are absent from this game baseline. The game probes found zero overlapping baseline meshes in the new prop footprints, and one render layer carried 25 unique IDs. Blocking a single GLB caused the entire layer to fall back to the baseline scene with its original lots and surfaces. The ordinary Start button reached active play with the 25 placements loaded and T04.3 water visuals off.
- All 25 meteor contact results agreed with the pinned baseline. The runtime retained 122 foreground parcels and 165 Park13 owners when Park13 was enabled. A traced PMA impact applied 0.15 damage to `park13-1002344` and repair restored it. Legacy commercial owner `1005655` also took damage and repaired to zero. A water-main and subway flood test produced one train and two hidden waterfalls, with zero water particles and billboards and 48 suppressed water calls.
- The five-site renderer adapts Expansion III’s spatial LOD pattern and the pinned Viewer’s exact-material geometry batching. Across 10 sectors, LOD0 reduced 943 source mesh parts to 95 draw objects for 21,404 triangles. LOD2 reduced 429 parts to 81 draw objects for 6,576 triangles. The Tech camera test selected LODs 0, 1, 2 and culled at 10, 65, 130 and 350 m. [Expansion III PoC and handoff patch](https://github.com/erin6374/dragon-defense-play/tree/de804b0da8aafdccd4f9b8908d5a7a60ecbf4fd9/handoff)

## Native performance

Edge 158 on RTX 3060, ANGLE Direct3D 11, Balanced, 960×540 browser viewport and 921×518 rendered framebuffer. The five day pairs alternated order in one browser session. Each case includes 75 warm frames per variant, using the game’s normal rendering path and `gl.finish()` after submission. Night capture used one matched pair. The short active-play pass used the regular animation loop and an assisted route.

| Day view | Baseline → candidate draws | Warm p50, ms | Warm p95, ms |
| --- | ---: | ---: | ---: |
| PMA | 123 → 154 | 1.6 → 1.8 | 2.2 → 2.3 |
| McDonald’s | 106 → 129 | 1.4 → 1.5 | 2.2 → 2.5 |
| ArchWell | 195 → 223 | 1.6 → 1.9 | 2.2 → 2.8 |
| ArchWell service | 125 → 160 | 1.3 → 1.6 | 1.8 → 2.3 |
| Tech Freire | 614 → 616 | 3.0 → 3.0 | 3.8 → 3.9 |
| York | 282 → 288 | 1.8 → 1.8 | 2.4 → 2.9 |
| Player camera | 1,367 → 1,421 | 4.6 → 5.1 | 5.6 → 6.6 |

The roughly 5.7-second active route stayed at about 60 FPS with 16.8 ms p95 on both commits. This single short route establishes observed frame pacing under the tested settings. The fixed player camera added 1.0 ms at warm p95. First-visit traces vary with shared shader cache state and still show candidate stalls above 100 ms. The strict zero-regression and cold-start gates remain open.

DD-13’s existing PERF01 warmup accepted all 268 T04.4 draw variants and apron meshes and selected 38 unique probe variants while compiling both shadow configurations. It preserved camera, viewport/scissor, target, shadow state, and current LOD selections. The candidate branch exposes the prepared meshes for PERF01. Renderer startup remains owned by DD-13. [PERF01 coordination](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7369835175) · [Tested PERF01 warmup](https://github.com/erin6374/dragon-defense-play/blob/9c228548ee48ca079cd604f66f9cb24e39fecd01/src/rendering/perf01/render-warmup.js)

The 01:53 EST interaction run exercised all four geometry and shared-warmup combinations on the exact runtime. With geometry enabled, PMA’s first measured render took 626.9 ms with warmup off and 65.9 ms after the 3.08-second shared warmup. With geometry disabled, the corresponding first renders took 3,364.3 and 59.9 ms. Each cell used one browser context in the same process. Order and reuse of the driver shader cache limit the performance conclusions from this compatibility test.

## Reproduce

```powershell
py -3 tools/import-t044-architecture.py <pinned-archive.zip> <pinned-site-export.json> --verify
node --test tests/t043-water-visuals.mjs tests/t04-visual-world.mjs tests/t04-visual-world-2.mjs tests/park13-integration-audit.mjs qa/street-surface-contract.mjs
py -3 qa/t044-architecture-browser.py <baseline-checkout> <output-dir> --pairs 5 --frames 15 --perf01 <dd13-checkout>
py -3 qa/t044-architecture-browser.py <baseline-checkout> <matrix-output-dir> --perf01 <dd13-checkout> --perf01-matrix
```

The original five-pair harness recorded the initial drawing-buffer size before the first game frame. All 28 captured files independently report 921×518. The harness now samples the drawing buffer after rendering.

The school perimeter, gate and piers, parking alignments, and sidewalk fixture designs retain the illustrative limits of their source evidence. Owner visual sign-off and C02 intake are separate from this game-side checkpoint.
