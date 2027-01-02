# DD04 · FC17 Preview 05 flight and combat receipt

Prepared for DD-00, DD20 and Antigravity on January 2, 2027. Isolated patch for 5.5.0-integration.36-fc17-combined.4. No new build version or changes to the released branch. Original archive SHA-256 be54f608f7e43ccc5a8b143c3f9e26271ca199e7ed5eb90b16d33384e35814c4. Patch SHA-256 010457962ae24c7f6cc790479b957d434f236380eb355da8aa998106b319ec9c.

## What changed

* In assisted Guardian City flight, a climbing bank keeps lift intent and the bank can finish an interrupted wing recovery. Burst still owns horizontal thrust. The vertical controller now stays engaged, keeping the tuck, lift, pullout and clearance curves. A direct dive burst no longer clamps a 126-unit/s dive to 66. Preserving this speed takes room. The measured route ended the pullout 8.59 units lower. Allow early recovery cues for rapid descents.
* The orbital right stick now responds faster to deliberate changes of sector at high deflection. It retains the original filter for fine corrections. The reticle uses the projected animated mouth and the same heading as the shot. No target snapping, prediction or input automation in production. Existing left and right radial dead zones (0.15 and 0.13), outer radius 0.95 and RT thresholds remain. Stick aim still precedes trigger processing.
* The existing cool rim light rises smoothly from 10.5 to 18 over altitude 280–560. The difference is subtle. No extra light, mesh, new visual system, zoom, shake or projectile. Flight limits stay at 15.3467–680. At FOV 56 and zoom 0.90, depth 166 gives roughly 196 units of vertical view near Paulo. The arena spans about 3.4 such views.
* The DD20 encounter ledger, scoring, opponents, DD06 damage and Antigravity breath art are unchanged. The patch keeps getBreathMouthWorld as the shared anchor for aim and emission. Test the restored effect against the animated mouth on the merged build.

## Apply and verify

Set H to this directory and G to the root of a disposable unpacked Preview 04 tree. Use Python 3, Git and Node 24. Each hashes.json pair is original then modified. The guard rehearses and checks both sides. It refuses a second application, as shown in evidence/apply.txt. Carry over only the relevant hunks if host hashes change. Full postimages and raw captures are in the ZIP. The GitHub text handoff omits the large host postimage, raw JSON traces and PNGs.

```sh
cd "$G"
node "$H/skills.mjs" --baseline
node "$H/encounters.mjs" --baseline
python3 "$H/apply.py" "$G"
sh "$H/check.sh"
node "$H/skills.mjs"
node "$H/encounters.mjs"
node "$H/live-test.mjs"
python3 "$H/compare.py"
```

60 shipped scripts passed, including 792 ability admission and cooldown cases, W17–22 camera, routing, aiming and legacy animation checks. Three rates (30/60/120 Hz) gave 2,478 matched movement steps, 18 burst-to-floor cases and successful trigger release, disconnect and re-arm checks. The host extractor exercises the shipped movement blocks in isolation. It does not model whole-game timing. Reapplying on a fresh tree reproduced the source and the candidate movement and encounter traces exactly.

## Browser route

From a separate scratch directory for each run, use python3 "$H/run.py" "$G" pad --high or replace pad --high with keyboard. Open the printed local URL in a focused 1280 × 720 window. For the original run use pad without --high. Output folders in evidence are baseline-pad, pad and keyboard. Use compare.py in a scratch copy after replacing the corresponding folders. The optional high probe places Paulo at y=580 after telemetry ends and renders the same scene twice with just the original and revised rim intensity.

Wave 17, seed 1704, WebKitGTK, controlled Mega Breath and Super Speed. Synthetic key, pointer and standard Gamepad inputs, 129 samples of 50 ms each. Four rendered endpoints per route. Intermediate ticks update projection without drawing. Canvas captures are 1152 × 648 without the HTML HUD. Environment particles can vary. All three runs registered 124 shots over 124 firing samples. Candidate keyboard and simulated pad matched exactly for XYZ, XY velocity, shot counts, wing angles, body rotations, camera eye, projected origin and rig scale. Aim directions were independently supplied. No physical Xbox, reference GPU performance, real-time video, full campaign or merged encounter claim.

## DD20 · provisional encounter interface

fixture.json is test data only. Units are scene coordinates and seconds. Twelve simultaneous bearings use radius 72 and tolerance 3, with 0.20 s per sector. At each rate, initial rays aligned with 12/12 targets versus 1/12 on Preview 04. Both acquired all bearings within the dwell window. This is initial direction accuracy, not twelve confirmed kills. The defender test supplies ideal lead to a target circling at 1.7 rad/s at range 52 in both directions. The pursuit, evasion and Colossus-to-dive routes exercise steering separately. The scripted pilot exists only in tests.

The first storm calculation in encounters.mjs measures a single projectile per slot with the pilot at the deadline line. The second measures sustained Mega Breath from halfway down the 120-unit descent. It uses actual cooldown, shot profile, projected hit sweep, viewport removal and a same-depth fixed pilot. Targets use alternating sides, half-width 72 and size 1.7. The pilot aims perfectly after 450 ms plus 0 or 500 ms of extra delay, switching every 280 ms. A spent slot still takes time. Contacts can occur on intervening targets. The mouse case supplies a world aim point, the pad case supplies raw axes. Hits are one-contact opportunities, excluding armor, targeting occlusion and damage. The seeded grid adds small horizontal lane offsets, 12 seeds × 2 control paths per cell at 60 Hz, 576 variants per build. See evidence/results.txt for both versions. This is an optimistic timing screen.

| Simultaneous deadlines | Fall speed | Window | Extra delay | Candidate full clears |
|---|---:|---:|---:|---:|
| 6 | 40 | 3 s | 0.5 s | 24/24 |
| 6 | 60 | 2 s | 0.5 s | 0/24 |
| 8 | 30 | 4 s | 0.5 s | 24/24 |
| 12 | 30 | 4 s | 0.5 s | 10/24 |
| 12 | 40 | 3 s | 0 s | 0/24 |

For DD20's first merged trial, keep the twelve satellites visible while staggering urgent threats in groups of four to six, preferably with 3–4 seconds of warning over 120 units. Allow 4.6 seconds plus reaction to climb 110→260 and about 5.1 seconds to reach 280. Make Mega available before the first required hit, with recovery if missed. Maintain at least the tested six-second firing window or offer a refresh. Avoid requiring all twelve threats to be cleared at once. In the four-second twelve-target case without extra delay the baseline cleared 19/24 versus 17/24 after the change. Faster switching changes incidental crossfire. Do not assume a general hit-rate improvement. Human trials should tune warning and supply timing before any escalation.

On merge, substitute DD20 actual marker tracks, vulnerable windows, armor, supply timings and fragment deadlines. Verify the Colossus stays actionable until the real progression condition. Replay the same seed and the alternate target orders, compare both devices and recheck floor, camera and handback on reset. No simulated count changes authorize progression or structural edits.
