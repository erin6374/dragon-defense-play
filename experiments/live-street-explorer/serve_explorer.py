"""Read-only Explorer LAN observer, standard-library Python 3.8+."""
import argparse
import functools
import json
import mimetypes
import time
import uuid
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ENTRY = "/experiments/live-street-explorer/"
ALLOWED = ("src", "assets", "vendor", "broad-street", "experiments/live-street-explorer")
MAP = "7c742f75d38bd4e02a4f4f5c021d7d877302f637:8c101b70:cb6bfe4e"
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/javascript", ".js")

def make_server(root, bind="127.0.0.1", port=8778, scenario="classic"):
    root = Path(root).resolve()
    if scenario not in ("classic", "extended"):
        raise ValueError("Unknown scenario")
    filename = "shared-extended.json" if scenario == "extended" else "shared-demo.json"
    document = json.loads((root / ENTRY.strip("/") / filename).read_text(encoding="utf-8"))
    if document.get("schema") != "lse.shared/1" or document.get("map") != MAP:
        raise ValueError("Invalid shared demonstration map")
    generation = uuid.uuid4().hex
    started = time.monotonic()

    class Handler(SimpleHTTPRequestHandler):
        def list_directory(self, path):
            self.send_error(404, "Directory listing disabled")
            return None

        def permitted(self):
            try:
                path = unquote(urlsplit(self.path).path, errors="strict")
                parts = path.strip("/").split("/")
                if any(p in (".", "..") or p.startswith(".") or "\\" in p or "\x00" in p for p in parts):
                    return False
                requested = root.joinpath(*parts).resolve()
                for prefix in ALLOWED:
                    base = (root / prefix).resolve()
                    if base != root / prefix:
                        continue
                    if (requested == base or base in requested.parents) and (path.strip("/") == prefix or path.strip("/").startswith(prefix + "/")):
                        return True
                return False
            except (ValueError, OSError, UnicodeError):
                return False

        def serve(self, head=False):
            path = urlsplit(self.path).path
            if path == "/":
                self.send_response(302)
                self.send_header("Location", ENTRY)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            if path in ("/__lse/session", "/__lse/health"):
                payload = {"schema": "lse.observer/1", "map": MAP, "generation": generation,
                           "elapsed": time.monotonic() - started, "scenario": scenario, "document": document}
                if path.endswith("/health"):
                    payload = {"ok": True, "schema": payload["schema"], "generation": generation}
                data = json.dumps(payload, separators=(",", ":")).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                if not head:
                    self.wfile.write(data)
                return
            if not self.permitted():
                self.send_error(404)
                return
            if head:
                super().do_HEAD()
            else:
                super().do_GET()

        def do_GET(self):
            self.serve()

        def do_HEAD(self):
            self.serve(head=True)

    return ThreadingHTTPServer((bind, port), functools.partial(Handler, directory=str(root)))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bind", choices=["127.0.0.1", "0.0.0.0"], default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8778)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--scenario", choices=["classic", "extended"], default="extended")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    with make_server(root, args.bind, args.port, args.scenario) as server:
        url = "http://127.0.0.1:%d%s" % (server.server_port, ENTRY)
        print("Explorer 0.14.0: " + url, flush=True)
        print("Synthetic event host scenario: " + args.scenario, flush=True)
        print("Observer health: http://127.0.0.1:%d/__lse/health" % server.server_port, flush=True)
        if args.bind == "0.0.0.0":
            print("Trusted LAN only. On Android use http://PC-LAN-IP:%d%s" % (server.server_port, ENTRY), flush=True)
            print("Use ipconfig on Windows to find the PC LAN IPv4 address. Do not forward the port.", flush=True)
        if not args.no_browser:
            try:
                webbrowser.open(url)
            except Exception as exc:
                print("Browser did not open automatically:", exc, flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Explorer stopped.")

if __name__ == "__main__":
    main()
