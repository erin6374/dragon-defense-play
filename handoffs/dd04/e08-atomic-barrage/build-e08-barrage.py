#!/usr/bin/env python3
"""Patch exact source following DD04 1173291d atomic boss intake."""
import pathlib,hashlib,sys,difflib
HERE=pathlib.Path(__file__).resolve().parent
BASE='aaaf218d05da255d1f1211546b902c3b3b52cbfd'
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def patch(s):
 def replace(a,b):
  nonlocal s
  if s.count(a)!=1:raise ValueError('nonunique anchor '+a[:100])
  s=s.replace(a,b,1)
 replace("import {createBossContactInbox}","import {admitBarrageReplacement} from './simulation/dd04-barrage-admission.js';\nimport {createBossContactInbox}")
 replace("const meteors=[],shots=[],blasts=[],debris=[];","const meteors=[],shots=[],blasts=[],debris=[];\n"+(HERE/'host-barrage-insertion.js').read_text())
 replace("function reset(){dd04BossReset();","function reset(){dd04BarrageReset();dd04BossReset();")
 replace("function startChapterOneCombat(showLessons=false){\n dd04BossReset();","function startChapterOneCombat(showLessons=false){\n dd04BarrageReset();dd04BossReset();")
 replace(" if(!settling)dd04BossPump();"," if(!settling)dd04BarragePump();\n if(!settling)dd04BossPump();")
 replace(" if(typeof meteor.onContact==='function'){"," if(dd04BarrageEnabled(meteor))return dd04BarrageHit(meteor,isRocket?2:1,'military',{attacker:source});\n if(typeof meteor.onContact==='function'){")
 replace("dd04BossSubmit(m,force,'player',m.mesh.position,{reward:m.isMassive?500:100+wave*10});\n   }else{","dd04BossSubmit(m,force,'player',m.mesh.position,{reward:m.isMassive?500:100+wave*10});\n   }else if(dd04BarrageEnabled(m)){\n    const force=(s.mega||(m.firstContactSplit&&dealt>0&&!m.indestructible))?m.hp:dealt+(s.isStream?4.5:0);\n    dd04BarrageHit(m,force,'player',{reward:m.isMassive?500:100+wave*10});\n   }else{")
 replace("   if(!dd04BossEnabled(m))m.hp-=colDmg;\n   if(!dd04BossEnabled(m2))m2.hp-=colDmg;","   if(dd04BarrageEnabled(m))dd04BarrageHit(m,colDmg,'pair');else if(!dd04BossEnabled(m))m.hp-=colDmg;\n   if(dd04BarrageEnabled(m2))dd04BarrageHit(m2,colDmg,'pair');else if(!dd04BossEnabled(m2))m2.hp-=colDmg;")
 replace("  if(elapsed<purpleRamUntil)dd04BossSubmit(m,m.hp,'purple');","  if(elapsed<purpleRamUntil)dd04BossSubmit(m,m.hp,'purple');") # check exact prior host anchor
 replace("  }else if(elapsed<purpleRamUntil){\n   if(m.guardianRoot)","  }else if(dd04BarrageEnabled(m)){\n   const speed=Math.hypot(dragonVelX,dragonVelY);\n   if(elapsed<purpleRamUntil)dd04BarrageHit(m,m.hp,'purple');\n   else if(isBoosting||isDiving||Math.abs(dragonVelX)>13.5||speed>15.0)dd04BarrageHit(m,m.hp,'ram',{reward:m.isMassive?500:250});\n  }else if(elapsed<purpleRamUntil){\n   if(m.guardianRoot)")
 replace(" if(m.dd04SurfacePending)continue;\nif(m.grounded)"," if(m.dd04SurfacePending||m.dd04BarrageSurfacePending)continue;\nif(m.grounded)")
 replace("   if(sweepHit)m.target.copy(sweepHit);\n   if(dd04BossEnabled(m)){","   if(sweepHit)m.target.copy(sweepHit);\n   if(dd04BarragePending.has(m)){m.dd04BarrageSurfacePending=true;m.mesh.position.copy(m.target);continue;}\n   if(dd04BossEnabled(m)){")
 replace(" if(dd04BossEnabled(m)){\n  dd04BossSubmit(m,force,b.meteorSource"," if(dd04BarrageEnabled(m)){\n  dd04BarrageHit(m,force,b.meteorSource?'military':b.playerFire?'player-aoe':'environment',{attacker:b.meteorSource,reward:Math.round((100+wave*10)*m.damage)});\n  continue;\n }\n if(dd04BossEnabled(m)){\n  dd04BossSubmit(m,force,b.meteorSource")
 replace("m2.dd04SurfacePending||m2.hp<=0","m2.dd04SurfacePending||m2.dd04BarrageSurfacePending||m2.hp<=0")
 # prevent an already-selected lethal contact being bypassed by wind ceiling removal.
 replace("if(m.mesh.position.y>(guardianActive()?meteorWorldTop:115)&&m.vel.y>2.0&&!m.boss){","if(m.mesh.position.y>(guardianActive()?meteorWorldTop:115)&&m.vel.y>2.0&&!m.boss&&!dd04BarragePending.has(m)){")
 return s
if __name__=='__main__':
 p=pathlib.Path(sys.argv[1]);raw=p.read_bytes()
 if blob(raw)!=BASE:raise SystemExit('Wrong source blob '+blob(raw))
 s=raw.decode();changed=patch(s)
 if '--apply' in sys.argv:p.write_bytes(changed.encode())
 else:print(''.join(difflib.unified_diff(s.splitlines(True),changed.splitlines(True),fromfile='a/src/game.js',tofile='b/src/game.js')),end='')
