from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import shutil
d=Path(__file__).parent
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--disable-gpu'])
 page=b.new_page(viewport={'width':1100,'height':720})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(f'http://127.0.0.1:{server.server_port}/handoff/dd04/e08-overnight/flight.html')
 page.set_default_timeout(4000)
 page.wait_for_function('window.state && state.h>50')
 page.keyboard.down('Space')
 for key,condition in [('d','state.v>30'),('s','state.w < -24'),('a','state.v < -25'),('w','state.w>20')]:
  old=page.evaluate('state.count')
  page.keyboard.down(key)
  page.wait_for_function(condition+' && state.count>'+str(old))
  page.keyboard.up(key)
  print(key,page.evaluate('state'))
 page.screenshot(path='range.png')
 assert not errors,errors
 print('PASS Chromium',b.version,'GPU disabled')
 b.close()
server.shutdown()
