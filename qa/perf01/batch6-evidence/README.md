# PERF06-B first-impact allocation and frame timing

DD-13 ran this from the original local Codex chat `01a23a12-807f-7f62-a397-272ef6dd7c7a`, under the existing exclusive claim `#7367254357`. The live Director branch was `ccc6b7b7f119311c924eaa5c459e32044cf1d669` and the isolated starting HEAD was `5ecb3fa9d071154d3c80ca26fe8a54f909e17c14`. [Director authorization](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7506203356) · [Continuation receipt](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7506315194)

## Source checkpoints

| Source | Commit | Tree |
| --- | --- | --- |
| Antigravity delivered runtime | `b697ef7ee81d7e5300121fb9e69e0cc3b1ee22a4` | `4dd4ea35643b2127e4d5ab2fe080a3bd95b5f3c6` |
| Isolated PERF01 texture priority | `3a08c522cea6a918f2a39ff2e932e9491f073619` | See its GitHub commit |
| Isolated PERF01 sixth-texture option | `da50131262318cdc7886a16d2655b0e81be86a82` | See its GitHub commit |
| Delivered runtime plus cap patch, detached | `5b61a3a81ef7da9e15b9e63ee33ff4a37844da9e` | `3b05a9b50c7cbbff7e727a157bbbda7591048efb` |
| Cap plus instance diagnostic, exact detached runtime tested | `b8f38e0625ee78f90f3a8ec5e678520c85d7d857` | `9394d1605fe61f5ad6fcc84eafa3f871bb2c84e3` |
| Benchmark, trace, and regression tools | `83fc0cfdb0114d877c87b9f6ef26ab053bf77905` | See its GitHub commit |

The [cap patch](combined-cap.patch) applies to the delivered runtime. The [instance patch](detached-instances.patch) applies on top of it and is diagnostic only. Both patches touch owned PERF01 modules. The cap admits a sixth existing ready 512×512 texture under the existing global 160-texture / 96 MiB estimated-attempt limits. Six maps need 8,388,612 estimated bytes, four bytes above the previous cap. The 4 KiB allowance is bounded and requires `perf01ImpactTextures=1&perf01ImpactSixth=1`. The sixth-texture option is off by default.

The detached instance arm borrows hidden original structural meshes for one existing residency draw. A temporary invisible material keeps them out of the draw list. It restores visibility, instance count, material and bounds even when the draw throws. Existing arrays retain their identity and an absent color attribute stays absent. This arm changes no authoritative damage allocation, avoids synthetic meshes, and runs under the same renderer prewarm coordinator. The performance branch carries only the texture option and QA evidence. C02 staging and shared gameplay files received no edits from DD-13.

## Reproduction and interpretation

Check out `b697ef7ee81d7e5300121fb9e69e0cc3b1ee22a4` in a disposable local checkout, apply the cap patch, and checkpoint its tree. Apply and checkpoint the instance patch next. The same exact runtime is then used for all four arms with independent flags. Set `PLAYWRIGHT_MODULE` to your local `playwright-core/index.mjs` and run `node qa/perf01/impact-benchmark.mjs OUTPUT DETACHED_CHECKOUT` from the performance checkout. The default schedule runs five seeded repeats per preset. `PERF06_REPEATS=1` runs one repeat, and `PERF06_ARMS=default` exercises disabled options. `PERF06_TRACE=1` adds WebGL identity and allocation capture. `PERF06_CPU_PROFILE=1` adds sampled CPU profiles for the cold school and parcel cases. `PERF06_IMPACT_FIXTURE=penetration` uses the existing synchronous school-meteor penetration fixture instead of a collision-validated direct contact. Keep instrumentation trials separate from timing acceptance. For follow-up parity with Antigravity, `PERF06_DISABLE_SHADER_DISK=1` reproduces their shader-cache switch. The primary trials used the normal browser graphics backend and left the GPU shader disk cache enabled.

Every run uses a new browser process, 1280×720 at DPR 1, a fixed seed, the existing 45 FPS cap, and verifies 8,517 admitted architectural models. A real Start click precedes the first school impact. The direct-contact phase uses production collision to locate a school-owned roof point, then sends it through the production damage and effects path. Other phases fracture legacy parcel `1050174`, repeat the school impact warm, and enter nighttime with a fire. The retry repairs all buildings, uses real Restart, and exercises the production collision and penetration path through a QA helper. That helper runs many update ticks synchronously. Its RAF gaps combine the helper's CPU work, rendering and browser scheduling. Compare its results within the same fixture. The earlier Antigravity results use a different protocol and remain a separate baseline. [Antigravity delivered runtime and PERF06-A measurements](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7498883664)

The [raw archive](raw-telemetry.zip) retains individual frames, CPU submission timing, focus flags, WebGL events and IDs, per-phase render object and geometry IDs, resource counts and exact source pins. Its SHA-256 is `e32be35f454e7dca7b8b35af4fc3a91967a59cc9dc2dece8343b08f9d6751fd0`. [Results](results.json) contain per-phase p50/p95/p99/max, frames above 50/100 ms, API counters, and matched buffer identities. WebGL call counts and synchronous API times measure requests on the CPU. GPU execution time and allocated VRAM were unavailable.

