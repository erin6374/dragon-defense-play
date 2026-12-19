#!/usr/bin/env python3
"""DD04 exact host ground-contact/settlement and ancestry correction."""
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')/'src/game.js'
b=p.read_text()
def blob(s):
 d=s.encode();return hashlib.sha1(b'blob '+str(len(d)).encode()+b'\0'+d).hexdigest()
if blob(b)!='088f89270117ba1c83fe3d339e8fa0d96f373b43':raise SystemExit('REFUSED unexpected host '+blob(b))
def rep(old,new):
 global b
 if b.count(old)!=1:raise SystemExit('REFUSED nonunique '+old[:100])
 b=b.replace(old,new)
# Retain all existing ordinary ground damage, fire, car and debris effects, but
# execute only after terminal admission succeeds. Preserve actual impact point.
start=b.index('   const heat=openingMoltenHeat(m);', b.index('  const targetReached='))
end=b.index('   remove(meteors,i);\n   if(!active)break;continue;',start)
ground=b[start:end].replace('groundFireball(m.target.x,m.target.y,m.target.z,m.size);remove(meteors,i);continue;', 'groundFireball(m.target.x,m.target.y,m.target.z,m.size);return;')
b=b[:start]+'''   dd04OfferGround(m,m.target);
   continue;
'''+b[end+len('   remove(meteors,i);\n   if(!active)break;continue;\n'):]
rep('''   if(sweepHit)m.target.copy(sweepHit);
   if(m.dragonHunter){groundFireball(m.target.x,Math.max(.6,m.target.y),m.target.z,1.5);remove(meteors,i);continue;}
    if(m.boss){
     dd04Offer(dd04Contact(m,Math.max(1,m.hp),'ground',null,{id:`ground:${m.id}`,position:{...m.target}}),m);
     continue;
    }
''','''   if(sweepHit)m.target.copy(sweepHit);
   else if(!openingImpact)m.target.set(m.mesh.position.x,Math.max(.7,m.mesh.position.y),m.mesh.position.z);
''')
rep('''  const targetReached=(!directImpact&&!m.dragonHunter&&(
   m.mesh.position.distanceTo(m.target)<Math.max(1.0,m.size*0.75)||
   (m.mesh.position.y<=m.target.y&&Math.hypot(m.mesh.position.x-m.target.x,m.mesh.position.z-m.target.z)<Math.max(4.0,m.size*1.8))||
   m.mesh.position.y<=0.7
  ));''','''  const targetReached=(!directImpact&&!m.dragonHunter&&m.mesh.position.y<=.7);''')
