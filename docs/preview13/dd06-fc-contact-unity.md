# DD06 FC-G06 contact metadata — candidate
Assignment P13-FC-DESTRUCTION; claim #7540497774; authorization #7541963558.
Base R01 960cdc174240706ecc1fdfd111d788839c5f500b.
Source c2204df97be7040ac3a61404c9e3051632391ede, fixture 0e4d9ef7955951cc8409134b52f9aaab60f30bbf.
Changed src/simulation/meteor-collision.js (blob 8a007fe92cd0448613042aac56f990a9da6dc200), tests/dd06-fc-contact.mjs.
Contract: additive surface enum roof/facade/ground/breach; breach means existing expansion trace, not an inferred roof normal. Existing t, kind, building and point unchanged. Canonical owner remains building.id or school; ground has no building. No new damage authority.
Unity: metre units, Y up, game XZ, existing parcel pivots and offsets unchanged; C# enum and immutable contact record; preserve sweep ordering and school reservation. No new assets or licenses; existing repository terms apply. Dependencies viewer-parcels.js and existing expansion traceBreach. Deterministic fixtures use explicit coordinates, no RNG. Run node --test tests/dd06-fc-contact.mjs. Native and host event wiring pending; no claim of fragment delivery. DD03/DD12 consume surface metadata only after selective intake; DD04 retains health/shield, DD08 vehicle ownership.
Rollback: revert additive contact metadata and fixture commits on isolated branch. No staging change.
