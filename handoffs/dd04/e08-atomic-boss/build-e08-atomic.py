#!/usr/bin/env python3
"""Apply after b5a81739's compatibility patch to exact AG de9f1626 game.js."""
import hashlib, pathlib, sys, difflib
HERE=pathlib.Path(__file__).resolve().parent
BASE='cb3aae81ff3e970d2986cc95800e219215d25ac1'
def blob(s):return hashlib.sha1(b'blob '+str(len(s)).encode()+b'\0'+s).hexdigest()
def patch(s):
 def replace(a,b):
  nonlocal s
  if s.count(a)!=1:raise ValueError('nonunique anchor: '+a[:140])
  s=s.replace(a,b,1)
 replace("const meteors=[],shots=[],blasts=[],debris=[];","const meteors=[],shots=[],blasts=[],debris=[];\n"+(HERE/'host-boss-insertion.js').read_text())
 replace("import {E08_TOTAL_WAVES,","import {createBossContactInbox} from './simulation/dd04-contact-retry-reference.js';\nimport {E08_TOTAL_WAVES,")
 replace("function reset(){dd04LegacyRootSequence=0;","function reset(){dd04BossReset();dd04LegacyRootSequence=0;")
 replace("function startChapterOneCombat(showLessons=false){","function startChapterOneCombat(showLessons=false){\n dd04BossReset();")
 replace(" if(!settling)updateWaveProgress(dt);"," if(!settling)dd04BossPump();\n if(!active)return;\n if(!settling)updateWaveProgress(dt);")
 # Real military contact, before legacy onContact hook or clamped boss damage.
 replace(" if(typeof meteor.onContact==='function'){"," if(dd04BossEnabled(meteor))return dd04BossSubmit(meteor,isRocket?14:10,'military',point??meteor.mesh.position,{attacker:source});\n if(typeof meteor.onContact==='function'){")
 # Projectiles use current damage formula and mega/stream rules; preserve ordinary path.
 replace("   const dealt=fireballMeteorDamage(m)*dmgMult;","   const dealt=fireballMeteorDamage(m)*dmgMult;\n   if(dd04BossEnabled(m)){\n    const force=s.mega?m.hp:dealt+(s.isStream?4.5:0);\n    dd04BossSubmit(m,force,'player',m.mesh.position,{reward:m.isMassive?500:100+wave*10});\n   }else{")
 replace("    remove(meteors,hitIndex);updateHud();\n   }\n   s.life=0;","    remove(meteors,hitIndex);updateHud();\n   }\n   }\n   s.life=0;")
 # Physical collision hunk, reusing the old pair-insertion model.
 replace("   const dist=Math.sqrt(distSq);\n   meteorColNormal","   const colDmg=Math.max(1,Math.round((m.size+m2.size)*0.65));\n   const disposition=dd04QueueBossPair(m,m2,colDmg);\n   if(disposition==='pending')continue;\n   const dist=Math.sqrt(distSq);\n   meteorColNormal")
 replace("   const colDmg=Math.max(1,Math.round((m.size+m2.size)*0.65));\n   m.hp-=colDmg;\n   m2.hp-=colDmg;","   if(!dd04BossEnabled(m))m.hp-=colDmg;\n   if(!dd04BossEnabled(m2))m2.hp-=colDmg;")
 replace("if(m2.flightPractice||m2.grounded||m2.hp<=0||m.fragmentGrace>0||m2.fragmentGrace>0)continue;","if(m2.flightPractice||m2.grounded||m2.dd04SurfacePending||m2.hp<=0||m.fragmentGrace>0||m2.fragmentGrace>0)continue;")
 # Contact on ram only once, no duplicate score; retain ground fall if admission delayed.
 replace("  if(elapsed<purpleRamUntil){\n   if(m.guardianRoot)","  if(dd04BossEnabled(m)){\n   const speed=Math.hypot(dragonVelX,dragonVelY);\n   if(elapsed<purpleRamUntil)dd04BossSubmit(m,m.hp,'purple');\n   else if(isBoosting||isDiving||Math.abs(dragonVelX)>13.5||speed>15.0)dd04BossSubmit(m,m.hp,'ram',m.mesh.position,{reward:m.isMassive?500:250});\n  }else if(elapsed<purpleRamUntil){\n   if(m.guardianRoot)")
 # Surface contact freezes parent only at a real surface, pending child admission.
 replace("if(m.grounded){\n m.ttl-=dt;m.mesh.rotation.y+=dt*.25;"," if(m.dd04SurfacePending)continue;\nif(m.grounded){\n m.ttl-=dt;m.mesh.rotation.y+=dt*.25;")
 replace("  if(sweepHit&&hitSchool&&elapsed<schoolShieldUntil&&spendSchoolShield(m.size)){","  if(sweepHit&&dd04BossEnabled(m)){\n   m.mesh.position.copy(sweepHit);m.target.copy(sweepHit);\n   m.dd04SurfacePending=dd04BossSubmit(m,m.hp,'surface',sweepHit,{school:hitSchool,contactKind:collision?.kind==='ground'?'ground':'roof'});\n   if(m.dd04SurfacePending)continue;\n  }\n  if(sweepHit&&hitSchool&&elapsed<schoolShieldUntil&&spendSchoolShield(m.size)){")
 replace("   if(sweepHit)m.target.copy(sweepHit);\n   if(m.dragonHunter)","   if(sweepHit)m.target.copy(sweepHit);\n   if(dd04BossEnabled(m)){\n    const contact=m.mesh.position.clone();contact.y=Math.max(.7,contact.y);m.mesh.position.copy(contact);m.target.copy(contact);\n    m.dd04SurfacePending=dd04BossSubmit(m,m.hp,'surface',contact,{school:ownsSchoolFootprint(schoolBounds,neighborhood.targetBuildings,contact.x,contact.z),contactKind:'ground'});\n    if(m.dd04SurfacePending)continue;\n   }\n   if(m.dragonHunter)")
 # Actual AoE path: keep original per-blast dedup; defer effects and rewards.
 replace(" const force=fireballMeteorDamage(m,b.playerFire,shockDamage(dist,reach,easyMode()));m.hp-=force;"," const force=fireballMeteorDamage(m,b.playerFire,shockDamage(dist,reach,easyMode()));\n if(dd04BossEnabled(m)){\n  dd04BossSubmit(m,force,b.meteorSource?'military':b.playerFire?'player-aoe':'environment',m.mesh.position,{attacker:b.meteorSource,reward:Math.round((100+wave*10)*m.damage)});\n  continue;\n }\n m.hp-=force;")
 return s
if __name__=='__main__':
 p=pathlib.Path(sys.argv[1]);raw=p.read_bytes()
 if blob(raw)!=BASE:raise SystemExit('Wrong source blob '+blob(raw))
 s=raw.decode();changed=patch(s)
 if '--apply' in sys.argv:p.write_bytes(changed.encode())
 else:print(''.join(difflib.unified_diff(s.splitlines(True),changed.splitlines(True),fromfile='a/src/game.js',tofile='b/src/game.js')),end='')
