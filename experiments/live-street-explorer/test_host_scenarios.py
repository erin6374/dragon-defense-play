"""Reproducible host scenario/restart test; execute on a permitted machine."""
import json
import threading
import time
import unittest
import urllib.request
from pathlib import Path
from serve_explorer import make_server, MAP

ROOT = Path(__file__).resolve().parents[2]

class HostScenarios(unittest.TestCase):
    def observe(self, scenario):
        with make_server(ROOT, port=0, scenario=scenario) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            url = "http://127.0.0.1:%d/__lse/session" % server.server_port
            def get():
                with urllib.request.urlopen(url, timeout=3) as response:
                    self.assertEqual(response.headers["Cache-Control"], "no-store")
                    return json.load(response)
            try:
                a = get()
                time.sleep(.05)
                b = get()
                self.assertEqual(a["generation"], b["generation"])
                self.assertEqual(a["document"], b["document"])
                self.assertEqual(a["map"], MAP)
                self.assertGreater(b["elapsed"], a["elapsed"])
                self.assertEqual(a["scenario"], scenario)
                return b
            finally:
                server.shutdown()
                thread.join(timeout=3)

    def test_two_scenarios_and_restart(self):
        classic = self.observe("classic")
        extended = self.observe("extended")
        again = self.observe("extended")
        self.assertEqual(classic["document"]["period"], 48)
        self.assertEqual(len(classic["document"]["events"]), 8)
        self.assertEqual(extended["document"]["period"], 72)
        self.assertEqual(len(extended["document"]["events"]), 13)
        self.assertEqual(extended["document"], again["document"])
        self.assertNotEqual(extended["generation"], again["generation"])
        self.assertNotEqual(classic["generation"], extended["generation"])

if __name__ == "__main__":
    unittest.main()
