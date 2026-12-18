# DD06 rubble realism handoff

The [GEM-09 follow-up](DD06-GEM09-HANDOFF.md) documents the refined visual geometry, native comparison, accounting corrections and current Antigravity intake patch.

DD-00 designated Codex thread `01a28705-6408-7ad0-ae92-df1875b3f133` as the successor under claim #7540497774. The [succession acknowledgment](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7828363665) records the change from `01a2860f-daf9-7301-8d78-0368b4731513`. The previous session's execution status remains unverified. The v2 [delivery receipt](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7824944023) and [handoff](DD06-HANDOFF.md) document the recovered implementation.

| Pin | Role |
|---|---|
| `6b242278b71e42f20b1c216830a0ef51a02ca6cf` | Preserved DD06 v2 branch head and matched comparison |
| `de9f1626ecd02a16e2c44c6d28a6b4a15639f79a` | Read-only Antigravity compatibility target |
| `019f2f9a62c0fc6f4cf07ce68a9ea5ef8aa20e5c` | First v3 component ledger, settle transfer and lifecycle checks |
| `15fef92256ac7141fd9cb1765c5c5fec8163ead7` | Exact v3 runtime and capture source |

[Browser gallery](dd06-rubble-evidence/index.html) · [GitHub-first image index](dd06-rubble-evidence/README.md) · [Replay and timings](dd06-rubble-evidence/report.json) · [Regression log](dd06-rubble-evidence/regression.txt) · [AG-relative intake patch](dd06-rubble-intake.patch)

## Intake for Antigravity

1. Apply [dd06-rubble-intake.patch](dd06-rubble-intake.patch) to a clean candidate at the pinned AG base with `git apply --check` and then `git apply`. It contains the predecessor's 11 runtime files and Park13 audit change plus the two v3 source modules. The only v2 runtime file revised by v3 is `src/rendering/structural-city.js`. If your candidate already carries v2 or has moved beyond the AG pin, use `git diff 6b24227 15fef92 -- src/rendering/structural-city.js src/rendering/rubble-realism.js src/simulation/rubble-material-ledger.js` to review and port the three-file increment. The script verified application, file equivalence and tests in a separate archive of the exact AG commit.
2. Keep the canonical Viewer owner objects from the v2 wiring. Enable the presentation by passing `componentRubble: true` in the existing `createStructuralCity(THREE, scene, visualBank, options)` call. The city opts in its registered, non-school Viewer parcels at `finalize()`. Use an explicit `rubbleArchetype` only for an authorized presentation override. Opposite-side candidates still require AG admission and the v2 geometry and alias reconciliation. School reconstruction and Park13/T01 stay on their existing paths.
3. Pass the existing targets to the legacy persistent rubble sync after filtering the same canonical owners using `!neighborhood.city.usesComponentRubble(b)`. Keep the school proxy and legacy owner keys. If enabling this in an existing scene, clear the retired legacy heap entries as part of retry/reinitialization. In the legacy `onStructuralSection` callback, suppress the synthetic building-stage sections for those same opted-in owners. The existing callback supplies `ownerKey: "building:" + owner.id`. The new rubble already represents their canonical component loss. Existing atmospheric, utility and impact handling can continue through their current interfaces.
4. Call the existing city `update(dt)` at the host simulation rate. Call the canonical city repair/reset before restoring the masked Viewer layer, as in the v2 handoff. The city flushes settled bins with a bounded rebuild queue and clears the bins and disposed geometry on reset. The existing `setRubbleVisible` toggles the new layer. `rubbleReport(canonicalOwner)` is an on-demand diagnostic. Collision, health, threshold, scoring, parcel admission and final combined-game integration remain with their existing owners.

## Game material proxy and lifecycle

The ledger starts from immutable fitted component dimensions. It multiplies façade panels by an opening factor, uses thinner profiles for skins and contents, and keeps foundations in the attached inventory. It assigns brick, stone, timber, concrete, steel, plaster, roofing and glass fractions to the represented components. The six style profiles supply independent volume mixes, fragmentation distributions, drift and material palettes. The shell volume and room air do not enter the ledger. Authored panes in the Viewer mask are handled as a shader and transient effect. Their glass is only accounted when it is also represented by a fitted glass component.

A component resides in one phase at a time. A fragment waiting on a deck has a separate tally until it can fall or is transferred. On settlement or active-pool saturation the component's proxy is assigned once to coarse, intermediate and fine bins. The static samples and fine bed use spatially weighted bins at the observed settlement or at the original source for overflow. `cellSolid` independently sums the deposited bins. `residual` compares the original with the attached, moving, deck and settled sums. Apparent pile volume divides the settled proxy by a stylized packing factor, while the visual renderer samples and caps individual clast size. Apparent volume and triangle volume are artistic estimates. Overlap among schematic source components, unmodelled ornaments and the packing factor remain the main uncertainties.

