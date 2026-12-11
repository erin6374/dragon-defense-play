"""Read-only director view, receipt reconciliation and dispatch prompt drafts."""

from collections import Counter
from graphlib import CycleError, TopologicalSorter

from observation import ASSIGNMENT, AUTHORIZATION, DIRECTOR_REF, REPOSITORY, Hold
from registry import ACTIVATION, DD03, FIELD, NOTE, exact_sha, owner_comment

STAGES = ("planned", "source", "executed", "reviewed", "accepted")


def reconcile(raw, row, fields_by_comment, unverified, unavailable, identity):
    registry = raw.get("execution_registry", {})
    receipt = row["registry_receipt_ref"]
    reference = receipt or row["claim_ref"]
    matches = [(ref, fields) for ref, fields in fields_by_comment.items()
               if fields.get("assignment_id") == identity and fields.get("repository") == REPOSITORY]
    # Provider comments can corroborate receipt presence, never current platform activity.
    if registry.get("task_id"):
        rival = [ref for ref, fields in matches
                 if fields.get("session_id") and fields["session_id"] != registry["task_id"]
                 and fields.get("director_authorization_ref") == f"#{AUTHORIZATION}"]
        if rival:
            return {"state": "conflicting_executor", "ref": reference, "conflicts": rival}
    if not reference:
        return {"state": "unregistered", "ref": None}
    if reference in unavailable:
        return {"state": "lookup_unavailable", "ref": reference, "detail": unavailable[reference]}
    if reference in unverified:
        return {"state": "unverified_reference", "ref": reference}
    observed = fields_by_comment.get(reference)
    if observed is None:
        return {"state": "outside_observation", "ref": reference}
    if not receipt or not observed.get("assignment_id"):
        return {"state": "reference_observed", "ref": reference}
    disagreement = (
        observed.get("assignment_id") != identity or observed.get("target_branch") != row["branch"]
        or observed.get("repository") != REPOSITORY
        or bool(registry.get("task_id") and observed.get("session_id") != registry["task_id"])
    )
    if disagreement:
        return {"state": "mismatch", "ref": reference}
    return {"state": "structured_match", "ref": reference,
            "receipt_head": observed.get("verified_remote_head_or_exact_base"),
            "receipt_state": observed.get("state")}


def read_plan(plan, rows, actual_manifest):
    if plan is None:
        return {}, {}
    if not isinstance(plan, dict) or plan.get("schema_version") != 1 or plan.get("manifest_sha") != actual_manifest:
        raise Hold("Dependency and maturity plan must name the exact observed Director manifest")
    dependencies = plan.get("dependencies", {})
    features = plan.get("features", {})
    if not isinstance(dependencies, dict) or not isinstance(features, dict):
        raise Hold("Dependencies and features must be JSON objects")
    graph = {}
    for identity, edges in dependencies.items():
        if identity not in rows or not isinstance(edges, dict):
            raise Hold("Dependency target must be a registered assignment")
        for upstream, pin in edges.items():
            if upstream not in rows or not exact_sha(pin):
                raise Hold("Every dependency requires a registered assignment and exact source SHA")
        graph[identity] = edges
    try:
        tuple(TopologicalSorter(graph).static_order())
    except CycleError as exc:
        raise Hold("Dependency cycle: " + " → ".join(exc.args[1])) from exc
    for feature, record in features.items():
        if (
            not feature.strip() or not isinstance(record, dict)
            or record.get("assignment") not in rows or record.get("stage") not in STAGES
            or not exact_sha(record.get("source_sha"))
            or (record["stage"] != "planned" and not str(record.get("evidence_ref") or "").strip())
            or (record["stage"] == "accepted" and not str(record.get("acceptance_ref") or "").strip())
        ):
            raise Hold(f"Invalid feature maturity record: {feature}")
    return dependencies, features


