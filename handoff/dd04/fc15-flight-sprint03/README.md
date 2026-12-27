# DD04 • Flight Sprint 03

Review increment for Director FC15 Flight and Effects Preview, 5.5.0-integration.27. Input ZIP SHA-256 is fad971debd8dacb7992baee4ba4974487404b7129837103d2784adbadfc230b2. Keep the original version and source commit for provenance. The review package identifies this patch in PACKAGE-MANIFEST.json with a build suffix and dd04Sprint03SHA256. It includes the Director's .27 effects and gameplay as supplied. No later Gemini or other worker patches applied.

## Playtest

Extract the entire review ZIP. Launch PLAY-CENTER-CITY.cmd on Windows with Python 3. Use the default assisted campaign. Start above the towers, dive diagonally and release both directions just as Paulo levels out. Wait half a second and pull up. Bank left then right. Repeat while firing and at the lowest lane behind buildings.

| Action | Keyboard and mouse | Xbox standard mapping |
| --- | --- | --- |
| Flight | WASD or arrows | Left stick or D-pad |
| Aim | Mouse | Right stick |
| Continuous fire | Space | RT |
| Hover | C with neutral movement | Click and hold left stick at neutral |
| Burst | Shift | RB |
| Gale | Release E | Release LT |
| Gas | F or right mouse | X |

Center sticks and release buttons on connect or resume. Check partial vertical movement, deliberate diagonals, rapid aim reversal, and firing through a bank. Use PLAY-DRAGON-DEFENSE.cmd to verify that idle Broad Street descent still settles onto school-side support.

## Changes

- Center City keeps the approved floor of 12.3467 and ceiling of 680. A held dive levels near the actual limit. Releasing movement no longer initiates a rooftop flare there. Hover can engage at the limit. Broad Street still uses landing clearance and flare.
- Wing motion carries angular velocity across poses. Pullout releases from shoulder to wrist. Filtering continues through recovery and state changes.
- Camera lead eases into direction changes and tapers toward the floor. The fixed pitch, distance, 56 degree field of view and 0.90 zoom remain. Visual scale accounts for pitched projection and depth. A three-ray visibility check covers the torso and both sides, with a 100 ms hold across brief gaps.
- A small incidental sideways component on partial Xbox climbs no longer commands a turn. Keyboard and ability bindings remain unchanged.

## Integration and reproduction

Use a clean copy of .27 with Git and Python 3 installed. Run from the extracted handoff directory.

    python apply.py /path/to/clean-copy

The script verifies the patch and all four preimages, stages the patch, checks postimages, then copies the results and updates the launcher inventory. Final writes are sequential. Reapplication and unexpected versions fail before writing. hashes.json contains SHA-256 pairs in original and patched order. Preserve patch bytes and line endings. For a changed Director host, reconcile the individual hunks before generating new hashes.

Copy both dd04-sprint03-*.mjs scripts into the patched root. They are already present in the review preview. Keep a separate untouched .27 directory for comparison. From the patched root run

    python tools/launch-integration-preview.py --verify-only
    node dd04-sprint03-test.mjs /path/to/original
    node dd04-sprint03-camera-test.mjs /path/to/original
    node dd04-match.mjs /path/to/original

Execute each remaining root *test.mjs with Node 24. results.txt includes the expected duplicate-application rejection. The matched simulation uses real host flight fragments, actual rig and controller modules, synthetic input and deterministic start conditions, with unrelated game systems omitted. DD04_TRACE can point to a writable directory with trailing slash to export 60 Hz samples in before.json and after.json. Columns are time, altitude, horizontal and vertical velocity, camera vertical offset, shoulder X and stored energy.

## Evidence boundaries

The matched clip shows the actual rig under simplified lighting and a fixed inspection angle at half speed. The body faces right throughout to isolate wing transitions. The camera test uses the actual GIS data and perspective projections on a prescribed path. Width measures a scaled horizontal reference at Paulo's depth. Missed samples refer to synthetic side-ray obstruction without a requested visibility pass. They do not measure rendered pixels. Wider coverage requests more redraws and may increase GPU cost. Check the low pass on hardware. No browser capture, physical Xbox, Windows or frame-rate acceptance is claimed.
