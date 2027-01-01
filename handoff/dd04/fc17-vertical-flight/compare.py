"""Compare all five saved reports. See README.md for fixture names."""
from pathlib import Path
import json
d=Path(__file__).resolve().parent/'evidence'
stock,openK,openP,k,p=[json.loads((d/(name+'.json')).read_text()) for name in ('stock','keyboard','pad','powered-keyboard','powered-pad')]
for r in (stock,openK,openP,k,p):
 assert r['status']=='PASS' and r['seed']==1704 and r['metrics']['samples']==147
 assert all(f['version']=='5.5.0-integration.36' for f in r['frames'])
 assert sum(f['draw'] for f in r['frames'])==6
 assert r['metrics']['shots']>0
 assert len({round(f['angles'][0],4) for f in r['frames']})>10
 print(r['mode'],r['metrics'])
assert all(f['powered'] for r in (k,p) for f in r['frames'])
for field in ('x','y','vx','vy','eye','ndc'):
 assert all(a[field]==b[field] for a,b in zip(openK['frames'][:101],openP['frames'][:101]))
print('open route first 101 samples match through ascent. Independent post-climb aim and pickup outcomes follow.')
for field in ('x','y','vx','vy','shots'):
 print(field,max(abs(a[field]-b[field]) for a,b in zip(openK['frames'],openP['frames'])))
assert openK['metrics']['climbY']-stock['metrics']['climbY']>45
assert k['metrics']['secondsTo260']<=4.65
assert k['metrics']['shots']==p['metrics']['shots']
for field in ('x','y','vx','vy','eye','ndc','scale','shots'):
 def seq(v):return v if isinstance(v,list) else [v]
 delta=max(abs(a-b) for f,g in zip(k['frames'],p['frames']) for a,b in zip(seq(f[field]),seq(g[field])))
 print('peak delta',field,delta)
 assert delta<1e-6
for r in [k,p]:
 f=r['frames']
 print('min gap between toast bottom and projected origin in CSS px',min((1-q['ndc'][1])*q['viewport'][1]/2-q['toast']['bottom'] for q in f))
 print('shots by phase end',[(q['phase'],q['shots']) for q in f if q['draw']])
