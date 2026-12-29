# DD40 — Guardian Preview 08 / Unity 6.6 compatibility candidate

**Separate candidate from Guardian Preview 07**, parent commit `cab9131d575d688a7c1b4f7219951761eb617931` on `work/dd40-unity-playable-poc`. Preview 07 remains unchanged for its original Unity 6.0 LTS editor. Preview 08 is a migration/validation candidate, not a native executable. FC14 authored gameplay/assets remain the reference.

## Build the Windows player

Requirements: authorized Windows x64 desktop, licensed Unity **6000.6.10f1 (40e81493c67d)**, Windows standalone Mono support, Python 3.11+, GPU/display, Unity registry access, and writable local disk (10 GB recommended). The Owner's previous receipt proves Python is present, but no editor launch or compile occurred. No software or license is installed automatically.

1. Extract ALL files into a **new** local folder, e.g. `C:\DD40\Preview08`. Never overwrite Preview 07.
2. Double-click **Build-GuardianPreview.cmd**. It looks for the exact 6.6 editor at the standard Hub path. If requested, paste the version's installation folder, its Editor folder, or Unity.exe path, with or without quotes. Three attempts are allowed; a known different-version Hub directory is rejected.
3. The first run may ask to open Unity. Confirm **6000.6.10f1** in Hub, type YES, allow package import, enable New Input System or Both in Edit > Project Settings > Player > Other Settings > Active Input Handling, restart if prompted, and close Unity normally. Press Enter in the launcher only when the editor is closed.
4. The remaining workflow is automatic: source verification, prepare/compile, resolved-package verification, Windows x64 build, **27 EditMode + 2 PlayMode** native tests, and real-player startup smoke and screenshot. A failure stops the gate; no acceptance is inferred from offline checks.
5. Open the new result folder's READ-RESULT.txt. Return DD40-Native-Evidence.zip even for a failure, plus the player ZIP if generated. Review logs for private paths; never send license credentials.

Result names: `DD40-GuardianPreview08-Windows-SMOKE-PASSED.zip` means native automated tests/build/launch passed; still requires human testing. DIAGNOSTIC-NOT-ACCEPTED means a later gate failed after verifying build files. UNLAUNCHED means a deliberate build-only run. See START-HERE.txt.

Command Prompt alternatives: `Build-GuardianPreview.cmd --preflight` (no launch), `Build-GuardianPreview.cmd --workstation --unity "D:\Unity\6000.6.10f1"`, or `Build-GuardianPreview.cmd --build-only` (already-imported project; no standalone launch). Do not bypass package/version or test gates.

## 6.6 compatibility changes

- Exact editor and changeset, URP **17.6.0**, Input System **1.20.1**, Test Framework **1.8.0**. Retain built-in module versions.
- Verify the resolved package lock at preparation, after build, and after tests/smoke; refuse wrong/missing or local/embedded direct packages and changes during acceptance.
- Retain all existing runtime, resource, shader and native test source bytes. Only the editor build adapter is versioned; no browser project changes.
- See UNITY66-COMPATIBILITY.md for sources, scope and limitations.

## Play
- WASD / arrows or Xbox left stick / D-pad: lateral movement and altitude.
- Release direction for momentum/glide; hold down to dive and up to climb/pull out; Shift / RB boost; C / left stick click hover; X / Xbox B explicit brake.
- Mouse / right stick: independent aim; Space / left click / RT or A: fantasy guardian spark.
- T / Xbox X before starting switches optional Free Flight; practice sparks do not admit or score challenges. Enter / Y: start or retry after win/defeat. Escape / Menu: pause/resume. R: reset. F: decorative effects demo. F8: toggle input-review panel (aim device, controller gate, shaped sticks, trigger and pose); F9: native capture under Unity persistentDataPath/DD40-Captures.
- Three stages, 27 fictional challenges; shield begins at 8 and regains one per stage transition. Defeat at zero shield. Flight remains available after terminal state.

## Scope
Actual FC14 authored Paulo geometry and 8 pose sequences with 12 runtime membrane panels; FC12 fallback retained. Fictional non-geographic modular architecture with 130 buildings/39 chunks, 5,948 planned windows, 1,818 deterministic accents (entrances, stoops, parapets, roof caps, columns, canopies and foliage) plus 182 promenade pieces, ground-floor opening relocation, procedural URP materials, gradient sky, lighting, reflections, fog and decorative PhysX crystal fragments. The existing city plan and collision rules are unchanged. No real-world structural damage simulation. See PORTABILITY.md and NATIVE-ACCEPTANCE.md.

## Evidence and limitations

52 offline workflow checks passed (50 fixtures/static checks plus two actual local child-process checks), including previous 42 checks and 10 new checks, plus 14 offline asset/mission checks and 13 independent presentation/data checks. The retained architectural and vertical-slice PNGs are historical offline source diagrams, not Unity screenshots. No native Unity installed in this execution environment; no package resolution, native compile, tests, executable, new Unity screenshot, GPU/controller or human playtest is claimed. The Owner's 6000.6.10f1 installation is reported, not directly accessed. Preview 08 must pass the native gates. See ENVIRONMENT-GATE.md and UNITY66-COMPATIBILITY.md.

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
