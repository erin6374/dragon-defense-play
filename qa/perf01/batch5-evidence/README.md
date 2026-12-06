# PERF01 December 6 milestone

## Source and scope

DD-13 continued under [exclusive claim #7367254357](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7367254357), [Director authorization #7451299206](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7451299206), and [the verified receipt #7452866314](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7452866314). The exact isolated branch starting pin was afdbb2107696d9cc49cf3d71ce61b893cae7cc64. The combined architectural game source remained 07808459512fc962ad5fea59c7a4d5c9775d5aed plus the previously published batch 4 overlay. The current matched reference was 1cb5103f8a4fdc8b308cc5d11be04d5a0bc7dc67 with runtime identical to 19ebe0423a4a8a85751fe9cae35f7c53ad4556a2. Staging was read-only.

The isolated implementation commit is [f2ba57ca09a88835f32d75479ec43f079daba9dd](https://github.com/erin6374/dragon-defense-play/commit/f2ba57ca09a88835f32d75479ec43f079daba9dd). Its exact detached combined candidate is 1d13593471b8aef0667cc0819eaf150cff957411, tree d1efc786bc152155637e9ff3d9d50f416e7b3540.

- Cold road vehicle bakes can write the original indexed attributes directly into the final arrays. The normal vehicle kit reuses equivalent transforms, triangle order, colors, articulation, and a bounded buffer cache. The general geometry-layout fallback remains available. The browser regression expands the candidate indices and checks exact triangle positions, UVs and normal attributes against the original bake.
- The same opt-in render path now submits eligible opaque box debris in Cinematic when world shadows are enabled. Debris that casts or receives shadows, has a custom draw callback, uses custom geometry, or has transparency stays in its existing render path. Static offscreen original parcel trees can be excluded from the same shadow-enabled render when they cannot cast shadows. Replacement models and lights keep their existing render path. These optimizations leave scene authority, reflective materials, authored surfaces, collision and damage owners intact.
- The focused rendered fixture compared the old and new debris paths in a scene with directional shadows, a caster and a receiver. It exercised the cinematic parcel guard and verified visibility restoration. Wave 3 retains the already-published evacuation notice image. The prewarm continues to have one global owner. The new changes follow the existing opt-in.

## Attribution

The [audio owner handoff](audio-owner.md) contains exact constructors, profiler attribution, sample timing and source lines. The browser diagnostic that moves the first trusted pointer event earlier is labeled separately from performance acceptance. Game audio is unchanged. [Progress and owner routing](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7452948706)

On the pinned combined reference, the recurring gameplay gap landed at 9.107–9.153 seconds even after moving audio initialization to the earlier gesture. Game CPU submission immediately before those gaps was 5.7–8.9 ms. The same windows contain 74.29–105.14 ms end-raster flush events and 70.83–101.67 ms concurrent Dawn worker events. These are trace event durations, not direct per-draw GPU timings. The clocks were aligned with two browser marks per run and the archive preserves their exact timestamps. The first-pointer and the nine-second events are separate. [Chromium raster decoder](https://chromium.googlesource.com/chromium/src/gpu/+/44837aeeed04ef2b537b9052a8a0e634ea179896/command_buffer/service/raster_decoder.cc)

The targeted controls below use the reference runtime and the fixed 8.35–9.75 second gameplay window.

| Diagnostic | Frame peak near 9 s | Preceding game CPU submit |
| --- | ---: | ---: |
| Normal Graphite | 74.3 ms | 5.7 ms |
| Normal Graphite, repeat | 88.9 ms | 8.9 ms |
| Audio initialized by an earlier trusted gesture | 83.2 ms | 8.9 ms |
| Only barrage alert hidden | 100.3 ms | 8.6 ms |
| HUD visibility suppressed | 91.5 ms | 6.5 ms |
| DOM mapping enabled, presentation intact | 74.5 ms | 9.7 ms |
| Graphite disabled in the browser | 547.2 ms | 5.5 ms |
| All outer DOM layers hidden temporarily | 65.3 ms | 6.1 ms |

The raster timing, its recurrence after separating audio, and the browser controls identify a Chromium presentation stall. The CDP-mapped school-health card appeared in the paint immediately preceding a 95.45 ms raster flush. Suppressing the HUD removed that card from the paint record while a 74.8 ms flush remained. The temporary all-DOM visibility control also retained a 65.3 ms frame gap. The Graphite-disabled run had a 547.2 ms gap with an end-raster flush of 554.5 ms and roughly 5.0 ms of flush thread CPU time, so the alternate backend is unsuitable as a product workaround. These results isolate the browser-side gameplay stall without uniquely attributing it to one HUD element. The milestone retains the shared HUD and the existing audio implementation.

## Native measurements

Three matched native pairs for each primary scenario and one matched Wave 3 preservation pair. Frame and CPU columns are milliseconds. Counts are totals across the matched runs.

| Scenario | p50 / p95 / p99 | Median peak | Worst frame | Frames >50 / >100 | Median peak CPU submit | Median peak draw calls |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| Wave 6 Cinematic | 16.7 → 16.7 / 33.6 → 33.5 / 34.8 → 34.4 | 89.4 → 93.6 | 97.9 → 99.8 | 9 → 8 / 0 → 0 | 33.4 → 34.8 | 1666 → 1674 |
| Wave 14 nighttime stress | 16.7 → 16.7 / 33.5 → 33.6 / 34.4 → 34.2 | 35.7 → 35.1 | 36.0 → 35.4 | 0 → 0 / 0 → 0 | 17.3 → 17.0 | 2085 → 1760 |
| Wave 3 preservation | 16.7 → 16.7 / 33.5 → 33.8 / 34.1 → 34.6 | 34.7 → 36.4 | 34.7 → 36.4 | 0 → 0 / 0 → 0 | 17.3 → 20.7 | 1694 → 1697 |

In Wave 6 the median real Start click was 41.6 → 36.9 ms and Restart was 20.3 → 20.8 ms. The median whole-frame peak was higher on the candidate despite the shorter Start click. Both revisions had zero gaps above 100 ms in this comparison.
For the nighttime workload the candidate reached 20 simultaneous meteor fragments, 11 fires, and 97 debris pieces. Median resource requests were 34386 → 34059 buffer subuploads and 228 → 232 texture subuploads. Full object counts and API request data are in results.json.

The primary tests used normal visible Chrome with Graphite, ANGLE D3D11, a physical RTX 3060 driver 621.40, 1280×720, DPR 1 and the existing 45 FPS cap. Both architecture and PERF01 flags were enabled. Repeats start fresh browser processes and alternate source order. Wave 6 includes a cold real Start and warm real Restart. Wave 3 is a single matched regression check using real inputs.

The stress scenario starts actual Wave 14 Cinematic and uses the real game QA entry points in Sandbox for three timed pulses of meteor fragmentation, nighttime ignition, school impact and progressive damage on legacy owner 1050174. The targeted fill values are .24, .54 and .86. QA trigger work is included in the frame windows and recorded separately. This exercises the production render, simulation and ownership paths under a built fixture. It is distinct from an unassisted campaign replay.

The native browser suite passed 14 focused checks on isolated source and 14 with expanded architecture enabled. It exercised pixel parity with cinematic shadows, default-off behavior, renderer ownership, owner-local damage and repair, water suppression, train count and ordinary game controls.

The deterministic combined suite passed all 113 integration groups. The test-only fixture update at 8886ee8ab95ea56b083e1ee623ce6ee31cda2535 applied to the detached copy as ee752d25ca896691fde1533d6254bfd16b591694 with identical measured runtime content. Frame governor, capture and build-label checks also passed. The optional combined-test-fixture.patch and node-checks.txt preserve this setup.

## Reproduction and precision

Start from a detached copy at 07808459512fc962ad5fea59c7a4d5c9775d5aed. Apply the batch 4 combined-source.patch and combined-test-fixture.patch with git apply --index. The resulting reference tree is the existing detached 1cb5103f8a4fdc8b308cc5d11be04d5a0bc7dc67 source. Apply the December 6 combined-runtime.patch to a second detached checkout of that source. git write-tree must return d1efc786bc152155637e9ff3d9d50f416e7b3540. This construction was independently repeated with a disposable Git index.

From the PERF01 branch, set PLAYWRIGHT_MODULE to Playwright Core index.mjs and run qa/perf01/continuation.mjs with the output directory followed by both clean checkouts. Set PERF01_CASES=wave6,stress and PERF01_REPEATS=3 for the main matrix. Use wave3 with one repeat for the preservation check. For exact diagnostics, run wave6-diagnostic.mjs with combined checkout, output folder, wave6, and the case argument from results.json. Set QA_SOURCE_SHA to the exact runtime being served, C02_GPU_TRACE=1 and PERF01_DOM_AUDIT=1 for raster traces. Use PERF01_CPU_PROFILE=1 without the detailed GPU categories for a sampled Start trace. The script binds a loopback test server.

The raw archive holds browser frame samples and resource requests, sampled Start profiles, isolated audio timing marks, and selected original Chromium records near Start, the nine-second gameplay event and Restart. Only the selected trace windows are included. The full traces were retained locally. The resource totals in results.json count WebGL API requests with renderer object snapshots. The renderer submission metric is CPU wall time. Benchmark mode bypasses the chapter movie.

## Gate

The normal-browser 100 ms gate remains open. The candidate stayed under 100 ms in the matched Wave 6 and nighttime stress trials and the Wave 3 regression pair. Those finite samples leave limited Wave 6 headroom, and the browser-side gameplay event still recurred in the traced reference. The first-pointer audio work remains with its owner.

Archive SHA-256 fd8dceb9c11edf85fd07fa504b01053d0650fa45cebd19000cd10f65886f1f7e. The archive has 76 entries.
