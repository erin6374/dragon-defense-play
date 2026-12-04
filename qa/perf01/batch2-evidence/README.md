# PERF01 second correction batch

## Source and ownership

The reference was the completed first-batch checkpoint `9c228548ee48ca079cd604f66f9cb24e39fecd01`. The tested second-batch runtime is `de9792c9720dccc115e58d00ead4930d1427d4a2`. This work continued under claim #7367254357 on `work/preview13-performance`. Director #7403830320 registered the original executor. DD-10 #7384113668 and the DD-11/DD-12 reviews #7385240467 and #7385244084 informed the investigation. Coordination was posted in #7403892941 and #7404108627.

The existing `?perf01=1` flag selects the single renderer-owned preparation stage. Architecture and experimental adapters can contribute existing `objects`, `textures` and a bounded readiness dependency. The exact DD-10 caller supplies `t044Architecture.warmupObjects()` to `startRenderWarmup`. The experimental Antigravity head `e98367fabef3725e28c329e087c87d5f25de5ccb` still invokes its local adapter `prewarm()`. A combined startup must route those inputs into the global stage and replace the adapter bootstrap call. The measured branch contains the intake2 game and PERF01. Combined architecture and visual validation remains separate.

## Implementation and diagnostics

- The second batch admits the school overlay before shader selection when it is ready within the startup budget. It submits the active shadow configuration and texture uploads, lets that link queue settle, and submits the alternate shadow configuration. This limits the observed driver backpressure from kicking off both sets together.
- The r160 renderer defers uniform and attribute reflection until the first use of a linked program. The opt-in stage prepares those bindings during loading. Its bounded 32×32 residency draws use the game's framebuffer format, lights, material layouts and shadow targets. The stage restores the active target, viewport, scissor rectangle and test, and canvas visibility on return.
- First-hit probes use the real single-pass glass shard geometry/material and the production crater decal textures. Bounded, detached parcel mask representatives keep the first-hit shader variants resident when repair disposes the real owner's mask. The representatives apply no damage and register no gameplay owners.
- Hardware diagnostic runs retained per-program signatures and link timestamps alongside renderer blocks. In the first-batch baseline, the named loose-glass physical shader linked during a 359.1 ms renderer block in balanced barrage. Further impact frames compiled parcel mask variants again after repair. An early second-batch pilot reduced the parcel links but still produced an 895.2 ms barrage renderer block while linking the exact glass shader. The followed-up probe uses the actual production material. These are CPU submission observations on an RTX 3060.

## Reproduce

Use Chrome and the repository's Playwright Core runtime. Set `PLAYWRIGHT_MODULE` to the installed module's `index.mjs`. Supply clean checkouts of both exact commits with the school assets present.

```powershell
$env:PERF01_QUERY = 'perf01=1'
$env:PERF01_CASES = 'balanced/impact,cinematic/ignition,cinematic/night'
$env:PERF01_REPEATS = '3'
$env:PERF01_MS = '6500'
node qa/perf01/benchmark.mjs <output> <first-batch-checkout> <second-batch-checkout>
```

The three repeated scenarios isolate the trigger after the preset and camera have rendered. The coverage directory also contains the full reset-and-trigger balanced barrage, cinematic night fire and camera transition, plus a Balanced day-to-night switch. Each cold run starts a fresh browser profile with the browser GPU shader disk cache disabled. The warm phase replays in the same WebGL context. Driver caches may persist. The harness seeds initialization and uses real renderer animation events, so later simulation timing can vary. `PERF01_TRACE=1` enables the diagnostic shader signature capture used for the pilots. Program links are API requests. Submit duration is CPU wall-clock time. Host Nvidia samples are device-wide.

`raw-telemetry.zip` separates the exact primary and coverage trials from exploratory shader traces and earlier pilot commits. `results.json` identifies the source behind each case. To regenerate aggregates from the extracted archive, use `python qa/perf01/evidence/summarize.py primary coverage`.
## Repeated RTX 3060 results

Three matched cold/warm pairs per scenario on the physical RTX 3060, driver 621.40, using Chromium ANGLE D3D11. The CSS viewport was 1280×720 with DPR 1. Values in the table are the median of the three per-run maxima.

| Isolated action | Cold frame, batch 1 → batch 2 | Cold renderer submit | Warm frame |
| --- | ---: | ---: | ---: |
| Cinematic nighttime fire ignition | 500.3 → 23.4 ms | 497.4 → 18.4 ms | 26.2 → 17.8 ms |
| Balanced barrage, trigger after setup | 28.4 → 28.1 ms | 11.8 → 17.0 ms | 16.9 → 17.1 ms |
| Cinematic day-to-night switch | 24.1 → 21.7 ms | 16.0 → 14.0 ms | 17.0 → 17.0 ms |

The first batch recorded five frames over 100 ms in isolated cold fire ignition. The second batch recorded zero, with a worst cold ignition frame of 28.3 ms. Median post-trigger shader links fell from three to one. Isolated barrage and the fixed-view night switch stayed under 100 ms on both builds. The DD-10 expanded-world first-night stall is a distinct scenario on another source.

Across the nine repeated browser starts per revision, median navigation-to-ready fell from 7,755.3 to 7,169.8 ms. Median recorded prewarm time fell from 5,696.5 to 5,194.5 ms and median eager texture uploads from 111 to 88. This is the observed startup comparison on the tested machine. Driver and host load affect startup timings. Warm p95 came to 16.8 ms in each of the three scenario aggregates on both commits. All underlying samples remain in the archive.
## Broader startup and transition coverage

One matched pair per row, with cold capture starting before setup for the first three rows. The Balanced night case isolates the atmosphere control after its initial view has rendered.

| Scenario | Cold frame max, batch 1 → batch 2 | Cold submit max | Warm frame max |
| --- | ---: | ---: | ---: |
| Balanced reset and barrage | 541.7 → 165.3 ms | 538.1 → 45.2 ms | 88.8 → 77.4 ms |
| Cinematic wave reset and night fire | 180.7 → 176.3 ms | 114.0 → 45.6 ms | 572.3 → 96.0 ms |
| Cinematic preset and subway camera transition | 176.6 → 173.6 ms | 119.7 → 44.6 ms | 66.5 → 72.2 ms |

The three broader cold scenarios still exceeded 100 ms in whole-frame timing. The candidate's largest measured cold gap was 176.3 ms; six candidate frames exceeded 100 ms across the broader samples. The first sample in each of those scenarios includes reset/setup work, and the remaining long frames also had preceding render submissions below 100 ms. The coverage run recorded a warm barrage p95 change from 17.0 to 21.4 ms. These results keep the whole-frame gate open even though expensive isolated first use and peak renderer submission improved.

Eight focused native browser regressions passed, covering the unified stage, exact GL viewport/scissor/target restoration on success and failure, corresponding Park13 and legacy damage/repair invariants, dry water suppression and single train, keyboard control, Play Again and synthetic spatial culling. The Node frame governor, capture and build-label checks passed separately. Those Node checks did not render. This scoped work used 26 primary and coverage Chrome sessions and retained every cold/warm sample.
The fixed-camera visual regression compared the actual school and junction with street batching enabled and after restoring the source objects. Across the day school, day junction and night junction captures, no RGB channel differed by more than one code value. The ordinary route started at full school health with PERF01 disabled.