The existing 220-body active city cap stays in use. Settled debris is merged per owner into a coarse/intermediate hull and a fine mesh with a simpler distant hull. The visible geometry uses a shared material, grain texture and fracture templates. The per-owner sample caps are 90 coarse, 210 intermediate and 680 fine. The distant hull samples up to 24 coarse and 22 intermediate clasts and halves the bed grid density in each axis. Standard Three.js bounds drive view-frustum culling. At most two dirty owners rebuild per fixed update and each owner has a 0.22-second simulation cooldown between builds. Main and detail uploads are lazy. Geometry replacements and reset dispose their old buffers.

## Reference review

All 12 WebP files matched the archive manifest hashes. The stock material served as look development. Every captured pixel of the game evidence comes from the browser scene and its procedural materials.

| References | Observation and interpretation for the game |
|---|---|
| 01 and 02 | Interior bays and broad inclined remnants vary across the building. The replay retains localized schematic deck exposure and tips detached panels during terminal fall. |
| 03 and 04 | Variation is visible across buildings and at the base of a low remnant. The renderer seeds independent contact bins per owner. |
| 05 and 07 | Broken silhouettes can leave interior layers and dark voids visible. In the fixture, damaged bays use the existing localized mask and fitted inserts. |
| 06 and 11 | Fine aggregate surrounds field-sized chips, thin slabs and exposed metal. Material fractions drive three grain sizes with occasional long, weathered fragments. |
| 08 | Loss of cladding can reveal floor bands. The fixture keeps the existing exposure and collision representations during partial damage. |
| 09 | Timber reads as intersecting framing and sheeting amid masonry. The timber mix and elongated fracture templates give that replay a distinct pile. |
| 10 | Clay fragments and gray material contrast beside surviving openings. The rowhouse separates brick, backing, timber and roofing colors. |
| 12 | A continuous uneven bed carries scattered hard fragments. The bed uses lobes shaped by deposited volume with textured mineral grit at close range. |

