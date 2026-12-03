# DD-13 PERF01 evidence

## Source and ownership

- Authorized intake2 base `59e63f4560820f3b7c0a1f3cf3309727bb885b2c` and tested game-side candidate `7fe9513db393a20eb20a73783003f0898458693c` on `work/preview13-performance`.
- Director manifest at `03deec7709d725187cf5fd4024c8d9b5acbfdb3b`, authorization #7366756059 and single claim #7367254357. The DD-10 and DD-03 file-boundary replies are #7367292697 and #7367297313.
- Shared hooks are the import near intake2 `src/game.js:62` and renderer startup at `src/game.js:7420`. The game uses the existing parcel culler, debris batch, lighting restoration and render submission. Later integration must retain DD-03's separate H01 hook after render-camera selection.
- AG02 #7353020733 reported 2,164.6 ms for a balanced C02 barrage frame and 2,154.2 ms CPU submission. The local AG02 Suite A script and summary informed scene selection. Expansion II `daabb356b1aa7127aa46f1c81a2b2634d91b8590` informed the exact-material spatial batching and warmup. Viewer object removal, material quantization and attribute stripping were excluded from the game implementation.

## Implementation

Enable with `?perf01=1` or add `&perf01=1` to an existing route. The default route uses the original renderer startup. Add `&perf01Batch=0` to isolate the shader and texture preparation.

The loading stage uses the production scene and effect material layouts to compile program variants with both shadow configurations. It uploads ready textures with a 160-texture and 96 MiB estimated admission cap, time-slices the upload loop, and restores the active preset before drawing. Individual WebGL calls can still block. Work moves to startup and first use of additional effects can still compile or upload.

Only explicitly named static street surface, ground, junction and frontage roots are eligible for cells. The renderer keeps exact material identity, vertex layouts, placement, render order and shadow flags. Shared geometry uses bounded instances and compatible unique geometry uses bounded merges. Bounds permit frustum culling per cell. Original meshes remain attached for inspection and restore on disposal. The original crater mask shader continues to receive world-space positions. Park13, building damage owners and collision, animated planting, and train/water logic use their existing paths.

## Reproduce the hardware comparison

Install `playwright-core@1.56.1` into a separate tooling directory. Set `PLAYWRIGHT_MODULE` to that installation's `index.mjs`. The baseline and candidate arguments are clean checkouts with the official school FBX and play-mesh sizes verified by the runner.

```powershell
$env:PERF01_QUERY = 'perf01=1'
$env:PERF01_CASES = 'balanced/barrage,cinematic/transition'
$env:PERF01_REPEATS = '5'
$env:PERF01_MS = '6000'
$env:PERF01_REGRESSION = '1'
node qa/perf01/benchmark.mjs <output> <baseline-checkout> <candidate-checkout>
```

The Windows D3D11 profile requires an unmasked RTX 3060 renderer. To run a separate software comparison, set `PERF01_BACKEND=swiftshader`; its timings belong in a separate report. The regression-only option is `PERF01_REGRESSION_ONLY=1`. The default scenario matrix covers day, barrage, traffic, night fire and the cinematic graphics/subway camera transition. The six-second runs are assisted, fixed-seed renderer measurements, with real animation-frame timing. They do not represent a long ordinary campaign session.

Cold uses a new Chromium process/profile per case with Chromium's GPU shader disk cache disabled. Warm repeats the same scenario in that page and WebGL renderer. Driver-level caches can persist. Collection starts before setup and the graphics switch to include first-use stalls, whereas AG02's window followed scenario setup. Chrome, display and thermal state can change frame timing. `renderMs` is CPU wall time for submission, and the WebGL audit counts API calls. Host Nvidia samples include device-wide utilization and memory. Neither is GPU execution timing per frame.

## Evidence files

- `results.json` contains per-scenario summaries and exact tested source identifiers.
- `raw-telemetry.zip` holds one JSON document per cold/warm pair with frame timing, CPU submission, shader and upload request counters, resource histories, draw and triangle counts, long tasks, startup preparation and host GPU samples. It also includes the hardware regression report and captures, along with separately labeled exploratory checkpoints.
- `summarize.py` recreates the aggregate from the extracted final pilot, repeat and coverage directories.
- `capture-visuals.py` compares exact fixed camera views on the measured runtime before and after restoring the original renderable meshes. It uses installed Python Playwright with Chrome.

## Runtime gate

The proposed post-load gate was zero frames over 100 ms. Residual first-use stalls and the startup tradeoff keep PERF01 as an opt-in candidate. Production rollout and C02 intake require a separate Director disposition. The synthetic 1,000/3,000/5,000 architecture fixtures test batching scale and culling. They use modeled boxes, independent from T04.4 placement or any future Expansion II or III asset intake.

