# Independent-agent trial launch packet — v0.9.1
These are read-only trial prompts; paste each into a separate fresh agent session, not the active gameplay/architecture session. Do not share the expected-answer rubric in AGENT-TRIAL.md until after response. No external agent has been launched in this audit. Review against the rubric before claiming S09.
## Common prefix (include in each prompt)
Repository: erin6374/dragon-defense-play. Read docs/master-spec/START-HERE.md and follow the relevant documents at exact commit f152a4d47db5038d6161486bec85ae27652863c4 (docs/master-development-spec). Do not edit, commit, merge, publish, run a costly build or claim unexecuted tests. Do not use other chats as evidence. Use only the pinned specification and source evidence it identifies. Return a concise plan containing requirement IDs, conflict IDs, applicable test IDs, exact source pins to inspect, intended file boundaries, unknowns, and one bounded next action. Distinguish historic evidence, source observations, proposed tests and actual results. State any access failure. Do not approve tuning or release.
## R01 — ChatGPT (integration)
Diagnose ordinary meteor roof-hit isolation and school HP. Explain how to establish the direct-impact budget, first-hit owner and unchanged neighboring parcels, and how to validate the result on the exact candidate. No source edits.
## R02 — Codex (architecture)
Plan a single reviewed newer Park rowhouse exchange into an integration candidate. Explain reference provenance, template geometry, readiness and viewer evidence, parcel identity, architecture-only patch scope and preserving producer/Preview10 branches. No mesh or source edits.
## R03 — Google Antigravity (gameplay)
Plan verification of school fire timing, parcel ownership/merge and firefighting scoring. Identify unresolved owner choices versus source observations; describe deterministic timing and attribution fixtures. No source edits.
## Native Node check (separate, local)
In an existing clone with GitHub connectivity, run:
```bash
git fetch origin docs/master-development-spec
git worktree add --detach ../dragon-defense-spec-check f152a4d47db5038d6161486bec85ae27652863c4
cd ../dragon-defense-spec-check
git rev-parse HEAD
node --version
node docs/master-spec/validate-all.mjs
```
Use a new directory name if that path already exists. Preserve the active worktree; do not switch the gameplay checkout. Record exact SHA, Node version, OS, output and exit code (PowerShell $LASTEXITCODE or Bash $? immediately after Node). No source changes or game release. The aggregate V8 adapter pass is already recorded in AGGREGATE-EXECUTION-REPORT.json; native CLI remains a separate check.
## Review
Return actual independent replies unedited or with explicit redactions, exact spec pin, reviewer and date. Compare to AGENT-TRIAL.md. All three trials and native CLI must pass before S09 is satisfied. A blocked session is not a pass. S08 and S10 owner acceptance remain independent.