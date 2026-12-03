# DD-10 Game-Side & Unity Portability Integration Contract (Preview 13 · Expansion III)

**Authoritative Source Branch:** `work/preview13-neighborhood-expansion-v3`  
**Preserved Rollback Candidate (Do Not Modify):**
- Expansion II Candidate: `work/preview13-neighborhood-expansion-v2` @ `daabb356b1aa7127aa46f1c81a2b2634d91b8590`
**Preserved Base Dependencies (Do Not Modify):**
- Environmental Realism Bank & Surface Realism: `work/preview13-environmental-realism` @ `2cc70c8f5c943207d6b5876c7c38bb94b0afbfea`
- Prior Expansion Pin: `work/preview13-viewer-neighborhood-expansion` @ `491d13baef1a8d68cc0e12c4fe7c06f767e24e15`

---

## 1. Authoritative Export Files

| Artifact | Purpose | Coordinate Space |
| --- | --- | --- |
| [broad-street/architecture-portability-manifest.json](https://github.com/erin6374/dragon-defense-play/blob/work/preview13-neighborhood-expansion-v3/broad-street/architecture-portability-manifest.json) | Single-source manifest (`schemaVersion: 3.0.0`) for Browser Game (`DD-10`) and Unity HDRP (`8,681` records, `317` individually reviewed Expansion III records, `foundationBaseY: -0.26`, sash/roof/masonry metadata) | Explicitly includes BOTH `viewerTransform` (`offsetApplied: false`), `gameTransform` (`offsetApplied: true`), and `unityTransform` |
| [broad-street/expanded-t044-manifest.json](https://github.com/erin6374/dragon-defense-play/blob/work/preview13-neighborhood-expansion-v3/broad-street/expanded-t044-manifest.json) | Lightweight `T04.4` placement list (`8,681` entries, `schemaVersion: 3.0.0`) | **ALREADY shifted** (`offsetApplied: true`, `+ [255.88, 0, 22.06]`) |
| [broad-street/expanded-neighborhood-data.json](https://github.com/erin6374/dragon-defense-play/blob/work/preview13-neighborhood-expansion-v3/broad-street/expanded-neighborhood-data.json) | Polygon outlines, `2,460` roads, `460` rails, `2,922` open spaces | **Viewer Space** (`offsetApplied: false`) |
| [docs/preview13/dd09-reconciliation-diff.json](https://github.com/erin6374/dragon-defense-play/blob/work/preview13-neighborhood-expansion-v3/docs/preview13/dd09-reconciliation-diff.json) | Machine-readable diff vs `491d13b` & `daabb356` + explicit `626` vs `616` vs `628` Zone A reconciliation | N/A |
| [docs/preview13/zone-a-evidence-catalog-v3.json](https://github.com/erin6374/dragon-defense-play/blob/work/preview13-neighborhood-expansion-v3/docs/preview13/zone-a-evidence-catalog-v3.json) | `317` individually reviewed Zone A & landmark refinements with honest non-inflated provenance tiers | N/A |

---

## 2. Avoiding Double Coordinate Translation

- The calibrated Viewer-to-game translation is `[+255.88, 0, +22.06]`.
- In `architecture-portability-manifest.json`, every record separates:
  - `viewerTransform: { coordinateSpace: "viewer", offsetApplied: false, x, y: 0, z }`
  - `gameTransform: { coordinateSpace: "game-offset-applied", offsetApplied: true, x, y: 0, z }`
- In `expanded-t044-manifest.json`, header fields explicitly declare `"coordinateSpace": "game-offset-applied"` and `"offsetApplied": true`.
- **Rule for DD-10:** Check `offsetApplied === true` before ever adding `[255.88, 0, 22.06]`. Use `viewerTransform` ONLY when building raw Viewer-space derivatives or applying the transform once inside a loader.

---

## 3. Damage Ownership, Water & Destruction Contracts

- **`damageOwnership.autoAssignDamageOwner: false`**: Added neighborhood Zone A/B/C footprints do **not** automatically claim `T01` destructible owner slots (`park13` or `24` legacy destructibles) or modify school structural limits.
- **Preserved Existing Viewer Structures**: All `40` rows in `mapped-data.json` and `83` records in `district.js` remain unmodified (`overlapsPreserved === 0`).
- **T04.3 / Water / Gameplay Isolation**: No changes were made to `src/game.js`, water suppression gating, crater shaders, or `T01` rubble systems.

---

## 4. Unity Migration Notes

- Units are **meters**, pivot is **`y = 0` ground centroid**, and buildings carry deterministic `geometryHash` (`fnv1a-...`), `dimensionsMeters`, `materials` hexes + `facadeCategory`, `lodMetadata`, `unityStaticFlags`, and `collisionProxy` (`obb-box` vs `convex-footprint-extrusion`).
- Right-handed Three.js Viewer `(X, Y, Z)` maps cleanly into left-handed Unity via Z-inversion on polygon extrusions (using the existing Unity importer convention rather than double-applying scale or rotation).
