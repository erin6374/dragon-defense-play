"""Run on the root of a clean disposable Preview 04 extraction."""
from pathlib import Path
import hashlib,json,sys,tempfile,subprocess,shutil
h=Path(__file__).resolve().parent
root=Path(sys.argv[1]).resolve(strict=True)
files=json.loads((h/'hashes.json').read_text())
def check(folder,which):
 for path,pair in files.items():
  if hashlib.sha256((folder/path).read_bytes()).hexdigest()!=pair[which]:
   raise SystemExit('Source mismatch or already patched: '+path)
check(root,0)
cmd=['git','-c','core.autocrlf=false','apply']
patch=str(h/'flight.patch')
with tempfile.TemporaryDirectory() as tmp:
 t=Path(tmp)
 for f in files:
  (t/f).parent.mkdir(exist_ok=True,parents=True)
  shutil.copyfile(root/f,t/f)
 subprocess.run(cmd+[patch],cwd=t,check=True)
 check(t,1)
subprocess.run(cmd+['--check',patch],cwd=root,check=True)
check(root,0)
subprocess.run(cmd+[patch],cwd=root,check=True)
check(root,1)
print('Verified all three Preview 05 flight postimages')
