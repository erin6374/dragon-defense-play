"""Offline package contracts and reference-data oracle. This is NOT a Unity/C# test."""
import gzip,json,hashlib,pathlib,math
R=pathlib.Path(__file__).resolve().parents[1]/'Assets/DD40/Resources'
n=0
def check(b,msg):
 global n
 assert b,msg
 n+=1;print('PASS',msg)
def read(name):
 return json.loads((R/name).read_text())
d=json.loads(gzip.decompress((R/'PauloFC14.bytes').read_bytes()))
check(d['schema']==2 and len(d['nodes'])==160 and len(d['meshes'])==50,'FC14 asset schema and rig inventory')
check(len(d['membranes'])==12 and all(len(d['meshes'][p['mesh']]['positions'])==3*(p['segments']+1)*(p['radial']+1) for p in d['membranes']),'12 dynamic membrane surfaces')
check(len({p['mesh'] for p in d['membranes']})==12 and all(p['side'] in (-1,1) for p in d['membranes']),'membrane identity and side')
check(len(d['clips'])==8 and all(len(c['samples'])==37 for c in d['clips']),'8 pose sequences, 37 samples each')
check(hashlib.sha256((R/'PauloFC12.bytes').read_bytes()).hexdigest()=='4e1feb845eee0973d48ac340ee7a8a6fe89e36bfae374c13644bd1ccb1929e97','original FC12 asset preserved byte-for-byte')
p=read('CityPlan.json');b=p['buildings']
check(not p['isGeographic'] and len(b)==130 and len({x['id'] for x in b})==130,'fictional static scenic building inventory')
check(len({x['chunk'] for x in b})==39,'39 modular batches')
windows=sum(max(2,math.floor(x['width']/(2.4 if x['typ']=='glass' else 3 if x['typ']=='rowhouse' else 3.7)))*x['floors'] for x in b)
check(windows==5948,'5948 planned façade windows')
check(all(x['width']>0 and x['depth']>0 and x['floorHeight']>0 and 0<=x['palette']<=2 for x in b),'positive module dimensions and palette indices')
m=read('GuardianMission.json');st=m['stages']
check(m['schema']==1 and [s['count'] for s in st]==[6,9,12] and m['reserve']==8,'mission configuration')
check(len({s['id'] for s in st})==3 and all(s['interval']>0 and s['fallSpeed']>0 and s['radius']>0 for s in st),'valid challenge identifiers and data')
def oracle(miss):
 shield=m['reserve'];score=hits=passed=0
 for i,s in enumerate(st):
  if i:shield=min(m['reserve'],shield+1)
  for j in range(s['count']):
   if miss(i,j):
    shield-=1;passed+=1
    if shield==0:return 'defeat',score,hits,passed,shield
   else:score+=100+25*i;hits+=1
 return 'victory',score,hits,passed,shield
check(oracle(lambda i,j:False)==('victory',3525,27,0,8),'perfect mission data oracle')
check(oracle(lambda i,j:True)==('defeat',0,0,9,0),'all-miss mission data oracle')
check(oracle(lambda i,j:j==0)==('victory',3150,24,3,7),'mixed mission data oracle')
print(f'{n} offline contract checks passed. No native execution or visual acceptance.')
