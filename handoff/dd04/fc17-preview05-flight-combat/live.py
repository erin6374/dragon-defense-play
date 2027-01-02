"""Optional local real-input observer. No forced frames, gamepad emulation or network upload."""
from pathlib import Path
import runpy,sys,tempfile,webbrowser,threading
game=Path(sys.argv[1]).resolve()
h=runpy.run_path(str(game/'tools/live-gameplay-harness.py'))
with tempfile.TemporaryDirectory() as folder:
 d=Path(folder)
 for f in ['grade.js','flight.js']:(d/f).touch()
 (d/'observer.js').write_bytes(Path(__file__).with_name('live.js').read_bytes())
 server,_=h['start_dd04_overlay_server'](game,d)
 try:
  url=f'http://127.0.0.1:{server.server_port}/index.html?dd04live=1'
  print(url,flush=True)
  print('Start a run normally. F8 starts capture. F8 again saves a local JSON. Ctrl+C stops this server.',flush=True)
  if '--no-open' not in sys.argv:webbrowser.open(url)
  threading.Event().wait()
 except KeyboardInterrupt:pass
 finally:server.shutdown();server.server_close()
