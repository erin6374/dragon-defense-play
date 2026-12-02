# T02 Paulo flight and combat checkpoint

The branch starts from I06 gate 2 (`aff3bfa692ee924ad913caf1437954b28db63ed0`). The game uses the existing Paulo rig and asset provenance.

## Play

- **Defend Philadelphia** starts the regular campaign. Move with WASD or the arrow keys. Releasing lateral input brakes sooner, and changing direction reverses Paulo more quickly.
- **Shift** launches a brief burst in the held horizontal direction or Paulo's facing. On touch, tap **Burst**. Steer the other way to brake; climb and dive remain available. A meteor ram can end the burst early. Check the burst readout before trying again.
- Hold and release **E**, left mouse, or touch **Fire** once **Gale Ready — Release** appears. Aim along the incoming threat's path. Paulo can keep moving after releasing, but the gust keeps the original heading. Tap **Space**, left mouse, or touch **Fire** for a fireball. **F**, right mouse, or **Gas** uses the existing gas attack.
- For repeatable practice, choose **Director Sandbox (Infinite)**, then **Flight Practice**. This turns Paulo on and sends one harmless meteor toward him. Try bursting into the target, then spawn another, aim and use a gale to push it off course. A new target replaces the previous one. Practice contacts earn zero score and the targets expire before entering world-impact logic.

The burst lasts about a quarter second and recharges in 2.4 seconds. The gale takes 0.7 seconds to inhale and recharges in four seconds. You can miss either maneuver. Fast flight retains the existing meteor-ram rules, and a deflected campaign meteor can still hit the city. The burst's short range, charge timings, and narrower ordinary gale are provisional pending playtesting.

## Engineering scope

The dragon module handles lateral response and burst timing. The existing simulation owns movement, collisions and intercept accounting. The current camera update applies a bounded burst zoom and lead. The rig blends in burst and brake poses using its existing springs. Gale reuses the game's directional force, street reactions and pooled effects. Practice targets use the existing rock model and live motion with a separate, non-scoring sandbox contact.

## Reproduce browser evidence

Run the checkpoint and an I06 checkout on separate local ports. With Playwright installed, set `PLAYWRIGHT_MODULE` to its `index.mjs` and run `node qa/preview13-paulo-flight-browser.mjs http://127.0.0.1:3000/ http://127.0.0.1:3001/`. Set `CHROMIUM_EXECUTABLE` when using system Chromium. The test saves fixed-step response metrics and gameplay captures. Its SwiftShader timing samples describe the test machine's software renderer. Human play and target-hardware performance remain open.

## T02.2 gas wake

Fly low and build horizontal speed. When **GAS WAKE READY** appears, tap **F**, right-click, or tap **Gas**. Paulo lays a compact cloud behind his direction of travel. The wake descends faster and dissipates sooner than the ordinary plume. Its 2.5-second recharge rewards timing the pass. At slower speeds or higher altitude the same control still deploys the ordinary cloud. A confirmed responder stall uses the existing contact, score and recovery rules.

Burst now distinguishes braking, contact, coasting and map-edge recovery. Gale shows its active time, wing recovery and recharge. Both recoveries allow steering. The gas wake threshold and timing are provisional.

To reproduce the input-driven wake drill, use the same Playwright setup and run `node qa/preview13-paulo-wake-browser.mjs http://127.0.0.1:3000/`. The fixture positions two ordinary production responders. The player must fly and release gas with real inputs.

## T02.3 pavement movement

Hold **S** or touch **Down** until Paulo touches the street. Use **A/D**, arrow keys, or the touch arrows to walk, then build into a trot and run. Reverse direction to brake and rear up into a turn. Use **W**, **Up**, or **Burst** to take off. At the school, the existing roof perch is still reachable.

Pavement speed drives the four-leg stride. The rig solves joint angles for stance and swing targets after applying the body pose. Vehicle contact slows and displaces cars along the road, with a suspension rock as the impulse fades. A contact earns no points and costs no school health. This uses the existing flat street flight lane. Roofs and other terrain still use their existing rules.

Run `node qa/preview13-paulo-ground-browser.mjs http://127.0.0.1:3000/` with the Playwright setup above. Set `GROUND_CAPTURE_DIR` to save the landing, gait, contact, turn and takeoff frames. The browser fixture sets a starting altitude and stages a regular moving car. Steering, touchdown and contact use production inputs and simulation.
