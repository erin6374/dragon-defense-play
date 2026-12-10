"""Verify the extracted game before starting its local server."""
import hashlib
import json
from pathlib import PurePosixPath


MANIFEST = "PACKAGE-MANIFEST.json"


def verify_runtime(root):
    manifest_path = root / MANIFEST
    if not manifest_path.is_file():
        if (root / ".git").exists():
            return None
        raise ValueError(f"Missing {MANIFEST}")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        raise ValueError("Invalid package manifest")
    commit = manifest.get("commit", "")
    if not isinstance(commit, str) or len(commit) != 40 or any(letter not in "0123456789abcdef" for letter in commit):
        raise ValueError("Package manifest is missing its source commit")
    files = manifest.get("files")
    pages = manifest.get("staticModules")
    if not isinstance(files, dict) or not files or not isinstance(pages, dict) or not pages.get("index.html"):
        raise ValueError("Package manifest is missing its file inventory or startup module graph")

    missing, changed = [], []
    for page, modules in pages.items():
        if not isinstance(modules, list) or not all(isinstance(name, str) for name in modules):
            raise ValueError(f"Invalid module graph for {page}")
        missing.extend(name for name in [page, *modules] if name not in files)
    for name, expected in files.items():
        rel = PurePosixPath(name)
        if not rel.parts or rel.is_absolute() or ".." in rel.parts or "\\" in name or ":" in name:
            raise ValueError(f"Invalid path in package manifest: {name}")
        path = root / name
        if not path.is_file():
            missing.append(name)
            continue
        if path.stat().st_size != expected["bytes"]:
            changed.append(name)
            continue
        with path.open("rb") as stream:
            digest = hashlib.sha256()
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
        if digest.hexdigest() != expected["sha256"]:
            changed.append(name)

    problems = [f"Missing file: {name}" for name in sorted(set(missing))]
    problems.extend(f"File differs from the archive manifest: {name}" for name in changed)
    if problems:
        raise ValueError("\n".join(problems))
    return manifest
