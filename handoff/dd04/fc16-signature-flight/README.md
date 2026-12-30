# DD04 · FC16 signature flight candidate

Apply to a fresh copy of Dragon-Defense-FC15-Flight-Refinement-Preview.zip, 5.5.0-integration.33, ZIP SHA-256 bec14ede723052f2c715bafde6183352a1d9fcbf254dab5e8366e46eb1b18ea3. The release version remains under Director control. The candidate contains no save data and does not change campaign objectives, encounter parameters, damage values, controller mappings, camera geometry or altitude limits.

## Install and verify

Extract the original twice into folders named original and candidate. Extract this handoff separately. From the handoff directory, use the commands below with your paths. Python 3 and Git are required. Use Node 24 for the complete historical tests.

```sh
python apply.py /path/to/candidate
python harness/verify.py /path/to/candidate
node bank.mjs /path/to/original /path/to/candidate
node harness/replay.mjs evidence
node compare.mjs
```

From the patched game root run `node /path/to/handoff/flight-test.mjs`, `node /path/to/handoff/free-flight.mjs` and `bash /path/to/handoff/regress.sh`. The applicator checks all five original hashes, stages and verifies the patch on temporary copies, then checks the actual result. A second application should fail. For another revision, rebase the five diffs and rerun the guards instead of copying the entire game module. The ZIP includes full postimages in source. GitHub uses the patch with the hash manifest.

## Browser and handoff

Read harness/README.md for fresh runs. Use a new browser context and an unused localhost origin. Cached copies of the old stylesheet can invalidate the compact HUD test. The driver reports the loaded CSS and checks the toast position. The expected banner rule uses clamp(155px, 35vh, 214px). Keep gameplay files outside the harness folder.

The flight-test.mjs approach test starts 1.8 units above support with horizontal speed 10 and vertical speed −0.45. Old flare entry forced −2.84 immediately. The new cap preserves the current idle sink when slower, then eases horizontal drag toward touchdown. At 60 Hz the first frame now reaches −0.567 and touchdown speed is −1.406. The approach model is tested separately from the browser Wave 17 scenario. The city flight path never perches.

bank.mjs drives a one-second firing bank followed by straight flight. Output order is body pitch, head yaw, first tail link yaw, shoulder angle. Values are absolute one-frame changes in radians on the procedural rig before the outer wing filter. The full game additionally filters wing joints. The powered plume opens from 48% to full size over the first 140 ms of directional mega fire. A visual size change does not change shot collision or lifetime.

See DD40-and-Xbox.md for the Unity handoff and physical acceptance checklist. All browser input here is synthetic. Run on Windows hardware separately.
