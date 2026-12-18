# DD06 GEM-09 refinement handoff

| Item | Verified value |
|---|---|
| Codex session | `01a28705-6408-7ad0-ae92-df1875b3f133` |
| Exclusive DD06 claim | #7540497774 |
| Isolated branch | `work/evaluation08-dd06-codex-rubble-realism-v3` |
| Published V3 comparison | `6e237301fadc6263e1220c9b689fc2d257c40917` |
| Refined runtime and capture scripts | `f92820fb50a4004c6dd99325b7b51781a7e957a1` |
| Read-only Antigravity patch base | `de9f1626ecd02a16e2c44c6d28a6b4a15639f79a` |

[Matched comparison gallery](dd06-gem09-evidence/index.html) · [Image index](dd06-gem09-evidence/README.md) · [Native results](dd06-gem09-evidence/report.json) · [SwiftShader stress results](dd06-gem09-evidence/software-stress.json) · [Regression log](dd06-gem09-evidence/regression.txt) · [Antigravity-relative patch](dd06-gem09-intake.patch)

## Research intake

All 26 file checksums in the GEM-09 archive matched. I reviewed its main report, owner-reference analysis, plates, material classification, rendering guidance and 12-category rubric. GEM-09 audited the older `c95d56b9` renderer. Its fixed 68-piece example, symmetric fill and 35% onset describe that renderer. Published V3 already accounted for fitted components, placed deposits by owner and contact, and used merged near and far geometry. The intake therefore worked from the published V3 checkpoint.

Owner references 01, 05, 07, 08 and 10 drove irregular breach contours, recessed interiors and exposed deck edges. References 04 and 10 drove low masonry remnants with variable courses, and references 06, 11 and 12 drove roughened aggregate relief and concrete reinforcement silhouettes. Reference 09 drove split framing and torn roof sheets. References 02 and 03 drove asymmetric variation across buildings. The drawings and photographs served as visual targets, and the shipped evidence consists of game renders.

## Numerical corrections

| Research assumption | Independent check and implementation decision |
|---|---|
| 10–28% solid is paired with 80–88% enclosed air | Complementing 10–28% gives 72–90% air. The 80–88% air range implies 12–20% solid. The fitted component inventory remains the source of the game solid proxy. The roof and foundation remain distinct components. |
| A bulking factor of 1.30–1.55 is paired with 35–50% void | For solid volume \(S\), bulk volume is \(S B\), void volume is \(S(B-1)\), and void fraction is \(1-1/B\). The factor range gives 23.1–35.5% void. A 35–50% void range gives \(B=1.538\)–\(2.000\). V3 retains its artistic per-profile packing of 0.45–0.65 and now reports actual derived void and bulk. |
| Example of 18,625 m³, 10% retained, 5% dust, factor 1.38 | Settled solid is exactly 15,831.25 m³, void is 6,015.875 m³, and total envelope is 21,847.125 m³. On 45 × 35 m, mean depth is 13.87 m. An 8–10 m peak cannot enclose that envelope on the stated footprint. A 4.5–6.5 m mean requires about 3,361–4,855 m². These values remain a worked arithmetic example. |
| GEM-09's 2.1% large-building example and 55–70% bed split | 388.12 ÷ 18,624.66 is 2.084%. That measures reported low-detail geometry against an older structural estimate. Allocating air to the fine solids tally would double-count volume in the ledger. The refined renderer keeps the fine solids allocation and its modeled visual bed independent of apparent bulk. |
| 85–108% acceptable conservation, and an automatic dust deduction | Deterministic transfers should close to floating-point tolerance against the game's own inventory. Size and mix remain artistic estimates. The renderer emits dust as a visual effect and keeps the modeled solid in the owner ledger. |

The retained stump fraction comes from eligible base components that were still attached at terminal entry. The owner ledger accounts for it as `remnant`, and only the rest of the component can move into the static bins. The moving proxy is shortened accordingly. The rendered stumps have presentation geometry only. The canonical below-20% collapse, collision, health and repair continue through the existing owner calls.

## Implementation and intake

- The existing rubble module retains the coarse/intermediate, fine and distant levels. Changes add broken masonry courses, bent rebar, split timber, steel sections, roof strips, grain relief and crevice shading. The opt-in Viewer mask changes the visual breach edge and fitted slab presentation. The mask retains its existing authoritative sampled values.
- The settled renderer stages a snapshot of dirty owner bins into typed pages. At most one build installs per fixed update. Each update advances up to 12 chunks within a 2.5 ms cooperative deadline, checked between chunks. Installation is atomic per owner. Existing stopped ground fragments render until the corresponding static snapshot installs. Overflow still deposits without allocating a moving body. Reset cancels in-flight work and releases installed meshes. Individual chunks, array allocation and garbage collection can overrun the cooperative deadline.
- On the pinned Antigravity base apply [dd06-gem09-intake.patch](dd06-gem09-intake.patch) in a disposable candidate after `git apply --check`. On a candidate with published V3, review the five runtime increments with `git diff 6e23730 f92820f -- src` and port selectively. Retain the same opt-in `componentRubble` flag, canonical owner filtering, collision and repair interfaces from the [V3 handoff](DD06-RUBBLE-HANDOFF.md). Antigravity owns host enablement and combined-game acceptance.

