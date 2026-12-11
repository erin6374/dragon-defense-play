#!/usr/bin/env python3
"""Validate Director authority, plan dry-run milestones and collect evidence."""

import argparse
import hashlib
import json
import platform
import re
import sqlite3
import sys
from zipfile import BadZipFile
from collections import Counter
from pathlib import Path

# A read-only report should keep a clean checkout clean.
sys.dont_write_bytecode = True

import adapters
import benchmark
import checkpoint
import director
import ingestion
from artifacts import DIGEST, package_check
from contracts import validate
from observation import (
    ASSIGNMENT, AUTHORIZATION, BRANCH, CANDIDATE, DIRECTOR_REF, SHA, Hold,
    ancestry, capabilities, checkout, ci_runs, collect, now, probe, read_json, registered_comments, remote_snapshot,
)
from registry import FIELD, authority_draft, inspect_manifest, owner_comment, verify_task

MAX_TASKS = 20
TASK_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,79}\Z")
PATH_COMPONENT = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_.-]*\Z")


def load_task(path):
    task = read_json(path)
    validate("task", task)
    if not TASK_ID.fullmatch(task["task_id"]):
        raise Hold("Invalid task ID")
    for scope in task["write_paths"]:
        tail = scope.removeprefix("tools/dd-infra/").split("/")
        if not all(PATH_COMPONENT.fullmatch(part) and not part.endswith(".") for part in tail):
            raise Hold("Write paths must be normalized paths inside tools/dd-infra/")
    if not task["objective"].strip():
        raise Hold("Task objective is empty")
    return task


def load_snapshot(args, with_receipts=False):
    if args.fixture is None:
        return collect(args.repo, args.manifest_sha, with_receipts=with_receipts)
    fixture = read_json(args.fixture)
    if not isinstance(fixture, dict) or fixture.get("source") != "fixture":
        raise Hold("Offline observations must be explicitly labeled fixture")
    if args.manifest_sha and args.manifest_sha != fixture.get("manifest_sha"):
        raise Hold("Requested manifest pin differs from fixture")
    return fixture


def new_result(task, snapshot):
    encoded = json.dumps(task, sort_keys=True, separators=(",", ":"), ensure_ascii=True)
    result = {key: task[key] for key in (
        "schema_version", "mode", "task_id", "assignment_id", "repository", "branch",
        "manifest_sha", "expected_head", "executor_id",
    )}
    result.update(
        source=snapshot["source"], observed_head=snapshot["heads"].get(task["branch"]),
        task_sha256=hashlib.sha256(encoded.encode("ascii")).hexdigest(),
        recorded_at_utc=now(), status="planned", summary="Dry-run checkpoint reserved for review",
    )
    return result


def git_root(cwd):
    result, output = probe(["git", "rev-parse", "--show-toplevel"], cwd)
    return Path(output.strip()) if result["state"] == "ok" else cwd


def queue(args):
    if not 1 <= len(args.tasks) <= MAX_TASKS:
        raise Hold(f"Queue accepts 1–{MAX_TASKS} tasks per invocation")
    tasks = [load_task(path) for path in args.tasks]
    if len({task["task_id"] for task in tasks}) != len(tasks):
        raise Hold("Duplicate task IDs in queue input")
    snapshot = load_snapshot(args, with_receipts=True)
    rows, findings = inspect_manifest(snapshot)
    results = []
    for task in tasks:
        result = new_result(task, snapshot)
        try:
            verify_task(task, snapshot, rows, findings)
            validate("result", result)
            with checkpoint.open_ledger(args.state_dir, git_root(args.repo), snapshot["source"]) as db:
                result = checkpoint.plan(db, result)
        except Hold as exc:
            result.update(status="held", summary=str(exc)[:1000])
        validate("result", result)
        results.append(result)
    print(json.dumps(results, indent=2))
    return 1 if any(row["status"] == "held" for row in results) else 0


def records(args):
    with checkpoint.open_ledger(args.state_dir, git_root(args.repo)) as db:
        if args.command == "review":
            result = [checkpoint.review(db, args.task_id, args.executor_id)]
        else:
            result = checkpoint.status(db)
    for row in result:
        validate("result", row)
    print(json.dumps(result, indent=2))
    return 0


