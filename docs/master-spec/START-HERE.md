# Start here — Dragon Defense master specification v0.9.1
For ChatGPT, Codex and Antigravity. This is the entry point, not a release. Do not reopen every historical chat or read giant handoff histories unless needed.

## Five-minute startup
1. Identify assigned workstream, producer, permitted branch and intended change. Resolve its current exact SHA and build-info; consult issue #5 and current handoff only for relevant state. No automatic main merge, deployment, force push or original school FBX edits. Master spec branch is documentation-only.
2. Read MASTER-SPEC overview and relevant DD requirements. Use agent-routing.json to identify relevant contract files and test IDs; filter again to the actual task. Read decision-register.json for intersecting conflicts. Latest explicit owner decision governs; existing source is evidence, not authority to change the requirement.
3. Check change ownership and base SHA before editing. If another agent owns the same files, isolate patch or defer. Choose one bounded coherent change. Record expected acceptance and affected tests; avoid a full rebuild or costly native capture for a docs-only edit.
4. Implement, run targeted tests, inspect actual outputs, then hand off exact candidate SHA, affected requirement IDs, paths, evidence, limitations and next action. Use AGENT-PROTOCOL.md. Test result at another SHA remains historical. No untested release claims.
5. Before promotion, read current executable candidate release policy and all applicable gates. Product owner approves art/human play and release; no automatic publication. Run node docs/master-spec/validate-all.mjs for specification changes. This aggregates metadata and reference tests, not gameplay. Actual checkout/CLI remains unverified due to DNS blocker.

## Read only the relevant contract
- **Main gameplay / independent Antigravity tasks:** [GAMEPLAY-CONTRACTS.md](GAMEPLAY-CONTRACTS.md), [PHYSICS-CONTRACTS.md](PHYSICS-CONTRACTS.md), [FIRE-LIFECYCLE.md](FIRE-LIFECYCLE.md), [ASSET-ANIMATION-STANDARD.md](ASSET-ANIMATION-STANDARD.md). Assigned producer branch only; never edit both producers in one task.
- **Broad Street Viewer architecture:** [ARCHITECTURE-STANDARD.md](ARCHITECTURE-STANDARD.md), [architecture-inventory.json](architecture-inventory.json). Separate architecture source repo; exported reviewed revisions only.
- **Integration Preview:** [ARCHITECTURE-STANDARD.md](ARCHITECTURE-STANDARD.md), [PHYSICS-CONTRACTS.md](PHYSICS-CONTRACTS.md), [FIRE-LIFECYCLE.md](FIRE-LIFECYCLE.md), [REGRESSION-STANDARDS.md](REGRESSION-STANDARDS.md). Assigned integration branch; preserve producer branches.
- **Independent European Dragon studio / optional game adapter:** [ASSET-ANIMATION-STANDARD.md](ASSET-ANIMATION-STANDARD.md), [asset-inventory.json](asset-inventory.json). Independent studio, game adapter separately assigned; preserve original rig.
- **Future Unity HDRP edition:** [CLEAN-ROOM-IMPLEMENTATION.md](CLEAN-ROOM-IMPLEMENTATION.md), [ARCHITECTURE-STANDARD.md](ARCHITECTURE-STANDARD.md), [ASSET-ANIMATION-STANDARD.md](ASSET-ANIMATION-STANDARD.md), [PHYSICS-CONTRACTS.md](PHYSICS-CONTRACTS.md). Isolated Unity workstream; do not replace browser engine.
- **QA, preview feed and packaging:** [REGRESSION-STANDARDS.md](REGRESSION-STANDARDS.md), [WORKSTREAM-STATUS.md](WORKSTREAM-STATUS.md). Preview feed read-only; QA/package task separately assigned.
- **Master specification:** [AUDIT.md](AUDIT.md), [RECONSTRUCTION.md](RECONSTRUCTION.md), [CLEAN-ROOM-IMPLEMENTATION.md](CLEAN-ROOM-IMPLEMENTATION.md), [HISTORICAL-CROSSWALK.md](HISTORICAL-CROSSWALK.md). docs/master-development-spec, docs/master-spec/ only.
Common [requirement register](requirements.json), [decision register](decision-register.json), [test matrix](test-matrix.json), [agent protocol](AGENT-PROTOCOL.md). Historical source statements via [crosswalk](historical-crosswalk.json). Missing evidence: mark unknown or blocked; no fabricated screenshots, percentages, timings or owner approvals.

## Copyable agent bootstrap
Read docs/master-spec/START-HERE.md from branch docs/master-development-spec, resolve the current exact specification SHA, then apply the relevant requirements, decisions and tests to the independently assigned workstream. Do not switch the gameplay branch to the docs branch or copy the full game from it. Preserve source assets and independent work. Return exact base/candidate SHA, changed paths, tests with actual scope/results, blockers, and one next action. Never certify release from reference or metadata checks.

## Maintenance
Stable requirement and decision IDs. On source change, add dated evidence with source pin, don't rewrite historical results. On requirement change, record owner decision, superseded requirement and affected tests. Update current register, crosswalk, matrix, router, decision and readiness versions coherently; historical inventory pins remain unchanged. See [ACCEPTANCE-CHECKLIST.md](ACCEPTANCE-CHECKLIST.md).
For post-archive directives use LATER-DIRECTIVES.md/later-directives.json and proposed development-backlog.json. Keep authorized visual originals private. Publication checklist remains 7/10; no inferred approval.

Publication candidate and actual independent trials: PUBLICATION-CANDIDATE.md and AGENT-TRIAL.md. Current register includes 41 groups, 66 test groups, 46 decisions. Earlier subsystem documents retain source pin and revision. No independent trial results inferred.

Evidence refresh: [aggregate execution report](AGGREGATE-EXECUTION-REPORT.json) confirms all four committed JS validator suites together using in-memory adapters. Native Node CLI still unverified. For independent read-only trial launch and native checkout commands see [AGENT-TRIAL-PROMPTS.md](AGENT-TRIAL-PROMPTS.md). No game release approval.

Asset rights work: [ASSET-CLEARANCE.md](ASSET-CLEARANCE.md) and [asset-clearance-register.json](asset-clearance-register.json) provide per-file follow-up; 94/94 asset identities match the latest inspected integration tree. Rights unresolved for 88 media files. Do not treat identity as license or release clearance.

Preview 12 workstreams: read [shared asset/event proposal and S02 review](PREVIEW12-SHARED-CONTRACT.md) and [director issue #8](https://github.com/erin6374/dragon-defense-play/issues/8). Use immutable pins and the exact candidate gate; do not merge the docs branch into runtime or assume joint approval.
