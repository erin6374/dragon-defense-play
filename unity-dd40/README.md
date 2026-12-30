# DD40 — Guardian Preview 09 (0.9.0)

Cumulative source candidate from the Owner-accepted Guardian Preview 08-R2. Keep the R2 working executable and source intact as a fallback. Preview 09 is a new candidate, not an accepted Windows binary.

## Playable improvements
- Softer glide deceleration and dive release; visually smoothed pitch/bank; adjusted camera lead and response with unchanged speed-independent framing.
- Continue using the guardian spark while climbing, diving, gliding or boosting. Fixed-step cadence is input-device independent; the HUD displays readiness.
- Three recognizable fantasy crystal shell challenges (gold, blue, violet), progressively introduced. Partial shell cracks create cosmetic fragments, not separate mission tickets. The 27 challenges, points, reserve, stage transitions and retry rules remain authoritative in MissionCore.
- The ambient guardian lanterns dim with reserve loss and recover with the existing stage rules. Varied native decorative PhysX fragments retain bounded lifetimes and reset cleanup.
- Four exact owner-repository texture assets (brick, stone, pavement, crystal), integrated into existing fictional modular scenery and challenge materials; no real-world structural simulation or new geographic geometry. URP bloom and color grading are refined, subject to native visual review.
- Twenty-two validated campaign identity slots, with three explicitly representative mappings. No wave is claimed migrated to feature parity.

## Build and validate on the Owner PC

1. Extract **all files** into a new folder such as `F:\DD40\Preview09`. Do not replace Preview 08-R2.
2. Double-click **Build-GuardianPreview.cmd**. Use the existing Unity 6000.6.10f1 installation (Windows standalone Mono support), Python 3.11+, and existing license. The pinned URP 17.6.0, Input System 1.20.1 and Test Framework 1.8.0 are unchanged. Registry access may be needed on first import.
3. The unchanged workflow structure verifies source checksums, prepares/imports/compiles, verifies resolved packages, builds Windows x64, runs **35 EditMode + 6 PlayMode** tests, then checks standalone startup and captures a screenshot.
4. Return the generated READ-RESULT.txt and DD40-Native-Evidence.zip. On success, extract DD40-GuardianPreview09-Windows-SMOKE-PASSED.zip and launch DD40-GuardianPreview09.exe.
5. Repeat OWNER-PLAYTEST.md on physical hardware. Automated tests do not establish physical controller feel or rendering quality.

## Controls
WASD / left stick flight; mouse / right stick aim; Space / right trigger spark; Shift / right bumper boost; C / left-stick click hover; X / B brake. Enter / Y starts or retries; T / X-button toggles free flight from briefing. Escape / Menu pauses. F8 input review and F9 screenshot retain earlier behavior. Review START-HERE.txt and OWNER-PLAYTEST.md for detailed controls.

## Evidence
See PREVIEW09-DEVELOPMENT.md, Evidence/preview09-*.txt and the two provenance JSON files. Historical previews' evidence is retained and explicitly does not represent Preview 09. Native compilation, Windows build, runtime tests, fresh rendered screenshot and owner playtest for 09 remain pending. See NATIVE-ACCEPTANCE.md.