def director_snapshot(args):
    snapshot = load_snapshot(args, with_receipts=True)
    rows, findings = inspect_manifest(snapshot)
    if snapshot["source"] == "live":
        refs = {value for row in rows.values()
                for value in (row["registry_receipt_ref"] or row["claim_ref"],)
                if type(value) is int and value > 0}
        additional, errors = registered_comments(refs, snapshot["comments"])
        snapshot["comments"].extend(additional)
        snapshot["receipt_lookup_errors"] = errors
        default, current = remote_snapshot(args.repo)
        if current[DIRECTOR_REF] != snapshot["manifest_sha"]:
            raise Hold("Director manifest moved during receipt reconciliation; rerun the observation")
        snapshot.update(default_branch=default, heads=current, observed_at_utc=now())
        rows, findings = inspect_manifest(snapshot)
    return snapshot, rows, findings


def director_view(args):
    if args.history:
        if not args.state_dir:
            raise Hold("Director continuity history requires --state-dir")
        with checkpoint.open_ledger(args.state_dir, git_root(args.repo)) as db:
            history = checkpoint.continuity_history(db)
        print(json.dumps(history, indent=2))
        return 0
    snapshot, rows, findings = director_snapshot(args)
    view = director.build_view(snapshot, rows, findings, read_json(args.plan) if args.plan else None)
    if args.state_dir:
        with checkpoint.open_ledger(args.state_dir, git_root(args.repo), snapshot["source"]) as db:
            previous = checkpoint.continuity(db, view)
        view["continuity"] = director.summarize_change(view, previous)
    if args.prompt:
        print(director.universal_prompt(snapshot, view, args.prompt))
    elif args.summary:
        print(f"{view['source']} Director {view['manifest_sha']} · dry-run")
        for label, value in view["metrics"].items():
            print(label.replace("_", " ") + ": " + json.dumps(value, sort_keys=True))
        for identity, row in view["assignments"].items():
            if row["holds"]:
                print(f"{identity}: {', '.join(row['holds'])}")
        if "continuity" in view:
            print(f"Changed assignments: {len(view['continuity']['changed_assignments'])}")
    else:
        print(json.dumps(view, indent=2))
    return 0


def run_cycle(args):
    snapshot, rows, findings = director_snapshot(args)
    view = director.build_view(snapshot, rows, findings, read_json(args.plan) if args.plan else None)
    report = {
        "mode": "dry-run", "dispatch_permitted": False,
        "director": view,
        "reconciliation": director.pin_proposals(
            snapshot, rows, findings, lambda old, new: ancestry(args.repo, old, new)
            if snapshot["source"] == "live" else "unknown"),
    }
    task = load_task(args.task) if args.task else None
    if args.events and (task is None or args.backend != "cli"):
        raise Hold("Event recovery requires a Codex CLI task")
    if args.recording and not args.source:
        raise Hold("A recording requires the exact package source SHA")
    with checkpoint.open_ledger(args.state_dir, git_root(args.repo), snapshot["source"]) as db:
        previous = checkpoint.continuity(db, view)
        report["continuity"] = director.summarize_change(view, previous)
        if task:
            report["task"] = new_result(task, snapshot)
            try:
                verify_task(task, snapshot, rows, findings)
                report["task"] = checkpoint.plan(db, report["task"])
                observation = adapters.recover_events(args.events) if args.events else None
                recovered = checkpoint.adapter_run(db, task["task_id"], report["task"]["task_sha256"], observation)
                report["adapter"] = adapters.preview(task, args.repo, args.backend, recovered)
            except Hold as exc:
                report["task"].update(status="held", summary=str(exc)[:1000])
        if args.recording:
            try:
                evidence = ingestion.inspect(args.recording, provenance(args))
                encoded = json.dumps(evidence, sort_keys=True).encode()
                digest = hashlib.sha256(encoded).hexdigest()
                evidence["observation_sha256"] = digest
                report["recording"] = checkpoint.ingest_evidence(
                    db, args.source, "evaluation-video", digest, evidence,
                )
            except (Hold, BadZipFile) as exc:
                report["recording"] = {"state": "held", "error": str(exc)}
        if args.ci:
            branch, sha = args.ci
            if snapshot["source"] != "live" or branch not in {BRANCH, CANDIDATE} or not SHA.fullmatch(sha):
                raise Hold("CI ingestion requires a supported branch and exact live SHA")
            try:
                evidence = ci_runs(branch, sha)
                encoded = json.dumps(evidence, sort_keys=True).encode()
                report["ci"] = checkpoint.ingest_evidence(db, sha, "github-actions",
                                                          hashlib.sha256(encoded).hexdigest(), evidence)
            except Hold as exc:
                report["ci"] = {"state": "held", "error": str(exc)}
    if args.summary:
        print(f"Dry-run operator · {view['queue_revision'] or 'historical registry'} · {view['manifest_sha']}")
        print(f"{len(view['assignments'])} assignments · {len(report['reconciliation']['proposals'])} stale pins")
        for proposal in report["reconciliation"]["proposals"]:
            print(f"{proposal['assignment_id']} · {proposal['registered_head'][:12]} → "
                  f"{proposal['observed_head'][:12]} · {proposal['ancestry']} · {proposal['disposition']}")
        for key in ("task", "adapter", "recording", "ci"):
            if key in report:
                print(f"{key.title()} {report[key].get('status') or report[key].get('action') or report[key].get('state') or 'observed'}")
                detail = report[key].get("error") or report[key].get("reason") or report[key].get("summary")
                if detail:
                    print(detail)
        if report.get("recording", {}).get("clips"):
            recording = report["recording"]
            counts = Counter(clip["media_state"] for clip in recording["clips"])
            print(f"Recording {'reviewable' if recording['reviewable'] else 'held'} · "
                  + ", ".join(f"{count} {state}" for state, count in sorted(counts.items())))
            for clip in recording["clips"]:
                if clip["run_state"] != "passed" or clip.get("audio_content", {}).get("state") == "silent":
                    tag = "silent audio" if clip.get("audio_content", {}).get("state") == "silent" else clip["run_state"]
                    print(f"{clip['id']} · {tag}")
    else:
        print(json.dumps(report, indent=2))
    return 1 if (report.get("task", {}).get("status") == "held"
                 or report.get("adapter", {}).get("available") is False
                 or (args.recording and not report.get("recording", {}).get("reviewable"))
                 or report.get("ci", {}).get("state") == "held") else 0