rep('''if(c.source==='ground'||c.source==='redirect')return''','''if(c.source==='ground'||c.source==='redirect'||c.source==='hunter-contact')return''')
# Do not turn a QA-only root into a faux parentless fragment. Legacy diagnostic
# fragment helper must have a real parent for any legitimate fragment.
rep('''const vel=new THREE.Vector3(vx,parent?.boss?Math.min(vy,-12,(parent.vel?.y??-12)*.65):vy,vz);''','''const vel=new THREE.Vector3(vx,parent?.boss?Math.min(vy,-12,(parent.vel?.y??-12)*.65):Math.min(vy,-6),vz);''')
rep('''damage:fragDmg,fragment:true,burning:kind==='molten',generation:parent?''','''damage:fragDmg,fragment:!!parent,burning:kind==='molten',generation:parent?''')
# Eager identity of all live orbital/escort/hunter roots (legacy helper is
# defined before any of these deferred callbacks execute).
rep('''  meteors.push({kind:'molten',isPowerup:null,opening:false,burning:true,mesh,
''','''  meteors.push(dd04LegacyIdentity({kind:'molten',isPowerup:null,opening:false,burning:true,mesh,
''')
rep('''hp:introductoryEscort?2:Math.max(2,Math.ceil(size*1.2)),size,damage:1.5,baseScale:mesh.scale.clone(),hitFlash:0});''','''hp:introductoryEscort?2:Math.max(2,Math.ceil(size*1.2)),size,damage:1.5,baseScale:mesh.scale.clone(),hitFlash:0}));''')
rep('''meteors.push({mesh,target:dragon.position.clone(),vel:v,trail:0,hp:2,size:.8,damage:1,burning:true,dragonHunter:true,ttl:12,steerUntil:1.35});''','''meteors.push(dd04LegacyIdentity({mesh,target:dragon.position.clone(),vel:v,trail:0,hp:2,size:.8,damage:1,burning:true,dragonHunter:true,steerUntil:1.35}));''')
rep('''meteors.push({kind,isPowerup:powerupType,burning:true,mesh,target,vel,trail:0,hp:Math.ceil(size*1.2),size,damage:1.5,dragonHunter:isMega||isPurple,baseScale:mesh.scale.clone(),hitFlash:0});''','''meteors.push(dd04LegacyIdentity({kind,isPowerup:powerupType,burning:true,mesh,target,vel,trail:0,hp:Math.ceil(size*1.2),size,damage:1.5,dragonHunter:isMega||isPurple,baseScale:mesh.scale.clone(),hitFlash:0}));''')
rep('''meteors.push({kind,isPowerup:kind,mesh,target:new THREE.Vector3(x,0.5,z),vel:new THREE.Vector3(0,-6*meteorWorldTop/Math.max(1,y),0),trail:0,hp:3,size:2.8,damage:1,burning:true});''','''meteors.push(dd04LegacyIdentity({kind,isPowerup:kind,mesh,target:new THREE.Vector3(x,0.5,z),vel:new THREE.Vector3(0,-6*meteorWorldTop/Math.max(1,y),0),trail:0,hp:3,size:2.8,damage:1,burning:true}));''')
rep('''meteors.push({kind,mesh,bornAt:elapsed,origin:'orbital bombardment',target:new THREE.Vector3(x+(Math.random()-0.5)*30,0.5,z),vel:new THREE.Vector3((Math.random()-0.5)*4,(isGiant?-11:-15)*meteorWorldTop/Math.max(1,y),0),trail:0,hp,size,damage:isGiant?2.5:1.0,burning:kind==='molten'||kind==='flaming',largeSplitter:isGiant});''','''meteors.push(dd04LegacyIdentity({kind,mesh,bornAt:elapsed,origin:'orbital bombardment',target:new THREE.Vector3(x+(Math.random()-0.5)*30,0.5,z),vel:new THREE.Vector3((Math.random()-0.5)*4,(isGiant?-11:-15)*meteorWorldTop/Math.max(1,y),0),trail:0,hp,size,damage:isGiant?2.5:1.0,burning:kind==='molten'||kind==='flaming',largeSplitter:isGiant}));''')
rep('''  if(m.dragonHunter){m.ttl-=dt;if(m.ttl<=0){remove(meteors,i);continue;}}// Swept meteor/helicopter collision:''','''  // Hunter roots retire on physical contact or interception, not an airborne timer.
  // Swept meteor/helicopter collision:''')
rep('''  if(m.dragonHunter&&m.mesh.position.distanceTo(dragon.position)<2.6){hurtDragon('FLAMING METEOR');if(!active)return;groundFireball(m.mesh.position.x,m.mesh.position.y,m.mesh.position.z,1.2);remove(meteors,i);continue;}''','''  if(m.dragonHunter&&m.mesh.position.distanceTo(dragon.position)<2.6){
   dd04LegacyIdentity(m);
   const result=dd04Offer(dd04Contact(m,Math.max(1,m.hp),'hunter-contact',null,{id:`hunter-contact:${m.id}`}),m);
   if(result.accepted){m.dd04SurfaceHit={kind:'dragon',point:{...m.mesh.position}};continue;}
  }''')
# move crunch terminal effects into a commit-only callback. Existing floor-by-floor
# damage remains authoritative and is not charged a second time on settlement.
a=b.index('    // Size-dependent resting or disintegration')
z=b.index('\n   }\n   continue;\n  }\n\n  // The same continuous collision',a)
crunch=b[a:z]
c1=crunch.index('     // Bigger meteors can break up')
c2=crunch.index('    }else{\n     // Small or medium meteor',c1)
crunch=crunch[:c1]+'''     settleMeteorAsPermanentSlag(m);
'''+crunch[c2:]
c1=crunch.index('     if(Math.random()<0.65){')
crunch=crunch[:c1]+'''     settleMeteorAsPermanentSlag(m);
    }
'''
b=b[:a]+'''    dd04OfferGround(m,m.mesh.position,{settled:true});
'''+b[z:]
# Shielded roof contact is zero-net ground admission; don't spend shield until
# commit. Insufficient shield still follows original progressive penetration.
rep('''  if(sweepHit&&hitSchool&&!m.boss&&elapsed<schoolShieldUntil&&spendSchoolShield(m.size)){groundFireball(sweepHit.x,sweepHit.y,sweepHit.z,m.size);remove(meteors,i);continue;}''','''  if(sweepHit&&hitSchool&&!m.boss&&elapsed<schoolShieldUntil){
   const cost=Math.max(1,Math.min(12,Number.isFinite(m.size)?m.size*1.5:3));
   if(schoolShieldUntil-elapsed>=cost){dd04OfferGround(m,sweepHit);continue;}
   spendSchoolShield(m.size); // preserve original insufficient-shield exhaustion
  }''')
