# Preview 12 — shared asset and event interface (proposal 0.1.0)

Report session: 2026-11-30 02:27 EST (session start, not build time). Master spec v0.9.1; target Preview 12; frozen actual build 5.5.0-integration.11 at `a892112322c3fb6821a1dac227114fd9bc056f69`. Documentation-only. Authority: [director registry / joint review #8](https://github.com/erin6374/dragon-defense-play/issues/8). This supplements [architecture](ARCHITECTURE-STANDARD.md), [physics](PHYSICS-CONTRACTS.md), [gameplay](GAMEPLAY-CONTRACTS.md) and [fire](FIRE-LIFECYCLE.md); it does not change product decisions or certify a release.

## 1. Minimal asset interchange

Adopt the verified baseline identity and coordinate conventions for new work. For the versioned proposal use the existing [architecture fixture A01](https://github.com/erin6374/dragon-defense-play/blob/230506e405d808196ede9373ebafcf1d6d68b559/docs/preview12/architecture-fixtures.json) as the single mapping source, not a copied inventory.

- Building record: `schemaVersion, buildingId, sourceRef, geometryRevision, role, footprint, heightM, frame, proxyStatus, components`. sourceRef identifies repository/commit/path plus source record ID; footprint is a multipolygon of outer ring and holes, finite x/z metres. Explicit frame is viewer or game; transform viewer to game exactly once (+255.88, 0, +22.06), Y up, X south. Runtime world contacts always game-frame. Never mutate surveyed source to fit an exaggerated rendering.
- Preserve primary IDs, including **photo-2209**, expansion park13-BIN, and frozen district-0..82 mapping from A01. No IDs from name/address, array order in a new revision, mesh UUID, or geometry hash. Aliases require explicit collision-free migration. School source ID 1003073 is metadata; use an explicit separate school runtime adapter (baseline neighborhood.js uses name tech-freire-school). Do not create a second damageable school parcel. Counts: 40 primary including school + 83 district + 165 expansion = 288 metadata; original 122 non-school campaign targets, expansion opt-in; held Clarion 1048635 stays held.
- Component record (proposed): `componentId, buildingId, parentComponentId, role, supportComponentIds, attachmentComponentIds, collisionProxyId, materialId, destructionGroupId, geometryRevision, evidenceStatus`. IDs stable across LOD, batching and proxy replacement; component IDs unique within building, globally addressed by (buildingId, componentId). Parent is hierarchy, NOT structural support. Relationships refer to same building, no dangling/self/cyclic dependencies. Use explicit empty arrays; unknown/unreviewed role is not load-bearing by default. Collision proxy must be finite, nonempty, correctly transformed and mapped to owner. Geometry-only records can remain parcel-level with no invented components.
- Compatibility bridge: baseline building-components.js accepts local `id,type,supportedBy,attachedTo,health` (0..100); map componentId→id, reviewed role→type, supportComponentIds→supportedBy, attachmentComponentIds→attachedTo. Use its existing type enum (foundation,column,beam,slab,loadBearingWall,facade,window,door,roof,trim); unsupported roles need an explicit reviewed mapping, not silent fallback. Damage fraction 0..1 at interchange boundary, convert to percentage health only in adapter. Parent/attachment/support separate. Runtime component graph integration not established by existence of helper. No requirement to migrate existing models in one batch.

## 2. Minimal causal events (proposed, not existing bus)

Physics owns accepted contact, state and event emission; gameplay submits intent, effects consume facts. Use existing calls with adapters instead of building another event bus in each branch. Single authoritative mutation and one event per committed transition. Envelope (plain JSON, no renderer objects):

```json
{
  "schemaVersion": "0.1.0",
  "eventId": "run1:12:0",
  "runId": "run1",
  "tick": 12,
  "type": "impactResolved",
  "causeEventId": null,
  "sourceType": "meteor",
  "sourceId": "meteor-1",
  "buildingId": "park13-1012856",
  "componentId": null,
  "worldPoint": {"x": -370, "y": 7, "z": -158},
  "damageBefore": 0,
  "damageAfter": 0.05
}
```

Illustrative values, not observed impact. eventId unique in run; tick nonnegative integer, deterministic sequence within tick; causeEventId references prior event in same run (null for root). World point finite in game metres; null only for transitions without spatial contact (repair/reset). Building ID required for structure events; component ID null for parcel-level events, required for component events. No event with unknown target. For global reset, buildingId and componentId null; consumers invalidate prior run state. A reset begins a new run ID and clears dedup/queued old-run work. Damage before/after normalized finite 0..1, required for impact and repair; nondecreasing for damage, nonincreasing for repair, omitted for nondamage events. Component damage values, if needed, are separate from building damage. No effect may recompute damage from visual radius.

| Event | Producer / semantics | Consumer |
|---|---|---|
| impactResolved | Physics, actual accepted contact and original owner; publish only after commit; carry before/after damage | Effects, HUD/QA, gameplay |
| componentDestroyed / componentDetached | Physics, mapped local ID; causeEventId and reason (direct/support/attachment); detach once | Effects/rubble |
| buildingCollapsed | Physics, terminal state transition under existing approved threshold; once until repair | Effects, gameplay |
| fireIgnited / fireExtinguished | Simulation fire owner, stable fireId and causal impact/propagation/suppression event as applicable; no scripted ignition approval implied | Effects, score/HUD |
| buildingRepaired / runReset | Simulation authority, clear damage masks, rubble, fires, delayed events and collision state scoped to owner/run | All consumers |

Existing baseline adapters: viewer-city-models.js impactBuilding(id,point,radius,strength,ownsSweep) retains owner, rejects out-of-owner contact; park13-expansion.js strikeTarget(id,strength,point) has distinct local conversion/budget; building-components.js emits local componentDestroyed/componentDetached without envelope. Adapt at producer, do not rename these functions or assume one path covers all targets. Preserve actual first hit in 3D; background effects cannot reassign target or create extra damage. Ordinary school 5–15% reference remains; exceptional collateral, fire rates and electric incapacitation remain owner-open in decision register. No new numerical balancing or damage threshold specified here.

## 3. Ownership / focused acceptance

- Architecture: supply A01 IDs/coordinates, stable geometry revisions, reviewed component mapping and collision evidence; no invented load-bearing roles. Physics: review role/support/attachment and validate graph, owner-specific impact, proxy swap and repair. Effects: consume deduplicated causal facts only; no independent structural damage, score, or unsolicited fire. Gameplay: owns input intent, uses committed damage/fire facts for HUD/scoring once, keeps opt-in expansion out of original denominator. Director integrates reviewed commits only. Shared standards owns docs only.
- Physics acceptance: use A01 residential park13-1012856 and campus park13-1003184, plus school separately; test exactly-one transform, unknown/duplicate ID rejection, missing/cyclic support rejection, finite positive collision geometry, multi-support/attachment cascade, owner-only localized hit and adjacent unaffected, duplicate event idempotence, proxy swap retains identity and state, repair/reset clears queues. Test two screen-aligned targets at different depth; first world contact wins. Repeat seeded run and compare ordered causal trace. Do not require all release QA for this documentation change.
- Existing helper limitations verified below: support cycle is accepted and negative impact increases health. Physics must guard graph validity and finite nonnegative damage before using the adapter; helper alone is not sufficient. No runtime changes here. Preserve approved gameplay and architecture branches.
- Joint approval required in #8 before incompatible edits; architecture A01 endorses identity/transform but component semantics pending. Physics/effects/gameplay acknowledgement outstanding. Wire only after agreement on event producer and reset lifecycle; no global bus required.

## 4. Exact-source focused checks and handoff

Starting docs HEAD def6dfa432c655b7270d5c0916b2213a01b0721f, refreshed live. Docs branch diverged from frozen game baseline (14 ahead / 1338 behind at observation), so only this documentation addition; no gameplay merge/rebase. Read START-HERE, MASTER-SPEC, architecture/physics/gameplay/fire contracts, publication/status, baseline integration and Antigravity handoffs, issues #5 and #8, A01 and gameplay handoff. Live observations: architecture 230506e405d808196ede9373ebafcf1d6d68b559; gameplay b745dc74a61a467c778d998b52fb53b814e70368; physics and effects each frozen baseline. These are observations, not approvals.

Executed independent V8 checks on exact fetched A01 fixture blob a5d2193ef8e70ab886a4e962597a5fa28619abc7: 4/4 pass (83 unique mapped indices; arithmetic counts + photo exception; school coordinate translation; two distinct finite positive-height fixture bounds). Executed exact frozen building-components.js blob ac00f8aa20c904164c2e4ed62ac71cc4629d7b6f with ES export keywords removed to run in V8: 5/5 pass (valid graph; one remaining support preserves slab; final support causes slab and attached trim detach; duplicate impact inert; missing ref rejected). Two negative probes expose limitations: cyclic support accepted; -10 impact raises 100 health to 110. Synthetic graph, not actual building simulation. No new executable adapter or schema validator, no native Node aggregate CLI, browser, physics runtime, effects, or release QA run. Starting HEAD PR-triggered workflow query returned zero runs; no CI pass claimed. Existing master spec publication 7/10 remains unchanged.

Next: physics reviews the specific field mappings and guards in #8, then runs A01 contact/support/proxy/repair tests; effects and gameplay acknowledge envelope and reset behavior. Director resolves discrepancies, selects exact SHAs, and approves integration; do not merge this stale docs branch wholesale into game. Reference this file by immutable commit. No deployment or version bump.


## 5. S02 — joint review and frozen gate reconciliation

Report observation 2026-11-30 02:53 EST (not build time). Contract remains proposal 0.1.0; master spec v0.9.1; no field or event name changed. Live docs parent 1c8ea64eb5a7bc22d75191bddb1d9553d9c9c755. Integration/preview-12 still frozen at a892112322c3fb6821a1dac227114fd9bc056f69.

- Physics P01 [handoff](https://github.com/erin6374/dragon-defense-play/blob/3ce044bf13ba96935d483b8c1eab8f5b410bb022/handoff/preview12-physics-p01.md) endorses IDs, transform, component bridge, single damage producer; corrects the two S01 helper defects. P01 reports 25/25 V8 helper/source fixtures; not production collision, rendering, repair/reset or native CLI. The P01 helper rejects health <=0 or >100 and nonfinite/nonpositive impact, snapshots topology; these are implementation observations, not an interchange schema revision. S01 limitations above apply to frozen baseline, not P01.
- Effects E01 [handoff](https://github.com/erin6374/dragon-defense-play/blob/b0c9c1fd14b0be9af139f6429685b256ca342aed/handoff/preview12-effects-e01.md) acknowledges causal dedup, committed contact and run reset; renderer-only dust cap, no event wiring. Architecture A02 [handoff](https://github.com/erin6374/dragon-defense-play/blob/aa1d4e0f9285b41fbacffb234d41110b93449104/docs/preview12/architecture-a02-handoff.md) changes derived detail geometry only; no schema/IDs changed; final architecture acknowledgement of P01 component bridge still pending. Gameplay b745dc74a61a467c778d998b52fb53b814e70368 input-only handoff has no shared event acknowledgement. Do not equate producer tests with acceptance.
- Clarification requested before wiring: define whether runReset carries closing or opening run ID, how late old-run events are discarded, and how repair scopes dedup and outstanding events without allowing duplicate impacts. Suggested for review only: runReset opens a fresh runId, carries previousRunId, is idempotent for the same reset ID; consumer rejects stale run IDs and clears old-run effects/queues. Building repair keeps the current run and already-consumed event IDs, cancels pending work for that owner; a new legitimate hit needs a fresh eventId. Physics/gameplay/effects must explicitly concur; no implementation or new requirement implied.
- Director I01 gate issue resolved in prose: historical 4dec1f0 source threshold 322560; exact frozen gate 326880 and rearTies=5. Existing snapshot correct. No production gate or threshold edit. Preview 12 packaging policy remains director-owned pending settled candidate.

Independent focused checks executed in V8 (exact fetched source with export keyword removed, synthetic fixtures, not Node wrapper). Gate comparisons 8/8: historical accepts 322560/rejects 326880; frozen accepts snapshot/rejects old count/missing ties/wrong ties/wrong SHA; source-only does not certify release. P01 helper 4/4: support cycle rejected; mixed dependency cycle rejected; negative, zero, NaN and both infinite damage values inert; valid 20-point hit retains health 80. Total 12/12. Exact blobs: historical gate 63ca1b64a7d0b15f43cc8509aa9c6e331df337a6; frozen gate cffcce25224332ff30580840ad98c5ad4ba07b96; P01 helper 4ff859780c946972367e7a3d5c62327a80908bc4; snapshot c78c0430953a6bdb461ff2d0cbfa13d89b19e5ac. No native Node aggregate, browser/GPU, actual runtime, package, or full release QA. No new CI pass or publication approval. No changes outside docs/master-spec.

Next: architecture confirms the P01 field bridge; physics/gameplay/effects agree on reset/repair delivery and real owner-contact/proxy-swap fixtures; director reviews independent candidate deltas and explicitly authorizes event wiring. Stop standards work on dependent implementation until responses arrive; no redundant helper or bus implementation.