def operator(args):
    task = load_task(args.task)
    snapshot = load_snapshot(args, with_receipts=True)
    rows, findings = inspect_manifest(snapshot)
    verify_task(task, snapshot, rows, findings)
    result = new_result(task, snapshot)
    if args.events and args.backend != "cli":
        raise Hold("Event recovery accepts supported Codex CLI JSONL only")
    observation = adapters.recover_events(args.events) if args.events else None
    with checkpoint.open_ledger(args.state_dir, git_root(args.repo), snapshot["source"]) as db:
        recovered = checkpoint.adapter_run(db, task["task_id"], result["task_sha256"], observation)
    preview = adapters.preview(task, args.repo, args.backend, recovered)
    preview["source"] = snapshot["source"]
    print(json.dumps(preview, indent=2))
    return 0 if preview["available"] else 1


def provenance(args):
    if not SHA.fullmatch(args.source) or any(
        digest and not DIGEST.fullmatch(digest) for digest in (args.manifest_digest, args.zip_digest)
    ):
        raise Hold("Provenance requires a full source SHA and a lowercase SHA-256 digest when supplied")
    if args.package:
        return package_check(args.package, args.source, args.manifest_digest, args.build,
                             args.require, args.zip_digest)
    if args.require or args.zip_digest:
        raise Hold("Package digest and runtime path checks require a --package to inspect")
    if not args.build or not args.manifest_digest:
        raise Hold("Supply the exact --package or both --build and --manifest-digest")
    return {"source_sha": args.source, "build": args.build, "package_manifest_sha256": args.manifest_digest}


def benchmark_review(args):
    expected = provenance(args)
    report = benchmark.review(args.zip, read_json(args.coverage), expected, args.mode, args.feature)
    report["package_inventory_checked"] = bool(args.package)
    if args.package:
        report["package_archive_sha256"] = expected["archive_sha256"]
    if args.chapters:
        print("video\tstart\tend\tscenario\tstatus\ttitle")
        for item in report["chapter_index"]:
            print("\t".join((item["video"], benchmark.timestamp(item["start_ms"]),
                             benchmark.timestamp(item["end_ms"]), item["scenario"], item["status"],
                             json.dumps(item["title"], ensure_ascii=True))))
    elif args.summary:
        print(f"{'PASS' if report['passed'] else 'HELD'} · {report['format']} · {report['mode']}")
        print(f"{len(report['covered'])} covered, {len(report['missing'])} missing, "
              f"{len(report['videos'])} verified clips, {len(report['chapter_index'])} chapters")
        for status in ("failed", "skipped"):
            affected = [row["id"] for row in report["scenarios"] if row["status"] == status]
            if affected:
                print(f"{status.title()} scenarios ({len(affected)}): " + ", ".join(affected[:12]))
        if report["missing"]:
            print(f"Missing features ({len(report['missing'])}): " + ", ".join(report["missing"][:12]))
        messages = report["errors"] + report["warnings"]
        for message in messages[:20]:
            print(message)
        if len(messages) > 20 or len(report["missing"]) > 12 or len(report["scenarios"]) > 12:
            print("Use JSON output for the full review.")
    else:
        print(json.dumps(report, indent=2))
    return 0 if report["passed"] else 1


