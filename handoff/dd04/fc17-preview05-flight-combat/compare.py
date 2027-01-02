from pathlib import Path
import json,math
d=Path(__file__).resolve().parent/'evidence'
def read(name):return [json.loads(x) for x in (d/name).read_text().splitlines()]
reports=[json.loads((d/k/'frames.json').read_text()) for k in ('baseline-pad','pad','keyboard')]
for r in reports:
 f=r['frames']
 assert len(f)==129 and r['seed']==1704 and r['status']=='PASS' and not r['errors']
 assert all(q['visible'] and q['active'] and q['focused'] and q['zoom']==.9 and q['fov']==56 and q['eye'][2]==181 for q in f)
 assert all(abs(b['elapsed']-a['elapsed']-.05)<1e-5 for a,b in zip(f,f[1:]))
 assert all(b['shots']==a['shots']+1 for a,b in zip(f,f[1:]) if b['fire'])
 print(r['mode'],f[0]['version'],f[-1]['shots'],'shots, max absolute vertical NDC',max(abs(q['ndc'][1]) for q in f))
 for k in ('bank','burst','pull'):
  a=[q for q in f if q['phase']==k]
  print(k,'min vy',min(q['vy'] for q in a),'last y',a[-1]['y'],'last vy',a[-1]['vy'])
p,k=[r['frames'] for r in reports[1:]]
for field in ('x','y','z','vx','vy','shots','angles','body','ndc','eye','scale'):
 assert all(a[field]==b[field] for a,b in zip(p,k)),field
print('Exact per-sample parity for position, velocity, shots, wing angles, body, screen projection, camera eye and scale')
assert all(abs(a['vy']+126)<1e-6 and a['state']=='stoop' for a in p if a['phase']=='burst')
print('High probe intensity, height:',p[-1].get('probe'))
print('Host paired steps',sum(x['matched'] for x in read('candidate.jsonl')))
for path in ['aim-base.jsonl','aim-game.jsonl']:
 runs=read(path)
 print(path)
 for m in runs:
  if 'slots' in m:print(m['hz'],'Hz',m['first'],'of 12 first shots, ray error',m['peakRayError'])
 print('seed variants. threats, speed, delay, complete runs of 24, fewest contacts, most contacts')
 rows=[m for m in runs if m.get('seed')]
 assert len(rows)==576
 for n in [4,6,8,12]:
  for speed in [30,40,60]:
   for delay in [0,.5]:
    a=[m['hits'] for m in rows if m['n']==n and m['fall']==speed and m['delay']==delay]
    assert len(a)==24
    print(n,speed,delay,a.count(n),min(a),max(a))
