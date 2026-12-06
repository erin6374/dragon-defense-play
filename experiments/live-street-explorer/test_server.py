"""Run python experiments/live-street-explorer/test_server.py from checkout."""
import json
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from serve_explorer import make_server, MAP, ENTRY

class ServerTest(unittest.TestCase):
    def test_two_observers_and_static_policy(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            explorer = root / ENTRY.strip("/")
            explorer.mkdir(parents=True)
            document = {"schema": "lse.shared/1", "map": MAP, "period": 48, "events": []}
            (explorer / "shared-demo.json").write_text(json.dumps(document), encoding="utf-8")
            (explorer / "index.html").write_text("Explorer fixture", encoding="utf-8")
            (root / ".git").mkdir()
            (root / ".git" / "config").write_text("private fixture")
            server = make_server(root, port=0)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            base = "http://127.0.0.1:%d" % server.server_port
            def get(path):
                with urllib.request.urlopen(base + path, timeout=3) as response:
                    return response.read(), response.headers
            try:
                a, headers = get("/__lse/session")
                time.sleep(.03)
                b, _ = get("/__lse/session")
                first, second = json.loads(a), json.loads(b)
                self.assertEqual(first["generation"], second["generation"])
                self.assertEqual(first["document"], second["document"])
                self.assertGreater(second["elapsed"], first["elapsed"])
                self.assertEqual(headers["Cache-Control"], "no-store")
                self.assertEqual(get("/")[0], b"Explorer fixture")
                self.assertTrue(json.loads(get("/__lse/health")[0])["ok"])
                for denied in ("/.git/config", "/README.md", "/src/%2e%2e/.git/config"):
                    with self.assertRaises(urllib.error.HTTPError) as err:
                        get(denied)
                    self.assertEqual(err.exception.code, 404)
                request = urllib.request.Request(base + "/__lse/session", data=b"{}", method="POST")
                with self.assertRaises(urllib.error.HTTPError):
                    urllib.request.urlopen(request, timeout=3)
            finally:
                server.shutdown()
                server.server_close()
                thread.join(timeout=3)

if __name__ == "__main__":
    unittest.main()