## Evidence and performance

**40 tests passed** on the isolated Antigravity archive. Edge 159.0.4402.55 reported the NVIDIA RTX 3060 via ANGLE Direct3D 11. All **296 native JPEGs** decoded at 1290 × 860. Six archetypes were captured at the five integrity checkpoints, settled and repaired. The capture sequence includes the unchanged opposite side, breach close-ups and matched night shots.

| Refined settled fixture | Original solids proxy m³ | Retained remnant m³ | Settled solids m³ | Inter-piece void proxy m³ | Apparent pile proxy m³ |
|---|---:|---:|---:|---:|---:|
| Brick rowhouse | 164.04 | 2.34 | 148.05 | 83.28 | 231.33 |
| Commercial masonry | 382.65 | 3.83 | 346.34 | 221.43 | 567.77 |
| Timber workshop | 110.17 | 1.29 | 93.09 | 113.77 | 206.86 |
| Concrete office | 742.54 | 1.84 | 698.14 | 375.92 | 1,074.06 |
| Steel-frame loft | 722.52 | 1.25 | 665.40 | 692.56 | 1,357.96 |
| Institutional hall | 625.73 | 4.36 | 569.85 | 364.33 | 934.18 |

Foundations account for the remainder of the original solid proxy after settlement. Moving and deck totals reach zero, and the reported residual stays below 10⁻¹² m³ for each individual fixture. The apparent pile figures model packing. They do not measure the rendered surface envelope.

| Same 12-owner collapse fixture, 665 fixed updates | Published V3 | Refined V3 |
|---|---:|---:|
| SwiftShader timing, median of run maxima | 73.6 ms | 4.5 ms |
| SwiftShader timing, maximum observed over three runs | 78.5 ms | 5.4 ms |
| SwiftShader timing, median full simulation loop | 765.2 ms | 339.8 ms |
| Native D3D11 timing, maximum fixed update over three runs | 71.2 ms | 4.1 ms |
| Native D3D11 timing, median fixed-update p95 | 0.3 ms | 2.7 ms |
| Native rendered stress, frame work p95 / maximum | 0.5 / 104.5 ms | 2.9 / 34.0 ms |
| Settled near draws / triangles | 8 / 89,324 | 8 / 98,074 |
| Settled far draws / triangles | 15 / 28,293 | 15 / 32,051 |
| Camera pointed away draws / triangles | 0 / 0 | 0 / 0 |
| Peak moving bodies / overflow components deposited | 220 / 2,008 | 220 / 2,008 |

The original 62.8 ms peak was a single earlier SwiftShader run. The matched repeat shows how scheduling distributes the work. The refined rebuild's measured internal slice peaked at 5.2 ms in SwiftShader and 3.4 ms in the native update-only runs. It completed 14 builds, reached zero queued work and retained all 12 piles. Update p95 rose as work was spread across more steps. The native rendered stress measured fixed-update, draw and GL synchronization work at 810 × 540 without display pacing. Its 34.0 ms worst sample still exceeds a 16.7 ms frame budget. Repair removed all 17 uploaded pile geometry objects in the rendered routes. Both versions kept one previously uploaded moving-fracture geometry resident for reuse, as measured by the 9 → 27 → 10 renderer geometry count.

## GEM-09 12-category review

The scores implement GEM-09's 0–3 scale and weight each criterion as published. The sole quality review basis is the matched fixture and measured logs. The 19% damage input continues to reconcile to terminal loss under canonical game rules. The 5-second strips show the transition in 0.5-second intervals. The new gallery also includes an opposite street view, close breach view and night light variation.

