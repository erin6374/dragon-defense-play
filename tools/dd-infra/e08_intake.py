"""Verify specialist intake against exact Git objects without applying patches."""

import subprocess
from pathlib import Path

from observation import Hold, require_git, strict_json

HERE = Path(__file__).resolve().parent / "e08"


def run_probe(checkout, script, vendor=False):
    command = ["node"]
    if vendor:
        command += ["--import", str(checkout / "tests/three-vendor-hook.mjs")]
    result = subprocess.run([*command, str(HERE / script), str(checkout)], cwd=checkout,
                            timeout=90, text=True, capture_output=True)
    if result.returncode:
        raise Hold(f"{script} failed: {result.stderr[-1200:]}")
    return strict_json(result.stdout)


def blob(tree, path):
    row = require_git(tree[0], "ls-tree", tree[1], "--", path).strip()
    return row.split("\t", 1)[0].split()[2] if row else None


def inspect_intake(candidate, candidate_sha, specialist, specialist_sha, patch_base):
    # Include only runtime changes in the compatibility gate. Specialist tests run separately.
    paths = require_git(specialist, "diff", "--name-only", "-z", patch_base, specialist_sha, "--", "src").split("\0")
    paths = sorted(filter(None, paths))
    if not paths:
        raise Hold("The specified specialist BASE..HEAD contains no runtime patch")
    base = (specialist, patch_base)
    topic = (specialist, specialist_sha)
    host = (candidate, candidate_sha)
    files = []
    for path in paths:
        base_blob, topic_blob, host_blob = (blob(tree, path) for tree in (base, topic, host))
        if host_blob == topic_blob:
            state = "already-identical"
        elif host_blob == base_blob:
            state = "exact-base"
        else:
            state = "host-diverged"
        files.append({"path": path, "state": state, "base_blob": base_blob,
                      "candidate_blob": host_blob, "specialist_blob": topic_blob})
    patch = require_git(specialist, "diff", "--binary", "--full-index", patch_base, specialist_sha, "--", "src")
    # --check reads the candidate's existing files and reports failed hunks. No patch is applied.
    applicability = subprocess.run(["git", "apply", "--check", "-"], cwd=candidate, text=True,
                                   input=patch, capture_output=True, timeout=30)
    evidence = run_probe(specialist, "dd06-intake.mjs", vendor=True)
    groups = {}
    for name in ("viewer", "opposite-candidate"):
        rows = [row for row in evidence["owners"] if row["frontage"] == name]
        groups[name] = {"total": len(rows), "isolated_roof_trace": sum(row["independently_traceable"] for row in rows),
                        "untested_or_conflicting": [row["id"] for row in rows if not row["independently_traceable"]]}
    direct = applicability.returncode == 0 and all(row["state"] != "host-diverged" for row in files)
    owners_ok = not evidence["duplicate_aliases"] and all(not group["untested_or_conflicting"]
                                                         for group in groups.values())
    summary = {"schema": "dd-e08-dd06-intake-1", "candidate_sha": candidate_sha,
               "specialist_sha": specialist_sha, "patch_base_sha": patch_base, "patch_paths": files,
               "direct_apply": direct, "git_apply_check": {"exit_code": applicability.returncode,
                                                            "stderr": applicability.stderr.splitlines()},
               "owner_groups": groups, "opposite_admission": "isolated-candidates-only",
               **evidence}
    summary["reviewable_for_host_intake"] = direct and owners_ok and evidence["lifecycle"]["passed"]
    return summary
