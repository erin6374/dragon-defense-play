# P13-DD-INFRA-CODEX verification

## Operator cycle under the v3 activation policy

The verified remote prerequisite was `1dc2be0cab841f7f8b3d97378abf62fcc68faee0`,
a successor of `be6a3f2d17337b03bee001f43ec259c1350ca78b`. The live cycle
read 36 assignments at Director commit `8261d2083f75c882829bc3463224aed9ef15ef9d`.
It proposed six fast-forward pin reconciliations and retained the DD-INFRA
reserve restriction for task activation. [Pinned Director registry](https://github.com/erin6374/dragon-defense-play/blob/8261d2083f75c882829bc3463224aed9ef15ef9d/director/assignments.json)

- `python -B -m unittest discover -s tools/dd-infra/tests -q` passed 44 tests.
  The fixture cycle reserved a task, read a saved CLI thread ID and recovered
  it on a separate invocation. The installed Codex CLI accepted the capability
  probes. The optional SDK package was absent in this environment.
- The live cycle verified the exact playable archive for `8006044a3a23bd81bb441654b160a2c542213173`,
  indexed 17 chapters and decoded all 18 clips including startup. It ingested
  the two exact GitHub Actions runs. The dedicated audio clip in this CI
  archive had an audible signal. The separate owner native audio review
  remains the reference for that native recording. [Video artifact](https://github.com/erin6374/dragon-defense-play/actions/runs/48821222038/artifacts/16552828816) · [Windows archive](https://github.com/erin6374/dragon-defense-play/actions/runs/48821222038/artifacts/16544082227)
- The earlier `128ae688` archive decoded all 17 clips and remained held
  because vitals, progression, rescue failure and campaign exceeded their
  chapter budgets. A generated silent Opus fixture measured `-91.0 dBFS`.
  These checks use FFmpeg and FFprobe 7.1.5. [Earlier video artifact](https://github.com/erin6374/dragon-defense-play/actions/runs/48726219295/artifacts/16496760076)

On December 10, 2026 ET, the owner-launched Codex Cloud Linux x86_64 task found an empty workspace with no usable Git checkout. HTTPS ref lookup and public GitHub reads succeeded. The initial receipt links the new isolated branch to the candidate at `71d31c7a2f4d63c3771c92a1efbd516b9475c11d`. The Director ref advanced from the dispatch checkpoint `f103858a3a7b48301bae18ebd29c8619c73e3a5d` to `d408aa0f81fcf1e6555f170d4569b59839e2feda` and recorded both Codex receipts under the existing authorization. Testing exercised the original pin hold and the receipt-backed activation. [Authorization](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7592013430) · [Initial receipt](https://github.com/erin6374/dragon-defense-play/issues/8#issuecomment-7592967282) · [Activation manifest](https://github.com/erin6374/dragon-defense-play/blob/d408aa0f81fcf1e6555f170d4569b59839e2feda/director/assignments.json)

## Registry and CI observations

- The DD03 assignment row still routes to `staging/preview13-c02` and retains old regular-ChatGPT-only language and earlier staging and stop instructions. The targeted December 10 restoration and execution-registry candidate fields control authority. This bounds the override to DD03 and DD-INFRA. The validator reports the historical route and executor text and compares the effective candidate pin. It holds conflicting structured authority, stale live pins, duplicate ready branch owners and duplicate ready write claims. It does not interpret arbitrary prose overrides for other assignments.
- DD10's architecture objective still says to stop after A04 and withhold further writes after A04C. Its December 10 succession and standing milestone queue supersede those stops. DD04 has a separate succession under the existing gameplay claim, with its predecessor receipt and checkpoint-stop restrictions superseded. Antigravity's hardware and frozen-assignment suspension remains in effect. The validator flags the DD10 checkpoint conflict and ready writers on the explicit Antigravity suspension list.
- Five other ready assignments had stale pins against the observed remote refs at the activation checkpoint. DD41 dragon had `0b1d546c`, DD07 meteor helpers `847da109`, DD13 performance `5177986a`, DD10 expanded architecture `f973f4df`, and feature-completion effects `d93e5c93`. The validator emitted expected and observed full SHAs. These mismatches require Director reconciliation before dispatch.
- At the base, `preview13-c02.yml` and `dd03-r02-host.yml` use push branch allowlists that include the DD03 candidate and exclude the infrastructure branch. Neither declares `workflow_dispatch`. At the observed default branch head `ebd7c09d2983af8fcbeef2bc103c136db1f53a67`, the workflow directory had only browser QA and Pages. No run on another branch counts as evidence for this branch. Both candidate workflows verify the checkout SHA. C02's per-ref cancellation also means a newer push can cancel earlier in-progress evidence. [C02 workflow](https://github.com/erin6374/dragon-defense-play/blob/71d31c7a2f4d63c3771c92a1efbd516b9475c11d/.github/workflows/preview13-c02.yml) · [R02 workflow](https://github.com/erin6374/dragon-defense-play/blob/71d31c7a2f4d63c3771c92a1efbd516b9475c11d/.github/workflows/dd03-r02-host.yml) · [Default workflow directory](https://github.com/erin6374/dragon-defense-play/tree/ebd7c09d2983af8fcbeef2bc103c136db1f53a67/.github/workflows)
- C02 run `48477551875` at the exact candidate SHA passed 15 of 16 jobs. Playwright resolved `#start-sandbox-direct` in `qa/preview13-t01-playable.mjs` and timed out after 30 seconds waiting to click it while visible, enabled and stable. The log establishes the failing action. It leaves renderer load, layout motion and other underlying causes unresolved. Artifact `16368398269` was listed and its redirected download returned Forbidden from this environment. The job log was readable through the GitHub connector. [Failed job](https://github.com/erin6374/dragon-defense-play/actions/runs/48477551875/job/148916739208)
- R02 run `48477552028` at the same SHA passed two host/browser jobs and the Windows evaluation package job. The separate R01 baseline package job was skipped on the feature candidate. Artifact `16369980108` was listed. Listing metadata confirms packaging output was recorded, independent of download or local launch verification. [R02 run](https://github.com/erin6374/dragon-defense-play/actions/runs/48477552028)
- There is no root package script to orchestrate the mixed suites. The C02 workflow provides the exact Node, Playwright, server and fixture setup. In the shallow Cloud clone, both comparison commits used by the C02 workflow were initially absent. The workflow explicitly uses full history and pins `7c742f75d38bd4e02a4f4f5c021d7d877302f637` and `e441b9ee24a5c501c1f6993481b0825b1b7f00a6`. A local run using those cases needs both objects. [C02 test orchestration](https://github.com/erin6374/dragon-defense-play/blob/71d31c7a2f4d63c3771c92a1efbd516b9475c11d/.github/workflows/preview13-c02.yml)

## Executed checks

| Check | Outcome |
| --- | --- |
| `python3 -B -m unittest discover -s tools/dd-infra/tests -v` | 21 tests passed. Includes stale pin and ref-race holds, receipt and claim conflicts, suspended assignments, failed and timed-out tool probes, rejection of a competing concurrent reservation, and idempotent checkpoint review across CLI invocations. |
| Live evidence and dry-run queue | At Director SHA `d408aa0f81fcf1e6555f170d4569b59839e2feda` and isolated base `71d31c7a2f4d63c3771c92a1efbd516b9475c11d`, the utility retrieved issue #8 evidence and both exact-SHA CI run records. `infra-verification-01` returned `planned`, survived restart, and advanced to `reviewed` in the local ledger. |
| Existing baseline tests | At `71d31c7a2f4d63c3771c92a1efbd516b9475c11d`, `node qa/check-build-info.mjs`, `node tests/preview13-c02-startup.mjs`, `node tests/dd03-startup-trace.mjs`, and all 8 cases in `python3 qa/windows-preview-server-test.py` passed under Cloud Linux. |
| Existing baseline packager | The clean base checkout produced and extracted a 512-file ZIP. Integrity passed. Archive SHA-256 `5187cefbef4b7125a2c6d9937b6c9f8446d5efcc7d07c797e9747d7c247c21bc`. This was a local packaging check. Native Windows launcher and GPU evidence are separate. |
| Local C02 destruction UI reproduction | At the same base SHA, the existing `qa/preview13-t01-playable.mjs` with `C01_COMBINED=1`, local HTTP server, Debian Chromium 156 and SwiftShader reproduced CI's `locator.click: Timeout 30000ms exceeded` at line 21. The browser adapter only selected the locally installed Chromium binary in place of the CI Chrome channel. The report saw zero page exceptions and reached none of the damage stages. In this run menu ready was 18.79 s and first render began at 42.39 s. These software-renderer timings describe this observation. |

The independent DD03 executor owns source reproduction and repair. This branch supplies the exact failing job, baseline checks and evidence interface for the Director and DD03.

## Resumed authority audit

Director manifest `7bd81d5e4175bc4323752b9f3acb39b76d03441f` registered the initial infrastructure delivery at `be6a3f2d17337b03bee001f43ec259c1350ca78b` and DD03 at `a2c610469a1190c964c74ade2c586edb56577177`. The previous validator used DD03's launch SHA as its current pin and falsely reported an authority conflict and stale HEAD. The revised validator keeps the launch SHA in the activation lineage and reads the current candidate pin from the verified execution registry. The live report returned zero errors and three historical-instruction warnings. The proposal placed the unchanged protected staging pin in its own field.

The resumed suite passed 24 tests. It covers promotion of the registered candidate pin within the existing activation lineage, a subsequent remote drift, and field-specific reporting when the candidate branch or executor disagrees. [Director manifest](https://github.com/erin6374/dragon-defense-play/blob/7bd81d5e4175bc4323752b9f3acb39b76d03441f/director/assignments.json)

The live dry-run ledger retained `infra-verification-01` and advanced `infra-verification-02` from planned to reviewed with the same initial receipt and the refreshed infrastructure pin `be6a3f2d17337b03bee001f43ec259c1350ca78b`. At the independently registered DD03 candidate `a2c610469a1190c964c74ade2c586edb56577177`, the collector observed 19 passed jobs and one skipped job across the two exact-SHA CI runs. The C02 run included the passing destruction UI job. The R02 run listed evaluation package artifact `16431588972`. [C02 run](https://github.com/erin6374/dragon-defense-play/actions/runs/48600684352) · [R02 run](https://github.com/erin6374/dragon-defense-play/actions/runs/48600684100)

## Development Operating System v2 and evidence tooling

On December 11 ET, live Director manifest `7094b51f1989b341757be2b42ce2a3368e6152da` registered DD-INFRA at `0ecd9212bf5d28bbaf1b0a2ebd183ff6758f67fc`. The operator report reconciled 36 assignments, including three held on stale pins, nine reviewable and 24 waiting. Exact comment lookups yielded 11 visible legacy references and one structured receipt match. The local ledger persisted continuity and advanced `infra-verification-03` to reviewed. The installed Codex CLI preview reported `dispatch_permitted: false`. [Director manifest](https://github.com/erin6374/dragon-defense-play/blob/7094b51f1989b341757be2b42ce2a3368e6152da/director/assignments.json)

- The infrastructure suite passed 38 tests. It exercised older SQLite ledger migration, dependency cycles, conflicting receipts, interrupted CLI JSONL recovery, package digest and archive path checks, feature coverage, failed and skipped scenarios, chapter bounds, and actual FFmpeg and FFprobe checks on a generated WebM fixture.
- The game ZIP validator independently checked a local rebuild of DD03 `f956942d32ec877506fd13f8e42e7421309aa00a`. It verified 518 payload hashes, the build manifest, the root launcher and all three modules previously reported missing. ZIP SHA-256 `053d8c578e1c35f6df524393b6993a3adc11828d73cc19424c2a491e33ec17a2`. Manifest SHA-256 `b30072c951c501d1837632b02c2efc2409521b24de73b083f4806a0701cf1f5a`. The earlier local `a2c61046` ZIP also passed the package check.
- The benchmark CLI indexed the generated fixture and held the real Evaluation05 panel ZIP as legacy screenshot evidence, with zero of the 60 draft Evaluation06 features covered by the proposed full-video gate. Genuine Evaluation06 video and native Windows review remain pending separate producer and owner evidence.
