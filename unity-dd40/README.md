# DD40 Unity Flight Lab — incremental source checkpoint 01

Director receipt #8079901571: isolated branch work/dd40-unity-playable-poc, base a892112322c3fb6821a1dac227114fd9bc056f69. Browser reference FC12 (5.5.0-integration.20). This source project is **not a native-tested or compiled release**. No browser runtime changes. Native Editor and physical Xbox testing unavailable in this executor.

## Run on Windows with Unity
1. Extract this ZIP. Install Unity 6.0 LTS via Unity Hub with Windows Build Support. Add the extracted directory (containing Assets, Packages and ProjectSettings) as a project. The project pins 6000.0.35f1; another compatible Unity 6.0 LTS patch is reasonable, subject to import and package checks.
2. Allow the Package Manager to resolve Input System, URP and Test Framework. Enable the Input System when Unity prompts and restart. If it does not prompt: Project Settings > Player > Active Input Handling = Input System Package (New) or Both, then restart.
3. Set up a URP pipeline asset in the project (Assets > Create > Rendering > URP Asset with Universal Renderer; assign it in Project Settings > Graphics, and Quality if required). This first package intentionally does not fabricate pipeline asset GUIDs; the custom vertex-color shader requires URP. Alternative: create a Unity 6 URP project, copy Assets/DD40 into it and install Input System and Test Framework.
4. From the menu choose DD40 > Create Flight Lab Scene. Press Play. Use DD40 > Build Windows Preview after checking the scene; the build is written to Builds/Windows. Do not run build until Unity imports successfully.
5. In Window > General > Test Runner, run EditMode tests. The six authored C# tests are NOT executed in this package. Native compile/import/build/render and physical controller remain pending. No native screenshot claimed.

## Controls
WASD/arrows or Xbox left stick = flight; left/right movement retains momentum on glide.
Shift or RB = boost; C or LS click = hover; X = explicit keyboard brake.
Mouse / right stick = aim; Space, left mouse, RT or A = fire fantasy sparks independently of flight.
R = reset; F = cosmetic PhysX demonstration.
The right stick is aim, not flight. This is representative arcade play, not all FC12 actions.

## Implemented
- Exact FC12 procedural Paulo mesh export, distinct sampled hover/glide/climb/dive/fire/boost poses with 32 anchor IDs. Vertex colors and material fields retained, mesh and material instances shared. Dynamic membranes, skin deformation, native Animator, full IK and full browser pose parity deferred. Mesh diagnostic is offline geometry projection, not a Unity screenshot.
- Pure C# flight command/state interface adapted from FC12 Guardian flight and analog shaping; native Unity host, fixed simulation step, camera easing, input fallback, source release and neutral connect behavior. POC tuning changes coast, limits and visual scale; not a numerically identical port.
- Stylized fictional flight arena using static scenery primitives; no actual Philadelphia geometry imported into the playable scene. No modeled structural mechanics; meteor intercepts create only fictional decorative shards.
- Native PhysX visual-only debris adapter with solver sleeping, budget, age cleanup and preserved last transform. No Rapier duplication, no damage ledger or real-location destruction. No structural destruction acceptance.
- Source export utility, runnable Node reference/export checks and authored Unity tests.

## Repeat offline evidence
Extract the exact FC12 archive into a temporary directory, create package.json containing {"type":"module"} at extracted root (outside original archive), then run:
  node Tools/export-paulo.mjs PATH_TO_EXTRACTED_FC12 PauloFC12.json
  node Tools/verify-reference.mjs PATH_TO_EXTRACTED_FC12 PauloFC12.json
  python -c "import gzip,pathlib; pathlib.Path('Assets/DD40/Resources/PauloFC12.bytes').write_bytes(gzip.compress(pathlib.Path('PauloFC12.json').read_bytes(),mtime=0))"

The 16 actual reference and export assertions plus deterministic re-export passed; not C# parity or native Play Mode. See Evidence/reference-tests.txt, provenance.json and the mesh diagnostic. Three.js used solely for offline conversion; its license retained. Source hashes provided; FC12 archive not redistributed.

## Next checkpoints
- Obtain native Unity Editor build/import evidence; tune flight and controller on physical Xbox hardware.
- Import non-destructible representative environmental assets with stable IDs and material mapping, and validate visual alignment.
- Refine in-engine effects, separate presentation and gameplay contracts; integrate approved mature browser changes through adapters, not replacing browser gameplay.