| GEM-09 category | Weight | Published | Refined | Review evidence |
|---|---:|---:|---:|---|
| Architectural identity preservation | 1.0 | 2 | 2 | Windows and bays stay recognizable before terminal entry. The [rowhouse stump](dd06-gem09-evidence/rowhouse-refined-settled-detail.jpg) adds brick identity, while terminal trim remains schematic. |
| Progressive localized damage | 1.2 | 2 | 2 | The [masonry frontage](dd06-gem09-evidence/masonry-refined-50-breach.jpg) and [opposite side](dd06-gem09-evidence/masonry-refined-50-opposite.jpg) read as localized damage. The 25% view still leaves much of the outer wall recognizable. |
| Exposed interior credibility | 1.0 | 1 | 1 | The [night institutional breach](dd06-gem09-evidence/institutional-refined-25-night-breach.jpg) shows rougher reveals and dark backing. The interiors still read as shallow apertures or bright backing in several views. |
| Irregular fracture geometry | 1.2 | 2 | 2 | The [refined concrete pile](dd06-gem09-evidence/concrete-refined-settled-detail.jpg) adds angled pieces and bent rods. Large faces retain visible facets and template repetition. |
| Debris material diversity | 1.0 | 2 | 2 | [Timber and roofing](dd06-gem09-evidence/timber-refined-settled-detail.jpg), [steel and masonry](dd06-gem09-evidence/steel-refined-settled-detail.jpg) and brick read distinctly. Recognizable sash and panel fragments remain sparse. |
| Rubble volume credibility | 1.5 | 2 | 2 | Compare the [rowhouse](dd06-gem09-evidence/rowhouse-refined-settled-elevated.jpg) and [institutional parcel](dd06-gem09-evidence/institutional-refined-settled-elevated.jpg). The ledger reconciles and scale varies, while the rendered bed remains a packing approximation. |
| Fragment-size diversity | 1.0 | 2 | 2 | The [concrete toe](dd06-gem09-evidence/concrete-refined-settled-detail.jpg) combines coarse slabs, smaller chips and a granular skirt. Continuous gravel cover remains thinner than owner refs 06 and 11. |
| Pile silhouette and arrangement | 1.2 | 2 | 2 | Compare [published](dd06-gem09-evidence/rowhouse-published-settled-elevated.jpg) and [refined](dd06-gem09-evidence/rowhouse-refined-settled-elevated.jpg) rowhouse silhouettes. The pile is unequal and the remnant gives it a local high point. Some skirts retain rounded lobes. |
| Surface detail and weathering | 1.0 | 1 | 2 | [Day](dd06-gem09-evidence/concrete-refined-settled-detail.jpg) and [night](dd06-gem09-evidence/concrete-refined-settled-night-detail.jpg) show matte aggregate relief and differentiated crevice tone. Production storm lighting remains untested. |
| Persistent debris and surviving remnants | 1.0 | 1 | 2 | [Settled](dd06-gem09-evidence/rowhouse-refined-settled-ground.jpg) and [repaired](dd06-gem09-evidence/rowhouse-refined-repaired-ground.jpg). Stumps persist through settlement and the owner reset removes geometry. |
| Visual consistency during settlement | 1.0 | 1 | 2 | [Rowhouse at 1 s](dd06-gem09-evidence/rowhouse-refined-settlement-2.jpg) and [2.5 s](dd06-gem09-evidence/rowhouse-refined-settlement-5.jpg) show debris settling into existing material under dust. Visible aggregate rearrangement can still occur when the sampled static representation updates. |
| Performance-conscious representation | 1.2 | 1 | 2 | [Native benchmark](dd06-gem09-evidence/report.json). Bounded moving load, static LOD, culling and repair resource counts are verified. The rendered-loop peak and increased triangle counts remain measurable costs. |

Weighted score **1.61 → 1.92 out of 3.0**. Native fixture evidence is available. Interior credibility remains below 2 and the weighted mean remains below GEM-09's 2.2 threshold. Combined-game, full-corridor authored ruin quality and integrated performance remain open.

## Reproduce

Run in the isolated DD06 checkout at the capture source commit listed above. Node 24, Git, tar, a Chromium executable and Playwright Core 1.66.1 were used. Fetch the exact base object into that checkout if needed. The source can be tested with the base-relative script, which prints the disposable snapshot path to pass as `SNAPSHOT`.

```powershell
node qa/dd06-rubble-intake.mjs qa-output/dd06-gem09
$env:DD06_GEM09='1'
$env:DD06_NATIVE_GPU='1'
$env:CHROME_BIN='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$env:PLAYWRIGHT_CORE=(Resolve-Path 'qa-output/browser-deps/node_modules/playwright-core').Path
node qa/dd06-rubble-browser.mjs "SNAPSHOT" qa-output/gem09-native
node qa/dd06-rubble-gallery.mjs qa-output/gem09-native
$env:DD06_NATIVE_GPU='0'
$env:DD06_STRESS_ONLY='1'
node qa/dd06-rubble-browser.mjs "SNAPSHOT" qa-output/gem09-software
```

Install the browser dependency if needed with `npm install --prefix qa-output/browser-deps --no-audit --no-fund playwright-core@1.66.1`. The native runner asserts the RTX 3060 renderer string and the stress frame loop includes render submission and GL synchronization. The stress-only SwiftShader invocation keeps the earlier fixed update workload for CPU comparison.