# Helpers inserted before commit function for exact source-extraction tests.
rep('''function dd04CommittedContact({parent:m,contact:c,children,terminal}){''','''function dd04OfferGround(m,point,extra={}){
 dd04LegacyIdentity(m);
 const position={x:point.x,y:point.y,z:point.z};
 const result=dd04Offer(dd04Contact(m,Math.max(1,m.hp),'ground',null,
  {id:`ground:${m.id}`,position,impactOwner:m.impactOwner??null,...extra}),m);
 if(result.accepted&&result.status!=='duplicate'){
  m.mesh.position.set(position.x,position.y,position.z);
  m.dd04SurfaceHit={kind:m.impactOwner?.kind??'ground',point:position};
 }
 return result;
}
function dd04FinishCrunch(m){
'''+crunch+'''}
// Existing direct-impact effects are owned by the successful terminal commit.
function dd04GroundImpact(m,c){
 m.target.set(c.position.x,c.position.y,c.position.z);
 m.mesh.position.set(c.position.x,c.position.y,c.position.z);
 m.impactOwner=c.impactOwner??m.impactOwner;
 if(c.settled){dd04FinishCrunch(m);return;}
 if(m.dragonHunter){groundFireball(m.target.x,Math.max(.6,m.target.y),m.target.z,1.5);return;}
 if(m.boss){
  const shielded=m.impactOwner?.kind==='school'&&elapsed<schoolShieldUntil&&spendSchoolShield(m.size);
  emitContactCrumble(m,m.impactOwner);
  groundFireball(c.position.x,c.position.y,c.position.z,shielded?m.size:8);
  if(!shielded)damage(c.position.x,c.position.z,c.position.y,m);
  return;
 }
'''+ground+'''}
function dd04CommittedContact({parent:m,contact:c,children,terminal}){''')
rep(''' if(c.source==='ground'){
  const shielded=m.impactOwner?.kind==='school'&&elapsed<schoolShieldUntil&&spendSchoolShield(m.size);
  emitContactCrumble(m,m.impactOwner);
  groundFireball(c.position.x,c.position.y,c.position.z,shielded?m.size:m.boss?8:m.size);
  if(!shielded)damage(c.position.x,c.position.z,c.position.y,m);
 }else if(c.player){''',''' if(c.source==='ground'){
  dd04GroundImpact(m,c);
 }else if(c.source==='hunter-contact'){
  hurtDragon('FLAMING METEOR');if(active)groundFireball(c.position.x,c.position.y,c.position.z,1.2);
 }else if(c.player){''')
rep(""" if(c.source!=='ground')blast(c.position.x""",""" if(c.source!=='ground'&&c.source!=='hunter-contact')blast(c.position.x""")
rep('''  kinetic:extra.player===true&&''','''  impactEta:m.vel?.y<-.1?(m.mesh.position.y-(m.target?.y??.7))/-m.vel.y:Infinity,
  kinetic:extra.player===true&&''')
# Preserve early-intercept award semantics sampled at the contact, not delayed
# mutable position. Redirect still dominates a mixed ancestry.
rep("""else if(!root.kind)root.kind='intercept';""","""else if(!root.kind){const t=c.impactEta;root.kind=t>=5&&t<90?'early-intercept':'intercept';}""")
# The generic callback already performs contact-specific shrapnel for impact;
# avoid a duplicate burst on terminal ground/settled or hunter-contact.
rep(""" emitMeteorShrapnel(new THREE.Vector3(c.position.x,c.position.y,c.position.z),Math.min(5,m.size));
 if(!terminal)""",""" if(c.source!=='ground'&&c.source!=='hunter-contact')emitMeteorShrapnel(new THREE.Vector3(c.position.x,c.position.y,c.position.z),Math.min(5,m.size));
 if(!terminal)""")
p.write_text(b);print('host result',blob(b))
