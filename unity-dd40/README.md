# DD40 — Guardian Preview 06 / native build-first checkpoint

**Continued from Guardian Preview 05**, commit `3a25e66f0a297942c09dc17c497948a93b3a8814` on `work/dd40-unity-playable-poc`. FC14 is still the art/reference baseline, not a browser integration. All original FC12/FC14 rig exports, mission data, city data and authored gameplay are retained. This source checkpoint is not yet a verified Windows executable.

## Build the actual Windows player

1. Install **Unity 6.0 LTS 6000.0.35f1 (changeset 9a3bc604008a)** with Windows standalone Mono support using Unity Hub, and activate your license normally. Install Python 3.11+ (no external Python dependencies).
2. Extract the archive to a writable folder (not inside another Unity project). Add that folder in Unity Hub. Open the project once; allow dependencies to resolve. If prompted, enable Input System Package (New) or Both in Player Settings, then restart the editor. Check Console errors and close Unity before running the acceptance command.
3. From the extracted folder, open Command Prompt and run:

   `Build-GuardianPreview.cmd`

   If Unity is not installed at the standard Hub path, run:

   `Build-GuardianPreview.cmd --unity "C:\Program Files\Unity\Hub\Editor\6000.0.35f1\Editor\Unity.exe"`

   To check only local editor presence and source hashes, append `--preflight`.
4. The runner creates a unique `Builds/Acceptance/<run-id>` directory. It verifies source identity, Unity/version/URP/Input System, compiles during Editor prepare, builds and validates the Windows x64 distribution immediately after compilation, then requires all 25 EditMode + 2 PlayMode tests to pass, and launches the actual player in a window for a local diagnostic screenshot and startup/mission/pause/reset evidence.
5. If successful, the run directory includes `DD40-GuardianPreview06-Windows-SMOKE-PASSED.zip` (all player files), `DD40-Native-Evidence.zip` (logs, XML, receipts, screenshot, resolved package lock and hashes), and an unpacked player folder. Launch the executable without extra arguments for normal play. If blocked, the evidence ZIP names the failed stage; send that ZIP to DD40 for repair. If Unity produced a verified intact native build before later test/smoke failure, a separate DD40-GuardianPreview06-Windows-DIAGNOSTIC-NOT-ACCEPTED.zip is retained. This is not a passed player: use only for troubleshooting, do not distribute as a release. Review logs for local path/account info before sharing. Do not send license/activation credentials.
6. Optional `--build-only` builds and runs both test suites but does not launch the Windows player. It produces a distinctly labeled UNLAUNCHED archive, not executable acceptance. A Unity installation capable of building for Windows is still required. The script does not acquire a license or install Unity.

Alternatively, in Unity choose DD40 > Prepare Guardian Preview and press Play, or use the Windows Guardian Preview build menu. The editor menu alone does not establish acceptance.

## Play
- WASD / arrows or Xbox left stick / D-pad: lateral movement and altitude.
- Release direction for momentum/glide; hold down to dive and up to climb/pull out; Shift / RB boost; C / left stick click hover; X / Xbox B explicit brake.
- Mouse / right stick: independent aim; Space / left click / RT or A: fantasy guardian spark.
- T / Xbox X before starting switches optional Free Flight; practice sparks do not admit or score challenges. Enter / Y: start or retry after win/defeat. Escape / Menu: pause/resume. R: reset. F: decorative effects demo. F9: native capture under Unity persistentDataPath/DD40-Captures.
- Three stages, 27 fictional challenges; shield begins at 8 and regains one per stage transition. Defeat at zero shield. Flight remains available after terminal state.

## Scope
Actual FC14 authored Paulo geometry and 8 pose sequences with 12 runtime membrane panels; FC12 fallback retained. Fictional non-geographic modular architecture with 130 buildings/39 chunks, 5,948 planned windows, 1,818 deterministic accents (entrances, stoops, parapets, roof caps, columns, canopies and foliage) plus 182 promenade pieces, ground-floor opening relocation, procedural URP materials, gradient sky, lighting, reflections, fog and decorative PhysX crystal fragments. The existing city plan and collision rules are unchanged. No real-world structural damage simulation. See PORTABILITY.md and NATIVE-ACCEPTANCE.md.

## Evidence and limitations
Previous FC14 reference/export checks remain recorded. This increment ran 30 **offline build-workflow fixture tests** (synthetic process/output fixtures, not Unity), reran 14 offline asset/mission checks, and executed 13 independent presentation/data checks. The retained architectural elevation and new progression/promenade review PNGs are offline schematics based on actual source data, not Unity screenshots. 25 EditMode and two PlayMode tests are authored and must run natively. The native preflight checks actual environment availability; Unity is absent here. No native C# compilation, EditMode/PlayMode run, Windows EXE, native screenshot, GPU/physical Xbox test or visual acceptance has been produced. The Owner reported an authorized Windows PC with Unity installed; exact version, license, modules, and execution evidence are not yet verified. See ENVIRONMENT-GATE.md. The standalone screenshot check is a startup smoke gate, not a photorealism or full gameplay quality signoff.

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
