# DD04 · Flight transitions on FC16 integration.34

Base package Dragon-Defense-FC16-Integrated-Preview.zip, SHA-256 5ead8f12afff152edd03c40c783295f869acbd3fc316b7624ba408a090098019. The original FC16 flight delivery was already in this build. Do not apply it a second time.

## Integration

Use the supplied apply.py with Python 3 and Git on a fresh extracted copy of integration.34. Point it to the folder containing src and tools. Keep the handoff directory outside the game. The script checks the input hashes, rehearses the patch in a temporary directory, then applies and verifies all five files. A changed base or second application is rejected. The ZIP includes postimages in source. The patch is the integration artifact.

```sh
python apply.py /path/to/extracted-copy
node compare.mjs
```

From the patched game root use Node 24 and run the following commands, with the handoff path adjusted as needed.

```sh
node /path/to/handoff/transition.mjs
node /path/to/handoff/free-flight.mjs
node /path/to/handoff/flight-test.mjs
bash /path/to/handoff/regress.sh
node tools/dd04-harness/replay.mjs /path/to/handoff/evidence/candidate
```

Run transition.mjs with --baseline from the unmodified game root to reproduce the failure. The test imports the original host flight blocks via the shipped sprint03 extractor, drives the actual input adapter, and compares a vertical climb with 6% opposing drift and a deliberate 16% reversal. For the animation probe it calls poseFlight with a velocity-derived pitch and neutral joint targets. This isolates changes in the requested pose before the production joint filter. Read browser traces separately for rendered joint rotations.

## What changed

- The input adapter now requires a secondary left-stick component greater than 8.5% of the main component to begin a bank or climb. Once engaged it accepts fine corrections until the ratio drops below 4.675%. The adapter checks previous direction so crossing center cannot inherit the opposite engagement. It handles Y inversion before comparing samples. Right-stick aim, trigger mapping and keyboard events are unchanged.
- The maneuver driver preserves the achieved wing fold during the first 140 ms of pullout. Elbows and wrists follow the shoulder with 18 and 36 ms delays. Returning to a dive during the recovery window lets the visual pose continue while the simulation accepts steering immediately. The change does not alter forces, camera, altitude limits, damage or progression.
- Three files in tools/dd04-harness extend the existing Antigravity route. The original 71 samples are followed by 39 unarmed samples including a near-vertical climb against residual momentum, a coast, dive, brief lift, second dive and recovery. The pad is intentionally offset by 6% during the climb. The keyboard flies straight up. Both follow the same horizontal momentum. Success requires whole-route parity and no unintended turn.

## Hardware checks

Run the patched game normally on Windows for the physical test. The automated route replaces navigator.getGamepads and cannot validate a physical device. Start Wave 17. Build leftward speed and ease the left stick from left to straight up. A slight rightward wobble should preserve the leftward coast. Move farther right to deliberately bank back. Repeat mirrored. Dive for about a second, lift for a tenth of a second, dip again and climb. Look for a continuous shoulder-to-tip opening and a stable horizon. Repeat with RT held and aim against travel. Use A/W/S/D and mouse as the reference. Record resolution, controller model, connection type and any missed input.

Antigravity can run the integrated Playwright path with `python tools/live-gameplay-harness.py --dd04-flight --strict` on its Chromium host. Save the raw reports, especially the last phase on incomplete runs. Use a clean browser context per route. No Unity files changed.

## Evidence and interpretation

The browser reference is the 5.5.0-integration.34 release named above. Both versions use the same version string. Identify the patch via hashes.json. The supplied traces are from Linux WebKitGTK with WebGL 2 and an 800 × 450 viewport. The stock keyboard capture reused DD04's earlier server with the same four harness files. The other completed runs used the integration.34 Antigravity overlay server. Each replay drives actual keyboard events or a simulated standard gamepad, motion QA, Wave 17, Guardian seed 1704, and 50 ms per rendered sample. Timing is simulation time. The final portion does not fire, but the Wave 17 environment still runs. The separate 1,386-sample paired host test excludes encounters and firing entirely.

Open Flight-Transitions.html in a browser to compare recorded results offline. The PNGs in the ZIP show the stock keyboard and patched pad at phase boundaries. Compositor timing is asynchronous. Use the traces to measure angles and velocities. Paulo can still be hard to distinguish against the distant skyline under the developer HUD. The projection tests cannot prove visual clarity or subjective enjoyment.

Earlier browser attempts stopped advancing or were interrupted during warmup and flight. The 720p attempt did not complete. The full traces are from successful runs only. These results do not establish cold-start consistency, real-time performance or physical controller feel. No physical input device was exposed. The Chromium probe could not find the Playwright Chromium headless shell. The original game, Unity and other worker branches were left untouched.
