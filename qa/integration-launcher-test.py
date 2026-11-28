"""Integration launch path must preserve loopback isolation and telemetry."""
import csv
import io
import json
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.request import urlopen, Request

ROOT = Path(__file__).resolve().parent.parent
spec = spec_from_file_location('integration_launcher', ROOT / 'tools' / 'launch-integration-preview.py')
launcher = module_from_spec(spec)
spec.loader.exec_module(launcher)


class IntegrationLauncherTest(unittest.TestCase):
    def test_actual_server_delegation(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / 'index.html').write_text('integration-test', encoding='utf-8')
            (root / 'build-info.json').write_text(json.dumps({'version':'5.5.0-integration.11','build':'fixture'}), encoding='utf-8')
            with launcher.create_server(0, root=root, log_path=root/'telemetry.csv') as server:
                self.assertEqual(server.server_address[0], '127.0.0.1')
                self.assertGreater(server.server_port, 0)
                server.next_host_sample = float('inf')
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    base = f'http://127.0.0.1:{server.server_port}'
                    with urlopen(base + '/', timeout=3) as response:
                        self.assertEqual(response.read(), b'integration-test')
                    with urlopen(base + '/__build', timeout=3) as response:
                        self.assertEqual(json.load(response)['version'], '5.5.0-integration.11')
                    req = Request(base+'/__game_telemetry', data=json.dumps({'fps':42,'active':True}).encode(), headers={'Content-Type':'application/json'}, method='POST')
                    with urlopen(req,timeout=3) as response:
                        self.assertTrue(json.load(response)['ok'])
                    with urlopen(base+'/__system_csv',timeout=3) as response:
                        rows=list(csv.DictReader(io.StringIO(response.read().decode())))
                    self.assertEqual(len(rows),1)
                    self.assertEqual(rows[0]['sampleSource'],'browser')
                    self.assertEqual(float(rows[0]['fps']),42)
                finally:
                    server.shutdown()
                    thread.join(timeout=3)


if __name__ == '__main__':
    unittest.main()
