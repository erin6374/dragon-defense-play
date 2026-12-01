# G07 objective and wave progression slice
D10 retains P12-D07-gameplay, claim #7328979134; base 1057953cdb59fd017943f7bc9a4eb809ef9d19da. Actual runtime 5.5.0-integration.11 / RC174. Existing progression inventory:
| Wave | Existing gate / special condition |
|---|---|
| 1 | G05 opening budget 4 Easy/6 Normal-Hard, actual airborne roots/fragments resolve |
| 2 | 6/8 opening, chapter settlement before 3 |
| 3 | 9/12 opening plus mass evacuation active until all runs resolved; crash recovery allowed by existing mission |
| 4 | 12/16 opening, ordinary airborne gate |
| 5 | Regular budget or battery depletion, airborne drain, chapter settlement |
| 6 | Regular/battery/airborne, electrical pursuit chapter |
| 7 | Same plus scheduled secondary escort |
| 8 | Ordinary gate, electrical pursuit |
| 9 | Same plus scheduled secondary escort |
| 10 | Ordinary gate then chapter settlement |
| 11 | Regular/battery/airborne, military occupation |
| 12 | Same plus scheduled secondary escort |
| 13 | Same plus scheduled secondary escort |
| 14 | Ordinary gate then chapter settlement |
| 15 | Existing all-satellites-destroyed gate; Mega Fire required for satellite hit. Colossus is combat hazard, not additional victory prerequisite. Existing finale cleanup retained. |
Regular budget may be truncated by original battery depletion; no change to that rule. Active escort phases and crash outcome remain existing authority. Hunter refill after source closure prevented; cap respected. Pending secondary escort now blocks wave transition. No live threat is removed by new pacing. Pilot 6/12 only: empty lane max .45s scheduled wait, interval multipliers .85/.72/.90 by budget fraction; provisional difficulty tuning, no extra budget or opening rules, Rally unchanged in cadence. Persistent HUD reports actual remaining/airborne/fragment/escort/satellite state and phase; result panel explains failure and configured start-wave retry; victory wording matches original satellite gate. QA helper closes source and stages real falling test meteor; not full human wave clear. Existing G05/G06 and input/threat regression jobs plus exact matched seeded pilot metrics and real tail, escort gate, finale QA hit, failure/retry. Browser evidence pending. Later full escort completion, visible threat density and human difficulty balance, more waves and distinctive objectives remain. No source-branch merge, deployment or new runtime identity.
