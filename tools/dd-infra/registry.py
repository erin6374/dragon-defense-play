"""Interpret the current Director registry and its explicitly scoped overrides."""

import re
from collections import defaultdict

from observation import API, ASSIGNMENT, AUTHORIZATION, BRANCH, CANDIDATE, DIRECTOR_REF, ISSUE, REPOSITORY, SHA, Hold

NOTE = "codex_reactivation_20261210"
ACTIVATION = "codex_activation_receipts_20261210"
AUTH_MANIFEST = "f103858a3a7b48301bae18ebd29c8619c73e3a5d"
PENDING = "authorized_pending_first_task_receipt"
ACTIVATED = "initialized_isolated_branch_created_receipt_verified"
REGISTRY_ACTIVATED = "owner_authorized_codex_task_receipt_verified"
DD03 = "P13-D03-c02-integration"
DD03_PENDING = "authorized_pending_single_owner_launched_successor_receipt"
DD03_ACTIVATED = "initialized_receipt_verified"
DD03_REGISTRY_PENDING = "owner_authorized_codex_successor_pending_receipt"
DD03_REGISTRY_ACTIVATED = "owner_authorized_codex_successor_receipt_verified"
DD03_STAGING = "staging/preview13-c02"
DD10 = "P13-D06-ARCH-EXP"
DD10_SUCCESSION = "execution_authority_succession_20261210"
ANTIGRAVITY_SUSPENSION = "antigravity_resource_suspension_20261209"
OWNER = REPOSITORY.split("/")[0]
RECEIPT_FIELDS = (
    "assignment_id", "session_id", "director_authorization_ref", "repository", "target_branch",
    "verified_remote_head_or_exact_base", "state",
)
RECEIPT_STATES = {
    "acknowledged", "branch_verified", "blocked", "checkpoint_published", "delivered", "accepted",
}
FIELD = re.compile(r"^- ([a-z_]+):\s*`?([\w/#.-]+)`?", re.MULTILINE)
FINDING_MESSAGES = {
    "incompatible_director_authority": "Structured authority fields disagree.",
    "incompatible_activation_receipt": "The registered executor or receipt cannot be corroborated by the activation record.",
    "historical_writer_route": "The historical top-level route differs from the registered candidate route.",
    "superseded_executor_in_assignment_text": "The assignment text retains a superseded executor instruction.",
    "superseded_checkpoint_stop": "The assignment objective retains a superseded checkpoint stop.",
    "protected_writer_route": "A ready writer is routed to a protected ref.",
    "ready_during_resource_suspension": "The assignment is ready while the Director's resource suspension applies.",
    "missing_remote_branch": "The branch is absent from the remote observation.",
    "missing_head_pin": "The ready assignment has no usable exact HEAD pin.",
    "stale_head": "The Director's effective pin differs from remote HEAD.",
    "duplicate_branch_owner": "Multiple ready writers use the same branch.",
    "duplicate_claim": "Multiple ready writers use the same claim.",
    "queue_branch_mismatch": "The operating queue names a different effective branch.",
}


def object_at(parent, key):
    value = parent.get(key)
    if not isinstance(value, dict):
        raise Hold(f"Invalid or missing manifest object: {key}")
    return value


def exact_sha(value):
    return isinstance(value, str) and SHA.fullmatch(value) is not None


def protected(branch, default_branch):
    return branch in {"main", default_branch} or branch.startswith(("staging/", "director/"))


def operating_queue(notes):
    queue = notes.get("operating_system_v2")
    if queue is None:
        return None, {}
    if not isinstance(queue, dict) or not isinstance(queue.get("queues"), list):
        raise Hold("Invalid structured operating queue")
    revision = queue.get("queue_revision")
    if not isinstance(revision, str) or not re.fullmatch(r"v[23]-[0-9]+", revision):
        raise Hold("Unsupported operating queue revision")
    entries = {}
    for entry in queue["queues"]:
        if not isinstance(entry, dict):
            raise Hold("Invalid operating queue entry")
        identity = entry.get("assignment_id")
        if identity is None:
            continue
        if not isinstance(identity, str) or identity in entries:
            raise Hold("Invalid or duplicate operating queue assignment")
        if not isinstance(entry.get("status"), str) or not isinstance(entry.get("tasks"), list):
            raise Hold(f"Invalid operating queue status or tasks: {identity}")
        if entry.get("activation_mode") is not None and not isinstance(entry["activation_mode"], str):
            raise Hold(f"Invalid operating queue activation mode: {identity}")
        if entry.get("last_observed") is not None and not exact_sha(entry["last_observed"]):
            raise Hold(f"Invalid operating queue commit pin: {identity}")
        entries[identity] = entry
    return revision, entries


