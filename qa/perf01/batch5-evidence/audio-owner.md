# Wave 6 first-pointer audio profiling for the audio owner

This handoff concerns the architecture-enabled December 5 combined runtime 19ebe0423a4a8a85751fe9cae35f7c53ad4556a2. The local source with the detached test-fixture overlay is 1cb5103f8a4fdc8b308cc5d11be04d5a0bc7dc67. The game runtime content was identical between those exact commits. Physical RTX 3060 / driver 621.40, normal visible Chrome 158.0.8127.108, ANGLE D3D11, Graphite enabled, 1280×720 at DPR 1.

## Observations

| Diagnostic | AudioContext constructor wall time | Pointerdown dispatch | Subsequent Start click dispatch | Peak in the Start window |
| --- | ---: | ---: | ---: | ---: |
| Ordinary first Start 1 | 41.6 ms | 45.15 ms | 45.23 ms | 104.1 ms |
| Ordinary first Start 2 | 32.9 ms | 36.71 ms | 43.05 ms | 91.0 ms |
| Trusted earlier gesture | 33.8 ms | Gesture 663 ms before capture | 44.02 ms | 55.1 ms |

In a separate instrumented V8 profile, the native AudioContext constructor took approximately 37.6 ms of sampled inclusive time. The enclosing initContext path took about 41.5 ms. CPU samples in the Start click also independently attributed about 46.8 ms to reset and about 26.2 ms to seedChapterTrafficAndCrowd. These are separate timing windows and sample types. Headed trace overhead can affect native timing and all performance gate comparisons use the unmodified browser path separately.

The constructor starts from the existing global first-pointer handler. The same trusted earlier gesture consumed the constructor cost outside the Start window and still reproduced the separate 9.107-second render-adjacent browser raster event. Wave 6 Restart uses the already-initialized context in the same page. [Audio initialization source](https://github.com/erin6374/dragon-defense-play/blob/07808459512fc962ad5fea59c7a4d5c9775d5aed/src/audio/sound-engine.js#L120) · [First-pointer caller](https://github.com/erin6374/dragon-defense-play/blob/07808459512fc962ad5fea59c7a4d5c9775d5aed/src/game.js#L1384)

## Raw artifacts and routing

The archived diagnostics/ordinary1, diagnostics/ordinary2 and diagnostics/audio-first runs contain every game frame, all observed AudioContext setup calls and browser clock markers. The corresponding chromium-slices files preserve exact pointerdown and click dispatch spans around Start. The diagnostics/profile/start.cpuprofile file retains the raw V8 sample stack. Each folder is prefixed dd13-b5-trace- in the archive.

Audio implementation stays with the owning assignment. The Director coordination issue has the findings and owner routing request. [Issue #8 handoff](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7452948706)
