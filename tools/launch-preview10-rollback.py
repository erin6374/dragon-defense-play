"""Launch the immutable packaged Preview 10 using explicit per-process MIME types.

No edits to the rollback archive, OS registry, or browser settings. The original
Preview 10 Python entrypoint still creates and runs its own HTTP server.
"""
import argparse
import hashlib
import json
import mimetypes
from pathlib import Path
import runpy
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROLLBACK = "9603dcd0ff83867d25d435749354ca1681a0834b"
MIME_TYPES = {".js": "text/javascript", ".mjs": "text/javascript",
              ".wasm": "application/wasm", ".bin": "application/octet-stream"}

def configure_mime():
    for ext, media_type in MIME_TYPES.items():
        mimetypes.add_type(media_type, ext, strict=True)
        SimpleHTTPRequestHandler.extensions_map[ext] = media_type

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rollback_root", type=Path)
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    root = args.rollback_root.resolve()
    manifest = json.loads((root / "PACKAGE-MANIFEST.json").read_text(encoding="utf-8"))
    info = json.loads((root / "build-info.json").read_text(encoding="utf-8"))
    if manifest.get("commit") != ROLLBACK or manifest.get("version") != "5.5.0-integration.10" or info.get("version") != "5.5.0-integration.10":
        raise SystemExit("Expected the pinned Preview 10 package")
    name = "tools/launch-integration-preview.py"
    launcher = root / name
    if hashlib.sha256(launcher.read_bytes()).hexdigest() != manifest["files"][name]["sha256"]:
        raise SystemExit("Rollback launcher hash mismatch")
    configure_mime()
    # Chromium loads many ES modules in parallel. The legacy stdlib server's
    # small listen backlog can refuse connections on Windows under startup load.
    # Set the queue before the original launcher creates its loopback socket.
    # This changes only this rollback process, not either game's files.
    ThreadingHTTPServer.request_queue_size = max(128, ThreadingHTTPServer.request_queue_size)
    print(f"Rollback compatibility: process-local MIME mapping; listen backlog {ThreadingHTTPServer.request_queue_size}; original archive unchanged.", flush=True)
    sys.argv = [str(launcher), "--port", str(args.port)] + (["--no-browser"] if args.no_browser else [])
    runpy.run_path(str(launcher), run_name="__main__")

if __name__ == "__main__":
    main()
