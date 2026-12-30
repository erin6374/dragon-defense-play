# DD04 · FC16 flight acceptance

Target the patched Dragon Defense 5.5.0-integration.33 Flight Refinement Preview. Run outside the extracted game folder. No game files are written. Python 3, a WebGL 2 browser, and Node 18+ for replay.

## Run locally

From this directory, point both commands at the folder containing index.html. Use a fresh browser profile with no saves or extensions. Keep the test tab focused and run one route at a time. The preview may take a minute to warm up in software rendering.

```sh
python verify.py /path/to/game
python serve.py /path/to/game
```

Open each link in a fresh foreground page. Wait for PASS or FAIL in the tab title. The server saves result-keyboard.json and result-pad.json beside serve.py, replacing the previous local run for that mode. Original evidence lives separately.

- [Keyboard](http://127.0.0.1:8796/index.html?qa=1&motion=1&wave=17&centerCity=1&dd04=keyboard&c02=1&a04Family=1&park13=1&archExp=1&perf01=1&showcase=1)
- [Simulated standard Xbox layout](http://127.0.0.1:8796/index.html?qa=1&motion=1&wave=17&centerCity=1&dd04=pad&c02=1&a04Family=1&park13=1&archExp=1&perf01=1&showcase=1)

Run `node replay.mjs .` on fresh results or `node replay.mjs ../evidence` on the supplied traces. Replay computes verdicts directly from samples and runs 15 negative controls on copies. Close the pages and stop the local server with Ctrl+C.

## Antigravity integration

The existing tools/capture-fc08-gameplay-presentation.mjs uses Playwright and __AGFC03.map.isLoaded(). Keep that check and the motion QA clock. With the overlay server running, use `node antigravity.mjs ./dd04-runs` in an environment with Playwright and Chromium, or import `flightAcceptance(page,mode,outDir)` into the existing suite. Pass a new foreground 1280 × 720 page in its own browser context per input. The adapter waits for window.__DD04Flight, saves phase screenshots and a JSON report, and throws on page errors, timeout or a failed gate. Run replay after both modes for the cross-input gate. Never reuse a QA page for normal play.

The loopback server injects a driver in index.html and appends observer.js to the served game module. The closure only reads state. The driver uses __DD_QA.start with Guardian seed 1704, waits for active Center City, map load and GPU warmup, then advances the game's renderFrame(null, .05). Each submission includes three 1/60 s simulation steps. Keyboard events reach window handlers. The pad route provides navigator.getGamepads with standard axes and RT, neutral on connect. Neither route sets velocities, teleports Paulo or changes camera and animation logic. The driver restores the browser pad method on completion.

## Tape and acceptance

| Phase | Samples | Keyboard | Left stick |
|---|---:|---|---|
| Arm | 1 | Neutral | Neutral |
| Accelerate | 10 | D | Right |
| Glide | 9 | Neutral | Center |
| Dive | 24 | D + S | Down-right |
| Pullout | 12 | D + W | Up-right |
| Reverse | 13 | A | Left |
| Release | 2 | Neutral | Neutral |

Hold Space or RT from acceleration through reversal. Right stick points right then flips left on reversal. Keyboard uses the game's default aim. Compare positions and velocities across all 71 samples including diagonal climb and reversal. Both must reach more than 36 units per second in the pullout. Seed fixes Guardian initialization, with no claim of pixel-identical effects.

grade.js contains the numerical checks. Screen center uses projected normalized device coordinates. Apparent scale is a geometric proxy computed from rig scale, camera pitch and depth. It cannot detect all occlusion, HUD overlap or compositor artifacts. Both wings are sampled at shoulder, elbow and wrist on three axes. The maximum 0.60 radian change per 50 ms follows the production filter's 12 rad/s limit. A held-action check measures input continuity. It does not grade damage or projectile contacts. Fixed-step QA gives no real-time frame-rate, latency or physical controller verdict.

## FC16 additions

The controller test uses a full unit-radius diagonal with equal X and Y magnitudes. During the 600 ms pullout the speed must reach more than 36 upward. The primary replayer compares every position and velocity sample through release, including the previous defect. It also checks body, head and tail motion, positive draw calls, and the compact 800 × 450 glide notification. The server sends no-store responses. Use an unused port when switching builds. To change the default 8796, replace it in serve.py, both test URLs and antigravity.mjs. Open each run in a new browser context. If a run stalls, retain the logged last phase, frame and viewport. Only a complete 71-sample result is valid.

The Antigravity runner should use its existing Chromium installation. Run both 1280 × 720 inputs and then repeat at 800 × 450 using the exported page function. Archive reports and screenshots separately for each size, as reusing the same output path replaces them. The provided WebKit results were produced with independent loopback origins and read-only module observers.
