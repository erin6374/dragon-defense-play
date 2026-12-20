"""Run from DD03 root. Verify every input and prospective output before applying."""
import pathlib, subprocess, tempfile, shutil, re
here=pathlib.Path(__file__).resolve().parent
def git(*args,cwd='.'):
 return subprocess.check_output(['git',*args],cwd=cwd,text=True).strip()
with tempfile.TemporaryDirectory() as tmp:
 for patch in sorted(here.glob('[0-9][0-9]-*.patch')):
  paths=re.findall(r'^index ([a-f0-9]{40})\.\.([a-f0-9]{40}) 100644\n--- a/(src/[\w./-]+)\n',patch.read_text(),re.M)
  if not paths: raise SystemExit('Missing hashes')
  for before,after,name in paths:
   f=pathlib.Path(tmp)/name
   if not f.exists():
    f.parent.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(name,f)
   if git('hash-object',name,cwd=tmp)!=before:raise SystemExit('Unexpected input '+name)
  git('apply',str(patch),cwd=tmp)
  for before,after,name in paths:
   if git('hash-object',name,cwd=tmp)!=after:raise SystemExit('Unexpected output '+name)
   print(name,after)
 git('apply','--check',*[str(p) for p in sorted(here.glob('[0-9][0-9]-*.patch'))])
 git('apply',*[str(p) for p in sorted(here.glob('[0-9][0-9]-*.patch'))])
