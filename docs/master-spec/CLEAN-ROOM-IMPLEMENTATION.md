# Clean-room implementation contract — v0.6.0
Proposed independent reconstruction, not an approved replacement of existing gameplay. Exact appearance requires authorized source geometry, licensed original assets and accepted captures. Never mix constants from different source pins into a fictitious current version.

## Authority and input
Read MASTER-SPEC, requirements.json, AUDIT and historical crosswalk; use test-matrix for routing. Resolve conflicts by explicit owner decision or documented provisional choice, never silent reinterpretation. Preserve ordinary school 5–15% damage budget, first-contact ownership, continuous control and causal ignition pending approved exceptional rules. Keep independent repository/branch and no deployment.

## Engine-neutral interfaces (proposed)
Use meters, seconds, radians, normalized damage and explicit axis transform. Fixed simulation tick, versioned seeded random stream separate from cosmetics. Entity stable ID, type, transform, velocity, collider/layer, owner, lifecycle. Input commands tick/sequence/action/move/aim/press/release/pause/settings. Event envelope event_id, tick, type, source_id, target_id, owner_parcel_id, world_point, payload, causal_parent. One authoritative contact event; scoring, damage, audio and VFX consume it, not duplicate it. Canonical snapshot sorted by stable IDs; config revision, seed, tick, source/asset pins, state. Proposed order: input → transition/timers → spawn → movement → swept earliest contact → owned damage/fire/fragments → NPC movement → scoring/chapter outcome → presentation. Define tie policy and test order before implementing. Pause halts simulation timers and spawning; reset clears all causal state, pools and pending inputs. This is a proposed architecture, not a description of exact existing runtime order.

## Milestones
| Stage | Deliverables | Exit tests |
|---|---|---|
| M0 scaffold | Versioned decision/config/state/event/command schema, deterministic tick/replay and test runner | T12,T15; replay same seed/commands, pause/reset, schema negatives |
| M1 graybox | Flight, full corridor camera, real inputs, tutorial/skip, threat layers, first hit, HUD | T01,T02,T04,F01,F02,F03,F11; no stuck control/pop, actual input training to wave1 |
| M2 city damage | Exact parcel rings/holes, school envelope, local component graph, normalized damage, rubble/repair | T06,F04–F06,A01–A04,A09; actual 5/15% ±.002, exclusive neighbor unchanged, progressive and terminal failure |
| M3 living streets | Four lanes, routing, emergency roles, gas/wind, fire/suppression | T05,T07,F07–F10; seven simulation seconds, repeat cloud no indefinite reapply, blocked routes stop |
| M4 campaign | Fifteen waves, owner-approved escalation, four settlements, evacuation/orbital, scoring/powers/ends | T01,T16; both endings, defeat/replay, no double awards |
| M5 presentation | Licensed school and rowhouses, dragon visual child/fallback, effects, audio, UI | T03,T08,T09,A05–A11,V01–V10; actual captures, pose/geometry/rights and sound checks |
| M6 browser release | Versioned runnable preview and one-click Windows package, telemetry, rollback, Android touch | T10,T11,T13,T17,V12; exact SHA, native, unassisted human play, art, package |
| M7 Unity | Portable original source and material/rig import, equivalent C# rule fixtures, HDRP slice | T12,A12,V11; coordinate/scale/rig, parity, RTX3060 native benchmark; independent release |

Implement production-path fixtures, not alternate QA-only rules. Each milestone delivers SHA, changed paths, config and fixture version, evidence scope, outputs, limitations and next action. Reuse exact-source evidence only; separate pure, assisted, browser/software, native, human, art and package checks. Placeholder art explicitly labeled.

## Fixture exchange (proposed)
fixture_id, requirement_ids, config_revision, reference_source_pin, seed, initial_state, ordered commands/events and ticks, tick_limit, expected discrete values/counts, numeric tolerances, permitted QA interventions, environment, artifact types. Output canonical state and ordered causal log. Stable ID order, explicit float tolerances, no wall clock dependency. Generate golden outputs from production paths or approved analytic values, never guess unresolved behavior. Test duplicate IDs/events, missing ownership and mismatched evidence. Test matrix is routing, not test execution.

## Remaining blockers
Owner-approved tuning and exact controls, detailed fire lifecycle and collision call precedence, full model geometry/evidence, school interior source, binary and license verification, original rig/clips, settings/audio and accepted visual shots, executable production-path regression fixtures, actual independent reconstruction. Do not claim complete exact parity before these are addressed.