# DD04 • FC15 Flight 01

This is a review increment. The cumulative Windows preview uses Director integration.26 with Gemini gameplay and DD06 environmental effects retained. The same patch applies independently to the requested FC14 integration.24. Version strings and source commit in the base package retain their original provenance. PACKAGE-MANIFEST.json adds a build suffix and dd04PatchSHA256 for this increment.

## Playtest

Extract the whole preview first. On Windows use PLAY-CENTER-CITY.cmd for Wave 17 or PLAY-DRAGON-DEFENSE.cmd for the earlier campaign. Use the original launcher prerequisites. From an extracted preview command prompt, PLAY-DRAGON-DEFENSE.cmd --final-chapter 22 loads the finale.

| Action | Keyboard or mouse | Xbox standard layout |
| --- | --- | --- |
| Fly | WASD or arrows | Left stick or D-pad |
| Aim | Mouse | Right stick, last direction retained |
| Repeat fire | Space | RT |
| Single shot | Left click | Brief RT |
| Gale | E release or hold left mouse at least 350 ms and release | LT release |
| Hover | C with neutral movement | Hold left stick click at neutral |
| Burst | Shift | RB |
| Gas | F or right mouse | X |
| Guardian fire, shield, flight | 1, 2, 3 | A, B, Y |
| Pause | P | Menu |

Availability follows the existing campaign unlocks, resource limits, stun and pause rules. Hold Space or RT while diving or banking. Powered rapid, stream and mega fire also support held left mouse. Release and press again for Gale after the powered mode ends. Center the controller and release triggers once on connect or resume.

1. Fly right at altitude. Hold down and right for one second, then up and right. Release movement and watch the glide. Repeat with Super Speed, continuous fire and an immediate opposite stick flick.
2. Climb from the lowest permitted lane to the satellite arena, then descend through the skyline. Check apparent size against nearby towers, tracking during reversals and visibility behind buildings. The camera follows position with filtered velocity lead, fixed eye Z 181, target Z 15, vertical offset 23, 56 degree FOV and zoom 0.90. The 12.347 to 680 arena spans over three vertical views. A separate pass draws Paulo when the low-altitude sight line is blocked. Check frame time on dense routes.
3. On Broad Street release movement above school-side roofs, then try over opposite frontage. Check gradual settling and deliberate hover. Try Gale on active radar fires at different depths. Its existing two-second recharge remains. Decorative DD06 fire sprites do not register as separate gameplay fires.

## Director intake

Apply once to a fresh extracted copy. Python 3 and Git on PATH are required for patching. Only the tests require Node 24. Run from the handoff folder.

    python apply.py /path/to/extracted-copy

The guard checks the patch and all seven file hashes, including absent new files, stages and verifies outputs, then updates those paths and the package manifest. Use a copy since final writes are sequential. Already-patched or unknown inputs are rejected. hashes.json lists pairs of before and after SHA-256 values. Keep original line endings in the patch. For a newer host merge individual hunks under Director review. Do not overwrite a newer game.js. No release branch, encounter tuning, physics, map assets or Final Chapter prototype changes.

Copy the three dd04-*.mjs files to the patched root for standalone testing. They are already in the cumulative review ZIP. From that root run

    python tools/launch-integration-preview.py --verify-only
    node dd04-match.mjs /path/to/untouched-original
    node dd04-controls-test.mjs
    node dd04-route-test.mjs

Run each remaining root *test.mjs with Node for the inherited suites. results.txt records both runs, including deliberate second-application rejection. The tests use actual host fragments with deterministic state and selected dependencies stubbed. The GIS test uses the package GLB with headless texture substitutes.

## Evidence and limits

| Matched assisted flight at 60 Hz | Original | Flight 01 |
| --- | ---: | ---: |
| Speed after 0.20 s from rest | 23.6 | 26.4 |
| Time to zero crossing from 36 | 300 ms | 267 ms |
| Super Speed diagonal climb after 0.50 s from 60 | 27.08 | 60.00 |
| Neutral glide after 1 s from 60 | 39.42 | 50.12 |
| Horizontal speed after 1 s dive | 57.79 | 70.00 |
| Horizontal speed after 0.30 s pullout | 66.00 | 69.67 |
| Eye Z range in unoccluded altitude sweep | 39 | 0 |
| Projected width variation at fixed lane | 30.325% | 0% |

Units are world units per second unless specified. The matched test holds clearance fixed to isolate dynamics. The camera measurement projects a 10-unit reference at z=15 from y=13 through 680, without obstacles or shake. It does not measure every perspective change from foreground parallax. The separate route run samples 25,236 positions in two directions at six heights and three rates. Worst depth correction was 6.65 units. The router can still correct overlaps at abrupt obstacles. The host shot test checks directional aim and forward carry before spawning. The Gale test covers registered fires only. Neither substitutes for interactive play.

The flight references informed specific choices. The Falconeer suggested dive energy return, Pilotwings 64 fine control, Luftrausers retained inertia, Century banking, Superflight proximity readability and Spyro deliberate settling. Owner feedback drove the removal of forced diagonal braking and altitude-dependent camera depth. Retained original abilities, earned bonuses and idle descent. No stationary penalty was added.

Gemini should check encounter timing with faster crossings before retuning. DD06 keeps environmental fire and destruction. Paulo's four pooled flame styles are isolated to player projectiles. The accompanying eight-second study uses the actual pose driver, rig and flame fragment code with a simplified offscreen camera, lighting and gamma conversion. No live browser, hardware controller, native Windows, frame-rate or visual acceptance claim.
