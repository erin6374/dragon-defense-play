#!/usr/bin/env python3
"""Narrow host-only corrections on exact DD03 successor + DD04 rebase."""
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')/'src/game.js'
b=p.read_bytes()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
if blob(b) not in {'0b0f976ec834b8803825afd38e4c0a8cafd53382','8c8825a1e1d16a33ed24ae15341056635bfb3571'}:raise SystemExit('REFUSED: unexpected host')
def rep(old,new):
 global b
 old=old.encode();new=new.encode()
 if b.count(old)!=1:raise SystemExit('REFUSED: nonunique '+str(old[:80]))
 b=b.replace(old,new)
rep('const dd04DeferredInputs=new Set();','const dd04DeferredInputs=new Set();\nconst dd04DeferredOrder=new Map();')
rep("if(carrier?.dd04Contacts?.has(id))return {status:'duplicate',accepted:true};","if(dd04DeferredOrder.has(id)||carrier?.dd04Contacts?.has(id))return {status:'duplicate',accepted:true};")
rep('carrier.dd04Contacts.set(id,contact);dd04DeferredInputs.add(carrier);','carrier.dd04Contacts.set(id,contact);dd04DeferredInputs.add(carrier);\n dd04DeferredOrder.set(id,{carrier,contact});')
rep(""" for(const carrier of dd04DeferredInputs){
  for(const [id,c] of carrier.dd04Contacts){
   if(attempts++>=8)return;
   const r=dd04Contacts.submit(c);
   if(r.status==='backpressure')return;
   carrier.dd04Contacts.delete(id);
  }
  if(!carrier.dd04Contacts.size)dd04DeferredInputs.delete(carrier);
 }""",""" // Preserve global arrival order, not carrier grouping: a blast or pair can
 // retain new contacts after another carrier has retained an older contact.
 for(const [id,{carrier,contact}] of dd04DeferredOrder){
  if(attempts++>=8)return;
  const r=dd04Contacts.submit(contact);
  if(r.status==='backpressure')return;
  dd04DeferredOrder.delete(id);carrier.dd04Contacts.delete(id);
  if(!carrier.dd04Contacts.size)dd04DeferredInputs.delete(carrier);
 }""")
rep('dd04DeferredInputs.clear();}', 'dd04DeferredInputs.clear();dd04DeferredOrder.clear();}')
rep("""     const dist=Math.sqrt(distSq);
     meteorColNormal.copy(m.mesh.position).sub(m2.mesh.position).normalize();
     if(dist<.001)meteorColNormal.set(0,1,0);
     meteorColRelVel.copy(m.vel).sub(m2.vel);
     const impulse=Math.max(2.8,meteorColRelVel.dot(meteorColNormal));
     m.vel.addScaledVector(meteorColNormal,impulse*.48);
     m2.vel.addScaledVector(meteorColNormal,-impulse*.48);
""","""     const dist=Math.sqrt(distSq);
     meteorColRelVel.copy(m.vel).sub(m2.vel);
     meteorColNormal.copy(m.mesh.position).sub(m2.mesh.position).normalize();
     if(dist<.001){
      // Coincident centers: choose a deterministic opposing relative normal.
      meteorColNormal.set(-meteorColRelVel.x,-meteorColRelVel.y,-meteorColRelVel.z).normalize();
     }
     const closing=meteorColRelVel.dot(meteorColNormal);
     if(closing<0){
      // Spherical relative mass proxy; conserve momentum and dissipate energy.
      // Already separating pairs receive no additional energy.
      const invA=1/Math.max(.1,m.size**3),invB=1/Math.max(.1,m2.size**3);
      const impulse=-(1+.42)*closing/(invA+invB);
      m.vel.addScaledVector(meteorColNormal,impulse*invA);
      m2.vel.addScaledVector(meteorColNormal,-impulse*invB);
     }
""")
p.write_bytes(b);print(p,blob(b))
