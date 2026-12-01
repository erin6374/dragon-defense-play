# Preview 12 G04 — C19 opening-wave pacing audit

- Session: 2026-11-30 21:34 EST; actual runtime 5.5.0-integration.11 / RC174, target Preview 12. Parent 26f47cf0f7f2b4df9016da73f1ebf40df092717c, frozen a892112322c3fb6821a1dac227114fd9bc056f69. Spec v0.9.1 e0f36548abf628dfe14ee5ab22eb23d16cdd4827; C19 remains owner-open. Shared lifecycle concurrence unchanged (G02).
- G03 exact parent run 46451386871 job 141962558348 success 10:33:00 EST. Downloaded artifact 15393602570 SHA256 0c475212509c03ba2fd2846e43da7186ac6cd2c51aa4f43a0f94c46fea926a1c matched, three entries CRC clean, JSON exact SHA passed 7/7 zero errors; real keyboard/mouse/CDP touch with assisted setup; physical Android, actual long-hold boundaries and human campaign unverified. G02 evidence not rerun.
- G04 no gameplay edits: exact live spawnMeteor/updateWaveProgress extracted and executed in V8 with mock renderer, fixed entry and target, seeded RNG and .025s simulation steps. Actual chooseMeteorTarget tested separately. 16/16 checks passed. Twelve difficulty/wave cases; cap retry preserves budget; airborne roots block progression; ordinary recovery >2.8s, chapter-end >2.6s. Native wrapper not run here; runnable tests/preview12-opening-audit.mjs. Not a browser or novice playthrough. Evidence JSON records simulated spawn time, not actual time-to-impact or gameplay performance.

| Wave | Regular opening roots (all modes) | First spawn | Subsequent spacing |
|---|---:|---|---|
| 1 | 6 | Immediate; second 4.5s | 2.4–2.9s after second |
| 2 | 8 | Easy 2s / normal-hard .7s | 2.4–2.9s |
| 3 | 12 | Easy 2s / normal-hard .7s | 2.4–2.9s |
| 4 | 16 | Easy 2s / normal-hard .7s | 2.4–2.9s |

Observed live rules: difficulty speed multipliers .4/1/2.2; nominal school-target probabilities .10/.18/.30 with standing targets. Wave 1 giant/twins actual HP 7/5/5 versus config 5/4/4; actual wave 1 spawn X 0/-42/+42 vs config 0/-36/+36; config vy is not used. At 2.5 clean damage per massive hit, 7 HP requires three clean direct hits in isolation, not two (AOE/ram may change this). Waves 2–4 production random path does not enforce the opening table's fixed size/kind (deterministic test path does). Current Easy UI says fewer meteors, but opening root budget is equal across modes; no claim of identical actual fragmentation or total simultaneous threats. 

Owner C19 decision needed: preserve current spectacle and amend difficulty description, or explicitly approve an Easy-specific reduced root schedule / wider intervals and HP target. Recommend retaining current normal/hard rules and evaluating a gentler Easy opening with novice playtest first; no numeric alternative adopted. Do not conflate deterministic fixture timings with human campaign. No new runtime contract or event wiring, no merges, no full release QA. Next: obtain C19 choice and novice test evidence; then one scoped pacing implementation or a distinct verified gameplay task.
