#!/usr/bin/env python3
"""Rebase the already-tested DD04 stack onto the exact DD03 e32202a checkpoint."""
import hashlib,pathlib,sys,subprocess
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '.').resolve()
here=pathlib.Path(__file__).resolve().parent
expected={'src/game.js':'0b0f976ec834b8803825afd38e4c0a8cafd53382','src/simulation/dd04/meteor-contact-transaction.js':'65735c88f151c7507d5f23f50332947503bc51ca','src/simulation/guardian-campaign.js':'4d550d06c3f760ac74683cb1de604a7a367db75b','src/simulation/police-drones.js':'086885571ace42252f5549093f69b036054e30fe'}
def blob(p):
 b=p.read_bytes();return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
for f,h in expected.items():
 if blob(root/f)!=h:raise SystemExit('REFUSED unexpected base: '+f)
subprocess.run(['git','apply','--check',str(here/'game.patch')],cwd=root,check=True)
subprocess.run(['git','apply',str(here/'game.patch')],cwd=root,check=True)
for f in expected:print(f,blob(root/f))
