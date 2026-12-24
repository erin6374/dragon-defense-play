# DD-06 hybrid physics evaluation — checkpoint 01
Baseline: `f77d0d778709a15e2dd3f78087fa4468e68c380d` (Evaluation08 consolidation).
Existing DD-06 receipt: `b9e358436de393231b87b885369a0de7a8baaa08`. Neither branch is changed by this experiment.

## Scope
Rapier 0.21.0 (Apache-2.0), pinned dependency, isolated visual-motion playground, default off. The adapter accepts an explicit legacy factory and falls back if optional startup fails. It does not modify, load into, or replace the campaign, legacy engine, damage rules, maps, effects, assets, or saved state. Toy cubes only; no real-world structures modeled. It is not a release or a playable campaign build.

## Reproduce
From repository root:
```sh
cd experiments/dd06-hybrid-motion
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run benchmark
```

## Verified in Node v24.24.0
Six tests passed: default-off selection, startup fallback, live Rapier floor contact, two-body stacking, capacity/removal/disposal, validation and detached snapshots. The fallback tests exercise the injected interface, not live campaign loading.

See benchmark-results.json for measured times. The existing simple visual integrator and the Rapier contact solver do different work: they are not equivalent loads. The numbers show that Rapier adds CPU cost for richer contact handling; they do not establish a speedup, browser performance, visual acceptance, or whole-game FPS.

## Acceptance gate
Keep existing campaign source unchanged. Before any promotion: demonstrate optional browser loading, rendering/transform correctness in an isolated generic scene, performance budget on representative devices, safe reset and compatibility with gameplay state, and full current campaign regression checks against an owner-approved baseline. If gains do not justify tradeoffs, retain legacy. No new production dependency or global feature toggle is installed.
