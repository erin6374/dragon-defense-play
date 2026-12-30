# DD40 Director checkpoint — Guardian Preview 10
Date: 2026-12-30. Parent 47e7f598b4fc0859f122eee0c8f17e791ad45ba2 (Preview 09). R2 remains Owner-accepted; 09 remains an independent pending candidate. Do not promote 10 until 09 native results are reviewed and any regression addressed.

## Implementation
- New selectable First Contact course with four sequential representative Chapter I waves, progression, stage interludes, score, reserve, victory/defeat and reset through the pre-existing MissionCore. 33 encounters. The default 27-encounter demo stays separate. Switch only at briefing/terminal, not during play or practice. The new course uses independent data instances so switching/reset does not alter other course definitions.
- AuroraCharge is a purely fictional ability reward that changes spark cadence for a limited time; held input cannot continually reactivate it. Existing spark use during all supported flight states remains. Three completed abstract tasks recharge it. No additional mission tickets or score are created. HUD displays charge and remaining duration.
- DD04 documented diagonal pullout discrepancy and Owner's continuous movement/animation priorities informed AxisParity. Full digital diagonals and full shaped stick diagonals now issue matching axis intent; radial aim shaping, neutral gate and triggers remain. A normalized WingCycle preserves phase across clips of different durations; jaw ability animation is layered as before. Actual physical hardware feel remains a test gate.
- Existing browser sources paulo-animation-intent.js and paulo-pose-driver.js were imported byte for byte as reference code outside Assets; executable Node checks verify their original animation clock, pause, bank and reset behavior. FC14 mesh/pose data and FC12 fallback remain unmodified; there was no new validated compatible dragon mesh in the retrieved reference. Six generic authored asset files imported: concrete, metal, roof, dust/soft wisp, smoke/cloud and flash. Their Git blob IDs, SHA-256 and paths are included.
- Additional architectural albedos applied to existing non-geographic modular scenery; new particle alpha masks integrated through the existing URP particle shader; colored fictional fragments and graceful settled cleanup remain cosmetic. Updated night illumination. No real-world structure damage simulation, geographic mapping, native GPU evidence or production browser/Rapier writes.

## Wave migration ledger
| Scope | Preview 10 status |
|---|---|
| Waves 1–4 (First Contact) | Four playable representative sky-defense waves authored in isolated chapter mode; no native execution or browser feature parity evidence. |
| Waves 5–8 | Roadmap identity only. |
| Waves 9–12 | Roadmap identity only. |
| Waves 13–16 | Roadmap identity only. |
| Waves 17–22 | Roadmap identity only. |
No entries marked migrated. Full Chapter I parity requires browser feature review, mission pacing and acceptance; remaining 18 waves require actual implementation. Exact creative direction and balancing must be validated with the Director and Owner.

## Acceptance
Offline workflow test suite now includes all earlier fixtures plus three omission cases; native suite requires 42 EditMode and 8 PlayMode, including all 41 previous test cases byte for byte. Standalone smoke checks the new applied materials, masks and live course switch, returns to default demo, then executes existing smoke. New EditMode cases test course resolution/score, copy isolation, input parity, wing phase and charge handling. New PlayMode cases exercise actual course selection/admission/interception and Aurora flight/practice isolation. These native cases are authored, not executed in this environment. Evidence contains 62 passing offline workflow tests, existing contract checks, 29 Preview 10 independent data/source checks and six actually executed original browser animation reference tests. No new Windows executable or fresh native screenshot is claimed.

## Decisions and next gate
Preview 10 adds representative wave content rather than changing the default accepted-course contract. Timing, appearance and input mapping are candidates for Owner validation. Test 09 in its existing separate package, then run the 10 launcher after resolving any 09 regression. Test course progression through all four waves and physical Xbox diagonal pullout, hold/press ability behavior and performance. Continue asset/scene import and remaining chapter migration only with verified source and results.
