"""Apply only to a disposable integration.33 copy, with guards on both sides."""
import sys,json,hashlib,subprocess,tempfile,shutil
from pathlib import Path
folder=Path(__file__).resolve().parent
root=Path(sys.argv[1]).resolve(strict=True)
files=json.loads((folder/'hashes.json').read_text())
def check(where,index):
 for path,pair in files.items():
  if hashlib.sha256((where/path).read_bytes()).hexdigest()!=pair[index]:
   raise SystemExit('Unexpected SHA-256 for '+path)
check(root,0)
cmd=['git','-c','core.autocrlf=false','apply','--whitespace=nowarn']
patch=str(folder/'flight.patch')
with tempfile.TemporaryDirectory() as tmp:
 test=Path(tmp)
 for f in files:
  (test/f).parent.mkdir(parents=True,exist_ok=True)
  shutil.copyfile(root/f,test/f)
 subprocess.run(cmd+[patch],cwd=test,check=True)
 check(test,1)
subprocess.run(cmd+['--check',patch],cwd=root,check=True)
check(root,0)
subprocess.run(cmd+[patch],cwd=root,check=True)
check(root,1)
print('Verified FC16 postimages',len(files))
