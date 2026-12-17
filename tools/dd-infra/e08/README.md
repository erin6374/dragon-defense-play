# Evaluation08 independent browser evidence

DD-INFRA runs this operator tool against a clean, pinned checkout and a game ZIP produced by the game's existing packager. The tool verifies the ZIP inventory and build label, serves the extracted bytes on loopback, and verifies the served manifest in Chromium. The browser plays through the same campaign controls as a player. The QA bridge reads state, and the runner seeds the existing browser and Guardian randomness without advancing game time or invoking any game actions through QA. A real-time seed is repeatable input, with timing and encounter ordering still sensitive to the renderer and machine load.

## Run and review

Requirements are Python 3.11+, Node, Playwright Core and Chromium. For recording, install Playwright's recorder with `npx playwright-core install ffmpeg` and have system FFmpeg and FFprobe available for validation. Use `--playwright /path/to/playwright-core/index.mjs` and `--chromium /path/to/chromium` when needed. Run matched performance cases sequentially on the same machine and verify the recorded renderer string. Run the pinned checkout's packager with `python3 -B tools/package-integration-preview.py --output "$zip_dir" --extract "$extracted_dir"` to keep it clean for the browser preflight.

```bash
tool=tools/dd-infra/e08.py
python3 -B "$tool" package --checkout "$source_checkout" --source "$source_sha" --package "$game_zip"

python3 -B "$tool" run --checkout "$source_checkout" --source "$source_sha" \
  --package "$game_zip" --strategy mobile --difficulty easy --start-wave 1 --out e08-campaign

python3 -B "$tool" review --source "$source_sha" --package "$game_zip" e08-campaign/report.json

python3 -B "$tool" compare --kind strategy e08-stationary/report.json e08-mobile/report.json
python3 -B "$tool" compare --kind recording e08-stationary/report.json e08-stationary-video/report.json

python3 -B "$tool" bundle --out e08-evidence.zip e08-campaign e08-stationary-video
python3 -B "$tool" summarize --pin "$source_sha" "$game_zip" e08-campaign e08-stationary-video
```

For comparisons, run the same command twice with the same seed, graphics, sample interval, wall-clock limit, viewport, difficulty and browser. Change only `--strategy stationary` to `--strategy mobile` for a strategy comparison, or add `--record` to the second case for a recording comparison. Use `--strategy inactive` as a control. `--start-wave 17` uses the ordinary menu and can reproduce finale startup independently. A campaign acceptance run starts at Wave 1 and observes all transitions in one browser context. Repeat separately for `easy`, `normal` and `hard` when comparing difficulty coverage.

Exit 0 from `run` or `review` means the independent campaign gate accepted the evidence. Exit 1 preserves partial, failed or focused results for review. Exit 2 reports invalid arguments, provenance, input or tooling. The browser report includes movement, altitude, health, combat counters, measured browser frames, draw calls, process CPU, heap when exposed, and resource counts. Comparison JSON uses the shared wall-clock sample window and includes game seconds, which can diverge in a software-rendered run. North, central and south occupancy use world X boundaries of -35 and +35. The video bundle contains independent run clips with chapter time windows, byte hashes and first-frame decode results. Clip offsets estimate alignment to the browser page clock and are suitable for navigation.

## Acceptance and handoff

The campaign gate checks the Director's published encounter schedule, all 17 active wave transitions, four rescue fleet counts, the finale opening boss and pickup storm, stable orbital targets, player-attributed retirement and the ordinary victory panel. Caught startup failures, nested QA errors, incomplete initialization, test meteors, legacy diagnostic reports, incomplete chapters and unverified origin hold acceptance. A selected Wave 17 start tests startup only.

For Antigravity, the observer reads the versioned game payload on `?qa=1`. W9–12 require `evacuationStats().fleet.aircraft` rows keyed by the same `id` and `flight.aircraftId`, with phase, visibility, outcome and outside-view retirement. The reviewed input has only destruction flags for orbital actors. The gate requires stable target IDs and explicit player attribution. The adapter accepts `retirementSource: "player"` on the live satellite, booster and gunship records. Until the runtime supplies an authoritative field or equivalent event, retirement remains unverified. Short software-rendered cases establish focused regressions and tool operation. Native performance certification and natural victory require their own evidence.

The runner is an explicit local command. It uses the existing dry-run boundary for worker dispatch and changes only files in its output directory. It has no CI, scheduling or publication hooks.

The [cloud run summary](evidence/run-summary.json), [strategy comparison](evidence/stationary-vs-mobile.json),
[recording comparison](evidence/recording-off-vs-on.json) and [evidence index](evidence/evidence-index.json)
record the focused Evaluation08 tests. The matched Wave 1 cases observed about half a second of
game time across roughly 49 wall-clock seconds under Chromium SwiftShader.

## Extended candidate audit

`review` now requires advancing game time, sampled recovery at wave boundaries,
actual boarding before rescue retirement, and destruction credited to the player
after the same target was seen alive. The `de9f1626` contract uses police drones
in Waves 6–12, military drones in Waves 13–17, and dreadnoughts in the finale.
The browser observer records drone variants, military positions, wingover and
anti-stationary state, and fragment ancestry/vertical velocity when observable.

```bash
python3 -B "$tool" package --diagnose --checkout "$source_checkout" --source "$source_sha" --package "$owner_zip"
python3 -B "$tool" finale-probe --checkout "$source_checkout" --source "$source_sha"
python3 -B "$tool" media "$clip" --report "$producer_report" --source "$source_sha" --fps 30 --require-audio
python3 -B "$tool" dd06-intake --checkout "$source_checkout" --source "$source_sha" \
  --specialist "$dd06_checkout" --specialist-source "$dd06_sha" --patch-base "$dd06_patch_base"
```

`package --diagnose` reports line-ending-only differences and retains a failing
byte match. `media` fully decodes the file, checks audio and chapter windows,
and measures presentation gaps. Estimated frame slots come from video timestamps.
Native dropped-frame counters require capture telemetry. A playable WebM without
a duration header can be timed from frames and is flagged separately.

`finale-probe` evaluates the pinned candidate's actual victory function with
controlled inputs. `dd06-intake` compares runtime blob IDs, runs
`git apply --check`, and measures the isolated owner matrix, staged collapse,
repair and pool limits. Both probes use controlled inputs and leave the
candidate checkout read-only. The opposite-frontage matrix records eligibility
and controlled roof contacts, with host admission still tracked separately.

The `de9f1626` audit includes the
[prioritized ledger](evidence/de9f1626/defect-ledger.json),
[browser summaries](evidence/de9f1626/browser-summary.json),
[matched recording comparison](evidence/de9f1626/wave12-matched-recording.json)
and [DD06 owner matrix](evidence/de9f1626/dd06-intake.json). The
[browser evidence index](evidence/de9f1626/browser-evidence-index.json)
maps raw reports and the Wave 12 clip to their hashes.