def dd03_authority(row, registry, notes, initial):
    """Resolve a current DD03 pin only after checking its immutable activation lineage."""
    branch = initial["branch"]
    launch_head = initial["verified_head"]
    registered_head = registry.get("authorized_candidate_head")
    activated = initial.get("status") == DD03_ACTIVATED
    staging = initial.get("protected_staging")
    checks = {
        "execution_registry.authorized_candidate_branch": registry.get("authorized_candidate_branch") == branch,
        "execution_registry.authorized_candidate_head": exact_sha(registered_head) if activated
        else registered_head == launch_head,
        "execution_registry.claim_ref": type(initial.get("claim")) is int
        and initial["claim"] > 0 and registry.get("claim_ref") == initial["claim"],
        "execution_registry.protected_staging_head": exact_sha(staging)
        and registry.get("protected_staging_head") == staging,
        "assignments[].observed_head": row.get("observed_head") == staging,
        "assignments[].branch": row["branch"] == DD03_STAGING,
        "execution_registry.status": registry.get("status")
        == (DD03_REGISTRY_ACTIVATED if activated else DD03_REGISTRY_PENDING),
        f"director_notes.{NOTE}.dd03.status": initial.get("status") in {DD03_PENDING, DD03_ACTIVATED},
    }
    receipt_checks = {}
    if activated:
        activation = object_at(notes, ACTIVATION)
        receipt = object_at(activation, "DD03")
        receipt_checks = {
            "authorization": activation.get("authorization") == AUTHORIZATION,
            "state": receipt.get("state") == DD03_ACTIVATED and receipt.get("owner_launch_confirmed") is True,
            "claim": receipt.get("claim") == initial.get("claim"),
            "verified_remote_head": receipt.get("verified_remote_head") == launch_head,
            "task_id": isinstance(receipt.get("task_id"), str) and bool(receipt["task_id"])
            and receipt["task_id"] == registry.get("task_id"),
            "receipt": type(receipt.get("receipt")) is int and receipt["receipt"] > 0
            and receipt["receipt"] == registry.get("latest_continuation_receipt"),
        }
    pin = registered_head if activated else launch_head
    return {
        "branch": branch,
        "initial_head": launch_head,
        "expected_head": pin if exact_sha(pin) else None,
        "pin_source": "execution_registry.authorized_candidate_head" if activated else f"director_notes.{NOTE}.dd03.verified_head",
        "authority_mismatches": [field for field, agrees in checks.items() if not agrees],
        "activation_mismatches": [f"director_notes.{ACTIVATION}.DD03.{field}"
                                  for field, agrees in receipt_checks.items() if not agrees],
    }


