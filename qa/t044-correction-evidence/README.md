# T04.4 startup and performance correction

This checkpoint continues DD-10 claim #7369921586 on `work/preview13-visual-world`. The original five-site runtime and evidence are preserved in ancestry. Expanded-neighborhood instructions are ready for the Director’s base-pin decision. [Original runtime](https://github.com/erin6374/dragon-defense-play/commit/4c25052684c0bb1c28e7e5b8a154f85af789ae4e) · [Original evidence](https://github.com/erin6374/dragon-defense-play/commit/847461259e8874edeb88684b73a48c70f7e5c7bc) · [Corrected runtime](https://github.com/erin6374/dragon-defense-play/commit/71e934ce400f5b58c8e9c4af8811c3f8b8727a7e) · [Expanded handoff](../../handoff/preview13-expanded-architecture.md)

## Changes

- The browser loads a prebuilt sector GLB and its nine shared PNGs. Offline packing validates all 42 hashed source derivatives and their bounds and triangle counts. The compressed geometry is 429,990 bytes versus 2,502,928 bytes uncompressed. Browsers without `DecompressionStream` use the uncompressed version. A missing pack or texture restores the baseline transactionally.
- All 25 transforms and the PMA apron remain in the same frame. The two close LOD tiers retain authored material parameters. The far tier batches untextured opaque colors into a matte material and retains transparency, emissive and textured parts. Far-tier draw objects fell from 81 to 40 with the same 6,576 triangles. The packed GLB SHA-256 is `e23d6cc09855a79f27bef86f37e0be0c85ef69f8dfbe12067dca5d71463c03d9`. Its gzip SHA-256 is `4cd26a16c6267021b9ee4817caf855aff6be79d44f0e306db748ad55d525b1fc`.
- `?perf01=1` calls the shared DD-13 warmup once after architecture and the default school overlay settle. It supplies the actual draw objects for all LODs, including hidden tiers. The shared module is byte-identical to the PERF01 pin. Ordinary startup keeps the shared warmup off. DD-13’s future integration should compose the existing objects in one startup call. [Shared PERF01 code](https://github.com/erin6374/dragon-defense-play/blob/9c228548ee48ca079cd604f66f9cb24e39fecd01/src/rendering/perf01/render-warmup.js)

## Native performance

Fresh-process runs began December 3, 2026 at 10:48:40 EST and completed at 10:53:53 EST. Edge 158.0.4370.45 used the physical RTX 3060 via ANGLE Direct3D 11, the Balanced preset, a 960×540 viewport and a 921×518 drawing buffer. Each cell used a new browser process with the browser GPU shader disk cache disabled. The driver cache can persist. Day and night samples used matched cameras, the normal render call, and `gl.finish()`. These are CPU wall-clock samples after GPU synchronization, with CSS/game configuration and host load affecting results.

| Five fresh pairs with PERF01 off | Original T04.4 | Corrected T04.4 |
| --- | ---: | ---: |
| Median navigation to observed architecture readiness | 5,472.0 ms | 3,688.8 ms |
| Median T04.4 wire bytes on localhost | 3,928,951 | 2,278,181 |
| T04.4 browser resource entries, including cache reuse | 134 | 10 |
| Median first-day maximum | 7,506.4 ms | 7,491.8 ms |
| Warm player p95 day | 15.1 ms | 15.0 ms |
| Warm player p95 night | 14.9 ms | 14.6 ms |
| Player draw calls | 1,421 | 1,395 |

The default path substantially reduces architecture startup time and payload. It still hits the existing cold world and shader costs. Alternating architecture visibility inside a warmed night scene measured a median added 0.4 ms before the correction and 0.5 ms after it. The 0.1 ms difference is at timer granularity, so the repeated measurements establish neither a speedup nor a regression for that isolated wall-time delta.

| Corrected runtime, two fresh runs per cell | Median first-day maximum | Worst first day view | First day views above 100 ms |
| --- | ---: | ---: | ---: |
| Geometry and warmup off | 3,292.7 ms | 3,305.4 ms | 8 |
| Geometry off, shared warmup on | 61.7 ms | 63.2 ms | 0 |
| Geometry on, shared warmup off | 4,178.1 ms | 4,193.9 ms | 8 |
| Geometry and shared warmup on | 90.2 ms | 95.9 ms | 0 |

Shared preparation with geometry took 4.05 seconds and compiled 39 unique probe variants. All 14 first-day view measurements stayed below 100 ms in the opt-in cell. The first night player-camera frame was 216.6–216.7 ms with architecture and prewarm, and 219.1–224.1 ms with prewarm and the architecture disabled. The stall occurs without T04.4 and remains a shared renderer gate. This is a bounded Balanced-preset test with an assisted day-to-night transition. Campaign-wide first-use and broader presets remain open.

Six further fresh runs from 10:57:58 to 10:59:00 EST warmed the existing view with the five-site layer hidden, then timed that layer’s first draw. Worst first PMA time was 652.4 ms across three runs without PERF01 and 13.2 ms across three with it. Paired measurements against the just-rendered world put the worst added time at 650.4 and 11.6 ms respectively. The default route still has an architecture first-use stall as well as its shared world startup costs. The opt-in result demonstrates the correction with the shared renderer preparation enabled.

## Game regressions

The second native run started at 10:56:55 EST. All placement, LOD, modeled route clearance, duplicate exclusion, owner/contact, damage and repair, and water suppression assertions passed. The packaged scene fell back when either its GLB or textures were blocked. With browser decompression disabled, the uncompressed architecture loaded all 25 records while the existing school fallback handled its own asset. The ordinary Start button reached active play with PERF01 off and on. Disposing the layer twice released 152 allocated geometries and nine GPU texture objects, with zero retained warmup objects.

The matched 5.66-second active route ran at 59.93 → 60.04 FPS with 16.8 ms p95 on both revisions. The maximum render submission for that route went from 11.5 to 6.2 ms. Six Node suites and both generated-pack digest checks passed.

## Reproduce

```powershell
node tools/pack-t044-runtime.mjs --verify
py -3 qa/t044-cold-start.py <old-t044-checkout> <fresh-output> --pairs 5 --matrix 2
py -3 qa/t044-cold-start.py <old-t044-checkout> <isolated-output> --pairs 0 --matrix 0 --isolate 3
py -3 qa/t044-architecture-browser.py <old-t044-checkout> <regression-output> --pairs 2 --frames 12 --perf01 <dd13-checkout>
```

[Raw telemetry](telemetry.zip) · [Day and night captures](captures) · [Machine-readable results](results.json)
