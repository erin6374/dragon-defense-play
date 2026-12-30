# DD40 Director checkpoint — Guardian Preview 09
Date: 2026-12-30. Isolated continuation of accepted R2, commit 180ec223e729534bfa4a3205e0f781e8df1fb1f6. R2 is protected as the accepted fallback. Owner reports all nine gameplay checks passed. Its native READ-RESULT reports completed preparation, packages, build, EditMode, PlayMode and standalone smoke. Acceptance does not transfer to 09.

## Scope
FlightCore and CameraCore reduce neutral deceleration and adjust framing lead/easing; explicit braking, flight limits and established input code are retained. FlightAttitude adds bounded visual pitch/bank. SparkCadenceCore is independent of the motion state. CrystalChallenge is a deterministic abstract shell-pulse mechanic; first encounter in each stage remains single-pulse. Existing MissionCore remains byte-unchanged and resolves each ticket once; shell fragments are never admitted as encounters or counted as extra hits. WardDisplayCore follows the existing reserve without changing the ledger. Existing decorative PhysX interface, lifetime limits and cleanup remain separate from gameplay. Varied visual pieces and lantern glow are cosmetic.

Imported assets: four original repository JPEG albedos, exact byte hashes and Git object IDs in Evidence/preview09-texture-provenance.json. Existing fictional city geometry, FC14 Paulo mesh and pose assets remain unchanged. Broad Street and Center City geographic geometry are not imported in this sprint. Scene rendering changes are not yet visually accepted. No production browser code or Rapier implementation changed.

CampaignRoadmap is a versioned 22-slot migration index; CampaignCatalog validates and defensively copies records. The 3-stage guardian demo remains representative only. No Wave 1–22 migration claim.

## Regression and acceptance
Original 27 EditMode and five PlayMode tests are preserved byte-for-byte; eight new EditMode and one new PlayMode tests are authored, making 41 required. Native standalone smoke additionally verifies three applied scenery albedos, crystal texture, 22 campaign slots and reset state. The existing package pins and one-click workflow are retained. See executed offline evidence files; those tests are Python/static/data/fixture checks, not native C# execution. No new executable or native screenshot generated in this environment. The existing Owner Windows installation is the next execution gate; no repeated install investigation needed.

## Owner acceptance additions
Check momentum after releasing the stick, intentional braking, wide camera during boost/dive, spark while moving and during animation transitions (keyboard/mouse and physical Xbox), clarity of the three shell colors/remaining markers, reserve lantern response, cosmetic fragment cleanup, texture alignment and performance. Complete the full R2 playtest again in the isolated 09 build.

## Decisions and remaining work
Tuning is deliberately conservative because R2 is accepted. Material maps reuse original albedos with procedural normals; their match and actual light response require visual evaluation. No physical performance or real-world damage claims. Upcoming: native acceptance first, then refine actual rendered quality and progressive campaign synchronization.
