import http.server as h,os,sys,pathlib,json
root=pathlib.Path(__file__).resolve().parent
os.chdir(sys.argv[1])
class Handler(h.SimpleHTTPRequestHandler):
 def end_headers(self):
  self.send_header("Cache-Control","no-store");super().end_headers()
 def log_message(self,*a):pass
 def do_POST(self):
  if self.path!='/dd04-result' or self.headers.get('Origin')!='http://127.0.0.1:8796':return self.send_error(403)
  data=json.loads(self.rfile.read(min(2000000,int(self.headers['Content-Length']))))
  if 'status' in data:(root/('result-'+data['mode']+'.json' if data['mode'] in ['keyboard','pad'] else 'failure.json')).write_text(json.dumps(data,indent=1))
  print(str(data)[:350],flush=True);self.send_response(204);self.end_headers()
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/index.html':
   b=pathlib.Path('index.html').read_bytes().replace(b'<head>',b'<head><script src="/dd04.js"></script>',1)
  elif path=='/dd04.js':b=(root/'grade.js').read_bytes()+b'\n'+(root/'flight.js').read_bytes()
  elif path=='/src/game.js':b=pathlib.Path('src/game.js').read_bytes()+b'\n'+(root/'observer.js').read_bytes()
  else:return super().do_GET()
  self.send_response(200);self.send_header('Content-Type','text/html' if path.endswith('html') else 'text/javascript');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
h.ThreadingHTTPServer(('127.0.0.1',8796),Handler).serve_forever()