## Allocation trace

Mobile on physical RTX 3060, driver 621.40, visible Edge 158.0.4370.61, ANGLE D3D11 and Graphite enabled. The four traced penetration trials were run separately from the unwrapped timing sample.

| Arm | Selected textures | Boot 512×512 `texStorage2D` | Boot allocations of selected original matrices | First parcel matrix / color allocations | Original matrix handles updated after boot |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reference | 5 | 17 | 0 | 5 / 5 | 0 |
| Cap only | 6 | 18 | 0 | 5 / 5 | 0 |
| Instances only | 5 | 17 | 34 | 0 / 5 | 11 |
| Both | 6 | 18 | 34 | 0 / 5 | 5 |

Both instance arms prepared 1,459,072 bytes of existing matrix arrays. The trace pairs each array identity with its actual `WebGLBuffer` handle and shows later `bufferSubData` on the same identities with zero recreations. The traced boot `bufferData` calls for all 34 matrices took about 0.2 ms of synchronous API time per arm. The complete prep draw took 56.2–65.8 ms in those sessions and includes normal scene work. The cold school penetration phase made 53–70 ARRAY_BUFFER `bufferData` calls taking 0.1–0.3 ms of synchronous API time. Each arm still allocated one 128×320 texture during that phase. The cap adds a boot 512×512 texture and the matrix diagnostic moves real matrix work, while the traced penetration peaks still ranged from 145.3 to 163.8 ms.

## Primary physical results

One randomized four-arm block per preset, 12 fresh Edge processes, with the custom WebGL and CPU tracers disabled. These are whole-frame peaks in milliseconds for the first collision-validated direct contact.

| Preset | Reference | Cap only | Instances only | Both |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 61.5 | 57.7 | 72.0 | 65.0 |
| Balanced | 84.1 | 58.2 | 63.3 | 58.4 |
| Cinematic | 59.6 | 57.9 | 60.1 | 83.8 |

All 12 direct-contact trials had zero frames over 100 ms. Each had one frame over 50 ms. Across the 12 runs the cold p50 was 16.7–16.8 ms, p95 33.4–35.0 ms and p99 34.4–42.8 ms. Caps selected five or six maps as configured. Cap-only cold peaks were lower in each matching preset, and its largest Cinematic CPU renderer submit was 51.5 ms versus 9.4 ms in the reference. There is only one sample per arm and preset. Prepare-only and combined peaks were mixed across presets. Warm-repeat p95 was 33.4–34.4 ms, and nobody exceeded 100 ms during warm-repeat, parcel fracture or the nighttime phase of this sample.

The penetration retry measured 123.7–146.7 ms maximum whole-frame intervals, with at least one frame above 100 ms in every run. The helper ran 117 synchronous update ticks per trial. Its call took 114.0–120.2 ms and the max CPU renderer submission during the retry remained 8.8–14.5 ms. These results keep the broader first-impact gate open. The cold direct-contact results pass a narrower test in which the reference also passed. Keep the texture option opt-in and retain instance preparation as a diagnostic while native acceptance is pending.

All 12 primary runs retained the school owner and 15% school damage on direct contact, 82% damage on the intended legacy parcel, and suppressed water. The cold/warm and repair/retry runs stayed on the admitted 8,517-model configuration with one renderer prewarm and one game startup. No context loss or browser errors were recorded. Focused Node regressions covered the fixed texture allowance, object/buffer identity and restoration after interrupted draw, combined startup contributions, legacy damage caps, water suppression/reset behavior, Park13 release policy, and architecture intake. The Park13 release-policy fixture is synthetic.

## CPU attribution and Antigravity handoff

Three additional instrumented Mobile trials covered reference, both options and the default-off route. Default-off selected zero extra textures and prepared zero hidden structural matrices. During cold penetration, 342–355 newly observed mesh objects used only 9–10 newly observed geometry identities. The CPU samples attributed 139.7–145.0 ms to stacks inside the `stageSchoolMeteor` callback. In the reference, the largest sampled functions in that callback included dragon membrane deformation (12.9 ms), fragment extent calculation (12.0 ms), and the game update body (10.3 ms). School mesh flush accounted for 4.3–6.4 ms of sampled self time across the three arms. The profile shows repeated update and mesh work within this fixture alongside WebGL uploads. No shared rendering, simulation, audio, or gameplay source was changed to collect it.

For Antigravity’s post-delivery check, run at least five fresh-process blocks per preset against the surviving authorized main-game pin, with separate cap-only and matrix-only arms. Include a live multi-frame impact with ordinary input and the aligned penetration fixture. Keep the trace and CPU sampling in separate trials. Confirm ownership, progressive damage, water suppression, preset visuals and resource lifetime across 20 repair/restart cycles before requesting integration. The local RTX results establish actual allocation movement. The repeat live-input test, matched visual audit, lifetime run and independent sign-off are still open.
