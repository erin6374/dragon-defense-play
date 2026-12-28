# DD40 — Guardian Preview 07 / one-click Windows build and vertical slice

**Continued from Guardian Preview 06**, commit `0d6159aa792179762e41ad8ad3ca59b3146b22a9` on `work/dd40-unity-playable-poc`. FC14 is still the art/reference baseline, not a browser integration. All original FC12/FC14 rig exports, mission data, city data and authored gameplay are retained. This source checkpoint is not yet a verified Windows executable.

## Build the actual Windows player — one click after installation

**Windows requirements:** An authorized Windows x64 desktop session, licensed Unity 6.0 LTS **6000.0.35f1 (9a3bc604008a)** with Windows standalone Mono support, Python 3.11+ (standard library only), network access for Unity registry packages, writable local storage with ample free space (10 GB recommended for first import and build), and a graphics-capable display session. No installation, license activation or credentials are automated.

1. Install the exact editor from https://unity.com/releases/editor/whats-new/6000.0.35f1 using Hub if absent. In Hub > Installs confirm the version and available Windows standalone support. Install Python from https://www.python.org/downloads/windows/ if necessary (select Add python.exe to PATH).
2. Extract the entire archive to a new writable local folder. Do not open/run the ZIP directly; do not overwrite another Unity project.
3. **Double-click Build-GuardianPreview.cmd.** It finds Python, checks the source, discovers the pinned Unity editor at the standard Hub location, and prompts for a custom Unity.exe path if required.
4. On the first run only, if the New Input System is not enabled, the launcher offers to open Unity. Confirm the editor version in Hub; type YES. Let import finish, choose Edit > Project Settings > Player > Other Settings > Active Input Handling: Input System Package (New) or Both, restart if requested, and close Unity normally. Press Enter in the launcher only after the restarted editor is also closed. Do not remove Unity lock files.
5. The remaining workflow is automatic: verify source/version/URP/Input System, prepare and compile, build Windows x64 first, run all **27 EditMode + 2 PlayMode** tests, launch the actual player for native smoke and screenshot, and create a unique Builds/Acceptance/<run-id> folder. Progress and stage log locations are printed; initial package import can take some time.
6. The launcher opens the latest run's folder. Start with READ-RESULT.txt. Return DD40-Native-Evidence.zip and the player ZIP if generated. Review logs for personal local paths before sharing; do not send credentials or license files.

**Result ZIP meaning:** DD40-GuardianPreview07-Windows-SMOKE-PASSED.zip = verified x64 build, both test suites and actual standalone smoke passed (not human playtest/visual acceptance). DIAGNOSTIC-NOT-ACCEPTED = verified intact native files retained after a later gate failure, for troubleshooting only. UNLAUNCHED = explicit build-only output. A failing early gate may produce evidence without a player. If Python is missing, the CMD explains how to install it and writes Builds/Launcher-Error.txt rather than pretending a native run occurred.

Command Prompt alternatives: Build-GuardianPreview.cmd --preflight (no Unity launch); Build-GuardianPreview.cmd --workstation --unity "D:\Unity\6000.0.35f1\Editor\Unity.exe" (custom installed editor); Build-GuardianPreview.cmd --build-only (build and tests but no real player launch). Noninteractive usage assumes prior project setup. Do not change ProjectVersion.txt or the source manifest to bypass a gate.

Alternatively, in Unity choose DD40 > Prepare Guardian Preview and press Play, or use the Windows Guardian Preview build menu. The editor menu alone does not establish acceptance.

## Play
- WASD / arrows or Xbox left stick / D-pad: lateral movement and altitude.
- Release direction for momentum/glide; hold down to dive and up to climb/pull out; Shift / RB boost; C / left stick click hover; X / Xbox B explicit brake.
- Mouse / right stick: independent aim; Space / left click / RT or A: fantasy guardian spark.
- T / Xbox X before starting switches optional Free Flight; practice sparks do not admit or score challenges. Enter / Y: start or retry after win/defeat. Escape / Menu: pause/resume. R: reset. F: decorative effects demo. F8: toggle input-review panel (aim device, controller gate, shaped sticks, trigger and pose); F9: native capture under Unity persistentDataPath/DD40-Captures.
- Three stages, 27 fictional challenges; shield begins at 8 and regains one per stage transition. Defeat at zero shield. Flight remains available after terminal state.

