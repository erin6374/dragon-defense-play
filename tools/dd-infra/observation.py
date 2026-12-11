"""Read-only observations from Git, GitHub and installed tools."""

import json
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

REPOSITORY = "erin6374/dragon-defense-play"
REMOTE = f"https://github.com/{REPOSITORY}.git"
API = f"https://api.github.com/repos/{REPOSITORY}"
DIRECTOR_REF = "director/preview12-assignments"
ISSUE = 8
AUTHORIZATION = 7592013430
ASSIGNMENT = "P13-DD-INFRA-CODEX"
BRANCH = "work/preview13-codex-infrastructure"
CANDIDATE = "candidate/dd03-fc-playable"
SHA = re.compile(r"[0-9a-f]{40}\Z")
MAX_RESPONSE = 4_000_000
MAX_RECEIPT_PAGES = 10


class Hold(Exception):
    """A failed observation or a preflight hold."""


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def strict_json(raw):
    def unique(pairs):
        obj = {}
        for key, value in pairs:
            if key in obj:
                raise Hold(f"Duplicate JSON key: {key}")
            obj[key] = value
        return obj

    def invalid_constant(_):
        raise Hold("Invalid numeric constant in JSON")

    try:
        return json.loads(raw, object_pairs_hook=unique, parse_constant=invalid_constant)
    except (ValueError, UnicodeError) as exc:
        raise Hold("Invalid JSON response or file") from exc


def read_json(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(MAX_RESPONSE + 1)
    if len(raw) > MAX_RESPONSE:
        raise Hold("JSON input exceeded the size limit")
    return strict_json(raw)


def probe(argv, cwd, timeout=10, include_stderr=False):
    try:
        result = subprocess.run(
            argv, cwd=cwd, capture_output=True, text=True, errors="replace", timeout=timeout
        )
    except subprocess.TimeoutExpired:
        return {"state": "timeout", "exit_code": None}, ""
    except OSError:
        return {"state": "unavailable", "exit_code": None}, ""
    state = "ok" if result.returncode == 0 else "failed"
    output = result.stdout + result.stderr if include_stderr else result.stdout
    return {"state": state, "exit_code": result.returncode}, output


def require_git(cwd, *args):
    probe_result, output = probe(["git", *args], cwd, timeout=30)
    if probe_result["state"] != "ok":
        raise Hold(f"Git {args[0]}: {probe_result['state']} ({probe_result['exit_code']})")
    return output


def ancestry(cwd, previous, observed):
    if not all(isinstance(value, str) and SHA.fullmatch(value) for value in (previous, observed)):
        raise Hold("Commit ancestry requires two exact SHA pins")
    result, _ = probe(["git", "merge-base", "--is-ancestor", previous, observed], cwd)
    if result["state"] == "ok":
        return "fast_forward"
    if result["exit_code"] == 1 and not checkout(cwd)["shallow"]:
        return "not_fast_forward"
    return "unknown"


def get_json(url):
    endpoint = urlsplit(url).path
    request = Request(url, headers={"User-Agent": "dragon-defense-infra/1", "Accept": "application/json"})
    try:
        with urlopen(request, timeout=15) as response:
            raw = response.read(MAX_RESPONSE + 1)
            more = 'rel="next"' in response.headers.get("Link", "")
    except HTTPError as exc:
        raise Hold(f"GitHub read {endpoint} failed (HTTP {exc.code})") from exc
    except OSError as exc:
        raise Hold(f"GitHub read {endpoint} failed ({type(exc).__name__})") from exc
    if len(raw) > MAX_RESPONSE:
        raise Hold("GitHub response exceeded the size limit")
    return strict_json(raw), more


def remote_snapshot(cwd):
    output = require_git(cwd, "ls-remote", "--symref", REMOTE, "HEAD", "refs/heads/*")
    heads = {}
    default = None
    for line in output.splitlines():
        value, ref = line.split("\t", 1)
        if ref == "HEAD" and value.startswith("ref: refs/heads/"):
            default = value.removeprefix("ref: refs/heads/")
        if ref.startswith("refs/heads/") and SHA.fullmatch(value):
            heads[ref.removeprefix("refs/heads/")] = value
    if not default or default not in heads or DIRECTOR_REF not in heads:
        raise Hold("Remote default branch or live Director ref could not be resolved")
    return default, heads


def checkout(cwd):
    origin = require_git(cwd, "remote", "get-url", "origin").strip()
    origin_matches = origin in {
        REMOTE, REMOTE.removesuffix(".git"), f"git@github.com:{REPOSITORY}.git",
        f"ssh://git@github.com/{REPOSITORY}.git",
    }
    return {
        "origin_matches": origin_matches,
        "head": require_git(cwd, "rev-parse", "HEAD").strip(),
        "branch": require_git(cwd, "branch", "--show-current").strip() or None,
        "dirty": bool(require_git(cwd, "status", "--porcelain", "--untracked-files=normal")),
        "shallow": require_git(cwd, "rev-parse", "--is-shallow-repository").strip() == "true",
    }


def coordination_comments():
    authorization, _ = get_json(f"{API}/issues/comments/{AUTHORIZATION}")
    valid = (
        isinstance(authorization, dict)
        and authorization.get("id") == AUTHORIZATION
        and authorization.get("issue_url") == f"{API}/issues/{ISSUE}"
        and authorization.get("user", {}).get("login") == REPOSITORY.split("/")[0]
        and isinstance(authorization.get("created_at"), str)
    )
    if not valid:
        raise Hold("Director authorization comment could not be corroborated")
    comments = []
    for page in range(1, MAX_RECEIPT_PAGES + 1):
        query = urlencode({"since": authorization["created_at"], "per_page": 100, "page": page})
        batch, more = get_json(f"{API}/issues/{ISSUE}/comments?{query}")
        if not isinstance(batch, list):
            raise Hold("Unexpected coordination comment response")
        comments.extend(batch)
        if not more:
            return authorization, comments
    raise Hold("Coordination comment scan incomplete at its page limit")


def registered_comments(identifiers, known):
    """Resolve exact historical receipt/claim IDs omitted from the recent issue window."""
    observed = {comment.get("id") for comment in known if isinstance(comment, dict)}
    targets = sorted(set(identifiers) - observed)
    if len(targets) > 60:
        raise Hold("Too many unresolved registry references for one Director observation")

    def lookup(ref):
        try:
            comment, _ = get_json(f"{API}/issues/comments/{ref}")
            if not isinstance(comment, dict) or comment.get("id") != ref:
                raise Hold("Response did not identify the requested comment")
            return ref, comment, None
        except Hold as exc:
            return ref, None, str(exc)

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lookup, targets))
    return ([comment for _, comment, _ in results if comment is not None],
            {ref: error for ref, _, error in results if error is not None})