def inspect_manifest(snapshot):
    manifest = snapshot.get("manifest")
    heads = snapshot.get("heads")
    if not isinstance(manifest, dict) or not isinstance(heads, dict):
        raise Hold("Missing manifest or branch observations")
    if (
        manifest.get("schema_version") != "1.0.0"
        or manifest.get("repository") != REPOSITORY
        or manifest.get("coordination_issue") != ISSUE
        or manifest.get("authority") != "Director-authored"
        or not exact_sha(snapshot.get("manifest_sha"))
        or snapshot["manifest_sha"] != heads.get(DIRECTOR_REF)
        or not all(isinstance(branch, str) and exact_sha(sha) for branch, sha in heads.items())
        or snapshot.get("default_branch") not in heads
    ):
        raise Hold("Unexpected manifest version, authority, repository, issue or observation fields")
    dispatch = object_at(manifest, "dispatch_policy")
    notes = object_at(manifest, "director_notes")
    queue_revision, queue_entries = operating_queue(notes)
    if "operating_system_v3" in notes:
        object_at(notes, "operating_system_v3")
    gates = ("verify_branch_head_before_dispatch", "no_automatic_merge")
    manual_flag = dispatch.get("manual_approval_required")
    current_policy = notes.get("operating_system_v2", {}).get("status") == "active"
    if (dispatch.get("eligible_status") != "ready" or any(dispatch.get(gate) is not True for gate in gates)
            or not (manual_flag is True or (manual_flag is False and queue_revision and current_policy))):
        raise Hold("Exact HEAD, recognized activation policy and no automatic merge gates must be present")
    note = object_at(notes, NOTE)
    infra = object_at(note, "infrastructure")
    dd03 = object_at(note, "dd03")
    if (
        (infra.get("assignment"), infra.get("branch")) != (ASSIGNMENT, BRANCH)
        or infra.get("status") not in {PENDING, ACTIVATED}
        or (dd03.get("assignment"), dd03.get("branch")) != (DD03, CANDIDATE)
        or not exact_sha(infra.get("base"))
        or not exact_sha(dd03.get("verified_head"))
        or infra["base"] != dd03["verified_head"]
    ):
        raise Hold("Targeted restoration identity, branch or base pins are inconsistent")

    assignments = manifest.get("assignments")
    if not isinstance(assignments, list):
        raise Hold("Manifest assignments must be a list")
    suspended = set()
    if ANTIGRAVITY_SUSPENSION in notes:
        frozen = object_at(notes, ANTIGRAVITY_SUSPENSION).get("frozen_assignments")
        if not isinstance(frozen, list) or any(
            not isinstance(item, dict) or not isinstance(item.get("id"), str) for item in frozen
        ):
            raise Hold("Invalid Antigravity suspension assignment list")
        suspended = {item["id"] for item in frozen}
    findings = []
    rows = {}
    writers = defaultdict(list)
    claims = defaultdict(list)

    def finding(level, code, assignment, **details):
        findings.append({"level": level, "code": code, "assignment_id": assignment,
                         "reason": FINDING_MESSAGES[code], **details})

    for row in assignments:
        if not isinstance(row, dict) or not all(
            isinstance(row.get(key), str) and row[key] for key in ("assignment_id", "branch", "status")
        ):
            raise Hold("Invalid assignment identity, branch or status")
        identity = row["assignment_id"]
        if identity in rows:
            raise Hold(f"Duplicate assignment ID: {identity}")
        registry = row.get("execution_registry", {})
        if not isinstance(registry, dict):
            raise Hold(f"Invalid execution registry: {identity}")
        if any(row.get(key) is not None and not exact_sha(row[key]) for key in ("base_commit", "observed_head")):
            raise Hold(f"Invalid commit pin: {identity}")
        claim = registry.get("claim_ref")
        if claim is not None and (type(claim) is not int or claim <= 0):
            raise Hold(f"Invalid claim reference: {identity}")
        registered_branch = row["branch"]
        branch = registered_branch
        pin = row.get("observed_head")
        initial_head = row.get("base_commit")
        pin_source = "assignments[].observed_head"
        if identity == DD03:
            effective = dd03_authority(row, registry, notes, dd03)
            branch, pin = effective["branch"], effective["expected_head"]
            initial_head, pin_source = effective["initial_head"], effective["pin_source"]
            for key, code in (("authority_mismatches", "incompatible_director_authority"),
                              ("activation_mismatches", "incompatible_activation_receipt")):
                if effective[key]:
                    finding("error", code, identity, fields=effective[key])
            if registered_branch != branch:
                finding("warning", "historical_writer_route", identity,
                        registry_branch=registered_branch, effective_branch=branch, directive=NOTE)
            legacy = f"{row.get('objective', '')} {row.get('prompt', '')}".lower()
            if "regular chatgpt" in legacy or "codex authority suspended" in legacy:
                finding("warning", "superseded_executor_in_assignment_text", identity, directive=NOTE)
        if identity == ASSIGNMENT:
            initial_head = infra["base"]
            if pin is None:
                pin, pin_source = initial_head, f"director_notes.{NOTE}.infrastructure.base"
            activated = infra["status"] == ACTIVATED
            registry_status = REGISTRY_ACTIVATED if activated else PENDING
            checks = {
                "assignments[].branch": branch == BRANCH,
                "assignments[].base_commit": row.get("base_commit") == infra["base"],
                "assignments[].mode": row.get("mode") == "isolated-infrastructure-implementation",
                "execution_registry.claim_ref": claim is None,
                "execution_registry.status": registry.get("status") == registry_status,
            }
            mismatches = [field for field, agrees in checks.items() if not agrees]
            if mismatches:
                finding("error", "incompatible_director_authority", identity, fields=mismatches)
            if activated:
                activation = object_at(notes, ACTIVATION)
                receipt = object_at(activation, "DD_INFRA")
                checks = {
                    "authorization": activation.get("authorization") == AUTHORIZATION,
                    "state": receipt.get("state") == ACTIVATED and receipt.get("owner_launch_confirmed") is True,
                    "verified_remote_head": receipt.get("verified_remote_head") == infra["base"],
                    "task_id": isinstance(receipt.get("task_id"), str) and bool(receipt["task_id"])
                    and receipt["task_id"] == registry.get("task_id"),
                    "receipt": type(receipt.get("receipt")) is int and receipt["receipt"] > 0
                    and receipt["receipt"] == registry.get("latest_continuation_receipt"),
                }
                mismatches = [f"director_notes.{ACTIVATION}.DD_INFRA.{field}"
                              for field, agrees in checks.items() if not agrees]
                if mismatches:
                    finding("error", "incompatible_activation_receipt", identity, fields=mismatches)

        ready = row["status"] == "ready"
        writer = ready and row.get("mode") != "read-only-review"
        live = heads.get(branch)
        rows[identity] = {
            "status": row["status"], "mode": row.get("mode"), "branch": branch,
            "expected_head": pin, "remote_head": live, "claim_ref": claim,
            "registry_receipt_ref": registry.get("latest_continuation_receipt"),
            "registry_task_id": registry.get("task_id"),
            "initial_head": initial_head, "pin_source": pin_source,
        }
        queue = queue_entries.get(identity)
        if queue:
            rows[identity]["queue"] = {
                "revision": queue_revision, "status": queue["status"],
                "activation_mode": queue.get("activation_mode"), "observed_head": queue.get("last_observed"),
                "task_ids": [task["id"] for task in queue["tasks"]
                             if isinstance(task, dict) and isinstance(task.get("id"), str) and task.get("state") != "done"],
            }
            if queue.get("branch") is not None and queue["branch"] != branch:
                finding("error", "queue_branch_mismatch", identity, queue_branch=queue["branch"], effective_branch=branch)
        if writer:
            writers[branch].append(identity)
            if claim is not None:
                claims[claim].append(identity)
            if protected(branch, snapshot["default_branch"]):
                finding("error", "protected_writer_route", identity, branch=branch)
            if identity in suspended:
                finding("error", "ready_during_resource_suspension", identity,
                        directive=ANTIGRAVITY_SUSPENSION)
        if identity == DD10 and DD10_SUCCESSION in notes and (
            "no further source writes until separate" in str(row.get("objective", "")).lower()
        ):
            finding("warning", "superseded_checkpoint_stop", identity, directive=DD10_SUCCESSION)
        level = "error" if ready else "info"
        if live is None:
            finding(level, "missing_remote_branch", identity, branch=branch)
        if pin is None and ready:
            finding("error", "missing_head_pin", identity, branch=branch)
        if pin and live and pin != live:
            finding(level, "stale_head", identity, branch=branch, expected=pin, observed=live)

    for index, code, key in (
        (writers, "duplicate_branch_owner", "branch"), (claims, "duplicate_claim", "claim_ref")
    ):
        for resource, identities in index.items():
            if len(identities) > 1:
                for identity in identities:
                    finding("error", code, identity, **{key: resource}, assignments=identities)

    if ASSIGNMENT not in rows or DD03 not in rows:
        raise Hold("Targeted assignments missing from the live registry")
    return rows, findings


