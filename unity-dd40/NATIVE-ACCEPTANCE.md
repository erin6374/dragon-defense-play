# DD40 U03 native execution gate

## Source and run identity

SOURCE-MANIFEST.json pins executable source input SHA-256, fixed project version, and direct dependency manifest. The runner refuses altered source or unexpected imported inputs. Unity-generated metadata, narrowly named generated preview and URP global/default-volume assets, the resolved package lock and normal editor caches are expected. The resolved transitive package lock is copied into evidence at preparation before the first real build, and its exact hash must remain unchanged through build, tests and smoke (not available in the current environment). Preview 10 does not guarantee bit-identical binaries across workstations.

Preview 10 pins URP 17.6.0, Input System 1.20.1 and Test Framework 1.8.0. An exact match in the registered-package receipt and the resolved direct dependency lock is required; no local/embedded substitute.

A unique acceptance directory prevents stale tests, screenshots or EXEs from being accepted. The runner checks Unity Editor receipts for the same run ID, target, versions, URP and Input System, and Mono backend. Test XML must contain exactly the 42 named EditMode and eight named PlayMode tests, all passing. No skipped tests accepted. A zero editor process exit alone is not enough. BuildReport must show success, zero build errors and the requested executable path. The runner builds immediately after preparation, verifies Windows x64 PE headers and mandatory Data/Mono files, hashes the entire distribution, then runs both test suites and the player smoke gate. It rejects any post-build mutation. ZIP status and every file hash are recorded. If later tests/smoke fail and the verified distribution remains intact, it packages a diagnostic-not-accepted ZIP separately. A diagnostic ZIP is not acceptance. Actual logs are required. It does not sign the binary or publish it externally.

Actual Windows startup uses the ordinary distributable executable with explicit `-dd40-smoke <receipt-directory> <run-id>` flags. This local diagnostic does not automate aiming or change normal gameplay. It temporarily ignores player input, waits for complete model/scene initialization, checks URP, shader support, active camera, reflection, sky, post-processing, particles, decorative debris and zero optional failures and 1,818 decorative detail instances, 182 promenade pieces and 27 mission encounters, verifies free-flight keeps the mission ledger unchanged, starts the ordinary fictional mission, waits for simulation ticks/challenge admission, captures a frame, verifies pause and reset, writes a native receipt and exits. The Python runner checks screenshot PNG CRC, receipt identity, and player log. Screenshot variation and startup success do not prove visual correctness or playability to a human. No user control is overridden in ordinary launch.

## Workstation acceptance checklist

- [ ] Unity import and successful C# compile on exact pinned Editor, no Console errors.
- [ ] EditMode 42/42 and PlayMode 8/8 with fresh XML.
- [ ] Windows x64 player and complete companion files built.
- [ ] Actual player launches and native smoke run passes with a real captured image.
- [ ] Normal launch: keyboard + physical Xbox controller, no unrelated input device drift.
- [ ] Climb, glide, dive/pullout, lateral banking, pause/resume and reset; toggle optional free flight and return to guardian mission.
- [ ] Confirm fixed wide framing within a stage and controller neutral re-arm/trigger hysteresis; verify physical controller input.
- [ ] Intercept representative fictional challenges, transition all three stages, victory/defeat/retry.
- [ ] Confirm camera readability and absence of missing/pink shaders; inspect materials, lighting and decorative particles/debris.
- [ ] Record GPU/resolution and approximate observed frame rate; attach screenshots and relevant logs. Do not claim target performance without measurement.

If any gate fails, provide DD40-Native-Evidence.zip and the diagnostic ZIP if generated. Preserve the failed run folder. Do not work around failure via skipping native tests or changing the source manifest. A new source revision should produce a new manifest and native run.

## Reference documentation

- Unity 6 command line build: https://docs.unity3d.com/6000.6/Documentation/Manual/build-command-line.html
- Test Framework command line (6.6): https://docs.unity.com/en-us/engine/6000.6/manual/programming-environment/test-framework-introduction/reference-command-line
- Unity screenshot API: https://docs.unity3d.com/6000.6/Documentation/ScriptReference/ScreenCapture.CaptureScreenshotAsTexture.html

- Official exact editor and changeset: https://unity.com/releases/editor/whats-new/6000.6.10f1

## One-click workstation mode

Double-click the existing Build-GuardianPreview.cmd after installing the requirements. The command uses --workstation only when no arguments are supplied; explicit command-line options retain noninteractive behavior unless --workstation is included. The first import may require normal Unity licensing, Input System selection and restart, followed by closing the editor. The runner refuses to remove a Unity lock, validates source again after setup and records workstation-before.json/workstation-ready.json where applicable. This preflight is not a license or native build pass. All gates remain mandatory for the SMOKE-PASSED label.

Manual physical Xbox and visual checks are separate; see OWNER-PLAYTEST.md. F8 enables input review and F9 captures a native frame. The result directory includes READ-RESULT.txt and DD40-Native-Evidence.zip. If Python is unavailable the launcher failure text is the only evidence possible until Python is installed.

Preview 09 added three imported scenic albedos, crystal albedo, 22 campaign slots, and crack/ward reset checks. Preview 10 retains those gates and requires three additional applied architectural albedos, three particle masks, four First Contact waves and a successful live course switch in both directions; reset must clear Aurora. R2 is accepted; Preview 09 and Preview 10 require their own fresh native evidence.