def build_view(snapshot, rows, findings, plan=None):
    raw = {r["assignment_id"]: r for r in snapshot["manifest"]["assignments"]}
    comments = snapshot.get("comments", [])
    if not isinstance(comments, list):
        raise Hold("Invalid coordination comment observation")
    indexes = [(comment["id"], comment) for comment in comments
               if isinstance(comment, dict) and type(comment.get("id")) is int]
    indexed_comments = {ref: dict(FIELD.findall(comment["body"]))
                        for ref, comment in indexes if owner_comment(comment)}
    unverified = {ref for ref, _ in indexes} - indexed_comments.keys()
    unavailable = snapshot.get("receipt_lookup_errors", {})
    deps, feature_plan = read_plan(plan, rows, snapshot["manifest_sha"])
    entries = {}
    for identity, row in rows.items():
        receipt = reconcile(raw[identity], row, indexed_comments, unverified, unavailable, identity)
        holds = {f["code"] for f in findings if f["assignment_id"] == identity and f["level"] == "error"}
        if receipt["state"] in {"conflicting_executor", "mismatch"}:
            holds.add("receipt_" + receipt["state"])
        entries[identity] = {
            "worker": raw[identity].get("worker_id"),
            "status": row["status"],
            "branch": row["branch"],
            "expected_head": row["expected_head"],
            "remote_head": row["remote_head"],
            "claim_ref": row["claim_ref"],
            "receipt": receipt,
            "dependencies": {},
            "holds": sorted(holds),
        }
        queue = row.get("queue")
        if queue:
            entries[identity]["queue"] = queue
            entries[identity]["dispatch_policy"] = (
                "reserve" if queue["activation_mode"] == "reserve_hold" or queue["status"].startswith("hold")
                else "owner_on_demand" if queue["activation_mode"] == "active_on_demand"
                else "director_review"
            )
    for identity in TopologicalSorter(deps).static_order():
        entry = entries[identity]
        for upstream, pin in deps.get(identity, {}).items():
            source = entries[upstream]
            matched = source["expected_head"] == pin and source["remote_head"] == pin and not source["holds"]
            entry["dependencies"][upstream] = {
                "required_head": pin, "observed_head": source["remote_head"],
                "state": "pin_matched" if matched else "held",
            }
            if not matched:
                entry["holds"].append("dependency:" + upstream)
    for entry in entries.values():
        entry["disposition"] = ("waiting" if entry["status"] != "ready"
                                else "held" if entry["holds"] else "reviewable")
        if entry.get("dispatch_policy") == "reserve" and entry["disposition"] == "reviewable":
            entry["disposition"] = "waiting"
    features = {}
    for feature, record in feature_plan.items():
        source = entries[record["assignment"]]
        features[feature] = {
            **record,
            "pin_state": "matched" if record["source_sha"] == source["expected_head"] == source["remote_head"]
            and not source["holds"] else "unconfirmed",
        }
    return {
        "mode": "dry-run", "source": snapshot["source"], "manifest_sha": snapshot["manifest_sha"],
        "coordination_issue": snapshot["manifest"]["coordination_issue"],
        "queue_revision": next((row["queue"]["revision"] for row in rows.values() if row.get("queue")), None),
        "activation_policy_revision": snapshot["manifest"]["director_notes"].get(
            "operating_system_v3", {}
        ).get("revision"),
        "assignments": entries, "declared_features": features,
        "metrics": {
            "assignments": dict(Counter(row["disposition"] for row in entries.values())),
            "receipts": dict(Counter(row["receipt"]["state"] for row in entries.values())),
            "dependencies": dict(Counter(d["state"] for row in entries.values() for d in row["dependencies"].values())),
            "declared_maturity_at_matching_pin": dict(Counter(f["stage"] for f in features.values()
                                                              if f["pin_state"] == "matched")),
            "unconfirmed_feature_pins": sum(f["pin_state"] == "unconfirmed" for f in features.values()),
            "stale_branch_pins": sum(f["code"] == "stale_head" for f in findings),
        },
    }


