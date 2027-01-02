# Owner / Antigravity · physical Xbox gate

Pending on an authorized Windows host with a real Xbox controller and Chromium. Record game version, browser, controller, display size, seed, date and video. Repeat on keyboard, then on Xbox from the same clean start. Save failures and mark unsupported merged scenes pending. Use the production game for native input. run.py supplies synthetic inputs and must not be used for hardware acceptance.

The optional local observer runs with Python 3 and the baseline harness. On Windows run the following from the handoff folder.

```powershell
py -3 live.py "H:\path\to\patched-game"
```

It serves the supplied game on loopback in a browser and adds an observer only for this session. Press F8 to start and F8 again to save a local JSON download. Samples are bounded at 12,000 rows at up to about 20 Hz. Only active, focused play records raw axes and RT. No device ID, typed text or remote upload. Stop the server with Ctrl+C. The observer export and pause path were stub tested and the loopback injection was verified. Manual input has no automatic hardware identity claim.

| Scene | Keyboard and mouse | Physical Xbox | Pass condition |
|---|---|---|---|
| Vertical climb | W, add D, change to A with W held | LS up, diagonal right then diagonal left | No lift reset across bank. Check fine trim and idle drift. |
| Twelve satellites | Circle aim while holding Space | Sweep RS independently of LS, hold RT | Direction changes on committed flicks. Fine corrections stay stable. Check actual shield windows. |
| Defender | Chase, reverse, Shift away, aim backward | LS chase and reverse, RB, RS back | Evasion works under sustained fire. No forced target changes. |
| Mega | Hold Space during ascent, bank, coast, dive and burst | Hold RT throughout, vary pressure, move both sticks | Breath tracks mouth. No intermittent cut before expiry. Release stops new shots. |
| Colossus | Aim high then S+D, Shift late, W+D | RS up then down, dive diagonally, RB then climb | Tuck persists during dive burst. Pull out early enough. Verify persistent target on merged build. |
| Low skyline | Dive near floor and reverse on W | LS dive then up with RT held | No street landing, camera zoom, building snap or persistent occlusion. |
| Storm | Switch near/far threats after deliberately missing one | RS alternates sides while LS repositions | Assess prioritization, time to recover and supply visibility with 4, 6, 8, 12 threats. |

Also pause with RT held, disconnect and reconnect, release both sticks and triggers, then re-engage. Confirm no ghost fire or stuck aim. Check cinematic skip, defeat and retry. Report actual manual observations separately from the simulated traces. Return the JSON and aligned clip to DD-00 with any problem timestamps.