def authority_draft(snapshot, rows, findings):
    """Generate a shadow comparison for Director review. The queue never consumes it."""
    note = snapshot["manifest"]["director_notes"][NOTE]
    activated = {
        DD03: note["dd03"].get("status") == DD03_ACTIVATED,
        ASSIGNMENT: note["infrastructure"].get("status") == ACTIVATED,
    }
    records = {}
    for identity in (DD03, ASSIGNMENT):
        row = rows[identity]
        blockers = sorted({item["code"] for item in findings
                           if item["assignment_id"] == identity and item["level"] == "error"})
        if row["status"] != "ready":
            blockers.append("assignment_not_ready")
        if not activated[identity] or not row["registry_receipt_ref"] or not row["registry_task_id"]:
            blockers.append("activation_required")
        records[identity] = {
            "write_branch": row["branch"],
            "initial_head": row["initial_head"],
            "registered_head": row["expected_head"],
            "observed_head": row["remote_head"],
            "head_source": row["pin_source"],
            "claim_ref": row["claim_ref"],
            "executor_id": row["registry_task_id"],
            "activation_receipt_ref": row["registry_receipt_ref"],
            "disposition": "held" if blockers else "reviewable",
            "blockers": blockers,
        }
    return {
        "schema_version": 1,
        "mode": "proposal-only",
        "repository": REPOSITORY,
        "source": snapshot["source"],
        "source_manifest_sha": snapshot["manifest_sha"],
        "authorization_ref": AUTHORIZATION,
        "manual_approval_required": True,
        "protected_staging": {"branch": DD03_STAGING, "head": note["dd03"]["protected_staging"]},
        "assignments": records,
    }


