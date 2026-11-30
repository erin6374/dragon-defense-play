"""Exercise actual extracted Preview 11 Windows launchers and pinned rollback.

No source changes, no installation, no automatic release. Run only on Windows.
The previous package is constructed from its original, pinned source checkout.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import sys
import time
from urllib.request import urlopen
import zipfile

ROLLBACK = "9603dcd0ff83867d25d435749354ca1681a0834b"

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def load(path):
    return json.loads(path.read_text(encoding="utf-8"))

def verify_files(root, manifest):
    for name, entry in manifest["files"].items():
        p = root / name
        if not p.is_file() or p.stat().st_size != entry["bytes"] or digest(p) != entry["sha256"]:
            raise RuntimeError(f"Invalid extracted runtime file: {name}")

def extract_package(folder, dest, sha, version):
    report = load(folder / "package-report.json")
    archive = folder / report["archive"]
    if report["commit"] != sha or report["version"] != version or report["integrityPassed"] is not True:
        raise RuntimeError("Package provenance mismatch")
    if archive.name != report["archive"] or digest(archive) != report["sha256"]:
        raise RuntimeError("Archive digest mismatch")
    prefix = f"Dragon-Defense-{version}/"
    with zipfile.ZipFile(archive) as z:
        names = z.namelist()
        if len(names) != len(set(names)) or z.testzip() is not None:
            raise RuntimeError("Invalid ZIP inventory")
        for entry in z.infolist():
            path = PurePosixPath(entry.filename)
            if path.is_absolute() or ".." in path.parts or "\\" in entry.filename or ":" in entry.filename or stat.S_ISLNK(entry.external_attr >> 16) or not entry.filename.startswith(prefix):
                raise RuntimeError("Unsafe archive member")
        manifest = json.loads(z.read(prefix + "PACKAGE-MANIFEST.json"))
        if manifest["commit"] != sha or manifest["version"] != version or set(names) != {prefix + name for name in [*manifest["files"], "PACKAGE-MANIFEST.json"]}:
            raise RuntimeError("Archive manifest mismatch")
        z.extractall(dest)
    root = dest / prefix
    verify_files(root, manifest)
    return root, report, manifest

def smoke(root, label, mode, version, out, browser_script, rollback_launcher):
    # Real .cmd execution from a directory containing spaces for Preview 11.
    # The unmodified Preview 10 launcher has no CLI forwarding in its .cmd;
    # run its original Python entrypoint with a process-local MIME compatibility mapping.
    args = (["cmd.exe", "/d", "/c", "PLAY-PARK13-PREVIEW.cmd" if mode == "expansion" else "PLAY-INTEGRATION-PREVIEW.cmd", "--port", "0", "--no-browser"]
            if mode != "rollback" else [sys.executable, str(rollback_launcher), str(root), "--port", "0", "--no-browser"])
    log = out / (label + "-launcher.log")
    with log.open("wb") as stream:
        process = subprocess.Popen(args, cwd=root, stdin=subprocess.DEVNULL, stdout=stream, stderr=subprocess.STDOUT,
                                   creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
        try:
            deadline = time.monotonic() + 45
            url = None
            while time.monotonic() < deadline and process.poll() is None:
                match = re.search(r"http://127\.0\.0\.1:\d+/[^\s]*", log.read_text(encoding="utf-8", errors="replace"))
                if match:
                    url = match.group(0)
                    break
                time.sleep(.25)
            if not url or ("?park13=1" in url) != (mode == "expansion"):
                raise RuntimeError(f"{label}: launcher did not report the correct URL")
            base = url.split("?")[0]
            with urlopen(base + "build-info.json", timeout=10) as r:
                info = json.load(r)
                if info["version"] != version or "no-store" not in r.headers.get("Cache-Control", ""):
                    raise RuntimeError("Wrong build served or stale caching allowed")
            for name in ["index.html", "src/game.js", "vendor/three/build/three.module.js", "assets/tech-freire-play-mesh-v1.bin"]:
                with urlopen(base + name, timeout=15) as r:
                    if r.status != 200 or hashlib.sha256(r.read()).hexdigest() != digest(root / name):
                        raise RuntimeError(f"Served bytes differ: {name}")
                    if name.endswith(".js") and r.headers.get_content_type() not in ("text/javascript", "application/javascript"):
                        raise RuntimeError(f"Invalid JavaScript MIME type: {name}")
            if mode == "rollback" and "original archive unchanged" not in log.read_text(encoding="utf-8", errors="replace"):
                raise RuntimeError("Missing rollback compatibility evidence")
            # Verify an actual ES module with .mjs suffix as well as .js.
            module = "broad-street/" + next(p.name for p in sorted((root / "broad-street").glob("*.mjs")))
            with urlopen(base + module, timeout=15) as r:
                if r.headers.get_content_type() not in ("text/javascript", "application/javascript") or hashlib.sha256(r.read()).hexdigest() != digest(root / module):
                    raise RuntimeError("Invalid .mjs MIME or bytes")
            browser_output = out / (label + "-browser.json")
            subprocess.run(["node", str(browser_script), url, version, str(browser_output)], check=True, timeout=240)
            return {"label": label, "mode": mode, "version": version, "url": url, "browser": load(browser_output), "command": args,
                    "rollbackCompatibility": "process-local-mime" if mode == "rollback" else None}
        finally:
            subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source")
    parser.add_argument("candidate", type=Path)
    parser.add_argument("rollback", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    evidence = {"source": args.source, "passed": False, "launcherSmoke": False,
                "rollbackVerified": False, "platform": sys.platform, "checks": []}
    try:
        if sys.platform != "win32" or not re.fullmatch(r"[a-f0-9]{40}", args.source):
            raise RuntimeError("Exact candidate and Windows runner required")
        root, package, manifest = extract_package(args.candidate, out / "Candidate extracted with spaces", args.source, "5.5.0-integration.11")
        old, previous, old_manifest = extract_package(args.rollback, out / "Previous preview with spaces", ROLLBACK, "5.5.0-integration.10")
        evidence.update(archive=package["archive"], sha256=package["sha256"], version=package["version"],
                        rollbackSource=ROLLBACK, rollbackArchive=previous["archive"], rollbackSHA256=previous["sha256"])
        browser_script = Path(__file__).resolve().parent / "park13-windows-smoke.mjs"
        rollback_launcher = root / "tools/launch-preview10-rollback.py"
        for folder, label, mode, version in [(root, "baseline", "baseline", package["version"]),
                                               (root, "expansion", "expansion", package["version"]),
                                               (old, "rollback", "rollback", previous["version"]),
                                               (root, "candidate-relaunch", "expansion", package["version"])]:
            evidence["checks"].append(smoke(folder, label, mode, version, out, browser_script, rollback_launcher))
        verify_files(root, manifest)
        verify_files(old, old_manifest)
        evidence.update(launcherSmoke=True, rollbackVerified=True, passed=True)
    except Exception as error:
        evidence["error"] = str(error)
        raise
    finally:
        (out / "package.json").write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()
