# DD04 • FC15 flight acceptance candidate

The cumulative review ZIP uses the Director's integration.32 Score Preview so that the intervening guide, finale and scoring work remains available. Development and matched animation comparison started on the assigned integration.29. The combined patch passed on pristine copies of both. The launcher manifest records the DD04 patch digest and build suffix. The Director's source commit and version remain the base identifiers.

## Owner review

Extract the full review ZIP. Launch PLAY-CENTER-CITY.cmd with Python 3 on Windows. Use PLAY-DRAGON-DEFENSE.cmd to compare Broad Street. The patch is already installed in the review build.

1. Build speed with D or the left stick, then coast. Alternate holding and releasing Space or RT. Check that the jaw opens while the wings stay spread and the feet stay tucked.
2. Reverse direction during held fire. Repeat a short dive and then a full dive with a pullout. Look for a continuous bank, free steering and a stable view near towers. Check the 15.35 minimum, 680 ceiling, and intentional hover with C or left stick click at neutral.
3. In open air away from fires, hold RT and LT, then flick the right stick to the opposite side while releasing LT. Gale should follow the new direction. Existing fire focus still takes priority near registered fires. Keyboard Gale uses E on release. Try a short burst with Shift or RB while firing.
4. On Broad Street, release movement over a supported school-side roof and check the landing. Try the opposite side. Report any unexpected landing, interrupted fire, abrupt framing change or visible wing snap, including wave and control device.

## What changed

The game now projects right-stick aim before consuming an LT release within the same update. Canceling or disconnecting clears the pending release. Paulo's pose driver retains the underlying movement during airborne fire, inhale, Gale and gas. The motion layer drives wing sweep, beat cadence, banking and leg tuck. Attack cues still animate the head, jaw, chest and impulses. No edits to movement integration, floor, camera, projectile damage, scoring, recharge or encounter rules.

## Director application

Use Python 3 and Git. From the handoff directory use a clean extracted .29 or .32 copy.

    python apply.py /path/to/copy

If the earlier aim checkpoint bc1d7c6 is already installed, use this command instead.

    python apply.py /path/to/copy --overlay-only

The overlay option only applies the movement animation changes. It checks rig inputs independently of the host. The combined patch includes both fixes. Do not stack both. The applicator stages and validates source bytes, then copies sequentially and updates the runtime manifest. Keep original line endings. Each JSON file contains SHA-256 pairs in before and after order. Unknown preimages and duplicate applications are rejected. The review copy is ready to use.

Run from the patched root with Node 24.

    python tools/launch-integration-preview.py --verify-only
    node dd04-aim-acceptance-test.mjs
    node dd04-flight-overlay-test.mjs
    node dd04-match.mjs
    node /path/to/handoff/cadence.mjs

Run every other root *test.mjs with Node for the remaining suites. To reproduce the original failures copy just the two new acceptance tests to a disposable unpatched .29 root and run them. For the clip, run bash reproduce.sh /absolute/original-29 /absolute/patched-29 from evidence with Linux, Node 24, g++, Python 3, NumPy, Pillow, FFmpeg and DejaVu Sans. Allow 1 GB of temporary storage. The clip uses simplified lighting and two inspection angles. It isolates the actual animated rig without projectiles or UI.

## Evidence

- Before patching, 12 of 12 same-tick reversal cases used stale projected aim. After patching, zero did. This virtual pad test checks the reticle direction at release and cancellation on disconnect. It does not model a fire-focus override.
- In 36 held-action comparisons across 30/60/120 Hz, glide, bank and burst, all 36 previously exceeded the test's motion tolerance. All now pass. At 60 Hz the steady firing glide differed from the non-firing glide by 0.43 radians of shoulder sweep and 0.704 radians of hip tuck before the fix. Both differences fell to zero. The jaw difference remained 0.391 radians.
- The additional 792-case test per build executes host shot admission, profile and cooldown fragments for 22 waves, three rates, four fire modes and three inputs. It uses scripted velocities and checks pause and stun. Ordinary mouse hold is intentionally reserved for Gale. This measures firing decisions, not collisions.
- 30/30 Node suites on .29 and 33/33 on .32. Both passed the extra matched flight probe. The two failed duplicate-application messages in results.txt are expected. The final four-file application checks the separate animation update over the existing .29 aim checkpoint.
- The fixed-lane wide-framing probe retained zero projected width variation. The routed camera probe reported zero missed modeled cover samples. These are geometry checks. Live play, GPU frame rate, native Windows and physical Xbox acceptance remain open. Local Chromium executable and controller device were unavailable.

Original ZIP SHA-256

- Integration.29 af0cc8bb991b190834583c848af7e47692ffc1d13f362db8d0c7707f0dd21720
- Integration.32 0fc3bca81354fde54784b781d56df6becde1bcd393d0cc340d52c66e8f0734dc
