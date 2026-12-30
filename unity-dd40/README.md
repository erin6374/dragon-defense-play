# DD40 — Guardian Preview 08-R2 / Unity 6.6 runtime compatibility

**Continues the exact Preview 08-R1 archive**. R1 successfully compiled and entered Play Mode according to the Owner, but runtime initialization failed at the legacy reflection getter. R2 retains the qualified PackageInfo compile fix; uses the modern texture API, starts the camera and gameplay first, and isolates optional rendering faults. It remains a source candidate, not a verified executable. Preview 07 and R1 archives remain unchanged.

## Build the Windows player

Requirements: authorized Windows x64 desktop, licensed Unity **6000.6.10f1 (40e81493c67d)**, Windows standalone Mono support, Python 3.11+, GPU/display, Unity registry access, and writable local disk (10 GB recommended). The Owner reports R1 compiled and entered Play Mode on this editor. R2 still requires native validation. No software or license is installed automatically.

1. Extract ALL files into a **new** local folder, e.g. `F:\DD40\Preview08-R2`. Never overwrite Preview 07 or 08-R1.
2. Double-click **Build-GuardianPreview.cmd**. It looks for the exact 6.6 editor at the standard Hub path. If requested, paste the version's installation folder, its Editor folder, or Unity.exe path, with or without quotes. Three attempts are allowed; a known different-version Hub directory is rejected.
3. The first run may ask to open Unity. Confirm **6000.6.10f1** in Hub, type YES, allow package import, enable New Input System or Both in Edit > Project Settings > Player > Other Settings > Active Input Handling, restart if prompted, and close Unity normally. Press Enter in the launcher only when the editor is closed.
4. The remaining workflow is automatic: source verification, prepare/compile, resolved-package verification, Windows x64 build, **27 EditMode + 5 PlayMode** native tests, and real-player startup smoke and screenshot. A failure stops the gate; no acceptance is inferred from offline checks.
5. Open the new result folder's READ-RESULT.txt. Return DD40-Native-Evidence.zip even for a failure, plus the player ZIP if generated. Review logs for private paths; never send license credentials.

Result names: `DD40-GuardianPreview08-R2-Windows-SMOKE-PASSED.zip` means native automated tests/build/launch passed; still requires human testing. DIAGNOSTIC-NOT-ACCEPTED means a later gate failed after verifying build files. UNLAUNCHED means a deliberate build-only run. See START-HERE.txt.

Command Prompt alternatives: `Build-GuardianPreview.cmd --preflight` (no launch), `Build-GuardianPreview.cmd --workstation --unity "D:\Unity\6000.6.10f1"`, or `Build-GuardianPreview.cmd --build-only` (already-imported project; no standalone launch). Do not bypass package/version or test gates.

## 6.6 compatibility changes

- Exact editor and changeset, URP **17.6.0**, Input System **1.20.1**, Test Framework **1.8.0**. Retain built-in module versions.
- Verify the resolved package lock at preparation, after build, and after tests/smoke; refuse wrong/missing or local/embedded direct packages and changes during acceptance.
- Retain existing resources, shaders, flight/camera/mission cores and original test files. R2 changes the runtime presentation boundary and diagnostic gates; no browser project changes.
- See RUNTIME-COMPATIBILITY-R2.md for runtime audit, fault boundaries and test scope; UNITY66-COMPATIBILITY.md is the historical package audit.

## Play
- WASD / arrows or Xbox left stick / D-pad: lateral movement and altitude.
- Release direction for momentum/glide; hold down to dive and up to climb/pull out; Shift / RB boost; C / left stick click hover; X / Xbox B explicit brake.
- Mouse / right stick: independent aim; Space / left click / RT or A: fantasy guardian spark.
- T / Xbox X before starting switches optional Free Flight; practice sparks do not admit or score challenges. Enter / Y: start or retry after win/defeat. Escape / Menu: pause/resume. R: reset. F: decorative effects demo. F8: toggle input-review panel (aim device, controller gate, shaped sticks, trigger and pose); F9: native capture under Unity persistentDataPath/DD40-Captures.
- Three stages, 27 fictional challenges; shield begins at 8 and regains one per stage transition. Defeat at zero shield. Flight remains available after terminal state.

