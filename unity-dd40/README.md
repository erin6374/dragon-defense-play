# DD40 — Guardian Preview 03 / native executable acceptance checkpoint

**Continued from Guardian Preview 02**, commit `eeda7b6c4e346af9b19d62e8ae0c8b2f1d489f20` on `work/dd40-unity-playable-poc`. FC14 is still the art/reference baseline, not a browser integration. All original FC12/FC14 rig exports, mission data, city data and authored gameplay are retained. This source checkpoint is not yet a verified Windows executable.

## Build the actual Windows player

1. Install **Unity 6.0 LTS 6000.0.35f1** with Windows Build Support (Mono) using Unity Hub, and activate your license normally. Install Python 3.11+ (no external Python dependencies).
2. Extract the archive to a writable folder (not inside another Unity project). Add that folder in Unity Hub. Open the project once; allow dependencies to resolve. If prompted, enable Input System Package (New) or Both in Player Settings, then restart the editor. Check Console errors and close Unity before running the acceptance command.
3. From the extracted folder, open Command Prompt and run:

   `Build-GuardianPreview.cmd`

   If Unity is not installed at the standard Hub path, run:

   `Build-GuardianPreview.cmd --unity "C:\Program Files\Unity\Hub\Editor\6000.0.35f1\Editor\Unity.exe"`

   To check only local editor presence and source hashes, append `--preflight`.
4. The runner creates a unique `Builds/Acceptance/<run-id>` directory. It verifies source identity, Unity/version/URP/Input System, compiles during Editor prepare, requires all 12 EditMode + 1 PlayMode tests to pass, builds Windows x64, validates the complete player distribution, and launches the actual player in a window for a local diagnostic screenshot and startup/mission/pause/reset evidence.
5. If successful, the run directory includes `DD40-GuardianPreview03-Windows-SMOKE-PASSED.zip` (all player files), `DD40-Native-Evidence.zip` (logs, XML, receipts, screenshot, resolved package lock and hashes), and an unpacked player folder. Launch the executable without extra arguments for normal play. If blocked, the evidence ZIP names the failed stage; send that ZIP to DD40 for repair. Review logs for local path/account info before sharing. Do not send license/activation credentials.
6. Optional `--build-only` runs both test suites and builds but does not launch the Windows player. It produces a distinctly labeled UNLAUNCHED archive, not executable acceptance. A Unity installation capable of building for Windows is still required. The script does not acquire a license or install Unity.

Alternatively, in Unity choose DD40 > Prepare Guardian Preview and press Play, or use the Windows Guardian Preview build menu. The editor menu alone does not establish acceptance.

## Play
- WASD / arrows or Xbox left stick / D-pad: lateral movement and altitude.
- Release direction for momentum/glide; hold down to dive and up to climb/pull out; Shift / RB boost; C / left stick click hover; X explicit brake.
- Mouse / right stick: independent aim; Space / left click / RT or A: fantasy guardian spark.
- Enter / Y: start or retry after win/defeat. Escape / Menu: pause/resume. R: reset. F: decorative effects demo. F9: native capture under Unity persistentDataPath/DD40-Captures.
- Three stages, 27 fictional challenges; shield begins at 8 and regains one per stage transition. Defeat at zero shield. Flight remains available after terminal state.

## Scope
Actual FC14 authored Paulo geometry and 8 pose sequences with 12 runtime membrane panels; FC12 fallback retained. Fictional non-geographic modular architecture with 130 buildings/39 chunks, procedural URP materials, lighting, reflections, fog and decorative PhysX crystal fragments. No real-world structural damage simulation. See PORTABILITY.md and NATIVE-ACCEPTANCE.md.

## Evidence and limitations
Previous FC14 reference/export checks remain recorded. This increment runs 20 **offline build-workflow fixture tests** (synthetic process/output fixtures, not Unity) and reruns the 14 offline asset/mission contract checks. The native preflight checks actual environment availability; Unity is absent here. No native C# compilation, EditMode/PlayMode run, Windows EXE, native screenshot, GPU/physical Xbox test or visual acceptance has been produced. The next gate is actual execution on the licensed Windows Unity installation. The standalone screenshot check is a startup smoke gate, not a photorealism or full gameplay quality signoff.
