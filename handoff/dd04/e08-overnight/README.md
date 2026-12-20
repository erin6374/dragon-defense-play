# E08-OVERNIGHT-GAMEPLAY-01 • DD04 #7470560751

DD03 owns integration. Use a disposable worktree at af5e0cf264285c91e6c20443bf3ce32a4383037d. From the delivery commit copy the entire handoff/dd04 directory into that worktree for the reused tests. Do not cherry-pick old host overlays. From its root run

```bash
D=handoff/dd04/e08-overnight
python3 "$D/apply.py"
node --check src/game.js
bash "$D/run.sh"
node "$D/compare.mjs"
node "$D/replay.mjs" > replay.csv
```

Use Bash, Git, Python 3 and Node 24. Guard checks both sequential patches in scratch before applying. A second application refuses. If the base moved, reconcile changed files first. Intake only src/game.js (a2d1f9435076234585dd8d68628751236a5c5074), src/dragon/paulo-flight.js (d6ee8027080ef8d6c3782d403b0adb140bb389d6) and src/dragon/paulo-fire.js (6443bd4ee6c041bbb562ed96ffb04dac5766351e). No evacuation, input mapping, victory quota or release changes.

## Evidence and limits

M1 recovers existing attribution, surface settlement, ancestry and cleared-front changes on the already integrated FIFO, wingover and transaction code. baseline.txt records 19/30 before and contact.tap 30/30 after. The older tests now extract the moved ram boundary and use the actual Wave 17 boss contract. Wave 2 maximum empty interval across 27 prescribed-clearance replays fell from 22.75 to 5.60 seconds. This is scheduler evidence.

M2 final.tap records 34/34 Node tests, including extracted host blocks. Assisted Guardian time to 30 units/s fell from 283 to 250 ms and reversal from 36 through zero from 225 to 192 ms at 120 Hz. Half-second coast fell from 17.44 to 13.78 while stored-energy glide rose from 30.25 to 30.87. compare.log uses the identical baseline flight blob from the local scratch commit. Ordinary shots gain up to 16 units/s along flight while preserving range. Special profiles unchanged. Visible warships use swept ordinary shot entry after satellite priority. Objective prompts use outstanding counts and altitude. Required warships and player gates remain unchanged.

replay.csv covers three seeds 20261201/07/13, Easy/Normal/Hard and Waves 2/6/10/12/13/15. Each strategy receives one synthetic intercept per scheduled entry, spends available flight charge and samples forward fire. Mean earned charge was 96.50 hover, 116.69 novice inputs, 119.50 patrol with 2.75s pauses and 128.54 uninterrupted patrol. These are controlled incentives, not scores, integrity, real player skill, rescue outcomes or win rates. Wave 17 uses its own objective system and is excluded from scheduler comparisons.

Serve the patched root via python3 -m http.server 8000 --bind 127.0.0.1 and open /handoff/dd04/e08-overnight/flight.html for a keyboard flight range. With @napi-rs/canvas 0.1.100 available, node handoff/dd04/e08-overnight/render.mjs writes evidence.html and sheet.png to the working directory. Published evidence.html is the captured software sheet. The renderer drives the range script with synthetic keys and actual flight/fire modules using a marker and simplified scene. browser.py is an additional Python Playwright check, blocked here by the missing Chromium executable. Full Three.js campaign, native GPU, human feel, controller and end-to-end finale acceptance remain open. Run DD03 full integration checks before intake.