def check_package(args):
    print(json.dumps(provenance(args), indent=2))
    return 0


def audit(args):
    snapshot = load_snapshot(args, with_receipts=args.coord)
    rows, findings = inspect_manifest(snapshot)
    if args.command == "validate" and args.authority_draft:
        draft = authority_draft(snapshot, rows, findings)
        print(json.dumps(draft, indent=2))
        return 1 if any(row["blockers"] for row in draft["assignments"].values()) else 0
    report = {
        "source": snapshot["source"],
        "observed_at_utc": snapshot.get("observed_at_utc"),
        "manifest_ref": DIRECTOR_REF,
        "manifest_sha": snapshot["manifest_sha"],
        "default_branch": snapshot["default_branch"],
        "default_head": snapshot["heads"][snapshot["default_branch"]],
        "assignments": rows,
        "findings": findings,
        "counts": dict(Counter(item["level"] for item in findings)),
    }
    if args.coord:
        report["coordination"] = {
            "authorization_ref": AUTHORIZATION if owner_comment(snapshot.get("authorization")) else None,
            "infra_receipts": [
                {"id": comment.get("id"), "state": fields.get("state")}
                for comment in snapshot.get("comments", []) if owner_comment(comment)
                for fields in [dict(FIELD.findall(comment["body"]))]
                if fields.get("assignment_id") == ASSIGNMENT
                and fields.get("director_authorization_ref") == f"#{AUTHORIZATION}"
            ],
        }
    if args.command == "evidence":
        if snapshot["source"] == "fixture":
            report["checkout"] = snapshot.get("checkout")
        else:
            report["executor"] = {"os": platform.system(), "arch": platform.machine()}
            try:
                report["checkout"] = snapshot.get("checkout") or checkout(args.repo)
            except Hold as exc:
                report["checkout"] = {"error": str(exc)}
            report["tools"] = capabilities(args.repo)
        if args.ci:
            if snapshot["source"] != "live":
                raise Hold("Exact Actions lookup requires live mode")
            branch, sha = args.ci
            if not SHA.fullmatch(sha) or branch not in {BRANCH, CANDIDATE}:
                raise Hold("Provide the exact CI SHA and the infrastructure or DD03 candidate branch")
            try:
                report["ci"] = ci_runs(branch, sha)
            except Hold as exc:
                report["ci"] = {"branch": branch, "sha": sha, "error": str(exc)}
    if args.summary:
        counts = ", ".join(f"{count} {level}" for level, count in sorted(report["counts"].items()))
        print(f"{report['source']} Director {report['manifest_sha']} · {counts or 'no findings'}")
        for item in findings:
            if item["level"] != "info":
                message = f"{item['level']} {item['assignment_id']} {item['code']}: {item['reason']}"
                if item["code"] == "stale_head":
                    message += f" Expected {item['expected'][:12]}, observed {item['observed'][:12]}."
                if item.get("fields"):
                    message += " " + ", ".join(item["fields"])
                print(message)
        for name, tool in report.get("tools", {}).items():
            if tool["state"] != "ok":
                print(f"Tool {name} {tool['state']} (exit {tool['exit_code']})")
        if "ci" in report:
            ci = report["ci"]
            print(f"CI {ci['branch']} @ {ci['sha']}")
            if "error" in ci:
                print(ci["error"])
            elif not ci["runs"]:
                print("No matching runs returned")
            for run in ci.get("runs", []):
                failed = [job["name"] for job in run["jobs"] if job["conclusion"] == "failure"]
                print(f"{run['id']} {run['workflow']} {run['conclusion'] or run['status']}")
                if failed:
                    print("  Failed: " + ", ".join(failed))
    else:
        print(json.dumps(report, indent=2))
    if "error" in report.get("ci", {}):
        return 2
    return 1 if args.command == "validate" and report["counts"].get("error") else 0


