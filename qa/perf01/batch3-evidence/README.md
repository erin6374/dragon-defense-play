# PERF01 third correction batch

DD-13 continued under [exclusive claim #7367254357](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7367254357). The starting checkpoint and matched reference were the exact second-batch evidence tip, 97276b932baaf361cf980bd931f91dde20baa038. The final tested game and benchmark harness are d9ae86d5c613b233f2889809d67ef9e7ba5b2a33 on work/preview13-performance.

The branch's default-off switch is still ?perf01=1. [DD-10 confirmed](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7416405915) the narrow startup/render boundary. [Antigravity coordination](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7416234807) retained the renderer-owned readiness promise and adapter catalog interface. The architecture expansion and Antigravity visual adapter were kept on their assigned branches. The combined build and release intake remain separate gates.

## Implementation

- Indexed road-vehicle baking preserves triangle and attribute order while keeping a bounded cache of fitted mesh buffers shared across colors and vehicle lifetimes. Lights, steering, ladder pivots, brakes and materials remain per-object where the existing model requires them. Per-model retirement leaves shared buffers resident. The original bike build path stays in use.
- The original static parcel transforms are calculated once under their authored scene origin. Model replacements and new scene children keep normal transform updates. The cache only covers original cull-eligible models. Damage-driven visibility, materials and geometry remain on the existing owner path.
- The reference CPU profiles found repeated traffic mesh work in cold and warm resets. The object-attributed RTX 3060 trace then located a 244.7 ms browser shader-reflection call on the fog-free steel material in the subway emergency beacon, alongside smaller first-use reflection in the skyline and at the road headlight. The new detached steel and headlight representatives use their production factories and join the existing renderer-owned stage. Disposing a generated crater or vehicle leaves the representatives available. The original stage still owns prewarm for the renderer.
- The final object trace observed a 96.1 ms cold Wave 6 gap and 39.2 ms peak renderer submission and recorded no gameplay-window link for the steel shader. The road headlight still linked in that cold trace and took 4.9 ms to reflect. Shader tracing changes CPU overhead. Use the primary runs below for performance comparisons.

## RTX 3060 primary measurements

Three matched pairs per scenario. Frame and submit columns show medians of per-run maxima in milliseconds. The stalls column totals whole-frame gaps over 100 ms across all six phases for each revision and scenario.

| Scenario | Cold frame max | Warm frame max | Cold submit max | Cold + warm stalls over 100 ms |
| --- | ---: | ---: | ---: | ---: |
| Balanced reset and barrage | 119.6 → 111.5 | 65.4 → 38.2 | 33.0 → 29.2 | 3 → 3 |
| Cinematic Start and Restart at Wave 6 | 308.8 → 96.1 | 51.8 → 35.2 | 284.2 → 34.9 | 6 → 0 |
| Cinematic preset and subway transition after reset | 132.9 → 108.9 | 50.2 → 35.1 | 41.7 → 34.5 | 3 → 3 |

Warm Balanced barrage p95 was 16.8 → 16.8 ms, with p99 16.9 → 16.9 ms and peak renderer submission 9.8 → 6.6 ms. The warm reset-and-snapshot action fell from 49.0 to 18.7 ms.
The time inside the real Wave 6 click handler was 79.3 → 44.2 ms cold and 41.0 → 22.9 ms warm. This click-handler metric covers the click dispatch to document bubbling. The first cold pointer gesture and renderer work are separately included in the whole-frame comparison.

The worst warm Wave 6 peak increased from 52.0 to 70.5 ms, despite a lower median peak. The isolated warm subway camera peak increased from 26.6 to 50.0 ms in its one matched pair. Both remained within the gate.

Median navigation-to-ready was 6,162.4 → 6,148.2 ms across nine browser starts per revision. This includes browser startup work after navigation, school asset readiness, and the opt-in renderer stage.

## Isolation and regressions

One matched pair per action. The figures below are maximum whole-frame gaps in milliseconds.

| Isolated action | Cold frame max | Warm frame max |
| --- | ---: | ---: |
| Balanced meteor barrage after setup | 19.8 → 19.1 | 17.1 → 17.0 |
| Cinematic subway camera after setup | 17.4 → 19.2 | 26.6 → 50.0 |

11 focused hardware-browser checks passed. Coverage includes original and indexed traffic geometry equality, sharing across colors, independent articulation, shared resource lifetime, original parcel transform residency and live replacement transforms, global prewarm ownership and GL state restoration, Park13 and legacy owner-scoped damage and repair, suppressed water with a single train, keyboard input, ordinary Play Again, culling through 5,000 synthetic models, and ordinary startup with PERF01 disabled.

The accompanying node-checks.txt records separate deterministic checks. The frame-governor, capture and build-label checks passed. The broader Node integration script hit the same createFlightBurst fixture error on both exact commits, after six passing checks. The hardware browser suite exercised the live game routes independently.

## Reproduction

Use clean checkouts at the exact reference and candidate SHAs with the repository's school assets present. Run from the candidate checkout and set PLAYWRIGHT_MODULE to the installed Playwright Core index.mjs. The benchmark checks the ANGLE renderer string and separately captures the Nvidia driver identity on Windows.

~~~powershell
$env:PERF01_QUERY='perf01=1'
$env:PERF01_REPEATS='3'
$env:PERF01_MS='6500'
$env:PERF01_CASES='balanced/barrage,cinematic/reset,cinematic/transition'
node qa/perf01/benchmark.mjs <output> <reference-checkout> <candidate-checkout>

$env:PERF01_REPEATS='1'
$env:PERF01_MS='4500'
$env:PERF01_CASES='balanced/impact,cinematic/camera'
$env:PERF01_REGRESSION='1'
node qa/perf01/benchmark.mjs <coverage-output> <reference-checkout> <candidate-checkout>
~~~

The Windows tests used Chrome with ANGLE D3D11 on a physical RTX 3060, driver 621.40, at 1280×720 and DPR 1. Cold means a fresh browser process with its disk shader cache disabled. Driver caches may persist. Warm is a replay in the same page and WebGL context. Source order alternates by repeat. The direct reset case uses the game’s Start and Restart controls at Wave 6. Its sample begins at pointer down and includes cold audio setup. The broad transition case combines QA reset with preset and subway-camera changes. The isolated camera case switches the subway view after Wave 6 has settled. Benchmark mode bypasses the chapter movie.

Each frame sample contains browser frame gap, simulation and renderer-submission CPU wall time, focus, draws and triangles. Nvidia samples are device-level utilization and memory. The measurements exclude per-draw GPU timer queries. The trace-only switches PERF01_CPU_PROFILE=1 and PERF01_TRACE=1 add diagnostic overhead. Each archive directory has its own index identifying exact source and scenario. The compressed archive includes every primary and coverage frame, device samples, the browser regression output and screenshot, the initial CPU profiles, and exploratory shader traces. results.json contains the comparative aggregates and archive SHA-256.

## Open gates

The overall 100 ms whole-frame gate remains open. Candidate samples above the gate are listed below.

- Cold Balanced reset-and-barrage recorded 3 over-threshold frames, with a worst gap of 112.9 ms.
- Cold cinematic reset-and-transition recorded 3 over-threshold frames, with a worst gap of 109.6 ms.

All six candidate stalls were the first frame in their cold reset-and-trigger samples. Their same-frame renderer submissions were at most 39.5 ms, with the elapsed gap already present before submission. The cold audio graph was present in the initial CPU profile. The branch keeps the game’s normal first-gesture audio startup.
Combined ARCH-EXP and Antigravity visual performance, other physical GPU classes and the chapter movie itself remain outside this test matrix. The Director retains C02 intake authority.
