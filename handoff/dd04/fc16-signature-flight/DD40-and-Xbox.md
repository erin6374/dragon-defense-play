# FC16 flight handoff to DD40 and the physical Xbox tester

## Unity implementation principles

- Keep left-stick travel and direction separate. Shape dead zones once, then use the shaped radius when the vertical component is at least 0.67. Interpolate between component and radius from 0.42 to 0.67. Preserve the sign. A 45° full throw must command full vertical thrust. A shallow tilt must still permit fine trim. The previous per-axis climb cap converted a full diagonal to roughly 71% input and suppressed lift from dive energy.
- Limit new thrust without clipping stored momentum. Gate explicit braking, landing and hover separately. Test neutral glide after acceleration, vertical-only steering and a deliberate reversal. Preserve the height-dependent dive and energy conversion on pullout. Never reset velocity on camera or animation changes.
- Sample both sticks and buttons before advancing fixed simulation. Preserve fire while the motion state changes. Keep aim independent of travel and neutral-arm a reconnected controller. Resolve each action across all held input sources.
- Keep one continuous wing phase. Use the current eased bank angle for head yaw and body pitch even on the first non-bank frame. Relax differential wing lift with a damped spring. Delay the bank response progressively from the root toward the tip of the tail. Blend attack over movement. Measure joint deltas immediately across transitions, not just the steady pose.
- Apply final approach only over a valid school-side support or ground. At 1.8 units of remaining clearance, ramp horizontal drag as clearance falls. Cap downward speed without commanding extra downward acceleration. Center City has an atmospheric limit and no roof perch.
- Use a vertical camera rig following position directly with filtered velocity lead. Keep the optical geometry fixed. Evaluate projected size with signed camera-space depth, not world height. Check the HUD and the flame plume in actual frames too. The protected Unity build has its own units and camera. Compare normalized response curves before translating constants.

## Manual physical Xbox acceptance

Use the patched browser game on Windows with a physical Xbox controller connected before launch. Use the ordinary game server, never the automated pad route. Record the build, OS, browser, wired or wireless connection, resolution, input remapping and a clip. Start Guardian Wave 17. Repeat the maneuvers on keyboard in a fresh run.

1. Leave both sticks centered on entry. Verify no drift or spontaneous fire. Ease the left stick slightly up and right. Verify a slow climb before full travel.
2. At the normal spawn altitude accelerate right for half a second, center for roughly half a second, then hold full down-right for 1.2 seconds. Move directly to full up-right for 0.6 seconds. Compare D, release, D+S, D+W. Both should recover decisively and retain forward motion. Repeat mirrored. Use telemetry for exact comparisons because thumb timing varies.
3. Hold RT through the sequence, aim opposite travel with the right stick and reverse the aim during the pullout. Verify fire persists, direction changes on the next input sample and the trigger releases cleanly. Repeat with mouse aim and Space. Try LT wind charge and release during a bank when available.
4. Reverse at speed. Check one banking motion, continuous wing strokes, steady head and following tail. Check 720p and the native display for unwanted camera proximity, HUD obstruction and obscured shots.
5. On Broad Street release movement over a school-side roof and then over pavement. Check slow descent, no snap down, no opposite-frontage perch, and immediate takeoff when commanded. In Center City repeat near the lower limit and verify no perch.
6. Pause, resume and disconnect with RT held. Verify neutral rearming and no stuck motion or fire. Report pass or fail per item with the first failing timestamp.

Owner acceptance of Unity Preview 08-R2 does not verify these FC16 browser changes. No Unity assets, settings or source were edited.
