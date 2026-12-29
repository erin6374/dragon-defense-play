# DD40 — Guardian Preview 08 compatibility audit

Date: 2026-12-29. Authorized isolated candidate from Guardian Preview 07 (cab9131d575d688a7c1b4f7219951761eb617931). Preview 07 and the browser production project are not migration targets.

## Observed failure, not a compilation error

The Owner returned DD40-Native-Evidence.zip. Its CRC and Preview 07 source manifest identity were verified. The Windows Python runner stopped in workstation-setup with "Selected editor must be an existing Unity.exe." No Unity processes, compile, tests or build stage executed. The pinned 6.0 editor was not found. The Owner reports 6000.6.10f1 is already installed. Preview 08 supports that version, rather than forcing an editor reinstall. The sanitized receipt is in Evidence/preview08-owner-preflight-summary.json.

## Package and API audit

| Dependency | Preview 07 | Preview 08 candidate | Basis |
|---|---|---|---|
| Editor | 6000.0.35f1 | 6000.6.10f1, 40e81493c67d | Official release page |
| URP | 17.0.3 | 17.6.0 | Unity 6.6 core package documentation and exact API metadata |
| Input System | 1.11.2 | 1.20.1 | Unity 6.6 released-package listing |
| Test Framework | 1.4.5 | 1.8.0 | Unity 6.6 core package documentation and exact package documentation metadata |
| Built-in modules | 1.0.0 | unchanged | Existing core engine module declarations |

Unity's 6.6 documentation identifies URP and Test Framework as editor-matched core packages. The pins use the documented 6.6 versions, not the latest arbitrary release. Input System is explicitly the 6.6-listed released version. The 6.6 URP API still documents UniversalRenderPipelineAsset.Create(ScriptableRendererData); the current native adapter retains that call. The 6.6 scripting reference still documents PlayerSettings.SetScriptingBackend. The 6.6 Test Framework command reference documents the existing native test CLI. This is a source/API audit, not resolved-package or native compile evidence. Actual registry availability, API/serialization behavior, generated URP asset names, shader support, Windows Mono runtime layout, license/module availability and NUnit result format remain native gates. No lockfile is fabricated/shipped.

Sources:
- https://unity.com/releases/editor/whats-new/6000.6.10f1
- https://docs.unity.com/en-us/engine/6000.6/manual/packages-list/packages-all/pack-core/com-unity-render-pipelines-universal
- https://docs.unity3d.com/Packages/com.unity.render-pipelines.universal@17.6/api/index.html
- https://docs.unity3d.com/Packages/com.unity.render-pipelines.universal@17.6/api/UnityEngine.Rendering.Universal.UniversalRenderPipelineAsset.html
- https://docs.unity.com/en-us/engine/6000.6/manual/packages-list/packages-all/pack-safe/com-unity-inputsystem
- https://docs.unity.com/en-us/engine/6000.6/manual/packages-list/packages-all/pack-core/com-unity-test-framework
- https://docs.unity3d.com/Packages/com.unity.test-framework@1.8/manual/index.html
- https://docs.unity.com/en-us/engine/6000.6/manual/programming-environment/test-framework-introduction/reference-command-line
- https://docs.unity.com/en-us/engine/6000.6/script-reference/unityeditor/playersettings/setscriptingbackend

## Acceptance and scope

Run the fresh extracted candidate with Build-GuardianPreview.cmd. Source identity and editor revision are pinned. Inspect the exact package receipts and resolved direct package versions before building. The complete resolved lock is captured and hashed; it must remain unchanged for the run. No arbitrary local/embedded direct packages accepted. If Unity reports different editor-supplied package versions or different generated files, return the native evidence rather than weakening gates. A subsequent reviewed source checkpoint can address verified incompatibilities. Keep the Preview 07 ZIP/folder separate and use its corresponding editor only.

Gameplay, model assets, mission/scenic data, shaders, runtime and all existing native test files are byte-identical to Preview 07. The editor integration changes are pin/version labels and clearer package failure diagnostics. Existing controls, practice, mission progression, fictional guardian challenges, and cosmetic effects are preserved. Offline regression and preservation results are under Evidence. No new visual feature or native screenshot is claimed. Owner human playtest must follow native acceptance.