Documentary photography also shows interleaved larger pieces and smaller material around them. It supplied visual cues about scale hierarchy. The shape generator, mix and game-staging inputs are artistic choices. [UN Photo/Logan Abassi, Haiti earthquake aftermath](https://commons.wikimedia.org/wiki/File:Hotel_Montana_Haiti_after_earthquake.jpg), [USAID photograph via Lutheran World Relief](https://lwr.org/story-hub/op-ed-10-years-after-haiti-earthquake-more-focus-needed-on-long-term-recovery)

## Acceptance checklist

| Reference guide item | Status | Evidence |
|---|---|---|
| Localized damage before terminal collapse | PASS | [Masonry at 50%](dd06-rubble-evidence/masonry-v3-50-ground.jpg) and [steel at 25%](dd06-rubble-evidence/steel-v3-25-elevated.jpg). Opposite bays stay intact. |
| Asymmetric silhouette and debris placement | PASS | [Rowhouse at collapse onset](dd06-rubble-evidence/rowhouse-v3-19-ground.jpg) and [timber elevated](dd06-rubble-evidence/timber-v3-settled-elevated.jpg). The piles develop unequal lobes and tilted fragments. |
| Recognizable materials and rough fracture | PARTIAL | [Brick close-up](dd06-rubble-evidence/rowhouse-v3-settled-detail.jpg) and [concrete close-up](dd06-rubble-evidence/concrete-v3-settled-detail.jpg) show differentiated angular clasts and grain. Individual mortar seams on fractured chunks, brick hollows and exposed bent reinforcement remain schematic. |
| Coarse, intermediate and fine debris form a dense pile | PARTIAL | [Settled workshop](dd06-rubble-evidence/timber-v3-settled-detail.jpg) and [institutional overview](dd06-rubble-evidence/institutional-v3-settled-elevated.jpg). Grit and fine clasts fill some gaps, but exposed areas still read as a smooth bed at mid distance. |
| Volume proxy scales with actual represented removals | PASS | Original, phase and deposit sums appear for all six replays. Independent cell sums, material conservation and exact-once deposit tests passed. |
| Debris persists after settlement | PASS | Moving bodies reach zero on every settled replay, with all 12 owners retaining piles in the saturation run. |
| Credible surviving architectural fragments | PARTIAL | Exposed floor inserts read behind apertures. The synthetic test façades can still look like shader cutaways, and the game removes the remaining shell on terminal entry. |
| Material and architecture profiles read differently | PASS | [Matched gallery](dd06-rubble-evidence/index.html) compares six distinct profiles. |
| Five integrity checkpoints, settlement and repair | PASS | V3 renders intact, 75%, 50%, 25%, the accepted 19% input, settled and repaired in matched street-level and elevated cameras. Canonical integrity reconciles to zero at the 19% trigger. |
| Physics caps, LOD, reset and owner isolation | PASS | [Four dedicated fixtures](../tests/dd06-rubble-realism.test.mjs) and [concurrent browser run](dd06-rubble-evidence/report.json). The stress measurements below show the remaining cost. |
| Evidence scope is down to the actual replay | PASS | Scripted browser component replays on SwiftShader and exact-source tests are recorded. Combined game playtesting and native RTX 3060 qualification remain open. |

## Captured evidence and measured cost

The patched AG archive passed **38 tests**. The browser ran on Chromium 159.0.4402.55 with ANGLE SwiftShader. All **132 JPEGs** decoded at 810 × 540. The [authored frontage regression audit](dd06-rubble-evidence/authored-v2-regression.json) also reran the preserved v2 mode across 39 Viewer and 46 opposite-side owners in the patched archive. It retained the expected six glazing exceptions. Its sample camera culled 30 and 46 owners, respectively.

| Archetype | Settled solids proxy, m³ | Coarse / intermediate / fine samples | Peak moving bodies | Settled ground draw calls, v2 → v3 | Settled ground triangles, v2 → v3 |
|---|---:|---:|---:|---:|---:|
| Brick rowhouse | 150.4 | 90 / 210 / 680 | 65 | 15 → 5 | 20,316 → 32,887 |
| Commercial masonry | 350.2 | 90 / 210 / 680 | 101 | 15 → 5 | 26,536 → 34,978 |
| Timber workshop | 94.4 | 86 / 210 / 680 | 39 | 15 → 5 | 13,076 → 32,874 |
| Concrete office | 700.0 | 90 / 210 / 680 | 220 | 15 → 4 | 49,446 → 20,371 |
| Steel-frame loft | 666.7 | 90 / 210 / 680 | 220 | 15 → 4 | 48,356 → 21,030 |
| Institutional hall | 574.2 | 90 / 210 / 680 | 161 | 15 → 4 | 34,306 → 19,362 |

Sample counts describe the generated near geometry. The ground camera used the lower level of detail where its distance exceeded the fine cutoff. At the 12-owner stress peak, 220 bodies were moving and 2,008 excess components transferred into the static bins. All 12 owners had persistent rubble after active bodies returned to zero. Summed absolute ledger residual was about 3.0 × 10⁻¹² m³. The far camera selected simplified hulls for all 12 and omitted fine meshes. Pointing away culled all v3 submissions. Repair returned renderer geometry memory from 26 to the starting 9 geometry objects and restored the starting 27 draws and 12,662 triangles.

| Concurrent test | V2 | V3 |
|---|---:|---:|
| Settled near draws / triangles | 15 / 44,986 | 8 / 89,324 |
| Settled far draws / triangles | 15 / 44,986 | 15 / 28,293 |
| Camera-away draws / triangles | 12 / 44,960 | 0 / 0 |
| 665 fixed updates, wall time | 55.0 ms | 749.9 ms |
| Fixed-update p95 / maximum | 0.4 / 1.8 ms | 0.2 / 62.8 ms |

Lower far-field triangle counts and fewer nearby draws trade against higher nearby triangle counts and infrequent main-thread mesh rebuild spikes. The 62.8 ms worst fixed update would miss a 60 Hz frame budget. The test logs browser submission and synchronization samples and establishes relative workload and lifecycle behavior on this machine. Native frame pacing and combined-game acceptance remain open.

## Reproduce

Use Node 24, Git and tar. Fetch the pinned AG commit into the same object database with `git fetch --no-tags origin de9f1626ecd02a16e2c44c6d28a6b4a15639f79a`. Use the v3 runtime source pin above for exact replay attribution. The test command makes a disposable snapshot and prints the path for `SNAPSHOT`.

```sh
node qa/dd06-rubble-intake.mjs
npm install --prefix qa-output/browser-deps --no-audit --no-fund playwright-core@1.66.1
node qa/dd06-rubble-browser.mjs "SNAPSHOT" qa-output/dd06-browser-run
node qa/dd06-rubble-gallery.mjs qa-output/dd06-browser-run
```

Set `PLAYWRIGHT_CORE` to the absolute path to `qa-output/browser-deps/node_modules/playwright-core`. Set `CHROME_BIN` to a Chromium executable such as Microsoft Edge. The browser harness intercepts requests and serves fixture code and vendored Three.js from the snapshot. The v2 comparison loads the exact v2 structural-city module with the published optional volume-projection adapter applied to the pinned AG legacy heap module, equivalent to the v2 handoff's browser fixture setup. Both versions receive the same script, stage budgets, building geometry, cameras, lights and seed. The 12-owner test applies simultaneous terminal loss as a deliberate upper-pressure replay.
