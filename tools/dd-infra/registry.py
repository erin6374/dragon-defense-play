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


def object_at(parent, key):
    value = parent.get(key)
    if not isinstance(value, dict):
        raise Hold(f"Invalid or missing manifest object: {key}")
    return value


def exact_sha(value):
    return isinstance(value, str) and SHA.fullmatch(value) is not None


def protected(branch, default_branch):
    return branch in {"main", default_branch} or branch.startswith(("staging/", "director/"))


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
    gates = ("manual_approval_required", "verify_branch_head_before_dispatch", "no_automatic_merge")
    if dispatch.get("eligible_status") != "ready" or any(dispatch.get(gate) is not True for gate in gates):
        raise Hold("Manual approval, exact HEAD and no automatic merge gates must be present")
    notes = object_at(manifest, "director_notes")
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
        findings.append({"level": level, "code": code, "assignment_id": assignment, **details})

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
        if identity == DD03:
            branch, pin = dd03["branch"], dd03["verified_head"]
            if (
                registry.get("authorized_candidate_branch") != branch
                or registry.get("authorized_candidate_head") != pin
                or registry.get("protected_staging_head") != dd03.get("protected_staging")
                or row.get("observed_head") != dd03.get("protected_staging")
                or not protected(registered_branch, snapshot["default_branch"])
                or claim is None or claim != dd03.get("claim")
            ):
                finding("error", "incompatible_director_authority", identity)
            if registered_branch != branch:
                finding("warning", "historical_writer_route", identity,
                        registry_branch=registered_branch, effective_branch=branch, directive=NOTE)
            legacy = f"{row.get('objective', '')} {row.get('prompt', '')}".lower()
            if "regular chatgpt" in legacy or "codex authority suspended" in legacy:
                finding("warning", "superseded_executor_in_assignment_text", identity, directive=NOTE)
        if identity == ASSIGNMENT:
            pin = pin or infra["base"]
            activated = infra["status"] == ACTIVATED
            registry_status = REGISTRY_ACTIVATED if activated else PENDING
            if (
                branch != BRANCH or row.get("base_commit") != infra["base"] or claim is not None
                or row.get("mode") != "isolated-infrastructure-implementation"
                or registry.get("status") != registry_status
            ):
                finding("error", "incompatible_director_authority", identity)
            if activated:
                activation = object_at(notes, ACTIVATION)
                receipt = object_at(activation, "DD_INFRA")
                if (
                    activation.get("authorization") != AUTHORIZATION
                    or receipt.get("owner_launch_confirmed") is not True
                    or receipt.get("state") != ACTIVATED
                    or receipt.get("verified_remote_head") != infra["base"]
                    or not isinstance(receipt.get("task_id"), str)
                    or type(receipt.get("receipt")) is not int
                    or receipt["task_id"] != registry.get("task_id")
                    or receipt["receipt"] != registry.get("latest_continuation_receipt")
                ):
                    finding("error", "incompatible_activation_receipt", identity)

        ready = row["status"] == "ready"
        writer = ready and row.get("mode") != "read-only-review"
        live = heads.get(branch)
        rows[identity] = {
            "status": row["status"], "mode": row.get("mode"), "branch": branch,
            "expected_head": pin, "remote_head": live, "claim_ref": claim,
            "registry_receipt_ref": registry.get("latest_continuation_receipt"),
        }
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
