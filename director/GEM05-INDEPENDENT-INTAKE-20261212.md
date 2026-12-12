# GEM-05 independent intake — 2026-12-12
Director audit; no production branch writes or new release acceptance.
## Executed
- GEM05 ZIP SHA256 b7eacfe378a88a59f946cf7b0c0dce4fc48836804480597f23c4c26805d28e6c; 142 entries, CRC clean, sha256sum -c SHA256SUMS.txt succeeded.
- Python tests/gem05_v61_recovery_suite.py 16/16 and tests/gem05_v62_harness_suite.py 8/8 passed. Node v22.16.0 tests/gem05-v61-proposed-modules.mjs passed. Older eval06_benchmark_suite.py rerun interrupted by execution timeout; no new result claimed.
- Actual decoder negative: `ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,nb_read_frames -of json datasets/eval06/recovery/sample-eval06-4frame.webm` returned streams:[] and Invalid track number 1, despite exit 0. `ffmpeg -v error -i datasets/eval06/recovery/sample-eval06-4frame.webm -f null -` returned 234, no stream. Fixture is 65 bytes, structural EBML only, not playable video.
- Positive control: `ffmpeg -f lavfi -i color=red:s=64x64:r=4 -t 1 -c:v libvpx-vp9 -an -y /tmp/gem05-real.webm`; ffprobe returned vp9 nb_read_frames=4; GEM05 structural probe also passed.
- Node ESM import verifyAndPreserveVideoEvidence from qa/proposed/dd03-eval06-recovery-harness.mjs, call with bundled sample, sourceSha:'test', chapterSummaries:[], output directory in temporary storage: disposition PASS. Demonstrates empty chapter and invalid-video false positive. Do not admit as acceptance validator.
## Source comparison
GEM05 pinned DD03 128ae688. Current remote candidate 8b32b5f2a146e1f565ad3332d91362ec19b04dd3 and DD04 7ed4bad94743a91b8b49081b0380cf5facec2645 resolved. Current qa/dd03-evaluation-video.mjs already requires ffprobe and ffmpeg version, counts decoded video frames, requires decoded audio, compares chapter IDs, verifies chapter gameFrames and minimum decoded count. Current candidate therefore supersedes old GEM05 decoder remediation; do not transplant obsolete workflow template or fallback gate. Existing audio/rescue evidence and owner priority v3-004 remain.
## Intake disposition
- Retain original archive and portable fixtures. Use police dispersion, lifecycle, campaign and budget fixtures as optional independent test design inputs only; not host behavior evidence.
- Container probe diagnostic only; lacks track validation, full stream decode, correct general timestamp scale and robust missing-file handling. No substitution for current decoder.
- Recorder guard counts requestFrame calls, including synchronous calls, not emitted frames; timeupdate fallback is not proof of decode. No wholesale merge.
- Harness is a Node adapter, not executed Playwright browser automation; no image pixel-diff test verified. PNG dimensions check does not prove visual correctness. Empty chapter arrays must fail; require exact expected chapter IDs, unique complete results, actual decoded frames, evidence bytes and explicit failures.
- Existing canonical tests and owner v3-004 HUD, world-top meteor spawn/forecast, layered storm and camera/performance priority continue unchanged. No new worker launch, no audio changes, no acceptance claim.