## Scope
Actual FC14 authored Paulo geometry and 8 pose sequences with 12 runtime membrane panels; FC12 fallback retained. Fictional non-geographic modular architecture with 130 buildings/39 chunks, 5,948 planned windows, 1,818 deterministic accents (entrances, stoops, parapets, roof caps, columns, canopies and foliage) plus 182 promenade pieces, ground-floor opening relocation, procedural URP materials, gradient sky, lighting, reflections, fog and decorative PhysX crystal fragments. The existing city plan and collision rules are unchanged. No real-world structural damage simulation. See PORTABILITY.md and NATIVE-ACCEPTANCE.md.

## Evidence and limitations
56 offline workflow checks (54 fixtures/static and two child-process checks), 14 offline asset/mission checks, 13 independent scenic/data checks and 13 runtime source checks executed. The three new native PlayMode tests are authored but not executed here. R1 compile/Play Mode is Owner-reported; no R2 Unity Editor or Windows player exists here. No new native screenshot, build, GPU or controller acceptance claimed. Retained offline review images are historical. Full automated acceptance now explicitly requires a working camera, reflection, sky, post-processing, particles and decorative debris, zero optional subsystem failures and all 32 native test cases. A degraded fallback is playable for diagnosis, not acceptance.

## Historical Preview 05 increment

- Read-only cumulative mission overview with stage and next-front progression, final score and retry feedback.
- Optional five-maneuver free-flight practice checklist, driven by held movement and velocity rather than a timer alone; no change to mission admission or score.
- Locomotion dwell/hysteresis and independent blended head/jaw fire layer preserve the shared locomotion clock while firing. FC14 model assets are byte-identical. Animation feel remains unvalidated in Unity.
- 13 existing front scenic chunks receive 182 batched decorative paving, lamp and bench pieces, with no added colliders or simulation changes.
- Six new native EditMode tests authored; smoke acceptance adds cumulative mission and promenade inventory checks.

## Historical Preview 06 increment

- Build first after compilation; preserve validated Windows player files on later native gate failure as a distinctly marked diagnostic ZIP. Accepted naming still requires all native tests and standalone smoke. Hash every player file, reject any post-build alteration.
- Pin the official Unity changeset in ProjectVersion.txt; allow only encoding/line-ending normalization on that exact two-line version file. Keep source and package byte checks. Allow only the two standard generated URP root asset names in addition to existing generated assets.
- Fix practice sparks persisting on mode change; clear them when leaving practice or entering scored play. Authored native PlayMode test drives all five actual maneuvers, verifies viewport visibility, fire-layer activity, and practice isolation.
- Owner-confirmed Windows workstation is the next execution venue. Verify the exact editor and module, import in a new extracted directory, close Unity, run the CMD and return the fresh evidence archive (and player archive if present). Official pinned editor: https://unity.com/releases/editor/whats-new/6000.0.35f1.

## Historical Preview 07 increment

- One-click Windows CMD uses the existing Python acceptance runner, with a Python version check, first-run Unity import handoff, source/lock/Input System checks, stage progress, evidence summary, and results-folder opening. No external installer or licensing automation. A GUI restart may require the Owner to close the restarted editor.
- Controller aim device stays selected when the right stick is released; small mouse jitter cannot steal control, deliberate cumulative mouse motion or a click restores mouse aim. Engine-independent input state adds two native tests.
- F8 toggles an optional read-only input review panel showing controller connection/neutral arming, shaped sticks, trigger/spark, active aim device and flight pose for physical Xbox validation. Can be captured with F9.
- See the original Preview 07 START-HERE.txt for historical Windows setup and OWNER-PLAYTEST.md for the manual acceptance checklist. Physical controller validation and Unity-native acceptance remain outstanding.
