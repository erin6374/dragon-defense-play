"""Boot the extracted combined preview through both Windows commands."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
report = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
game = Path(report["extractedRoot"])
manifest_bytes = (game / "PACKAGE-MANIFEST.json").read_bytes()
manifest = json.loads(manifest_bytes)
assert report["integrityPassed"]
assert manifest["commit"] == report["commit"] == os.environ["QA_SOURCE_SHA"]
source_info = json.loads((ROOT / "build-info.json").read_text(encoding="utf-8"))
for key in ("version", "build"):
    assert manifest[key] == source_info[key]
preview_query = "c02" if manifest["build"].startswith("preview13-c02-") else "c01"
print("Runtime manifest SHA-256:", hashlib.sha256(manifest_bytes).hexdigest(), flush=True)

for name, mode, extra_query in (
    ("PLAY-INTEGRATION-PREVIEW.cmd", [], {}),
    ("PLAY-PARK13-PREVIEW.cmd", ["--park13"], {"park13": ["1"]}),
    ("PLAY-C02-COMBINED.cmd", ["--combined-c02"], {"archExp": ["1"], "perf01": ["1"]}),
    ("PLAY-C02-SHOWCASE.cmd", ["--showcase-c02"], {"archExp": ["1"], "perf01": ["1"], "showcase": ["1"]}),
):
    flags = ["--port", "0", "--no-browser"]
    if os.name == "nt":
        command = ["cmd.exe", "/d", "/c", name, *flags]
    else:
        command = [sys.executable, "tools/launch-integration-preview.py", "--preview13", *flags, *mode]
    log = Path(sys.argv[1]).with_name(name + ".log")
    with log.open("wb") as stream:
        process = subprocess.Popen(command, cwd=game, stdin=subprocess.DEVNULL,
                                   stdout=stream, stderr=subprocess.STDOUT)
        try:
            deadline = time.monotonic() + 45
            url = None
            while time.monotonic() < deadline and process.poll() is None:
                match = re.search(r"http://127\.0\.0\.1:\d+/[^\s]*",
                                  log.read_text(encoding="utf-8", errors="replace"))
                if match:
                    url = match.group(0)
                    break
                time.sleep(.25)
            if not url:
                raise RuntimeError(log.read_text(encoding="utf-8", errors="replace"))
            query = {preview_query: ["1"], "a04Family": ["1"], **extra_query}
            assert parse_qs(urlsplit(url).query) == query, url
            base = url.split("?")[0]
            with urlopen(base + "__build", timeout=10) as response:
                info = json.load(response)
            for key in ("version", "build"):
                assert info[key] == manifest[key]
            paths = ["src/game.js", "assets/tech-freire-play-mesh-v1.bin",
                     "broad-street/park13-integration/park13-background.mjs"]
            if mode in (["--combined-c02"], ["--showcase-c02"]):
                paths += ["assets/models/expanded-architecture/buildings.json", "assets/models/t044/models/packed.glb.gz",
                          "src/rendering/perf01/startup.js"]
            for path in paths:
                with urlopen(base + path, timeout=15) as response:
                    assert hashlib.sha256(response.read()).hexdigest() == manifest["files"][path]["sha256"]
                    if path.endswith((".js", ".mjs")):
                        assert response.headers.get_content_type() in ("text/javascript", "application/javascript")
            smoke = ["node", str(ROOT / "qa/preview13-c01-browser.mjs"), url, "--smoke-only"]
            print("EXTRACTED_STARTUP", urlsplit(url).query, flush=True)
            try:
                subprocess.run(smoke, check=True, timeout=210, cwd=log.parent)
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
                if name == "PLAY-INTEGRATION-PREVIEW.cmd":
                    from urllib.parse import urlunsplit
                    with (log.parent / "served-comparison.log").open("wb") as comparison_log:
                        comparison = subprocess.Popen([sys.executable, "tools/launch-integration-preview.py", "--preview13", *flags],
                            cwd=ROOT, stdout=comparison_log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
                        try:
                            comparison_url = None
                            for _ in range(120):
                                match = re.search(r"http://127\\.0\\.0\\.1:\\d+/[^\\s]*",
                                    (log.parent / "served-comparison.log").read_text(encoding="utf-8", errors="replace"))
                                if match:
                                    parts = urlsplit(match.group(0))
                                    comparison_url = urlunsplit((parts.scheme, parts.netloc, parts.path, urlsplit(url).query, ""))
                                    break
                                if comparison.poll() is not None: break
                                time.sleep(.25)
                            if comparison_url:
                                print("MATCHED_SERVED_STARTUP", urlsplit(comparison_url).query, flush=True)
                                subprocess.run([*smoke[:2], comparison_url, "--smoke-only"], check=False, timeout=210, cwd=log.parent,
                                    env={**os.environ, "C01_OUTPUT":"c01-served-output"})
                        finally:
                            comparison.terminate()
                            comparison.wait(timeout=15)
                raise
            if name == "PLAY-C02-COMBINED.cmd":
                subprocess.run(["node", str(ROOT / "qa/r02-a04-host-browser.mjs"), url, "--normal-launch"],
                               check=True, timeout=420, cwd=log.parent)
            print(f"PASS {name} via {'cmd.exe' if os.name == 'nt' else 'Python on Linux'}"
                  f" — {urlsplit(url).query}, combined menu, exact runtime bytes and JS MIME.", flush=True)
        finally:
            if os.name == "nt":
                subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                process.terminate()
            process.wait(timeout=15)
