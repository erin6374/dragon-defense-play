"""Apply only on exact known inputs, using a staged copy for validation."""
from pathlib import Path
import subprocess,hashlib,json,sys,tempfile,shutil
base=Path(__file__).resolve().parent
root=Path(sys.argv[1]).resolve()
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest() if p.is_file() else None
name='overlay-only' if '--overlay-only' in sys.argv[2:] else 'flight-acceptance'
data=json.loads((base/(name+'.json')).read_text())
patch=base/(name+'.patch')
if digest(patch)!=data['patch']:raise SystemExit('Patch SHA-256 mismatch')
for label,files in data['targets'].items():
 if all(digest(root/p)==v[0] for p,v in files.items()):break
else:raise SystemExit('Source mismatch or already applied. Nothing written.')
mp=root/'PACKAGE-MANIFEST.json'
manifest=json.loads(mp.read_text()) if mp.exists() else None
with tempfile.TemporaryDirectory() as t:
 stage=Path(t)
 for p,(before,after) in files.items():
  (stage/p).parent.mkdir(parents=True,exist_ok=True)
  if before:shutil.copyfile(root/p,stage/p)
 subprocess.run(['git','apply','--check',str(patch)],cwd=t,check=True)
 subprocess.run(['git','apply',str(patch)],cwd=t,check=True)
 for p,(before,after) in files.items():
  if digest(stage/p)!=after or digest(root/p)!=before:raise SystemExit('Hash mismatch '+p)
  if manifest:
   manifest['files'][p]={'bytes':(stage/p).stat().st_size,'sha256':after}
   mods=manifest['staticModules']['index.html']
   if p.startswith("src/") and p not in mods:mods.append(p)
 if manifest:
  manifest['build']+='-dd04-'+name
  manifest['dd04FlightAcceptanceSHA256']=data['patch']
 for p in files:shutil.copyfile(stage/p,root/p)
 if manifest:mp.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
print(label,'verified and applied',len(files),'source files')