def owner_comment(comment):
    return (
        isinstance(comment, dict)
        and comment.get("issue_url") == f"{API}/issues/{ISSUE}"
        and isinstance(comment.get("user"), dict)
        and comment["user"].get("login") == OWNER
        and isinstance(comment.get("body"), str)
    )


def verify_receipt(task, snapshot, base):
    authorization = snapshot.get("authorization")
    if (
        not owner_comment(authorization) or authorization.get("id") != AUTHORIZATION
        or any(term not in authorization["body"] for term in (ASSIGNMENT, BRANCH, base, AUTH_MANIFEST))
    ):
        raise Hold("Exact issue authorization does not corroborate this assignment, base and manifest")
    if not isinstance(snapshot.get("comments"), list):
        raise Hold("Complete coordination receipt scan required")
    matching = []
    for comment in snapshot["comments"]:
        if not owner_comment(comment):
            continue
        pairs = FIELD.findall(comment["body"])
        fields = dict(pairs)
        if (
            fields.get("assignment_id") != ASSIGNMENT
            or fields.get("director_authorization_ref") != f"#{AUTHORIZATION}"
            or fields.get("repository") != REPOSITORY
        ):
            continue
        if (
            any(sum(key == name for key, _ in pairs) != 1 for name in RECEIPT_FIELDS)
            or fields["target_branch"] != BRANCH or fields["state"] not in RECEIPT_STATES
        ):
            raise Hold("Malformed or conflicting coordination receipt")
        if fields["session_id"] != task["executor_id"]:
            raise Hold("A different executor has a receipt for this authorization")
        if (
            fields["state"] == "branch_verified"
            and fields["verified_remote_head_or_exact_base"] == base
        ):
            matching.append(comment.get("id"))
    if matching != [task["receipt_ref"]]:
        raise Hold("Exactly one initial branch-verified receipt is required for this executor")


def verify_task(task, snapshot, rows, findings):
    if task["manifest_sha"] != snapshot["manifest_sha"]:
        raise Hold("Task manifest pin differs from the observed manifest")
    authority = rows[ASSIGNMENT]
    if authority["status"] != "ready" or authority["branch"] != task["branch"]:
        raise Hold("Assignment must be ready on the exact authorized branch")
    queue = authority.get("queue")
    if queue and (queue["status"].startswith("hold") or queue["activation_mode"] == "reserve_hold"):
        raise Hold("Current Director queue keeps Codex task activation in reserve")
    errors = [item["code"] for item in findings if item["level"] == "error"
              and item["assignment_id"] == ASSIGNMENT]
    if errors:
        raise Hold("Targeted restoration preflight held: " + ", ".join(sorted(set(errors))))
    note = snapshot["manifest"]["director_notes"][NOTE]
    if authority["expected_head"] != task["expected_head"] or authority["remote_head"] != task["expected_head"]:
        raise Hold("Task, Director pin and live target HEAD must match exactly")
    local = snapshot.get("checkout", {})
    if not (
        local.get("origin_matches") is True and local.get("dirty") is False
        and local.get("head") == task["expected_head"] and local.get("branch") == task["branch"]
    ):
        raise Hold("Checkout origin, clean state, branch or HEAD failed preflight")
    if note["infrastructure"]["status"] == ACTIVATED:
        activated = snapshot["manifest"]["director_notes"][ACTIVATION]["DD_INFRA"]
        if (task["executor_id"], task["receipt_ref"]) != (activated["task_id"], activated["receipt"]):
            raise Hold("Task executor or receipt differs from the Director's activated registration")
    elif task["manifest_sha"] != AUTH_MANIFEST:
        raise Hold("A newer Director manifest requires an explicit activation record")
    verify_receipt(task, snapshot, note["infrastructure"]["base"])
