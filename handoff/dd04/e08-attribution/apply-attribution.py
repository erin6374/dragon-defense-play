#!/usr/bin/env python3
"""Guarded DD04 host-only correction after FIFO/impulse overlay."""
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')/'src/game.js'
b=p.read_bytes()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
if blob(b)!='05032f8676921beda141ea1c3aea3e5d1ccac412':raise SystemExit('REFUSED: unexpected host '+blob(b))
def rep(old,new):
 global b
 old=old.encode();new=new.encode()
 if b.count(old)!=1:raise SystemExit('REFUSED: nonunique '+str(old[:80]))
 b=b.replace(old,new)
rep("if(c.source==='ground')return {hp:0,phase:m.fracturePhase,children:[]};","if(c.source==='ground'||c.source==='redirect')return {hp:0,phase:m.fracturePhase,children:[]};")
rep("if(c.player){root.kinetic||=c.kinetic;if(!root.kind)root.kind='intercept';}","if(c.player){root.kinetic||=c.kinetic;if(c.source==='redirect'){root.kind='redirect';root.redirection=c.redirection;}else if(!root.kind)root.kind='intercept';}")
rep(" emitMeteorShrapnel(new THREE.Vector3(c.position.x,c.position.y,c.position.z),Math.min(5,m.size));",""" if(terminal&&c.source==='redirect'&&c.player){
  if(!m.guardianRoot&&!m.guardianCollateral&&!m.isPowerup&&!m.fragment&&(m.escortThreat||guardianEndangersBlock(m.target.x,m.target.z)))
   guardianAward('meteor:'+m.id,'redirect',c.redirection);
  score+=250;sessionStats.intercepts++;sound('bonus');
  const point=new THREE.Vector3(c.position.x,c.position.y,c.position.z);
  cinematicFX.shock(point,6.0);flashAt(point.x,point.y,point.z,3.0);
  message('🚀 METEOR BLOWN BACK INTO SPACE! +250 PTS');updateHud();return;
 }
 emitMeteorShrapnel(new THREE.Vector3(c.position.x,c.position.y,c.position.z),Math.min(5,m.size));""")
rep("    const result=dd04Offer(dd04Contact(m,Math.max(1,m.hp),'dragon',null,","    dd04LegacyIdentity(m);\n    const result=dd04Offer(dd04Contact(m,Math.max(1,m.hp),'dragon',null,")
rep("      m2.vel.addScaledVector(meteorColNormal,-impulse*invB);","""      m2.vel.addScaledVector(meteorColNormal,-impulse*invB);
      if(!m.fragment&&m.vel.y>0)m.dd04BallisticReturn=true;
      if(!m2.fragment&&m2.vel.y>0)m2.dd04BallisticReturn=true;""")
rep(" else if(m.encounterStage&&!m.constantFlight){",""" else if(m.dd04BallisticReturn&&!m.fragment&&!Number.isFinite(m.windPushedTime)){
  m.vel.y=Math.max(-22,m.vel.y-14.5*dt);
  if(m.vel.y<=-22)m.dd04BallisticReturn=false;
 }else if(m.encounterStage&&!m.constantFlight){""")
start=b.index(b'  if(m.mesh.position.y>(guardianActive()?meteorWorldTop:115)')
end=b.index(b"  if(performanceLab.isEnabled('helicopters'))",start)
b=b[:start]+"""  if(m.mesh.position.y>(guardianActive()?meteorWorldTop:115)&&m.vel.y>2.0&&!m.boss){
   if(Number.isFinite(m.windPushedTime)){
    dd04LegacyIdentity(m);
    const redirection={exit:'world-ceiling',position:m.mesh.position.toArray(),velocity:m.vel.toArray()};
    const result=dd04Offer(dd04Contact(m,Math.max(1,m.hp),'redirect',null,
     {id:`redirect:${m.id}`,player:true,redirection}),m);
    if(result.accepted)continue;
   }else m.dd04BallisticReturn=true;
  }
""".encode()+b[end:]
p.write_bytes(b);print('host result',blob(b))
