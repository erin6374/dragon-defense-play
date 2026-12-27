# DD04 • Flight Sprint 04

Incremental review build for the Director's FC15 Sprint03 Preview v5.5.0-integration.28. Baseline ZIP SHA-256 a8111b7cd090bc337fa761522f71e87ae820c2188a6c69602fce5775e8dec462. The archive retains the Director version and original source commit for provenance. PACKAGE-MANIFEST.json adds the DD04 build suffix and dd04Sprint04SHA256. No new Gemini, Antigravity or DD06 changes.

## Owner playtest

Extract the full review ZIP and start PLAY-CENTER-CITY.cmd with Python 3 installed. For the earlier campaign use PLAY-DRAGON-DEFENSE.cmd. The review package already contains the patch.

1. Hold D and S or push the Xbox left stick diagonally down. Release both near the lowest lane, then climb and bank. Compare with the Director's .28 build. Watch for a sudden stop, any landing posture over open air and any change of camera distance.
2. Compare a brief down tap with a full dive, then pull out. The amount of wing folding and the recovery pose now depend on the tuck actually reached. Check that the shoulder leads the wing tips.
3. Center both sticks before connecting. Fly with the left stick, hold RT, aim right and release the right stick. The last intentional aim should remain. Flick left, then disconnect and reconnect while holding fire. Release controls to rearm. Keyboard equivalents are WASD or arrows, mouse aim and Space to fire. Hover with C or left stick click at neutral. Use Shift or RB for burst.
4. Check visibility in front of and behind towers, then climb to the satellite lanes. Broad Street idle settling, encounter rules and environmental effects are unchanged.

## Director intake

From the handoff folder, run with Python 3 and Git available

    python apply.py /path/to/clean-integration.28

The applicator checks the patch SHA-256, verifies all original file hashes and new-file absence, stages and validates all outputs, then writes sequentially to the copy and refreshes the runtime manifest. Reapplication is rejected. hashes.json contains before and after SHA-256 pairs. Preserve line endings. Five runtime files change plus four existing regression fixtures and one new regression. The Center City map edit is one floor constant. Do not apply to a different host without reconciling the hunks. The optional evidence tools are outside the patch.

From the patched root run with Node 24

    python tools/launch-integration-preview.py --verify-only
    node dd04-match.mjs /path/to/original-integration.28
    node dd04-sprint03-test.mjs /path/to/original-integration.28
    node dd04-sprint04-test.mjs /path/to/original-integration.28
    node dd04-sprint03-camera-test.mjs
    node dd04-route-test.mjs

Run remaining root *test.mjs individually with Node. results.txt includes the expected rejection on a second application. The optional original directory in these matched tests must be the unmodified Director .28.

## Findings

- Interpreted one-third height relative to the playable street at Y = −11. The prior code used the buried GIS pivot at −14. Adding 304 × 0.26 / 3 raises the flight minimum from 12.3467 to 15.3467. The ceiling stays 680. This is an authored-height convention, independent of individual decorative spires.
- Matched 60 Hz low dive reached 15.39 without a flare. After release horizontal speed was 63.29 versus 63.98 on .28. The higher floor leaves slightly less distance to build speed. Keyboard and emulated standard-controller horizontal speeds matched at 30, 60 and 120 Hz.
- The GIS index now partitions camera sight checks by depth and skips cells below the ray. Across 476,160 identical point queries, both implementations gave the same decisions. Median total CPU time across three trials fell from 797.4 to 24.1 ms on the test host. Buckets consume extra memory. These are point-query costs only.
- Across 5,120 frames flown relative to each build's own floor, the raised path and shorter 60 ms cover hold requested 307 extra passes versus 489. This comparison includes the altitude change. A separate 12,600-sample camera test found no missed modeled ray obstructions, with effectively constant projected reference width. It cannot certify pixel visibility, live GPU load or clipping for every pose.
- The five-second clip uses the host flight and trim blocks, gamepad mapping, rig, routed GIS coordinates, visual scale and Three camera matrices. It is an offline CPU projection with simplified lighting, bank and facing, no live WebGL UI, weapons or effects. Reproduction tools are supplied for Linux. Native hardware and live controller play remain open.