def pin_proposals(snapshot, rows, findings, ancestry):
    proposals = []
    for item in findings:
        if item["code"] != "stale_head":
            continue
        identity = item["assignment_id"]
        row = rows[identity]
        blockers = sorted({issue["code"] for issue in findings if issue["assignment_id"] == identity
                           and issue["level"] == "error" and issue["code"] != "stale_head"})
        relation = ancestry(item["expected"], item["observed"])
        proposals.append({
            "assignment_id": identity, "branch": row["branch"], "pin_source": row["pin_source"],
            "registered_head": item["expected"], "observed_head": item["observed"],
            "queue_observed_head": row.get("queue", {}).get("observed_head"),
            "ancestry": relation, "blockers": blockers,
            "disposition": "director_review" if relation == "fast_forward" and not blockers else "hold",
        })
    return {"mode": "proposal-only", "manifest_sha": snapshot["manifest_sha"], "proposals": proposals}


def summarize_change(report, previous):
    if previous is None:
        return {"previous_manifest_sha": None, "changed_assignments": []}
    current = report["assignments"]
    old = previous["assignments"]
    return {
        "previous_manifest_sha": previous["manifest_sha"],
        "changed_assignments": sorted(key for key in current.keys() | old.keys()
                                      if current.get(key) != old.get(key)),
        "previous_metrics": previous["metrics"],
    }


def universal_prompt(snapshot, view, identity):
    row = view["assignments"].get(identity)
    if not row or row["disposition"] != "reviewable":
        raise Hold("Generate a dispatch prompt only for a reviewable registered assignment")
    manifest = snapshot["manifest"]
    raw = next(item for item in manifest["assignments"] if item["assignment_id"] == identity)
    registry = raw.get("execution_registry") or {}
    title = registry.get("displayed_title")
    if not title:
        raise Hold("Director registry lacks a verified execution title for this assignment")
    activation = manifest["director_notes"].get(ACTIVATION, {})
    is_targeted = identity in {DD03, ASSIGNMENT}
    if is_targeted and activation.get("authorization") != AUTHORIZATION:
        raise Hold("Targeted Codex activation record is missing")
    direction = manifest["director_notes"][NOTE]
    objective = "Read the current assignment objective and controlling succession notes in the pinned Director manifest."
    if is_targeted:
        entry = direction["dd03"] if identity == DD03 else direction["infrastructure"]
        objective = entry.get("workload") or entry.get("scope") or objective
    deps = ", ".join(f"{key} at {item['required_head']}" for key, item in row["dependencies"].items())
    return "\n".join((
        "DRY-RUN DRAFT FOR DIRECTOR APPROVAL",
        f"Execution chat: {title}",
        "Direct chat link: independently verify, or record unavailable.",
        f"Assignment: {identity} in {REPOSITORY}",
        f"Director manifest: {DIRECTOR_REF} at {view['manifest_sha']}",
        f"Exact branch and HEAD: {row['branch']} at {row['expected_head']}",
        f"Existing claim: {row['claim_ref'] or 'no inherited claim registered'}",
        f"Registered receipt: {row['receipt']['ref'] or 'unconfirmed'} in issue #{view['coordination_issue']}",
        f"Targeted authorization: #{AUTHORIZATION}" if is_targeted else "Authorization: verify with the Director.",
        f"Tracked dependencies: {deps or 'none supplied in this review plan'}",
        "",
        "Verify actual executor identity, authority, current HEAD and one-writer ownership before any write.",
        "Require a Director-approved dispatch and corroborated receipt. Preserve all protected refs and rollback.",
        "Continue executable tests and report exact source, outcome and concrete blockers for human acceptance.",
        "",
        f"Scope: {objective}",
        f"Acceptance: {raw.get('acceptance', '')}",
    ))
