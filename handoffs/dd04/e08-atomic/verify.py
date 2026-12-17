#!/usr/bin/env python3
"""Reproducible local checks; no integration writes, browser or release claims."""
from pathlib import Path
import subprocess,sys,os,shutil,json,hashlib,importlib.util
HERE=Path(__file__).resolve().parent
out=Path(sys.argv[1]).resolve()
def run(args,env=None):
 result=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env=env,encoding='utf-8')
 print(result.stdout,end='')
 if result.returncode:raise SystemExit(result.returncode)
 return result.stdout
log=run([sys.executable,str(HERE/'build-atomic-patch.py'),str(out)])
host=out/'game.js'
log+=run(['node','--check',str(host)])
for p in (out/'simulation/dd04').rglob('*.js'):log+=run(['node','--check',str(p)])
env={**os.environ,'DD04_HOST':str(host)}
log+=run(['node','--test',str(HERE/'atomic.test.mjs')],env)
reference=HERE.parent/'recovery/dd04_atomic_retry_handoff'
log+=run(['node','--test',*[str(p) for p in (reference/'tests').glob('*.test.mjs')]])
# Original pair archive contained three modules; its original dependency graph
# is supplied by the unchanged recovered retry archive in this disposable fixture.
pair=HERE.parent/'recovery/dd04-e07-physical-pair-intake'
fixture=out/'recovered-pair'
shutil.copytree(reference/'src',fixture/'src',dirs_exist_ok=True)
shutil.copytree(pair/'src',fixture/'src',dirs_exist_ok=True)
shutil.copytree(pair/'tests',fixture/'tests',dirs_exist_ok=True)
shutil.copyfile(pair/'host-pair-insertion.js',fixture/'host-pair-insertion.js')
spec=importlib.util.spec_from_file_location('e07',HERE.parent/'recovery/corrected/build-host-patch.py')
e07=importlib.util.module_from_spec(spec);spec.loader.exec_module(e07);e07.HERE=pair
e07raw=subprocess.check_output(['git','show','60008d1a8b20ee521a8b79aedaf1e4547b8e1210:src/game.js'])
assert e07.blob(e07raw)==e07.BASE
(fixture/'src/game.js').write_bytes(e07.apply_source(e07raw.decode()).encode())
log+=run(['node','--check',str(fixture/'src/game.js')])
log+=run(['node','--test',*[str(p) for p in (fixture/'tests').glob('*.test.mjs')]])
base=subprocess.check_output(['git','show','de9f1626:src/game.js']).decode()
candidate=host.read_text(encoding='utf-8')
def section(s,a,b):start=s.index(a.lstrip());return s[start:s.index(b.lstrip(),start)]
protected=[('player orbital fire and breath',"  if(wave>=E08_FINALE_WAVE&&!s.hostile&&s.life>0&&orbitalTheater){","  if((s.isStream||s.mega)&&!s.hostile){"),
 ('satellite meteor deflection'," if(wave===E08_FINALE_WAVE&&orbitalTheater&&m.mesh.position.y>290",'  if(m.isPowerup){'),
 ('wind redirect','   if(m.mesh.position.y>(guardianActive()?meteorWorldTop:115)',"   if(performanceLab.isEnabled('helicopters')){")]
checks=[]
for name,a,b in protected:
 original=section(base,a,b);assert section(candidate,a,b)==original,name+' changed'
 checks.append({'name':name,'unchanged':True,'sha256':hashlib.sha256(original.encode()).hexdigest()})
print('Protected AG pathways unchanged:',len(checks))
# Hash guard must reject a changed base before producing a candidate.
spec=importlib.util.spec_from_file_location('atomic',HERE/'build-atomic-patch.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
try:module.build(base.encode()+b'\n')
except ValueError:checks.append({'name':'wrong-base rejection','passed':True})
else:raise AssertionError('guard accepted changed source')
manifest={'baselineCommit':module.BASE,'baselineGameBlob':module.BLOB,'candidateGameBlob':module.blob(host.read_bytes()),
 'node':run(['node','--version']).strip(),'checks':checks,
 'files':{p.relative_to(out).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in [host,out/'e08-atomic.patch',out/'simulation/dd04/meteor-contact-transaction.js',out/'fireball-balance.js',out/'meteor-encounters.js']},
 'evidence':'deterministic modules and extracted actual host code with controlled scene/world doubles; no browser/campaign/native performance acceptance'}
(out/'verification.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
(out/'test-results.log').write_text(log,encoding='utf-8')
print('Verification complete:',out/'verification.json')
