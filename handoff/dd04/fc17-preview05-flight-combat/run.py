import pathlib,sys,subprocess,runpy,time,base64,json
P=pathlib.Path
root=P(sys.argv[1]).resolve()
mode=sys.argv[2]
srv,_=runpy.run_path(str(root/'tools/live-gameplay-harness.py'))['start_dd04_overlay_server'](root,P(__file__).resolve().parent/'route')
url=f'http://127.0.0.1:{srv.server_port}/index.html?qa=1&motion=1&wave=17&centerCity=1&dd04={mode}'
if '--high' in sys.argv:url+='&highProbe=1'
print(url,flush=True)
p=subprocess.Popen([sys.executable,sys.argv[3],url]) if len(sys.argv)>3 and sys.argv[3]!='--high' else None
seen=set()
try:
 for _ in range(5000):
  with srv.dd04_lock:
   s=srv.dd04_state;a=s.get('lastSample');r=s['reports'].get(mode)
   if a and a['phase'] not in seen:
    name=a['phase'];assert name in ('dive','pull','bank','burst','original','revised')
    P(name+'.png').write_bytes(base64.b64decode(a['png'].split(',')[1]))
    seen.add(name);print(name,flush=True)
   if r:
    print(r['status'],r['errors']);P('frames.json').write_text(json.dumps(r,indent=1));assert len(seen) in (4,6) and r['status']=='PASS';break
  time.sleep(.05)
 else:raise TimeoutError()
finally:
 if p:p.terminate()
 srv.shutdown()
