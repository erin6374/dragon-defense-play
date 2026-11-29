# Asset provenance and release clearance — v0.9.1
Report 2026-11-29 15:54 EST. Pinned integration 47f3e69c42f2c654313ad70e61d2b1cc42158b95. All 94 asset paths and Git blob IDs match the existing inventory at b17a1242d6669658cd178ad38f31933bfc900085; no added/missing/changed assets in assets/. Git object identity, not independent binary SHA256 verification. No gameplay or package test.
## Clearance queue
| Group | Files | Observed evidence / action |
|---|---:|---|
| Audio | 48 | sound-engine.js header names Kenney, public domain, Warfork; no exact per-file origin/rights in audited manifest. Find original recordings or generation evidence; verify licenses and redistribution. |
| Visual textures | 26 | No per-file license in inventory. Recover source/generator and rights before distribution. |
| GLB models | 12 | Placement manifest and supplied-photo approximation note; embedded signage/images and model rights need confirmation. |
| Original school FBX and play mesh | 2 | Owner-source/derived provenance; confirm authorized distribution and preserve original/derived hashes. |
| VFX flipbooks | 2 | Manifest documents CC0-1.0, publisher Unity Labs Paris / Thomas Iche and original/converted hashes. Confirm source and packaged bytes before final review; do not infer runtime use. |
| Metadata documents | 4 | Not individual media rights; retain manifest/source information. |
| **Total** | **94** | **88 media entries require explicit rights follow-up; two have documented CC0; four metadata.** |
Vendor Three.js MIT license file present outside this 94-file asset inventory; retain notices and audit all bundled dependencies separately. Existing source declarations are not independent legal clearance. European Dragon external asset remains independent; obtain original CC-BY source/license and attribution, verify actual rig and files before any game integration. Private visual-reference archive is not a public game-asset source.
## Release evidence
For each asset collect exact original identifier, creator, source URL or authorized internal path, date, license/version, attribution, permitted uses/redistribution, source hash, derivative hash, modifications, dependency or embedded-media rights, reviewer and approval. Use [asset-clearance-register.json](asset-clearance-register.json) as a per-file work queue; keep existing inventory unchanged. If rights cannot be established, exclude or replace affected media from public package with approved alternative. Do not delete owner originals or assume unknown equals infringing. No release approval. This is separate from specification publication criteria S08–S10.