## Scope
Actual FC14 authored Paulo geometry and 8 pose sequences with 12 runtime membrane panels; FC12 fallback retained. Fictional non-geographic modular architecture with 130 buildings/39 chunks, 5,948 planned windows, 1,818 deterministic accents (entrances, stoops, parapets, roof caps, columns, canopies and foliage) plus 182 promenade pieces, ground-floor opening relocation, procedural URP materials, gradient sky, lighting, reflections, fog and decorative PhysX crystal fragments. The existing city plan and collision rules are unchanged. No real-world structural damage simulation. See PORTABILITY.md and NATIVE-ACCEPTANCE.md.

## Evidence and limitations
Previous FC14 reference/export checks remain recorded. This increment ran 42 **offline build-workflow checks (40 fixtures and two actual local child-process checks)** (not Unity execution), reran 14 offline asset/mission checks, and executed 13 independent presentation/data checks. The retained architectural elevation and new progression/promenade review PNGs are offline schematics based on actual source data, not Unity screenshots. 27 EditMode and two PlayMode tests are authored and must run natively. The native preflight checks actual environment availability; Unity is absent here. No native C# compilation, EditMode/PlayMode run, Windows EXE, native screenshot, GPU/physical Xbox test or visual acceptance has been produced. The Owner reported an authorized Windows PC with Unity installed; exact version, license, modules, and execution evidence are not yet verified. See ENVIRONMENT-GATE.md. The standalone screenshot check is a startup smoke gate, not a photorealism or full gameplay quality signoff.

## Preview 05 increment

- Read-only cumulative mission overview with stage and next-front progression, final score and retry feedback.
- Optional five-maneuver free-flight practice checklist, driven by held movement and velocity rather than a timer alone; no change to mission admission or score.
- Locomotion dwell/hysteresis and independent blended head/jaw fire layer preserve the shared locomotion clock while firing. FC14 model assets are byte-identical. Animation feel remains unvalidated in Unity.
- 13 existing front scenic chunks receive 182 batched decorative paving, lamp and bench pieces, with no added colliders or simulation changes.
- Six new native EditMode tests authored; smoke acceptance adds cumulative mission and promenade inventory checks.

## Preview 06 increment

- Build first after compilation; preserve validated Windows player files on later native gate failure as a distinctly marked diagnostic ZIP. Accepted naming still requires all native tests and standalone smoke. Hash every player file, reject any post-build alteration.
- Pin the official Unity changeset in ProjectVersion.txt; allow only encoding/line-ending normalization on that exact two-line version file. Keep source and package byte checks. Allow only the two standard generated URP root asset names in addition to existing generated assets.
- Fix practice sparks persisting on mode change; clear them when leaving practice or entering scored play. Authored native PlayMode test drives all five actual maneuvers, verifies viewport visibility, fire-layer activity, and practice isolation.
- Owner-confirmed Windows workstation is the next execution venue. Verify the exact editor and module, import in a new extracted directory, close Unity, run the CMD and return the fresh evidence archive (and player archive if present). Official pinned editor: https://unity.com/releases/editor/whats-new/6000.0.35f1.

## Preview 07 increment

- One-click Windows CMD uses the existing Python acceptance runner, with a Python version check, first-run Unity import handoff, source/lock/Input System checks, stage progress, evidence summary, and results-folder opening. No external installer or licensing automation. A GUI restart may require the Owner to close the restarted editor.
- Controller aim device stays selected when the right stick is released; small mouse jitter cannot steal control, deliberate cumulative mouse motion or a click restores mouse aim. Engine-independent input state adds two native tests.
- F8 toggles an optional read-only input review panel showing controller connection/neutral arming, shaped sticks, trigger/spark, active aim device and flight pose for physical Xbox validation. Can be captured with F9.
- See START-HERE.txt for Windows setup and OWNER-PLAYTEST.md for the manual acceptance checklist. Physical controller validation and Unity-native acceptance remain outstanding.
