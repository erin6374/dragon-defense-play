# DD-10 expanded architecture checkpoints

The intake checkpoint covers pinned data reconciliation only. The game renderer and browser verification follow in a separate checkpoint. The source is `73de5046265a4992b567024ad7e9d44327969193` and the authorized base is `d6d66b34442829b069b1eb2ccece09917033b04d`. [Director transfer](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7404187578) · [Replacement claim](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7416129036)

## Intake checks

- Reproduced the exact 164 prior ID-only matches in a per-record ledger. All are excluded under the current reconciliation, which also checks distinct-ID polygon overlaps, protected routes, lots, and the T04.4 prop footprints. The 40 raw mapped rows include one separate school. The 122 viewer parcel definitions combine 39 mapped non-school records and 83 district records.
- The Tech Freire school envelope and source footprint are reserved. The approved dataset contains no school BIN 1003073. The PMA source shell is excluded explicitly in favor of Park13 owner `park13-1002344`. The T04.4 fence and apron use their existing local placement data.
- The audit verified all 8,681 manifest centers against the Viewer-to-game horizontal translation and distinguished it from the architectural `-.34 m` vertical transform and `-.58 m` terrain datum. It excludes 740 conflicting records and defers 5,368 whose full footprint lies outside the conservative supported-terrain envelopes. The first projection targets 2,573 records before applying live legacy context protection. [Exact ledger](expanded-architecture-exclusions.json)

Run `node tools/build-expanded-architecture.mjs --verify` with the approved source commit present in local Git, followed by `node tests/expanded-architecture-intake.mjs`. The Node test covers an alias match, a school overlap under another ID, a courtyard hole, a shared edge, a road intersection, and a duplicate static polygon.
