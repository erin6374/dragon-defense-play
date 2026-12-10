#!/usr/bin/env python3
"""Validate Director authority, plan dry-run milestones and collect evidence."""

import argparse
import hashlib
import json
import platform
import re
import sqlite3
import sys
from collections import Counter
from pathlib import Path

# A read-only report should keep a clean checkout clean.
sys.dont_write_bytecode = True

from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import ValidationError

import checkpoint
from observation import (
    ASSIGNMENT, AUTHORIZATION, BRANCH, CANDIDATE, DIRECTOR_REF, SHA, Hold,
    capabilities, checkout, ci_runs, collect, now, probe, read_json,
)
from registry import FIELD, authority_draft, inspect_manifest, owner_comment, verify_task

HERE = Path(__file__).resolve().parent
MAX_TASKS = 20
TASK_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,79}\Z")
PATH_COMPONENT = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_.-]*\Z")


def validate(kind, data):
    schema = read_json(HERE / "schema" / f"{kind}.schema.json")
    try:
        Draft202012Validator(schema, format_checker=FormatChecker()).validate(data)
    except ValidationError as exc:
        location = ".".join(map(str, exc.absolute_path)) or "<root>"
        raise Hold(f"Invalid {kind} at {location} ({exc.validator})") from exc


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
    except (Hold, OSError, sqlite3.Error, ValueError, TypeError, KeyError) as exc:
        print(f"Held: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
