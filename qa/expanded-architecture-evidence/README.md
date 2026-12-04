# Expanded architecture native checkpoint

The tested candidate is `a440339ece1da268d44231205421dc6cbe171c8e`, based on the corrected T04.4 checkpoint `d6d66b34442829b069b1eb2ccece09917033b04d`. The first intake checkpoint `5151e38c12cced1f975b170afdbba637c86d831e` remains in ancestry. [Integration instructions](../../handoff/expanded-architecture-checkpoint.md) · [Exclusion ledger](../../handoff/expanded-architecture-exclusions.json) · [Raw telemetry](telemetry.zip) · [Matched captures](captures)

The architecture query flag is `archExp=1`. This checkpoint validates a bounded static layer. The legacy renderer keeps its original protected owners, road surfaces and placeholders. The 5,368 unsupported-terrain candidates stay deferred, and unverified surveyed landmark detail stays outside the rendering claim.

## Verification

The exact native test ran from 10:46:51 to 10:48:39 EST on December 4, 2026. Edge 158.0.4370.45 used the physical RTX 3060 through ANGLE Direct3D 11. The opt-in renderer staged 955 buildings in 88 sectors with 42,746 stored triangles across shells and close detail. The runtime held 1,618 additional eligible records that intersect existing legacy owner extents or road geometry. Stage time in the paired capture was 1,254.1 ms.

- All six protected game contacts matched base. The comparison exercised mapped row, commercial, church, school, and Park13 owners. Collapsed McDonald’s yielded a ground contact, repair restored the original owner, and the school retained its own contact. The PMA owner took damage and repaired through the existing Park13 path.
- The 25 T04.4 records and transform matched exactly. The paired captures retained the PMA fence at `[119.89, -0.53, -100.74]` and preserved the original court and repair owner. In the source-footprint test, all 11 existing PMA props had zero overlap with the retained Park13 building.
- Failed intake loading fell back without mounting an expansion root. Disabling the feature issued no intake request. Repeated disposal released 73 allocated geometries and retained T04.4. The water-main/subway fixture retained one train with water particles and billboards suppressed.
- The actual Start button reached active play with the expanded layer and shared PERF01 enabled. Preparation reported 41 probe variants and completed in 3,179.2 ms. The renderer used the existing one-call orchestration.
- A separate live run from 10:49:50 to 10:50:15 EST exercised actual Start and Right Arrow input on both revisions. The dragon moved 23.15 m on each. The candidate still had 18 vehicles and 52 pedestrians at the end. The candidate sampled 59.83 FPS and 16.9 ms p95. The base ran first in the same browser, so those short live timings carry an order and cache effect and serve as a gameplay smoke test.

## Native measurements

Three alternating-order fresh Edge process pairs used the Balanced preset, a 960×540 viewport and a 921×518 framebuffer with the browser GPU shader disk cache disabled. Comparisons use a fixed seed, 15 warm renders per view per run, and `gl.finish()` after submission. The table gives draws and the median of the per-run warm p95 values. Driver caching and shared renderer costs are reflected in the raw measurements.

| View | Day draws, base → candidate | Day p95, ms | Night p95, ms |
| --- | ---: | ---: | ---: |
| Player | 1,397 → 1,425 | 8.5 → 7.7 | 10.4 → 6.6 |
| North Broad | 427 → 459 | 3.4 → 3.8 | 3.6 → 3.1 |
| South Broad | 483 → 498 | 2.9 → 3.7 | 5.3 → 3.4 |
| PMA | 154 → 156 | 2.3 → 3.2 | 4.8 → 2.1 |
| Aerial | 1,162 → 1,197 | 6.5 → 6.5 | 9.1 → 5.8 |

The fresh-process first night player-camera median was 242.1 ms on base and 242.4 ms on the candidate. The global nighttime gate remains open. The measurements are limited to this staged layer and these cameras.

## Reproduce

```powershell
node tools/build-expanded-architecture.mjs --verify
node --test tests/expanded-architecture-intake.mjs tests/park13-integration-audit.mjs tests/t043-water-visuals.mjs qa/street-surface-contract.mjs
py -3 qa/expanded-architecture-browser.py <exact-t044-base-checkout> <output-dir> --fresh-pairs 3
py -3 qa/expanded-architecture-browser.py <exact-t044-base-checkout> <live-output-dir> --live-only
```