def collect(cwd, expected_manifest=None, with_receipts=False):
    default, heads = remote_snapshot(cwd)
    manifest_sha = heads[DIRECTOR_REF]
    if expected_manifest and manifest_sha != expected_manifest:
        raise Hold(f"Director manifest moved to {manifest_sha}; reverify authorization")
    path = f"https://raw.githubusercontent.com/{REPOSITORY}/{manifest_sha}/director/assignments.json"
    manifest, _ = get_json(path)
    result = {
        "source": "live", "observed_at_utc": now(), "default_branch": default,
        "manifest_sha": manifest_sha, "manifest": manifest, "heads": heads,
    }
    if with_receipts:
        result["authorization"], result["comments"] = coordination_comments()
        try:
            result["checkout"] = checkout(cwd)
        except Hold as exc:
            result["checkout"] = {"error": str(exc)}
        # A concurrent ref update during the separate API reads invalidates this sample.
        _, current = remote_snapshot(cwd)
        for ref in (DIRECTOR_REF, BRANCH):
            if current.get(ref) != heads.get(ref):
                raise Hold(f"Remote ref changed during preflight: {ref}")
    return result


def ci_runs(branch, sha):
    query = urlencode({"branch": branch, "head_sha": sha, "per_page": 50})
    response, more = get_json(f"{API}/actions/runs?{query}")
    if more or not isinstance(response, dict) or not isinstance(response.get("workflow_runs"), list):
        raise Hold("CI run observation incomplete")
    runs = []
    for run in response["workflow_runs"]:
        if run.get("head_sha") != sha or run.get("head_branch") != branch:
            raise Hold("GitHub returned a CI run with a different branch or commit")
        run_id = run["id"]
        jobs, more_jobs = get_json(f"{API}/actions/runs/{run_id}/jobs?per_page=100")
        artifacts, more_artifacts = get_json(f"{API}/actions/runs/{run_id}/artifacts?per_page=100")
        if more_jobs or more_artifacts:
            raise Hold(f"CI details for run {run_id} exceeded the page limit")
        runs.append({
            "id": run_id, "workflow": run["path"], "event": run["event"],
            "attempt": run["run_attempt"], "status": run["status"], "conclusion": run["conclusion"],
            "jobs": [
                {"id": job["id"], "name": job["name"], "conclusion": job["conclusion"],
                 "failed_steps": [step["name"] for step in job.get("steps", [])
                                  if step["conclusion"] == "failure"]}
                for job in jobs["jobs"]
            ],
            "artifacts": [
                {key: artifact.get(key) for key in (
                    "id", "name", "size_in_bytes", "expired", "digest", "expires_at"
                )}
                for artifact in artifacts["artifacts"]
            ],
        })
    return {"branch": branch, "sha": sha, "runs": runs}


def capabilities(cwd):
    probes = {
        "git": ["git", "--version"],
        "gh": ["gh", "--version"],
        "node": ["node", "--version"],
        "codex": ["codex", "--version"],
        "codex_exec": ["codex", "exec", "--help"],
        "codex_resume": ["codex", "exec", "resume", "--help"],
        "codex_sdk": ["node", "-e", "require.resolve('@openai/codex-sdk')"],
        "ffprobe": ["ffprobe", "-version"],
        "ffmpeg": ["ffmpeg", "-version"],
    }
    report = {}
    for name, argv in probes.items():
        result, output = probe(argv, cwd)
        if name in {"git", "gh", "node", "codex", "ffprobe", "ffmpeg"} and result["state"] == "ok":
            result["version"] = next(iter(output.splitlines()), "")[:120]
        if name == "codex_exec" and result["state"] == "ok":
            result["supported_flags"] = [flag for flag in ("--json", "--output-schema", "--sandbox") if flag in output]
        report[name] = result
    return report
