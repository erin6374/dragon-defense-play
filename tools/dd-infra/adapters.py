"""Dry-run reports for supported Codex APIs and offline CLI event recovery."""

import re
from pathlib import Path
from uuid import UUID

from observation import Hold, MAX_RESPONSE, probe, strict_json

OUTPUT_SCHEMA = Path(__file__).resolve().parent / "schema" / "executor-output.schema.json"
RESOURCE_CODES = {"rate_limit_exceeded", "usage_limit_reached", "insufficient_quota", "quota_exceeded", "rate_limited"}
RESOURCE_MESSAGE = re.compile(r"usage limit|rate.limit|quota exceeded|too many requests|try again at", re.I)


def resource_limited(event):
    detail = event.get("error", {})
    if not isinstance(detail, dict):
        return False
    codes = (detail.get("code"), event.get("code"))
    return any(isinstance(code, str) and code.lower() in RESOURCE_CODES for code in codes) or any(
        isinstance(message, str) and RESOURCE_MESSAGE.search(message)
        for message in (detail.get("message"), event.get("message"))
    )


def recover_events(path):
    with path.open("rb") as stream:
        raw = stream.read(MAX_RESPONSE + 1)
    if len(raw) > MAX_RESPONSE:
        raise Hold("Codex event file exceeded its size limit")
    thread = None
    state = "interrupted"
    lines = raw.splitlines()
    for number, line in enumerate(lines, 1):
        if not line.strip():
            continue
        try:
            event = strict_json(line)
        except Hold:
            if thread and number == len(lines) and not raw.endswith(b"\n"):
                break  # Interrupted processes can leave an incomplete final write.
            raise
        if not isinstance(event, dict) or not isinstance(event.get("type"), str):
            raise Hold(f"Invalid Codex event on line {number}")
        kind = event["type"]
        if kind == "thread.started":
            try:
                candidate = str(UUID(event.get("thread_id", "")))
            except (ValueError, AttributeError, TypeError) as exc:
                raise Hold("Codex thread event does not contain a UUID") from exc
            if thread is not None:
                raise Hold("Recovery input must contain one Codex CLI invocation")
            thread = candidate
        elif kind in {"turn.started", "turn.completed", "turn.failed"}:
            if thread is None:
                raise Hold("Codex turn precedes the thread event")
            if kind == "turn.failed" and (state == "resource_limited" or resource_limited(event)):
                state = "resource_limited"
            else:
                state = {"turn.started": "interrupted", "turn.completed": "completed", "turn.failed": "failed"}[kind]
        elif kind == "error" and state != "completed":
            if state == "resource_limited" or resource_limited(event):
                state = "resource_limited"
            else:
                state = "failed"
    if thread is None:
        if state == "resource_limited":
            raise Hold("Codex reported a resource limit before creating a thread")
        raise Hold("No supported Codex CLI thread.started event found")
    return {"thread_id": thread, "state": state}


def preview(task, cwd, backend, recovery):
    cwd = cwd.resolve()
    complete = bool(recovery and recovery["state"] == "completed")
    limited = bool(recovery and recovery["state"] == "resource_limited")
    action = "inspect" if complete else "hold" if limited else "resume" if recovery else "start"
    result = {
        "mode": "dry-run", "dispatch_permitted": False, "backend": backend,
        "task_id": task["task_id"], "expected_head": task["expected_head"],
        "action": action, "recovery": recovery,
    }
    if limited:
        return dict(result, available=False, reason="Codex reported a resource limit. Recovery needs a fresh operator decision.")
    if not complete:
        result["stdin_preview"] = (
            f"Review {task['assignment_id']} at {task['repository']} on {task['branch']} "
            f"at {task['expected_head']}. Verify Director manifest {task['manifest_sha']} "
            f"and receipt #{task['receipt_ref']} before any work. Read-only scope.\n\n"
            f"Task objective: {task['objective']}"
        )
    if backend == "cli":
        args = ["codex", "exec", "--sandbox", "read-only", "--cd", str(cwd)]
        help_args = [*args, "resume", "--help"] if action == "resume" else [*args, "--help"]
        observation, stdout = probe(help_args, cwd)
        flags = all(flag in stdout for flag in ("--json", "--output-schema"))
        result["available"] = observation["state"] == "ok" and flags
        result["capability"] = observation
        if not complete and result["available"]:
            if action == "resume":
                args += ["resume"]
            args += ["--json", "--output-schema", str(OUTPUT_SCHEMA)]
            if action == "resume":
                args.append(recovery["thread_id"])
            result["argv_preview"] = [*args, "-"]
    else:
        observation, _ = probe(["node", "-e", "require.resolve('@openai/codex-sdk')"], cwd)
        result["available"] = observation["state"] == "ok"
        result["capability"] = observation
        if not complete:
            result["sdk_preview"] = {
                "client": "@openai/codex-sdk",
                "method": "resumeThread" if action == "resume" else "startThread",
                "thread_id": recovery["thread_id"] if recovery else None,
                "thread_options": {"workingDirectory": str(cwd), "sandboxMode": "read-only",
                                   "approvalPolicy": "never", "networkAccessEnabled": False},
                "turn_method": "run",
                "output_schema_path": str(OUTPUT_SCHEMA),
            }
    return result
