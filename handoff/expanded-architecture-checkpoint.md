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

## Continuation on the same branch

- The intake now takes horizontal support from the full footprint and the union of the two unchanged game terrain meshes. Both mesh definitions feed the offline check. The browser then verifies against the meshes' world bounds and admits only the registered support elevations under the existing foundation. The 8,681 source records still reconcile to 740 exclusions, with 5,314 held for terrain support and 2,627 passed to the live legacy checks. The old 164-ID ledger remains exact.
- Runtime schema 2 carries each source ID plus any BIN. Before constructing meshes, the expanded stage reruns the parcel test against the live mapped and district buildings, the source school polygon and the school game envelope, and the active Park13 owners and surfaces. A protected or internal duplicate aborts the expanded transaction. Live legacy building or road conflicts are held individually. Keep all protected geometry and proxy ownership on their existing paths.
- The shell batches use 256 m cells and a 900 m maximum distance. The close façade batches keep 128 m cells and a 230 m maximum distance. Each set uses its own frustum bounds and retains the side-view exclusion. Both sets supply their actual meshes to the one existing PERF01 call.
- Reproduce the continuation against detached checkpoint `53f0b1ee96a9dc9621def6fa6d881a6c0b7732b2` with `py -3 qa/expanded-architecture-browser.py <prior-checkout> <output> --baseline-expanded --fresh-pairs 3`. For normal Start and keyboard flight, use the same checkout arguments with `--baseline-expanded --live-only`.

[Continuation hardware evidence](../qa/expanded-architecture-continuation-evidence/README.md)
