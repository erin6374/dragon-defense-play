# DD40 — Guardian Preview 10 (0.10.0)

Cumulative continuation of Preview 09, commit 47e7f598b4fc0859f122eee0c8f17e791ad45ba2. The Owner-accepted Preview 08-R2 and unvalidated Preview 09 remain protected, separate fallbacks. Validate Preview 09 independently; if it fails, report the evidence before promoting Preview 10. This source candidate has not been natively compiled.

## Play the new vertical slice

- Default: the existing three-stage Guardian demo, 27 challenges.
- At briefing press **V / Xbox right-stick click** to switch to the new **First Contact** course: four sequential representative waves, 33 challenges, stage interludes, reserve and score, victory/defeat and retry. Press again at briefing or terminal screen to switch back. These are representative Chapter I scenarios, not feature-complete browser waves.
- **Aurora Charge (Q / Xbox LB):** activates once on press while in active mission or free flight, briefly makes the guardian spark cadence more energetic and visible; clearing three challenges recharges it. Practice has no mission scoring. The original spark and movement mappings remain.
- Full-stick diagonals now match keyboard independent-axis intent; analog intensity and radial aiming remain. The exported original Paulo rig is retained and wing phase is continuous across pose changes; the separated jaw layer still works.
- Three extra original project architectural albedos, three original particle masks, cinematic crystal colors and bounded decorative fragment cleanup. Improved night lighting. Native appearance not yet verified.

## One-click Windows validation

1. Extract all files to a new folder, e.g. F:\DD40\Preview10. Keep R2 and 09 unchanged.
2. Launch **Build-GuardianPreview.cmd**. Existing licensed Unity 6000.6.10f1 (40e81493c67d), Windows standalone Mono support, Python 3.11+ and GPU/display required. Pin URP 17.6.0, Input System 1.20.1, Test Framework 1.8.0 unchanged.
3. Builds Windows x64, executes **42 EditMode + 8 PlayMode** tests, runs ordinary standalone smoke, verifies screenshot and produces diagnostic reporting.
4. Send READ-RESULT.txt and DD40-Native-Evidence.zip. On success open the player archive and test DD40-GuardianPreview10.exe using OWNER-PLAYTEST.md. A smoke pass does not establish physical Xbox, graphical or performance acceptance.
5. See START-HERE.txt and NATIVE-ACCEPTANCE.md.

## Controls

WASD / left stick flight; mouse / right stick aim; Space / RT or Xbox A spark; Shift / RB boost; C / LS click hover; X / B brake. Q / LB Aurora; V / RS click course selection at briefing or terminal; T / X-button free flight in briefing; Enter / Y begin/retry; R reset; Escape / Menu pause; F8 input review, F9 screenshot.

## Evidence and migration status

See PREVIEW10-DEVELOPMENT.md and Evidence/preview10-*. Six imported generic visual assets and two exact browser animation reference files have documented provenance. No new dragon mesh or actual geographic geometry is imported. The original rig, fictional layout, all forty-one Preview 09 native tests, mission ledger, reflection correction and dependency pins are preserved. No native executable, screenshots or performance/physical Xbox acceptance generated here. No actual browser campaign parity claimed.
