# DD40 authorized native execution environment gate — 2026-12-29

## Preview 08-R2 — current candidate
Owner reports R1 compiled, generated FlightLab and entered Play Mode in 6000.6.10f1. Runtime stopped at the obsolete reflection getter before the camera was created. R2 addresses that specific source path and adds isolated presentation fallbacks. No R2 native Unity execution was available in this Linux environment.

## Preview 08 — historical candidate
Owner reports an authorized Windows PC with Unity 6000.6.10f1. The actual returned Preview 07 evidence confirms Python was executed but editor discovery/selection stopped before Unity was launched. This is not a compilation failure. Target 6000.6.10f1 (40e81493c67d) now; see START-HERE.txt for the fresh isolated project. This Linux executor still has no Unity Editor. All native gates remain outstanding.

## Historical record (Preview 03–07)
The following describes the former Preview 07/6.0 LTS target and is preserved for fallback history.

## Verified
- Recovered project from the exact Guardian Preview 03 workspace; source manifest verified before development. Remote branch HEAD at start: 840b7d2c95e76c524bd9abc73db6a03aca6efe36.
- Selected Linux executor: no Unity Editor or Unity Hub found through executable lookup and installation-directory inventory; no dotnet/Mono/C# compiler found. Current environment has Godot, which is not a Unity compiler or valid substitute.
- GitHub repository: DD40 branch workflow folder contains 24 browser, integration, packaging, review and asset workflows; none is named as Unity native validation. Query for workflow runs on work/dd40-unity-playable-poc returned zero. Existing downloadable-preview workflow runs on ubuntu-24.04 and packages browser assets with a Python server, not a native Unity player. Organization/repo runner administration and workflow dispatch are not exposed by available connector operations. No approved Unity runner or license was verified; do not infer a license from prior browser Windows ZIP receipts.
- Existing DD40 acceptance runner was reused and expanded only for the new tests/assets. No new CI workflow, license automation, runner registration, external service signup or browser production changes were made.

## Preferred next execution
Use an Owner-approved Windows workstation with licensed Unity 6000.0.35f1, Windows Build Support (Mono), Python 3.11+, GPU/display session and package access. Extract the latest source package, open once, enable Input System, close editor and run Build-GuardianPreview.cmd. This is the only currently identifiable practical route, but its installation and availability are not verified. The Owner or Director must designate the machine and execute or explicitly provide an authorized execution environment; no license credentials should be shared.

An administrator-approved self-hosted runner with the same editor/modules and appropriate license/display could be a later option. Use the existing runner in unity-dd40, no duplicate build scripts. Cross-build without a Windows launch is explicitly marked UNLAUNCHED, not playable acceptance.

## Gates
Native import and C# compilation → full Windows x64 build → 27 EditMode + 5 PlayMode tests (R2) → actual player's diagnostic launch + PNG → physical keyboard/Xbox playtest / visual and performance acceptance. Return DD40-Native-Evidence.zip even if blocked. No native success claims until actual logs and results exist.

## 2026-12-28 checkpoint recheck

The current Linux worker still has no Unity Editor, Unity Hub, dotnet, Mono or csc on PATH. The existing version-pinned preflight and full acceptance command are rerun below their native gate; see Preview 05 evidence. No newly authorized licensed native executor was verified. This remains the sole build gate.

## Preview 06 — owner-confirmed workstation

Owner reports an authorized Windows PC already has Unity installed. Exact editor version 6000.0.35f1 (official changeset 9a3bc604008a), native build module, and successful import/build/launch remain to be verified by local execution. This cloud worker has no remote-control access to the Windows PC. Requested the Owner run the existing workflow and return fresh evidence. Preview 06 prioritizes first native player: compile and build, then two suites, then actual smoke. A test/smoke failure does not accept the build but may retain a verified intact diagnostic player for troubleshooting. Native execution is still not performed by this worker.

## Preview 07 — one-click owner workstation handoff

The authorized Windows PC is owner-confirmed, not accessed from this Linux worker. Preview 07 reuses the verified build-first acceptance runner, adds opt-in interactive first-run import for the pinned Editor, Python >=3.11 checks in the CMD, local readiness facts, no lock removal, progress output, summary and output folder discovery. It requires normal Unity license activation and input backend restart when needed. The cloud worker has no Unity, no Windows CMD executor and no ability to launch the owner's physical Unity installation; actual Windows launcher behavior, native compile, test execution and hardware/controller playtest are pending.
