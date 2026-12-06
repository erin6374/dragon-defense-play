# C02 showcase candidate — owner-local verification

Source: staging/preview13-c02, checkout exact SHA supplied by DD-03.
No production promotion. Do not publish a ZIP or Pages site from the public game repository.
Use a clean detached checkout with Git LFS objects present. Preserve all previous packages.
Windows: run PLAY-C02-SHOWCASE.cmd. Equivalent Python: python tools/launch-integration-preview.py --showcase-c02 --port 8765.
URL: http://127.0.0.1:8765/?c02=1&archExp=1&perf01=1&showcase=1
Rollback controls: authoredA01=0, disasterRealism=0, exp3Atmos=0, urbanLifeRealism=0, g07=0; omit showcase for ordinary combined.
Packaging: python tools/package-integration-preview.py --output <empty-output-folder> --extract <empty-extraction-folder>. Retain package-report.json and SHA256. Use approved owner-only delivery, not a public Actions upload.
Antigravity: verify actual Start/Restart, W1 ordinary controls, W3 H01 escort/egress, W6 water-off one train, W14 night fires, W15 twelve satellites. Record build SHA, software/native renderer, p95/max/>100ms, no fatal errors, source vs runtime distinctions. Compare fixed day/dusk storefront, aerial lots, portrait. Record QA showcaseAuthoredStats(), showcaseAtmosStats(), showcaseDisasterStats(), showcaseUrbanStats(), showcaseObjective(), combinedStartup(), expandedArchitectureStats(). Ensure 974 shells, 165 Park13 owners and one PERF01 start. Keep camera experiments isolated; submit exact patch, not whole branch.
