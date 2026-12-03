# Neighborhood Expansion III — Continuous Remote Progress Record

**Repository:** `erin6374/dragon-defense-play`  
**Active Branch:** `work/preview13-neighborhood-expansion-v3`  
**Preserved Rollback Candidate (Untouched):** `work/preview13-neighborhood-expansion-v2` @ `daabb356b1aa7127aa46f1c81a2b2634d91b8590`  
**Preserved Base Branches (Untouched):** `staging/preview13-c02` (`59e63f4560820f3b7c0a1f3cf3309727bb885b2c`), `work/preview13-viewer-neighborhood-expansion` (`491d13baef1a8d68cc0e12c4fe7c06f767e24e15`), `work/preview13-environmental-realism` (`2cc70c8f5c943207d6b5876c7c38bb94b0afbfea`), `work/preview13-visual-world` (`02ee016a5689dcb86931603996f62aa6b9d2402c`).

---

## Milestone Progress

- **Milestone 1 (Branch Setup, 626 vs 616 Reconciliation, Geometry Audit & BEFORE Baseline):**
  - Branched cleanly from `daabb356b1aa7127aa46f1c81a2b2634d91b8590` into `work/preview13-neighborhood-expansion-v3`.
  - Built `broad-street/viewer-cdp-probe.mjs` and captured **18 matched BEFORE views** (`docs/preview13/evidence-v3/before/`) on headless Chrome/Edge ANGLE D3D11 (`1280x720`), confirming the lazy CanvasTexture cold upload stall (`117.3 ms` on `street-west-broad`, `36.6 ms` on `street-uptown-theater`, textures jumping `18 -> 24 -> 43 -> 45 -> 52 -> 57`).
  - Reconciled the **626 vs 616** Zone A discrepancy in `docs/preview13/zone-a-reconciliation-v3.json`: `628` total Zone A records = `616` templated/corridor buildings + `10` Zone A monument churches (excluded from `populateBuildingTemplates` by `isMonumentLandmark` between `4b7805a4` and `daabb356`) + `2` Zone A accessory structures (`li-1004896`, `li-1008734`).
  - Audited visual/geometric defects across landmarks, Zone A facades, sidewalks, Reading viaduct, terrain elevation (`-0.24 m`), and West Broad prop clearance.
- **Milestone 2 (Pending):** Detailed Landmark Architectural Reconstruction (Uptown Theater, North Broad Station + Reading Viaduct, Philadelphia Military Academy + open wrought-iron fence, 70+ churches, schools, Temple campus).
- **Milestone 3 (Pending):** Evidence-backed refinement of `>= 200` Zone A buildings, realistic masonry/glazing/color variation, accurate rear/side elevations, roofs, porches & storefronts.
- **Milestone 4 (Pending):** Ground-level street realism, sidewalk corner continuity, terrain continuity & overlap/float fixes.
- **Milestone 5 (Pending):** South-district CanvasTexture atlas/pre-upload optimization & DD-09/DD-10/DD-13 portability export.
- **Milestone 6 (Pending):** Matched Before/After comparison sheets, full test suite, and final remote verification.
