# Dragon Defense development infrastructure

This operator utility validates Director and GitHub observations, plans a bounded local dry-run queue, and records review checkpoints. Source, tests and operator material live in this tooling directory. Python 3.10+ and [jsonschema](requirements.txt) are required. Git and public GitHub GET access are required for live observations. Codex CLI, the SDK, and GitHub CLI are optional capability probes.

## Run the prototype

From the repository root, install the tooling dependency in an isolated Python environment if needed.

```sh
python3 -m venv /tmp/ddinfra-venv
/tmp/ddinfra-venv/bin/python -m pip install -r tools/dd-infra/requirements.txt
/tmp/ddinfra-venv/bin/python -B -m unittest discover -s tools/dd-infra/tests -v
```

Use the synthetic fixture to exercise the full checkpoint flow offline. These shell examples use a new local state directory outside the checkout. On Windows, use the virtual environment's `Scripts/python.exe` and a state directory under your local temporary directory.

```sh
DD_INFRA_PY=/tmp/ddinfra-venv/bin/python
DD_INFRA_STATE=$(mktemp -d)
"$DD_INFRA_PY" tools/dd-infra/ddinfra.py --fixture tools/dd-infra/examples/observations.json \
  queue --state-dir "$DD_INFRA_STATE" tools/dd-infra/examples/task.json
"$DD_INFRA_PY" tools/dd-infra/ddinfra.py status --state-dir "$DD_INFRA_STATE"
"$DD_INFRA_PY" tools/dd-infra/ddinfra.py review --state-dir "$DD_INFRA_STATE" \
  fixture-milestone-01 --executor-id 11111111-2222-4333-8444-555555555555
```

For live read-only validation and CI evidence, optionally supply the Director SHA you intend to use with `--manifest-sha` before the subcommand. The prototype independently resolves the live Director ref and reads its manifest by full commit SHA. A moved pin or failed fetch holds the request.

```sh
"$DD_INFRA_PY" tools/dd-infra/ddinfra.py validate --summary
"$DD_INFRA_PY" tools/dd-infra/ddinfra.py evidence --coord \
  --ci candidate/dd03-fc-playable 71d31c7a2f4d63c3771c92a1efbd516b9475c11d
```

The default report format is JSON. `--summary` renders a short operator report. Exit 1 indicates registry errors in `validate` or held tasks in `queue`. Exit 2 indicates an incomplete observation or invalid invocation. Evidence can report failed CI jobs while the observation itself succeeds.

## Review a structured authority proposal

```sh
"$DD_INFRA_PY" tools/dd-infra/ddinfra.py validate --authority-draft
```

The proposal covers DD03 and DD-INFRA. It ties each record to the exact Director manifest and distinguishes the initial launch SHA, the current registered SHA and the independently observed remote HEAD. The record also carries the original authorization, exclusive claim when applicable, registered executor and activation receipt. Protected staging has its own field. Registry conflicts carry a stable code, a reason and the field names that disagree. Exit 1 marks a proposal with held assignments.

For a migration, give each supported assignment one structured authority record and retain historical prose for reference. First compare the proposal with the live manifest, issue #8 receipts and exact remote heads. Test equivalent decisions against historical and current fixtures, including divergent pins, competing claims and protected refs. After explicit Director approval, update consumers to read the versioned record and hold on missing or inconsistent fields. The existing registry remains the source for this utility. `reviewable` describes a proposal ready for human review.

## Director and operator workflow

1. The Director registers the authorized assignment, exact branch and source pin. The owner starts one authorized Codex task. The executor checks the actual environment and checkout, then records the one issue #8 receipt for the authorization. The registry and receipt reference give the owner a record of the launch.
2. An operator prepares a [task record](schema/task.schema.json) using the fixture shape. Replace its synthetic values with the live Director SHA, exact target HEAD, executor ID and authorization and receipt numbers. Run `queue` without `--fixture` against the exact clean target checkout using `--repo` if required. The prototype plans this infrastructure assignment only. It audits ready assignments across the repository. A changed remote HEAD requires a Director pin refresh before another plan.
3. The operator inspects the [result](schema/result.schema.json), uses `status` after an interruption, and records local review with `review`. A retry with identical input returns the same checkpoint after live preflight. A changed task gets a new task ID. Review opens the next milestone for the same executor in that state directory. Share one local ledger among operators on the same host. SQLite serializes local reservations and review. GitHub receipts provide independent evidence across hosts, with a bounded scan of owner-authored structured receipts since authorization. The ledger provides no distributed lock, and the receipt check covers the documented field format. Use one owner-authorized writer and ordinary fast-forward Git publication for the branch.
4. The executor independently runs the relevant tests and supplies the Director with the exact tested SHA, run or artifact IDs, relevant gaps and the next decision. The Director owns acceptance. A local review records review of a dry-run plan. Platform execution and task completion require separate evidence.

Inputs are data. The utility never treats manifest prose or task objectives as commands. Queue mode records up to 20 proposals in input order, with at most one unreviewed milestone for the assignment. The executable has no dispatch mode, scheduler, repository mutation command or credentials handling. Fixture and live ledgers are distinct.

## Supported Codex interfaces

The installed Codex CLI reported `0.172.0-alpha.2` and documented `codex exec`, JSONL via `--json`, structured output via `--output-schema`, a read-only sandbox, and `codex exec resume SESSION_ID`. The SDK package `@openai/codex-sdk` did not resolve in the checkout. The published SDK documents `Codex.startThread()`, `Codex.resumeThread(id)`, and structured outputs. After a separate Director approval, the simplest candidate integration is an operator-invoked, read-only CLI run in an exact checkout, collecting JSONL and validating the output schema. Execution and authentication were outside the capability probe. [Codex CLI](https://developers.openai.com/codex/cli/) · [Codex SDK](https://developers.openai.com/codex/sdk/)

The repository can show commits, receipts, workflow events, job outcomes and artifact metadata. Ordinary ChatGPT chat delivery, wake-up, availability, quota and internal session state are outside those observations. Missing receipts and CI records leave those outcomes unconfirmed. No ChatGPT conversation automation is part of the prototype.

See [verification.md](verification.md) for observed authority, access, CI and test results.
