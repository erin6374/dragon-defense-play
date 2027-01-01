import runpy,sys,json,time,subprocess,pathlib
root=pathlib.Path(sys.argv[1]).resolve()
mode=sys.argv[2]
h=runpy.run_path(str(root/'tools/live-gameplay-harness.py'))
srv,_=h['start_dd04_overlay_server'](root,pathlib.Path(__file__).resolve().parent/('open-route' if '--open' in sys.argv else 'route'))
url=f'http://127.0.0.1:{srv.server_port}/index.html?qa=1&motion=1&wave=17&centerCity=1&dd04={mode}&c02=1&a04Family=1&park13=1&archExp=1&perf01=1&showcase=1'
p=subprocess.Popen([sys.executable,sys.argv[3],url]) if len(sys.argv)>3 and sys.argv[3]!='--open' else None
print(url,flush=True);prev=None
try:
 for _ in range(2600):
  with srv.dd04_lock:
   state=srv.dd04_state;r=state['reports'].get(mode)
   if r:
    pathlib.Path('result-'+mode+'.json').write_text(json.dumps(r,indent=1))
    print(r['status'],r['errors'],flush=True)
    if p:
     try:p.wait(timeout=15)
     except subprocess.TimeoutExpired:p.terminate()
    sys.exit(0 if r['status']=='PASS' else 1)
   s=state.get('lastSample')
   if s and s!=prev:print(s,flush=True);prev=s
  time.sleep(.25)
 raise TimeoutError('No completed report')
finally:
 if p and p.poll() is None:p.terminate()
 srv.shutdown()
