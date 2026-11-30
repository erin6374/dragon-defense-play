# Preview 11 — candidate acceptance and packaging gate

This is a QA policy, not a release certification. Work remains on integration/preview-11-park13; draft PR #7 is QA only, never merge. The existing Preview 10 and independent source branches remain intact. Keep Park13 opt-in until all required acceptance evidence is reviewed.

## Evidence collection

Check out the exact candidate SHA on a clean working tree. Run the Park13 integration pilot workflow from draft PR #7 (or manually on its branch). The workflow checks out the PR head rather than the synthetic merge commit. The artifact contains source-audit.log, source-audit.json, report.json, paired baseline and expansion captures, and server logs. Do not treat a workflow ID alone as a pass. All acceptance records must carry the same 40-character candidate SHA.

Run `node qa/park13-release-check.mjs <candidate-sha> <evidence-directory>`. Nonzero exit means blocked. The gate consumes source-audit.json, report.json, native.json, visual.json, and package.json. The policy unit tests are synthetic and cannot substitute for actual evidence.

## Native paired baseline and expansion protocol

Use the target Windows RTX 3060 hardware, native Chrome/Edge ANGLE D3D11 (not SwiftShader), Balanced preset, 45 FPS cap, 1280×720 viewport, same display and power state. Use the same checked-out candidate server for both park13=0 and park13=1; QA benchmark mode is `?qa=1&benchmark=1&park13=0` or `=1`. Do not add motion=1 or force dt: those bypass live frame timing. Keep the page visible and focused. Verify actual WebGL renderer, benchmark preset and cap. Warm up at least 10 seconds before each sample. Start and stop the existing window.__DD_BENCHMARK capture around the same two paired workloads: traversal across full playable block and sustained matched sandbox bombardment. For each capture retain the original benchmark report including frame samples and scene/settings; compare the same locations, target schedule, duration and seed. At least 300 focused samples per case; no context loss. Repeat questionable runs rather than discarding bad samples silently.

Native evidence shape: source, passed, renderer, preset, fpsCap, viewport {width,height}, cases [{name, expansion, averageFPS, p95FrameMs, samples, contextLost, focused, completed}]. Four cases: traverse and bombardment, each expansion false and true. Report raw data separately. Initial engineering acceptance thresholds are at least 40 average FPS in both configurations, expansion p95 <=40ms, expansion FPS >=90% of paired baseline and p95 <=120% of paired baseline. These are proposed project thresholds, not measurements; motivated by the previously documented Preview 10 Balanced 45 FPS / 33.5ms p95 result. Do not mark native passed on a software renderer.

## Visual review

Review north, central, south, campus, street seams and damage/repair on the exact candidate. Compare against baseline, actual game capture and pinned architecture references as appropriate. Record each named view with approved true/false, evidence file/link and reviewer in visual.json. Flag visible seams, floating facade, missing buildings, duplicate context, roads, lighting, unexplained interior or destruction anomalies. Source polygon clipping is necessary but not visual approval.

## Packaging

After source, browser, native and visual checks pass, prepare the candidate archive from the exact tested tree, include version and source provenance, calculate SHA-256, test one-click Windows launcher on a clean extraction and verify rollback to the baseline configuration. Record source, passed, archive, sha256, launcherSmoke, version (5.5.0-integration.11), rollbackVerified in package.json. Retain the archive and its actual hash; this JSON is an evidence manifest, not a cryptographic signature. Do not send a download or enable Park13 by default before release gate success. No package has been produced by this checkpoint.


## Automated native runner (Checkpoint 20)

On the RTX 3060 Windows PC, check out the frozen candidate SHA and ensure all tracked files match it. Install Node 22, Git, Edge or Chrome and Playwright (or set PLAYWRIGHT_MODULE to the absolute local Playwright index.mjs path). Run from the repository:

```powershell
node qa/park13-native-browser.mjs <exact-candidate-sha> park13-integration-output
```

The runner starts its own loopback static server, checks Git SHA before and after, verifies unmasked RTX 3060 renderer, Balanced preset and 45 FPS cap, uses visible normal animation frames, traverses both inspection bounds with actual keyboard events, then drops the same twelve GIS-selected meteors in each configuration over a matched bombardment sequence. Keep its window foreground; do not interact with it or minimize it. It records raw benchmark frame samples, traversal trace and matched targets alongside native.json. Failed focus, context loss, missing samples or settings mismatch invalidate acceptance. It has not yet been executed on native hardware; tests of its summarizer are synthetic. The exact candidate must also have matching source/browser reports before release.


## Windows one-click QA (Checkpoint 21)

Use `Run-Park13-Native-QA.cmd` in the clean checked-out repository, or pass the intended candidate SHA as its first argument to require an exact match. It never checks out or changes the branch. If PLAYWRIGHT_MODULE is unset and the temporary pinned Playwright Core runtime is absent, the launcher asks before installing it outside the repository. The launcher starts the native benchmark and preserves its exit code and report location. Keep the browser foreground.

The target schedule now includes ten geographically spaced pilot parcels and both southern imported parcels. The paired bombardment tests must report damage at all twelve intended parcel IDs in expansion mode, not merely a nonzero aggregate count. Traversal and bombardment use lightweight benchmark probes instead of repeated scene snapshots during measurements. No native results yet; launcher has not been executed on Windows. Use a frozen revision and matching browser/source evidence before marking any gate accepted.

## Candidate freeze and parallel acceptance (Checkpoint 52)

The integration candidate is frozen by its full commit SHA, not the moving branch name. A documentation-only checkpoint does not invalidate or replace already running evidence. Use the same frozen candidate for full gameplay browser, cinematic, focused-fire and motion regression, paired Park13 source/browser checks, Windows package and native hardware. A cancelled run is not a pass or a failure: obtain a completed exact-source run before release. Avoid unnecessary production commits during long regressions; collect all completed failures and address them in a batch.

The Park13 workflow now automatically assembles `park13-integration-output/visual-review.html` in its paired-browser artifact. Extract the artifact and open that HTML alongside the 23 linked PNG files. Review all six categories, identify specific defects, and export `visual.json`. This is not automatic approval. Earlier review notes may guide corrections, but release evidence must match the final SHA.

The package workflow now supports manual input `candidate_sha` (full lower-case 40-character Git SHA, blank means selected branch HEAD). Select `integration/preview-11-park13` and enter the frozen candidate if documentation has advanced. Both Linux and Windows jobs check out that source; archive artifact names and Windows smoke evidence use the exact candidate SHA. A push touching the package workflow also triggers its ordinary exact-head test. Keep all outputs internal until approval.

On the target RTX 3060, use the existing native launcher in a clean checkout of the frozen final candidate:
```cmd
Run-Park13-Native-QA.cmd <exact-candidate-sha>
```
Keep the test browser foreground and upload the native.json and raw four-case reports (or the hardware-results ZIP from the existing wizard). Do not spend another hardware pass while production changes are still expected. The historical 4e04b2c native result is useful as a comparison only.

For final sign-off, use the executable Park13 evidence gate *and* completed exact-source gameplay browser, cinematic, focused fire and motion workflows. The executable gate alone checks the five Park13-specific evidence manifests, not those four additional workflows. Do not authorize release on a Park13-only green result.
