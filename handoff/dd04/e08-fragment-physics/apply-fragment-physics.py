#!/usr/bin/env python3
"""Narrow patch: sampled fragment trajectories; supports exact DD03 pre/post capacity overlay."""
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')/'src/game.js'
b=p.read_bytes()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
if blob(b) not in {'ff5b8c4c4e7f11f1972eb355d9b88c98ffa92d70','64e324dd50cc61eb707499ea0934cfc2369e8705'}:
 raise SystemExit('REFUSED: unexpected host blob; review and port the 3 anchors')
pairs=[
(b'children:p.children.map(s=>({...s,parentId:m.id,rootId:m.rootId??m.id}))',
 b'children:p.children.map(s=>({...s,velocity:{...s.velocity,y:Math.min(-8,s.velocity.y)},parentId:m.id,rootId:m.rootId??m.id}))'),
(b'const enc=m.encounterStage?encounterFragmentPlan(m):null;',
 b'const enc=m.encounterStage?encounterFragmentPlan({...m,vel:c.velocity}):null;'),
(b'y:Math.min(-1.2,c.velocity.y*.32)+Math.sin(theta)*.65',
 b'y:Math.min(-8.65,c.velocity.y*.32)+Math.sin(theta)*.65')]
for old,new in pairs:
 if b.count(old)!=1:raise SystemExit('REFUSED: unexpected anchor '+str(old))
 b=b.replace(old,new)
p.write_bytes(b);print(p,blob(b))
