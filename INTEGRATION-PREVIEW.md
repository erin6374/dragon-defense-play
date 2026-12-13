# Dragon Defense Preview 13 C02 staging

Runtime `5.5.0-integration.11` (RC174), build `preview13-c02-combined01-rc174`.
The third compatibility stage adds meteor barrages and helicopter rescue to the
legacy building damage, grounded movement, and water-spray changes. This revision
corrects the compact HUD, chapter playback, and military turret articulation.
The authenticated browser and Windows packages are for staging playtests.
The combined route adds the DD-10 architecture layer and DD-13 renderer preparation.
Antigravity visual corrections await a separate intake decision.

## Run a staging checkout on Windows

1. Install Python 3 if it is missing.
2. Extract the playable artifact once and double-click **PLAY-DRAGON-DEFENSE.cmd**
   at the extracted root. The launcher opens
   the combined campaign and Director Sandbox with Park-to-13th, expanded
   architecture, the 1,007 R02 replacements, showcase visuals and PERF01.
   Run the same command with `--r02-off` to inspect the original architectural
   groups. The `--preview13`, `--park13`, `--combined-c02`, and
   `--showcase-c02` options are available for compatibility checks.
3. Keep the launcher window open. It serves the game on a private loopback
   address and opens your default browser. Copy the printed URL if needed.

Benchmark video and launcher diagnostics are separate artifacts.

**Defend Philadelphia** starts the campaign. Move with WASD or the arrow keys.
Press **Shift** or tap **Burst** for a short dash and steer against it to brake.
Hold **E**, left mouse, or touch **Fire** until **Gale Ready — Release**,
then release to deflect a threat along your aim. Tap **Space**, left mouse,
or touch **Fire** for a fireball. Use **F**, right mouse, or **Gas** for gas.
Fly low and fast to lay a wake behind Paulo when **Gas Wake Ready** appears.
Hold **S** or touch **Down** to land. Move horizontally to walk, trot, or run.
Climb with **W** or touch **Up**, or use **Burst** to take off.

Watch the barrage warning for incoming giant meteors. Hits split cores into
shards and then faster fireballs. In Wave 3, protect the evacuation Chinooks
while the barrages are active. A hit can send a helicopter into a descent,
followed by a wreck and individual crew evacuation after ground contact.

**Director Sandbox** has two ways to try the new features. Use **Flight Practice**
for a harmless target, then **Sandbox Tools** to return to meteor tools.
Choose one of 24 expansion buildings, inspect it, and drop successive meteors to
see room exposure and persistent rubble. **Repair block** restores the sandbox
buildings. **Exit sandbox** starts a fresh defense session.

Legacy Broad Street buildings now apply progressive damage and keep their ruins
until repair or reset. The reference-driven rubble update covers three pilot
buildings. Water spray and visible subway waterfalls start off. Fire suppression
and street runoff still operate.

The start menu switches **Destruction kit** on or off and lets you opt into
**Cinematic atmosphere**. Changes reload the start menu. The opt-in grade
affects street gameplay. The building inspector uses its existing camera and
lighting. Main C02 URL parameters are `?c02=1`, `&t01=0`, and
`&visualWorld=1`. The latter two are optional.

## Evaluate an extracted build

From the game, open **Developer Lab** to run New Features, Full Benchmark,
or one scenario in a separate tab. Each run downloads a local ZIP with
the rendered captures, scenario results, package provenance and timings.

Run the packaged launcher with `--no-browser` and use the printed URL in
the checkout's benchmark command. Set `PLAYWRIGHT_MODULE` to Playwright
Core's `index.mjs` and use the SHA recorded in the package report.

```sh
node qa/dd03-evaluation-browser.mjs --url "$DD_EVALUATION_URL" \
  --source "$DD_EVALUATION_SHA" --mode full --output qa-output/evaluation
python qa/dd03-visual-benchmarks.py qa-output/evaluation
```

`--mode new` runs scenarios marked new in the feature registry.
`--mode individual --feature destruction` runs one scenario. The visual
report uses Pillow to check the collapse capture and can compare matching
scenes with `--baseline <previous-run-directory>`. Open the generated
`index.html` to inspect captures and differences. The evidence ZIP contains
the browser report, captures and available package telemetry. The seeded
browser bench uses SwiftShader and explicit fixed simulation steps. The
ordinary-input and native performance suites have separate acceptance.

For the prior playable checkpoint, use the C01 source at
`7c742f75d38bd4e02a4f4f5c021d7d877302f637` or its separate Windows package.
`build-info.json` records the exact C02 intake commits. Issue #8 holds the
Director's intake decisions and the private delivery record.

## FC private evaluation
Includes accepted CAM-01, vehicle/audio recovery, Paulo presentation, contact surface metadata and optional PERF06 diagnostics. DD07 helper source is available to the canonical gameplay owner; regional scheduling, health regeneration, shield and other FC-G01–G11 work are not yet complete. R02 launcher and explicit rollback remain unchanged. The exact package SHA identifies the evaluation.

### FC Evaluation 03 candidate
Selective GP01 aftermath, wide geographic estimate radar, bounded earned shield, structural contact crumble and cinematic impact effects. PERF07 adapters are supplied but not connected to new traffic/parking render producers. Pending exact CI and native acceptance. Legacy ordered lifecycle investigation remains separate; no release certification.
