# DD-10 expanded architecture continuation

Runtime `fb2760d6da8827e1d3a0f4e6fa47e09fbd824796` was tested against the previous expanded checkpoint `53f0b1ee96a9dc9621def6fa6d881a6c0b7732b2`. Both used the expanded layer. Native verification ran on December 4, 2026, from 21:29:09 to 21:30:56 EST. Ordinary gameplay ran from 21:30:57 to 21:31:21 EST. [Exact results and hashes](results.json) · [Frame and gameplay telemetry](telemetry.zip)

## Intake and runtime checks

- All 955 prior rendered structures retain their exact source geometry and placement inputs. Nineteen additional structures mount on the existing distant terrain, for 974 rendered structures. The ledger retains all 164 earlier ID-only exclusions. Of 8,681 source records, 740 fail static reconciliation, 5,314 lack confirmed support, and a further 1,653 are held by live legacy building and route reservations. Overlapping legacy building proxies stay active.
- The school has a separate reserved source polygon, game envelope and BIN. Live checks use the 39 mapped non-school parcels, 83 district definitions, and 165 Park13 owners. Payload injection rejected a different-ID school footprint, a school BIN at unrelated coordinates and a duplicate static footprint. A blocked fetch also left all 25 T04.4 placements and 165 Park13 owners available.
- World vertex sampling verified the recovered `li-1048421` shell at a source corner near game X/Z `[-956.72, -152.14]`. Its `-.60 m` foundation intersects the existing `-.53 m` terrain top. The measured `8.43 m` roof matches the pinned height and single vertical transform. The PMA fence remained at `[119.89, -.53, -100.74]`. All 11 PMA props have zero positive-area overlap with the PMA owner.
- The owner probes matched the prior school, mapped building and PMA contacts. The game passed PMA impact and repair, and mapped commercial damage, collapse, contact exclusion and repair. The water main and one subway train ran while the renderer drew zero water billboards and both waterfall meshes stayed hidden. Disposing the expanded stage twice removed its root and released 35 uploaded geometries while retaining the five-site root.
- The existing shared PERF01 startup reached `ready` with both shadow configurations, 41 shader variants, 69 texture uploads and zero reported errors in 3,097 ms. The default route retained all 25 five-site placements and made no expanded pack request.
- The regenerated pack and ledger verified byte for byte. The expanded intake fixtures, Park13 integration audit, T04.3 water suppression, T04 visual profiles and T04.2 smoke profiles all passed.

## Hardware performance

Three fresh process pairs used Edge 158.0.4370.45 and ANGLE Direct3D11 on an NVIDIA RTX 3060. Chromium's GPU shader disk cache was disabled. Driver caches could persist. The benchmark used a deterministic seed and a 960 × 540 viewport. Each scripted view records the first draw with `gl.finish()` and 15 warm draws after three repeats. The warm p95 uses linear interpolation from the captured frames. Numbers below are medians across the three pairs.

| View | Draw calls before → after | Triangles before → after | Warm p95 before → after | First draw before → after |
| --- | ---: | ---: | ---: | ---: |
| Day player | 1,425 → 1,407 | 821,696 → 824,780 | 5.97 → 6.25 ms | 7,877.4 → 7,831.6 ms |
| Night player | 1,540 → 1,522 | 764,608 → 767,692 | 6.23 → 6.13 ms | 227.9 → 230.7 ms |
| Night aerial | 1,299 → 1,278 | 695,180 → 696,932 | 5.06 → 4.75 ms | 4.7 → 5.2 ms |
| Day recovered blocks | 20 → 17 | 8,718 → 11,202 | 1.13 → 1.12 ms | 1.6 → 1.5 ms |

Shell batches fell from 88 to 35. Close detail uses 30 separately culled batches. Coarser shell groups can submit more triangles per view and warm frame time varies by view. Synchronized first-frame timings measure this scripted route with shared prewarm disabled. Both the scripted cold day first frame and the global nighttime gate remain open.

With shared PERF01 enabled, the ordinary Start and ArrowRight route moved the dragon 22.78 m in both builds with traffic and pedestrians active. The 5.67 s gameplay sample recorded 55.08 → 57.89 FPS and 16.9 → 16.8 ms frame p95, with one frame above 100 ms in each run. This single gameplay pair provides a smoke test.

## Visual evidence and integration

The 24 matched screenshots cover the player, north and south corridor, PMA, aerial and recovered blocks in day and night. The two candidate PMA captures match their prior checkpoint counterparts byte for byte. The recovered blocks are visible between the existing road strips in both lighting conditions. Source-derived shells and illustrative close façade cards retain their existing evidence limits, pending independent photographic review. [Day before](captures/baseline-day-recovered.jpg) · [Day after](captures/candidate-day-recovered.jpg) · [Night before](captures/baseline-night-recovered.jpg) · [Night after](captures/candidate-night-recovered.jpg)

Consume the schema 2 pack and the matching adapter as a pair. Keep the expanded stage opt-in with `?archExp=1` and use `&park13=1&perf01=1` to exercise the full ownership and shared startup path. Reserve approved footprints before generating any meshes. Re-run reconciliation when an owner polygon, a route reservation, or the retained terrain changes. The preview retains incumbent placeholders at protected or ambiguous sites. [Integration notes and test commands](../../handoff/expanded-architecture-checkpoint.md)
