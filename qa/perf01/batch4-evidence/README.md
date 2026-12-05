# PERF01 December 5 continuation

## Source and test scope

DD-13, assignment P13-D06-PERF01, continued under [exclusive claim #7367254357](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7367254357) and [receipt #7441924397](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7441924397). The live Director dispatch pin was dbc0b295bf17abe40d766b24703ab3c3cb331543. [DD-03’s combined evidence and Chromium traces](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7430864445) supplied the exact read-only reference, 07808459512fc962ad5fea59c7a4d5c9775d5aed.

- [Sparse structural presentation source](https://github.com/erin6374/dragon-defense-play/commit/5c82fa2b2fe348c5ea9698901602fe2cad5ede80) introduces an opt-in dirty set for colors and matrices. The authoritative per-part and per-building reset, physics, rubble, damage ownership and water paths are preserved. Healthy components retain their initialized buffers. A damaged component is restored to its original presentation once. Tests cover opaque and transparent slots, exposed interiors, a damaged owner and the clean subsequent reset.
- [Reusable evacuation notice fill source](https://github.com/erin6374/dragon-defense-play/commit/3e5d1f5dac16e36cacf75d217afe5eacc10e04c0) decodes a 1×256 pixel copy of the existing translucent CSS gradient alongside the assets already submitted to the global PERF01 readiness promise. Text and markup, geometrical layout, opacity, border and box-shadow come from the existing notice. An unavailable image keeps the authored CSS, and disposal restores the inline values. There is one renderer prewarm owner and PERF01 remains default-off. Asset SHA-256 48d4b11617d96829a9014aad27f4bf37acf1a813071560a08aa7896ede715196.
- The reset-only reference overlay was a8222a72d9095dba517cb223c1e1ceec3ba2e61a, tree d2bce776ea6a96fa0a18cf451e4d94bd5a928cb6. The final architecture-enabled overlay was 19ebe0423a4a8a85751fe9cae35f7c53ad4556a2, tree 3d5f300afa373921f39f8e43ca84bc5b8a917dc9. Both were tested in the detached local QA copy, with no changes to the shared staging branch. The separate source commits are on work/preview13-performance. The packaged combined-source.patch reproduces the final tested overlay from the exact combined reference and can be verified against its tree SHA.

## Wave 3 Browser raster attribution

On the exact reference, the Graphite-enabled traced sample peaked at 109.2 ms with 19.7 ms maximum game CPU submission. The matched diagnostic launch with Graphite disabled peaked at 38.6 ms. Chrome CDP reported hardware raster, compositing and WebGL in both. The browser-side work aligns with DD-03's long tile raster flush and concurrent Dawn worker. Chromium's raster implementation traces the end-of-tile GPU flush at that point. These are GPU-process event durations and browser frame intervals. The retained reference trace slice contains a 113.62 ms tile flush and a concurrent 108.76 ms Dawn worker event. The final installed-image trace peaked at 41.1 ms, with a 27.40 ms flush and a 24.97 ms Dawn worker event in its peak window. The corresponding event labels and clock anchors are in the archive. Browser tile and driver internals beyond the trace remain unassigned. [Chromium raster decoder](https://chromium.googlesource.com/chromium/src/gpu/+/44837aeeed04ef2b537b9052a8a0e634ea179896/command_buffer/service/raster_decoder.cc)

| Diagnostic on the exact combined reference | Peak frame ms |
| --- | ---: |
| Graphite enabled, unchanged | 109.2 |
| Graphite disabled, browser flag | 38.6 |
| All DOM overlays hidden | 53.1 |
| WebGL canvas hidden, DOM overlays visible | 131.8 |
| Canvas CSS filter removed | 109.4 |
| HUD backdrop blur removed | 111.0 |
| Both filters removed | 108.7 |
| Vignette hidden | 128.2 |
| QA preserved drawing buffer disabled | 110.9 |
| Animated atlas Canvas2D CPU backing | 116.9 |
| Repeated inspector-hidden attribute writes guarded | 110.7 |
| Evacuation notice hidden | 49.1 |
| Evacuation notice shadow removed | 197.5 |
| Evacuation notice layer promotion hint | 217.0 |
| Evacuation notice paint containment | 111.6 |
| Evacuation notice fixed opacity gradient | 127.2 |
| Evacuation notice gradient removed | 61.3 |
| Evacuation notice border cleared | 42.0 |
| Only the gradient replaced with the image | 40.0 / 60.4 |

Each switch is a diagnostic only unless part of the final source commit. The mutation trace had a 112.5 ms whole-frame gap with a 4.7 ms preceding CPU render submission. An evacuation notice, its concurrent toast and score update preceded that gap. The gradient and border experiments isolate the notice decoration as a reproducing trigger on this machine. The evidence supports moving that fill to a reusable image. The fixed 544×107 pixel screenshot comparison of the same notice content on the same backdrop recorded a maximum RGB channel delta of 1 and zero pixels above that tolerance in both fixtures. The production CSS text, outline, placement and shadow remain on their existing path.

## Visible hardware comparisons

Three matched pairs per scenario on the exact final overlay. Median values are the medians of the three per-run statistics. The last two columns count gaps across the three raw runs per source.

| Scenario | p50 | p95 | p99 | Median peak | Worst frame | Median peak CPU submit | Frames >50 ms | Frames >100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Wave 3 Balanced flight | 16.7 → 16.7 | 33.6 → 33.5 | 34.9 → 34.8 | 114.3 → 45.3 | 126.7 → 59.4 | 16.3 → 16.9 | 6 → 1 | 3 → 0 |
| Wave 6 Cinematic Start and Restart | 16.7 → 16.7 | 33.7 → 33.5 | 34.9 → 35.1 | 94.8 → 104.7 | 104.2 → 105.8 | 33.0 → 34.8 | 9 → 9 | 1 → 3 |

Frame and CPU submission timings are in milliseconds. Graphite was enabled. Both sources displayed actual evacuation notices during each Wave 3 flight.

For Wave 3 the median post-start renderer resource requests were 0 → 0 program links and 352 → 353 texture subuploads.
For Wave 6 the median Start click took 42.3 → 43.1 ms and Restart took 21.3 → 21.1 ms. Median first-pointer handler time was 40.5 → 40.7 ms.

In the reset-only experiment, the candidate passed all three Wave 6 trials with a median peak of 96.3 ms against 111.5 ms, with zero versus five frames above 100 ms. All 13,098 clean structural components retained their presentation at initial Start. Actual Restart repopulated 90–126 dirty components. The broad frame quantiles include 20 seconds of play around both actions. The exact button events in results.json allow separately checking the first pointer and click dispatch durations. DD-03's CPU trace attributes 45.7 ms specifically to the first-pointer audio graph initialization. DD-13 measured the handler window again and routed the audio issue to the owner through the progress report. [Coordination update](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7442073098)

The physical browser suite passed 13 checks on the isolated source and 13 on the exact overlay with expanded architecture on. Coverage includes original versus indexed geometry, sparse structural reset and exposed interiors, one renderer prewarm, one school start, Park13 and legacy owner-local damage and repair, water suppression, a single train, keyboard movement, replay and the ordinary default-off route.

The test-only fixture update at aca070905c7f8578194886fd090fb6d58b9a32da adapts the legacy source-slice checks to the optional tracker and checks writes made during restore. Applied after browser measurement to the detached combined copy, it produced 1cb5103f8a4fdc8b308cc5d11be04d5a0bc7dc67 with identical runtime files. All 113 combined Node integration groups and the standalone frame-governor, capture and build-label checks passed. The optional combined-test-fixture.patch and node-checks.txt preserve the check setup and output.

## Reproduce

Run the browser harness on Windows with Chrome, Nvidia’s driver tooling and Playwright Core. Set PLAYWRIGHT_MODULE to the installed Playwright Core index.mjs.

~~~powershell
git checkout --detach 07808459512fc962ad5fea59c7a4d5c9775d5aed
git apply --index <combined-source.patch>
git write-tree
# Expected tree 3d5f300afa373921f39f8e43ca84bc5b8a917dc9
git commit -m 'Local combined PERF01 test overlay'
# From a separate work/preview13-performance checkout
$env:PERF01_REPEATS='3'
$env:PERF01_CASES='wave3,wave6'
node qa/perf01/continuation.mjs <output> <combined-reference-checkout> <detached-overlay-checkout>
$env:PERF01_REGRESSION_ONLY='1'
$env:PERF01_REGRESSION_ARCH='1'
node qa/perf01/benchmark.mjs <combined-regression-output> <detached-overlay-checkout>
~~~

Both exact checkouts use c02=1, archExp=1 and perf01=1. QA exposes game frame and resource counters. Visible Chrome uses its normal Graphite path, ANGLE D3D11 rendering on the physical RTX 3060 with NVIDIA driver 621.40, 1280×720 at DPR 1, and the game's 45 FPS cap. Each trial starts a fresh browser. Wave 3 records four ordinary W+D/W+A flight legs. Wave 6 records the real first pointerdown, Start and Restart, plus the same movement. Benchmark mode bypasses the chapter movie. Alternating source order reduces order effects. The underlying resource counts are WebGL API requests and renderer object counts. CPU submit timing is browser wall time.

Run the accompanying diagnostic script with QA_SOURCE_SHA set to the served checkout, C02_GPU_TRACE=1, and the same Playwright module to reproduce the browser attribution controls. For example, pass the reference checkout, output folder, wave3 and plain. Use graphiteOff, mutations, or evacGradient1 as the final argument for those controls. Omit graphics launch flags for release-facing comparisons.

The archive SHA-256 is e43b2119b7e51fa191f7ab4d78521401b3815525e3fd8dd62e956bfeb2ae63b6. It contains exact per-frame application telemetry, resource snapshots, compositing probe reports, selected original Chrome trace event timestamps, browser regression reports and paired notice screenshots. The diagnostic harness reproduces the CSS isolation controls, and results.json lists exact source trees, browser configuration, raw button timings and aggregate tables.

## Acceptance

The 100 ms overall performance gate remains open. Wave 6 Cinematic Start and Restart recorded 3 candidate gaps over 100 ms, with a 105.8 ms worst frame. The reference recorded one gap above 100 ms in these three pairs. Two candidate gaps followed the first pointer and Start, and one occurred about 9.1 seconds into flight before Restart.

Expanded coverage across Chrome versions, other physical GPUs, display modes, the chapter movie and release-candidate deployment remains separate. The tests used the pinned private combined reference with architecture and both PERF01 corrections.
