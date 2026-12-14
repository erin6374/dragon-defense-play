"""Build and verify an offline-playable integration ZIP from a clean checkout.

This is a packaging gate, not a release authorization.
"""
import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import zipfile

from runtime_package import MANIFEST, verify_runtime

ROOT = Path(__file__).resolve().parents[1]
RUNTIME_DIRS = {"assets", "broad-street", "campaign", "dragon-lab", "src", "vendor"}
ROOT_FILES = {
    "index.html", "build-info.json", "model-inspector.html",
    "manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png",
    "PLAY-DRAGON-DEFENSE.cmd", "START-HERE.txt", "INTEGRATION-PREVIEW.md",
}
TOOL_FILES = {"tools/launch-integration-preview.py", "tools/windows-preview-server.py",
              "tools/launch-preview10-rollback.py", "tools/runtime_package.py"}
REQUIRED = ROOT_FILES | TOOL_FILES | {
    "src/game.js", "src/core/build-info.js",
    "vendor/three/build/three.module.js",
    "broad-street/mapped-data.json",
    "assets/tech-freire-original.fbx",
    "assets/tech-freire-play-mesh-v1.bin",
    "campaign/chapter1.html", "campaign/chapter2.html",
    "campaign/chapters3-4.html",
}

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def included(name):
    return name in ROOT_FILES or name in TOOL_FILES or name.split("/", 1)[0] in RUNTIME_DIRS


class ModuleScripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.import_map = {}
        self.active = None

    def handle_starttag(self, tag, attrs):
        if tag == "script":
            attrs = dict(attrs)
            kind = attrs.get("type")
            self.active = {"kind": kind, "src": attrs.get("src"), "source": ""} if kind in {"module", "importmap"} else None

    def handle_data(self, data):
        if self.active is not None:
            self.active["source"] += data

    def handle_endtag(self, tag):
        if tag != "script" or self.active is None:
            return
        kind = self.active.pop("kind")
        if kind == "module":
            self.scripts.append(self.active)
        else:
            self.import_map = json.loads(self.active["source"])
        self.active = None


def static_module_graph(files):
    pages = []
    for page in ("index.html", "model-inspector.html", "dragon-lab/index.html"):
        if page not in files:
            continue
        html = ModuleScripts()
        html.feed((ROOT / page).read_text(encoding="utf-8"))
        if html.scripts:
            # Follow the entry points used only by the benchmark and R02 startup.
            additional = ["src/core/evaluation-panel.js", "src/rendering/r02-a04-host.mjs"] if page == "index.html" else []
            pages.append({"page": page, "scripts": html.scripts, "importMap": html.import_map, "additional": additional})
    result = subprocess.check_output(
        ["node", "--disable-warning=ExperimentalWarning", "--experimental-vm-modules",
         str(ROOT / "tools/package-module-graph.mjs"), str(ROOT)],
        input=json.dumps({"files": files, "pages": pages}).encode("utf-8"),
    )
    return json.loads(result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--extract", required=True, type=Path)
    args = parser.parse_args()
    output, extract = args.output.resolve(), args.extract.resolve()
    if git("status", "--porcelain", "--untracked-files=no").strip():
        raise SystemExit("Tracked checkout must be clean")
    commit = git("rev-parse", "HEAD").decode().strip()
    info = json.loads((ROOT / "build-info.json").read_text(encoding="utf-8"))
    runtime_info = (ROOT / "src/core/build-info.js").read_text(encoding="utf-8")
    for field in ("version", "build"):
        value = re.search(rf'"{field}"\s*:\s*("[^"]+")', runtime_info)
        if not value or json.loads(value[1]) != info[field]:
            raise SystemExit(f"Runtime {field} must match build-info.json")
    version = info["version"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+-integration\.[0-9]+", version):
        raise SystemExit("Unexpected integration version")
    files = sorted(n.decode("utf-8") for n in git("ls-files", "-z").split(b"\0") if n and included(n.decode("utf-8")))
    if REQUIRED - set(files):
        raise SystemExit(f"Missing required runtime files: {sorted(REQUIRED - set(files))}")
    if version == "5.5.0-integration.11":
        required_park13 = {
            "broad-street/park13-integration/" + name for name in (
                "park13-GIS-precise-20261127.json", "park13-southern-20261127.json",
                "park13-public-realm-20261127.json", "park13-southern-realm-full-20261127.json",
                "park13-diamond-seam-20261127.json", "park13-campus-links-20261127.json",
                "park13-background.mjs", "watts-antigravity.mjs")
        } | {"src/rendering/park13-expansion.js", "src/rendering/park13-breach.js",
             "src/rendering/park13-fragments.js"}
        if required_park13 - set(files):
            raise SystemExit(f"Missing Preview 11 runtime: {sorted(required_park13 - set(files))}")
    for key in ("schoolFBX", "schoolPlayMesh"):
        source = info["sources"][key]
        if sha((ROOT / source["path"]).read_bytes()) != source["sha256"]:
            raise SystemExit(f"Source asset hash mismatch: {key}")
    output.mkdir(parents=True, exist_ok=True)
    extract.mkdir(parents=True, exist_ok=True)
    if any(extract.iterdir()):
        raise SystemExit("Extraction directory must be empty")
    archive = output / f"Dragon-Defense-{version}-{commit[:12]}.zip"
    manifest = {"version": version, "build": info["build"], "commit": commit,
                "primaryLauncher": "PLAY-DRAGON-DEFENSE.cmd",
                "status": "candidate packaging evidence; not release certification",
                "staticModules": static_module_graph(files), "files": {}}
    def put(z, name, data):
        entry = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
        entry.compress_type = zipfile.ZIP_DEFLATED
        entry.external_attr = 0o100644 << 16
        z.writestr(entry, data, compresslevel=6)
    with zipfile.ZipFile(archive, "w") as z:
        for name in files:
            rel = PurePosixPath(name)
            path = ROOT / name
            if rel.is_absolute() or ".." in rel.parts or path.is_symlink() or not path.is_file():
                raise SystemExit(f"Unsafe or missing runtime path: {name}")
            data = path.read_bytes()
            if data.startswith(b"version https://git-lfs.github.com/spec/v1"):
                raise SystemExit(f"Unresolved Git LFS pointer: {name}")
            manifest["files"][name] = {"bytes": len(data), "sha256": sha(data)}
            put(z, name, data)
        put(z, MANIFEST, (json.dumps(manifest, indent=2, sort_keys=True)+"\n").encode())
    with zipfile.ZipFile(archive) as z:
        if z.testzip() is not None:
            raise SystemExit("ZIP integrity failure")
        if set(z.namelist()) != set(files + [MANIFEST]):
            raise SystemExit("ZIP inventory differs from manifest")
        z.extractall(extract)
    game = extract
    if verify_runtime(game) != manifest:
        raise SystemExit("Extracted manifest differs from the package inventory")
    result = {"archive": archive.name, "sha256": sha(archive.read_bytes()),
              "bytes": archive.stat().st_size, "files": len(files), "version": version,
              "build": info["build"], "commit": commit, "extractedRoot": str(game),
              "primaryLauncher": manifest["primaryLauncher"],
              "integrityPassed": True, "releaseCertified": False}
    (output / "package-report.json").write_text(json.dumps(result, indent=2)+"\n", encoding="utf-8")
    print(json.dumps(result))

if __name__ == "__main__":
    main()
