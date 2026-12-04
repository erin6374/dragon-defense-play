# DD-10 expanded architecture checkpoints

The first remote checkpoint `5151e38c12cced1f975b170afdbba637c86d831e` covers pinned data reconciliation. The source is `73de5046265a4992b567024ad7e9d44327969193` and the authorized base is `d6d66b34442829b069b1eb2ccece09917033b04d`. [Director transfer](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7404187578) · [Replacement claim](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7416129036)

## Intake checks

- Reproduced the exact 164 prior ID-only matches in a per-record ledger. All are excluded under the current reconciliation, which also checks distinct-ID polygon overlaps, protected routes, lots, and the T04.4 prop footprints. The 40 raw mapped rows include one separate school. The 122 viewer parcel definitions combine 39 mapped non-school records and 83 district records.
- The Tech Freire school envelope and source footprint are reserved. The approved dataset contains no school BIN 1003073. The PMA source shell is excluded explicitly in favor of Park13 owner `park13-1002344`. The T04.4 fence and apron use their existing local placement data.
- The audit verified all 8,681 manifest centers against the Viewer-to-game horizontal translation and distinguished it from the architectural `-.34 m` vertical transform and `-.58 m` terrain datum. It excludes 740 conflicting records and defers 5,368 whose full footprint lies outside the conservative supported-terrain envelopes. The first projection targets 2,573 records before applying live legacy context protection. [Exact ledger](expanded-architecture-exclusions.json)

Run `node tools/build-expanded-architecture.mjs --verify` with the approved source commit present in local Git, followed by `node tests/expanded-architecture-intake.mjs`. The Node test covers an alias match, a school overlap under another ID, a courtyard hole, a shared edge, a road intersection, and a duplicate static polygon.

## Integration boundary

The native candidate is `a440339ece1da268d44231205421dc6cbe171c8e`. Enable its static layer with `?archExp=1`. Add `&park13=1` to exercise the existing PMA owner and `&perf01=1` to use the same optional startup pass as T04.4. The default route continues with the existing game scenery.

- Preserve the existing Tech Freire school, mapped buildings, district parcels, Park13 owners, and long-range damage targets. The layer meets these reservations before constructing its geometry and takes no collision or damage ownership. It excludes additional candidates overlapping original legacy owner extents or rendered road instances. Existing procedural scenery remains active wherever a safe transfer or replacement has yet to be demonstrated.
- Keep the new architecture shapes in Viewer-local metres and apply the layer’s transform once. It uses the approved shell extrusion and authored roof/masonry colors. The illustrative near façade cards follow exact wall edges and switch off at 230 m. Shell sectors are frustum-culled and capped at 900 m, with a conservative low side-view visibility restriction on new West-side geometry. Existing camera settings and source Park13 house shapes remain in place.
- Keep the current narrow imports and the single shared PERF01 startup call. Await staged expanded and T04.4 geometry, pass both sets of real LOD draw objects, and attach the expanded layer after preparation settles. A failed fetch or validation discards the staged layer. Missing source terrain remains excluded until its support and overlaps can be verified.
- DD-06’s owner/exclusion findings are covered by the ledger and native regression checks. The separate effects and damage proposals in #7405636776 remain in their own workstreams. DD-09’s proposed landmark survey and imagery work in #7405724850 remains source-side review. No independent photographic acceptance is claimed.

[Native game evidence and reproduction](../qa/expanded-architecture-evidence/README.md)
