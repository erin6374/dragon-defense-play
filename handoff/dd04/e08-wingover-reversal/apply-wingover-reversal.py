#!/usr/bin/env python3
from pathlib import Path
import sys,hashlib
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')/'src/game.js'
b=p.read_bytes()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
if blob(b) not in {'565cf9e434543dafa4c00ec1d1086b3cd6e07356','cdf1e7bf1732d9be41c6ade08f55ab2008ee1d7f','ff5b8c4c4e7f11f1972eb355d9b88c98ffa92d70'}:raise SystemExit('REFUSED: review host successor')
a=b"}else if(dragonVelX>1.2&&facing!==1){facing=1;turnTime=0.26;}\nelse if(dragonVelX<-1.2&&facing!==-1){facing=-1;turnTime=0.26;}"
c=b"}else if(!(!paved&&move!==0&&move===facing&&move*dragonVelX<0)){\n // During the commanded wingover, momentum still points in the old direction.\n // Do not let the velocity-facing fallback reverse the visual heading every tick.\n if(dragonVelX>1.2&&facing!==1){facing=1;turnTime=0.26;}\n else if(dragonVelX<-1.2&&facing!==-1){facing=-1;turnTime=0.26;}\n}"
if b.count(a)!=1:raise SystemExit('REFUSED: anchor differs')
b=b.replace(a,c);p.write_bytes(b);print(p,blob(b))