def parser():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--repo", type=Path, default=Path.cwd(), help="Checkout directory")
    cli.add_argument("--manifest-sha", help="Require an exact live Director commit")
    cli.add_argument("--fixture", type=Path, help="Explicit offline observation JSON")
    sub = cli.add_subparsers(dest="command", required=True)
    dashboard = sub.add_parser("director", help="Review assignments, receipts, dependencies and continuity")
    dashboard.add_argument("--plan", type=Path, help="Optional exact-manifest dependency and maturity records")
    dashboard.add_argument("--state-dir", type=Path, help="Persist local Director continuity")
    display = dashboard.add_mutually_exclusive_group()
    display.add_argument("--summary", action="store_true")
    display.add_argument("--prompt", metavar="ASSIGNMENT", help="Draft a universal dispatch prompt")
    display.add_argument("--history", action="store_true", help="Read saved continuity offline")
    dashboard.set_defaults(run=director_view)
    adapter = sub.add_parser("operator", help="Preview a supported Codex adapter for a saved dry-run task")
    adapter.add_argument("--task", type=Path, required=True)
    adapter.add_argument("--state-dir", type=Path, required=True)
    adapter.add_argument("--backend", choices=("cli", "sdk"), default="cli")
    adapter.add_argument("--events", type=Path, help="Recover the saved task from a local Codex CLI JSONL file")
    adapter.set_defaults(run=operator)
    cycle = sub.add_parser("cycle", help="Review authority, reconcile pins, recover a task and ingest evidence")
    cycle.add_argument("--state-dir", type=Path, required=True)
    cycle.add_argument("--plan", type=Path)
    cycle.add_argument("--task", type=Path)
    cycle.add_argument("--backend", choices=("cli", "sdk"), default="cli")
    cycle.add_argument("--events", type=Path)
    cycle.add_argument("--recording", type=Path, help="Real Evaluation06 evidence ZIP")
    cycle.add_argument("--source")
    cycle.add_argument("--package", type=Path)
    cycle.add_argument("--manifest-digest")
    cycle.add_argument("--zip-digest")
    cycle.add_argument("--build")
    cycle.add_argument("--require", action="append", default=[])
    cycle.add_argument("--ci", nargs=2, metavar=("BRANCH", "SHA"))
    cycle.add_argument("--summary", action="store_true")
    cycle.set_defaults(run=run_cycle)
    for command in ("benchmark", "package-check"):
        check = sub.add_parser(command, help="Verify evidence or a packaged game without extracting it")
        check.add_argument("--source", required=True)
        check.add_argument("--package", type=Path, required=command == "package-check")
        check.add_argument("--manifest-digest", help="Expected SHA-256 of PACKAGE-MANIFEST.json")
        check.add_argument("--zip-digest", help="Expected SHA-256 of the entire game ZIP")
        check.add_argument("--build", help="Expected embedded build label")
        check.add_argument("--require", action="append", default=[], help="Additional required package path")
        if command == "package-check":
            check.set_defaults(run=check_package)
            continue
        check.add_argument("zip", type=Path)
        check.add_argument("--coverage", type=Path, required=True)
        check.add_argument("--mode", choices=("full", "new", "individual"), default="full")
        check.add_argument("--feature")
        output = check.add_mutually_exclusive_group()
        output.add_argument("--summary", action="store_true")
        output.add_argument("--chapters", action="store_true", help="Output a timestamped tab-separated chapter index")
        check.set_defaults(run=benchmark_review)
    for command in ("validate", "evidence"):
        report = sub.add_parser(command)
        formats = report.add_mutually_exclusive_group()
        formats.add_argument("--summary", action="store_true", help="Print a concise human report")
        if command == "validate":
            formats.add_argument("--authority-draft", action="store_true",
                                 help="Export a proposal-only authority comparison")
        report.add_argument("--coord", action="store_true",
                            help="Check issue #8 receipt observations for validation and evidence")
        if command == "evidence":
            report.add_argument("--ci", nargs=2, metavar=("BRANCH", "SHA"), help="Read exact Actions run metadata")
        report.set_defaults(run=audit)
    for command in ("queue", "status", "review"):
        action = sub.add_parser(command)
        action.add_argument("--state-dir", type=Path, required=True, help="Local directory outside the checkout")
        action.set_defaults(run=queue if command == "queue" else records)
        if command == "queue":
            action.add_argument("tasks", type=Path, nargs="+", help="Task JSON files in priority order")
        if command == "review":
            action.add_argument("task_id")
            action.add_argument("--executor-id", required=True)
    return cli


def main():
    args = parser().parse_args()
    try:
        if args.manifest_sha and not SHA.fullmatch(args.manifest_sha):
            raise Hold("Manifest pin must be a complete lowercase commit SHA")
        return args.run(args)
    except (Hold, OSError, sqlite3.Error, BadZipFile, ValueError, TypeError, KeyError) as exc:
        print(f"Held: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