## Focused RTX 3060 results

Five paired six-second runs per critical scenario at 1280×720 CSS viewport, DPR 1 and FPS cap 0. Cells show intake2 → PERF01. The worst observed frame includes every paired repetition. A renderer submission is CPU wall time.

| Scenario and state | Median run p95 | Median run max frame | Worst frame | Median max submit | Median max draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Balanced barrage, cold | 18.0 → 18.0 ms | 769.5 → 474.0 ms | 1,327.8 → 611.5 ms | 766.4 → 471.5 ms | 1,428 → 1,389 |
| Balanced barrage, warm | 17.8 → 17.6 ms | 69.4 → 89.1 ms | 826.0 → 755.2 ms | 14.1 → 12.8 ms | 1,391 → 1,344 |
| Cinematic transition, cold | 17.1 → 17.0 ms | 3,150.7 → 161.9 ms | 5,451.9 → 269.3 ms | 3,091.9 → 102.4 ms | 1,594 → 1,568 |
| Cinematic transition, warm | 17.0 → 17.1 ms | 59.3 → 58.7 ms | 116.8 → 85.1 ms | 14.8 → 13.9 ms | 1,566 → 1,521 |

Cold shader program links fell from a median of 13 to 5 in barrage and 28 to 4 in the cinematic transition. The number of frames over 100 ms fell from 25 to 17 in cold barrage and stayed at 11 in cold transition. C02 still has first-use work on later impacts. The scoped replay can encounter frames over 100 ms even when most warm frames remain close to 60 Hz.

Candidate prewarm occupied about 4.8–5.1 seconds at the median in these focused cases. The measured navigation-to-ready median was 9.42 → 8.64 seconds for balanced barrage and 9.17 → 8.44 seconds for cinematic transition. Boot overlap and driver cache variability mean those observations do not isolate startup cost per operation. API upload totals include recurring animated texture updates and differ with the number of rendered frames. The raw records retain both frame counts and texture allocation counters.

The standalone spatial regression rendered 1,000, 3,000 and 5,000 modeled boxes with 941 → 193, 2,729 → 559 and 4,388 → 899 draw calls. All three camera samples matched every rendered channel, and each offscreen camera recorded zero draws. Conservative cell bounds can submit extra triangles near frustum edges. In the 5,000 fixture the matched view submitted 52,656 → 53,940 triangles.

Seven native browser checks passed. The school defeat was assisted and the real Play Again button restored an active session at 100% school health. The regression also exercised real keyboard input and checked targeted Park13 and historical parcel damage, collapse persistence, repair and one dry subway train. Node frame-governor, performance-capture and build-label checks also passed.

## Scene coverage and game-image parity

Seven additional scenario and preset combinations ran once per source with the same fresh-profile and same-renderer replay protocol. Their cold maximum frames ranged from 313.9 to 4,728.2 ms on intake2 and from 129.6 to 969.5 ms on PERF01. Cinematic fire was the longest candidate cold frame at 969.5 ms, with a 959.8 ms submission. In that one-shot coverage, warm cinematic barrage p95 increased from 60.6 to 64.6 ms even as its longest frame fell from 1,411.8 to 169.5 ms. The balanced fire intake2 sample recorded a 7,948.2 ms CPU submission near the collection boundary. A submission can lack a subsequent sampled animation frame. Both timelines are in the raw record.

The physical GPU image check compared the actual school and street scene at the same frame state before and after the spatial batches were removed and the source objects restored. The school day, junction day and junction night views had zero differing RGB channels at 1152×648. Junction draw calls fell from 1,367 to 1,231 by day and from 1,519 to 1,383 at night. The default route also started a session at 100% school health with PERF01 disabled.

There are 34 completed matched browser sessions and 68 cold/warm phase captures in the primary matrix. The earlier pilot under source `4ebeb8f4e7011b000c4e874f3379a0ce4a2fc04f` is labeled exploratory. The first published checkpoint `2437592e05c42051af6ccb7fa1d2b0683390b769` failed opt-in boot because the hook used a coordinate snapshot in place of the street object. The follow-up resolved the real scene root, and the final runtime and all primary measurements use `7fe9513db393a20eb20a73783003f0898458693c`.

The benchmark and seven browser regression checks used the local RTX 3060, Nvidia 621.40 and Chromium ANGLE D3D11. The three Node checks cover logic only. The two checkouts had identical SHA-256 hashes for the school FBX and play mesh. Hashes are in `results.json`.
