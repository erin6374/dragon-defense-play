# DD04 · Center City flight acceptance

Dragon Defense FC15, 5.5.0-integration.33 • 28 December 2026, 5:48 pm EST

WebKitGTK / WebGL 2 on Linux, Guardian Wave 17, seed 1704. The matched 800 × 450 tests finished at 17:47:39 EST (pad) and 17:47:58 EST (keyboard). Both passed the flight gates in the browser and independent Node replay. The 14 altered traces all failed as expected. The two browser pages each submitted 71 frames, covering 3.55 simulated seconds at 60 simulation updates per second. All 823 archive file entries compared byte-for-byte with the extracted game after testing. Original ZIP SHA-256 bec14ede723052f2c715bafde6183352a1d9fcbf254dab5e8366e46eb1b18ea3.

| Measurement | Keyboard | Simulated Xbox |
|---|---:|---:|
| Forward speed at 200 ms | 26.40 | 26.40 |
| Cruise to coast after 450 ms | 36 → 32.62 | 36 → 32.62 |
| Peak downward speed | 104.71 | 104.71 |
| Forward speed at dive end | 70 | 70 |
| Minimum altitude | 31.18 | 31.18 |
| Upward speed after 600 ms pullout | 38.00 | 18.05 |
| Height at pullout end | 44.40 | 39.23 |
| First negative horizontal speed after reversal | 450 ms | 450 ms |
| Held fire samples | 68/68 | 68/68 |
| Largest sampled wing joint change | 0.5723 rad | 0.5723 rad |

**Review the diagonal climb.** Planar positions and velocities matched through the dive. The full diagonal stick reached only 47.5% of keyboard climb speed on pullout. The vertical trim in src/game.js uses radial travel for a committed dive and the individual stick component for climbing. Both recover, but the controller ended 5.16 world units lower. No tuning changed.

**Framing and animation.** Both wings moved. Camera FOV stayed 56°, zoom 0.90 and eye Z 181. Paulo's projected center remained within 7.23% of screen width and 13.91% of screen height from center. Predicted scale stayed constant within floating point precision. The floor was never reached. HUD announcements and powered fire compete with Paulo at small sizes. Phase screenshots are asynchronous desktop samples and can trail the simulation. The arming shots caught the HUD before scene presentation. Use JSON for timing. A geometric pass does not certify unobstructed visibility.

**Other runs and limits.** An extra 800 × 450 pad run with upward aim component −0.35 reproduced the pullout difference. The first 1280 × 720 keyboard run completed and passed offline grading. Its early recorder had no in-page assertions. The 1280 × 720 pad run stopped reporting after the first dive sample and was interrupted after over four minutes total. Cause unknown. Do not sign off 720p pad reliability from this result. No physical Xbox, real-time performance, native Windows or Chromium verdict. The Playwright adapter passed import and invalid-mode checks. The executed engine was WebKitGTK. No separate current Antigravity runner was found in the supplied release. The adapter uses its existing map readiness contract and accepts a Playwright page.

The ZIP adds PNGs and exploratory logs under evidence/screens and evidence/extra. The two primary traces under evidence are sufficient for replay.
