# DD04 · FC17 vertical flight

Apply once to a clean, unpacked Dragon-Defense-FC17-Story-Preview.zip, v5.5.0-integration.36. Archive SHA-256 is 37741d5722b5155029058efaf22ace5ec5bd134f7041aac177fdbdbd0b49d338. This is an isolated handoff. No release, version, camera settings, input maps, shot cadence, collision, damage or encounter scripts change.

## Feel and scope

Hold W or push the left stick upward in assisted Guardian Center City flight. The first 750 ms keep the familiar fine control. Sustained ascent then eases from 24 to 38 world units/s, with the target fully raised at two seconds. Banking toward a marker keeps lift through a full diagonal. Partial vertical deflection below 0.67 retains the old response. Releasing Up clears the timer and passes velocity to the existing glide. An immediate dive sheds excess upward speed during the pre-tuck interval, bounded by current positive velocity. There is no free dive energy. Existing pullout and wing recovery retain priority. A distance-based taper limits upward speed near the ceiling. Dash, disabled flight and reset clear new state.

At 60 Hz from rest at y=110 the first marker height takes 4.57 s versus 6.37 s, and y=680 takes 15.95 s versus 23.95 s. Peak single-step vertical deceleration approaching the ceiling falls from 233.45 to 80.82 units/s², including the final boundary clamp. Entering a diagonal dive after a three-second relaunch reaches −66.02 vs −60.70 units/s after 600 ms. These are deterministic host-loop measurements. The browser route has a neutral arming sample and 50 ms sampling.

## Integrate and reproduce

Set H to the absolute directory containing this file and G to a disposable clean game root containing src/game.js. Use Node 24, Python 3 and Git. hashes.json lists original then patched SHA-256. apply.py checks both files, rehearses in a temporary directory, verifies postimages and refuses a second application. If either file has moved, rebase the two files by responsibility and rerun the tests. Do not overwrite a successor using full files.

```sh
cd "$G"
node "$H/finale.mjs" --baseline
python3 "$H/apply.py" "$G"
node "$H/finale.mjs"
node "$H/intercept.mjs"
node "$H/guards.mjs"
sh "$H/regress.sh"
for t in free-flight transition flight-test; do node "$H/$t.mjs" || exit 1; done
```

The ZIP includes complete postimages, browser records and sample captures. The GitHub handoff uses flight.patch for both files and omits the large host copy and binary captures. In evidence/apply.txt the second rejection is intentional.

## Reproduce with Antigravity's browser server

From an empty scratch directory run `python3 "$H/run.py" "$G" keyboard`. Open the printed loopback URL in a clean browser profile, keep it focused at 800 × 450 and let the runner finish. Repeat for pad. The default route grants both Super Speed and Mega Fire Breath via QA. Save these as evidence/powered-keyboard.json and evidence/powered-pad.json in a scratch copy. Repeat each with --open after the mode and save as evidence/keyboard.json and evidence/pad.json. Run keyboard --open on the original and save as evidence/stock.json. Run compare.py in the scratch copy. Use a fresh tab for each route. Each run writes result-<mode>.json in the working directory.

The route uses the game's QA bridge, Wave 17 seed 1704, synthetic keyboard events or simulated standard Gamepad, 147 samples at 50 ms, and six phase-end draws. Intermediate ticks update camera matrices without drawing the scene. PNGs are asynchronous illustrations and can show the previous draw. Use JSON for timing. No frame rate, native Xbox, subjective enjoyment, or live moving target hit claim. The marker test steers from spawn toward each authored XY staging point separately with a fixed lead rule. It ignores depth and target movement. The Super Speed flag in finale.mjs is labelled boost. The separate cadence regression probes host admission and cooldowns with stub effects.

## Integration partners

**Gemini** — Budget roughly 4.6 s for a straight ascent to y=260, 5.1 s to y=280 from y=110. Leave room for reaction and aiming. Gate progression on actual events, keep Mega Breath recovery independent of vertical travel, and keep the parent Titan outside target selection. Recheck supplies and satellite windows when the ordered encounter ledger lands.

**Antigravity** — Use dimensionless stage height clamp((y − floor) / (680 − floor), 0, 1), floor 15.346666666666668. Keep camera depth 181, focus depth 15, FOV 56 and zoom 0.90 during gameplay. Keep ornaments and callouts clear of Paulo. At the fracture handback, release the camera override and input locks, discard held synthetic inputs, reset transient maneuver state and restore the gameplay view before resuming ticks. The existing transition close was tested with stub UI and stale callbacks. The new scripted shot and its actual handback still need staging in the integrated build.

**DD40** — Preserve duration-based lift intent separately from velocity. Carry velocity through release, base dive rewards on actual descent, use radial authority on full diagonals, and follow position directly while damping only look-ahead. Replay the same taps, diagonal reversals and boundary approaches at 30, 60 and 120 Hz.

## Physical acceptance still required

1. In Guardian assisted Wave 17, repeat W for five seconds and full LS up for five seconds from a fresh spawn. Confirm no late surge after a tap. Check partial stick trim and drift on release.
2. Bank right, glide 0.5 s, dive right 1 s and pull up-right 0.6 s. Hold Space or RT with independent RS aim. Repeat with stream, Mega Breath, Super Speed and Shift or RB burst. Check for interrupted shots, a stuck tuck, lost aim or zoom.
3. Climb to the cap, dive to the raised floor, then reverse. Verify no bounce, forced landing or oversized HUD interruption. Repeat at desktop and compact sizes.
4. Replay the fracture, skip it, retry and restart. Confirm no stuck fire or precharged climb, normal camera, first-stick response, hover with C or LS click and correct pause behavior. Record hardware, build and clip for each failure.

## Executed results

41 shipped scripts passed, including 792 cadence cases. Six host tapes paired 16,716 samples across three rates with Super Speed off and on. All twelve separate marker approaches passed, worst horizontal error 0.96 units. Legacy transition, free-flight and flight-test checks passed.

Five WebKit reports passed their individual scenario gates. The open runs agreed through ascent, then different aiming and supply conditions coincided with a 21.79-unit peak horizontal difference and 21 vs 42 shots. The open pad browser wrapper timed out waiting for process exit after saving its complete PASS report. The wrapper now handles late shutdown. Do not use open runs to claim identical combat outcomes.

With both power-ups explicitly active the two candidate routes matched at all 147 samples for XY, velocity, camera eye, projected origin, rig scale and shot count. Each recorded 10 glide, 20 dive and 12 pullout shots. Projected vertical offset stayed within 0.087 NDC and the projected origin kept at least 27 CSS pixels below the toast. This does not establish full silhouette clearance. See evidence/compare.txt, the raw reports and evidence/Flight.html in the ZIP.
