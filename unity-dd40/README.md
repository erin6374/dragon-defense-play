# DD40 — Guardian Preview 02 • Unity playable vertical-slice source

**Status: implementation checkpoint, not a verified native player.** Continued from `ca78cf8edeff4f7704af472767bba880aef48e80` on `work/dd40-unity-playable-poc`. Reference: Owner's FC14 Skyline Review (v5.5.0-integration.24). The browser branch is unchanged. Unity 6000.0.35f1, URP 17.0.3, Input System 1.11.2.

## Start the native preview / build on Windows
1. Install Unity 6.0 LTS (prefer 6000.0.35f1) with Windows Build Support via Unity Hub. Activate your Unity license. Extract this archive to a regular writable directory.
2. Add the extracted project folder (containing Assets, Packages, ProjectSettings) to Unity Hub and open once. Let the packages resolve. If prompted to enable Input System, accept and restart. Under Edit > Project Settings > Player > Other Settings, Active Input Handling must be Input System Package (New) or Both. Wait for script compilation; report any Console errors.
3. Select DD40 > Prepare Guardian Preview. This generates the scene, URP asset/renderer if missing, material template and player scene list. Press Play; Enter/Y starts, or move and fire.
4. For repeatable Windows tests/build, close Unity and run in PowerShell from the extracted directory:

   `powershell -ExecutionPolicy Bypass -File .\Tools\Build-GuardianPreview.ps1`

   If needed, supply `-UnityExe "C:\Program Files\Unity\Hub\Editor\<version>\Editor\Unity.exe"`. The runner prepares the project, requires nonempty fully passing EditMode and PlayMode XML, then builds Windows x64. Native test/build logs under Builds/Validation. The resulting executable and its adjacent Data/UnityPlayer files must travel together. Alternatively use DD40 > Build Windows Guardian Preview in the Editor (that menu does not run tests).

## Play
- WASD / arrows or Xbox left stick / D-pad: lateral movement and altitude.
- Release direction for momentum/glide; hold down to dive and up to climb/pull out; Shift / RB boost; C / left stick click hover; X explicit brake.
- Mouse / right stick: independent aim; Space / left click / RT or A: fictional guardian spark.
- Enter / Y: start, retry after win/defeat. Escape / Menu: pause or resume. R: reset. F: decorative effects demonstration. F9: save actual native capture to DD40-Captures under Unity persistentDataPath.
- Three stages: 6, 9 and 12 fictional challenges. Resolve all; shield begins at 8 and regains one per stage transition. Defeat at zero shield. Flight remains available after terminal state.
- Playtest targets: continuous banking, dive momentum, pullout, comfortable wide framing, controller neutral arm, clear offscreen hints, three stages, victory/defeat/retry, particles and persistent fragments.

## Scope and fidelity
The actual FC14 authored Paulo geometry and anchor poses were exported and retained alongside the original FC12 fallback. Eight pose sequences; 12 runtime membrane surfaces. Scene uses a fictional, non-geographic modular architectural backdrop (rowhouses, masonry and glass towers), not a Philadelphia map or a full FC14 campaign import. URP PBR prototype materials, procedural brick/stone/street normal maps, warm/cool windows, reflection cubemap, fog, post-process bloom and lighting transition; visual quality has not been inspected in Unity. PhysX handles bounded decorative crystal fragments only, independent of gameplay; smoke, dust, fantasy flame wisps and embers use reusable ParticleSystems. No real-world structural damage model.

## Validation status
- Executed: 16 FC14 source/export checks, 14 offline contract/oracle checks, exact regenerated export and plan comparisons, archive integrity and SHA-256 per file. Offline image is a geometry projection, **not a native screenshot**.
- Authored but not executed: 12 EditMode tests and one PlayMode integration test. Native Unity compilation, shader rendering, actual controller hardware, executable build and playthrough remain unverified; the current Linux environment has no Unity Editor or licensed player build toolchain. The PowerShell runner itself has not been executed.
- See Evidence and PORTABILITY.md. Report first successful compile or errors before further native acceptance. Existing original Flight Lab evidence/provenance retained.
