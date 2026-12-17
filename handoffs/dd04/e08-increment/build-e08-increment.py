#!/usr/bin/env python3
"""Hash-guarded narrow patch for AG de9f1626; no canonical writes."""
import hashlib, pathlib, sys, difflib
BASE='70cc5124345bae63e48aab3ef47124e458216164'
def blob(s): return hashlib.sha1(b'blob '+str(len(s)).encode()+b'\0'+s).hexdigest()
def patch(s):
 def replace(a,b):
  nonlocal s
  if s.count(a)!=1: raise ValueError('nonunique anchor: '+a[:120])
  s=s.replace(a,b,1)
 # Existing normal opening schedule already has fragmentDepth=1. Ensure the
 # first genuine damaging shot shatters the lone introductory root.
 replace(' meteor.constantFlight=true;\n meteor.forecastRegion=region.label;',' meteor.firstContactSplit=wave===1&&entry.barrage===1&&entry.stage===\'parent\';\n meteor.constantFlight=true;\n meteor.forecastRegion=region.label;')
 replace('   m.hp-=fireballMeteorDamage(m)*dmgMult;', '''   const dealt=fireballMeteorDamage(m)*dmgMult;
   m.hp-=dealt;
   if(m.firstContactSplit&&dealt>0&&!m.indestructible)m.hp=0;''')
 # Carry numeric barrage identities without replacing existing IDs or guardian keys.
 replace('target,parentId=null){','target,parentId=null,rootId=null){')
 replace('id:++nextBarrageRockId,parentId,admittedAt:elapsed,','id:++nextBarrageRockId,parentId,rootId:rootId??nextBarrageRockId,admittedAt:elapsed,')
 replace('},origin,vel,target,m.id);','},origin,vel,target,m.id,m.rootId??m.id);')
 # Legacy roots/scatter children use a separate namespace; deterministic child
 # ordinals across fracture thresholds, independent of renderer mesh IDs.
 replace('let nextBarrageRockId=0;','''let nextBarrageRockId=0;
let dd04LegacyRootSequence=0;
function dd04LegacyIdentity(m,parent=null){
 if(m.id!=null)return m;
 if(parent){
  dd04LegacyIdentity(parent);
  const ordinal=(parent.dd04ChildOrdinal??0)+1;
  parent.dd04ChildOrdinal=ordinal;
  m.id=`${parent.id}/${ordinal}`;m.parentId=parent.id;m.rootId=parent.rootId??parent.id;
 }else{
  m.id=`legacy-${++dd04LegacyRootSequence}`;m.parentId=null;m.rootId=m.id;
 }
 return m;
}''')
 replace('};meteors.push(meteor);return meteor;','};dd04LegacyIdentity(meteor);meteors.push(meteor);return meteor;')
 replace(' meteors.push({mesh,target:new THREE.Vector3(x+vx*3,.5,z+vz*3),vel,trail:0,hp:fragHp,size,kind,opening,damage:fragDmg,fragment:true,burning:kind===\'molten\',generation:parent?(parent.generation||0)+1:0,fragmentGrace:1.4,fragmentAge:0,ttl:22,hitBlasts:new Set(blasts),baseScale:mesh.scale.clone(),hitFlash:0});',' meteors.push(dd04LegacyIdentity({mesh,target:new THREE.Vector3(x+vx*3,.5,z+vz*3),vel,trail:0,hp:fragHp,size,kind,opening,damage:fragDmg,fragment:true,burning:kind===\'molten\',generation:parent?(parent.generation||0)+1:0,fragmentGrace:1.4,fragmentAge:0,ttl:22,hitBlasts:new Set(blasts),baseScale:mesh.scale.clone(),hitFlash:0},parent));')
 replace("meteors.push({mesh,target:new THREE.Vector3(spec.x,1,spec.z),vel:new THREE.Vector3(0,-22.0-Math.random()*4.0,0),trail:0,hp:spec.hp,maxHp:spec.hp,size:spec.size,damage:15,boss:true,burning:true,kind:'molten',fracturePhase:0,colossusName:spec.name,baseScale:mesh.scale.clone(),hitFlash:0});","meteors.push(dd04LegacyIdentity({mesh,target:new THREE.Vector3(spec.x,1,spec.z),vel:new THREE.Vector3(0,-22.0-Math.random()*4.0,0),trail:0,hp:spec.hp,maxHp:spec.hp,size:spec.size,damage:15,boss:true,burning:true,kind:'molten',fracturePhase:0,colossusName:spec.name,baseScale:mesh.scale.clone(),hitFlash:0}));")
 replace('function reset(){lastDD03Shot=null;','function reset(){dd04LegacyRootSequence=0;lastDD03Shot=null;')
 replace(' id:m.mesh.id,encounterId:m.id??null,parentId:m.parentId??null,',' id:m.mesh.id,encounterId:m.id??null,parentId:m.parentId??null,rootId:m.rootId??null,')
 # Membership guard and no false interception for a nonterminal onContact result.
 replace(" if(!meteor||meteor.isPowerup)return false;\n if(typeof meteor.onContact==='function'){"," if(!meteor||meteor.isPowerup||meteor.grounded||!meteors.includes(meteor))return false;\n if(typeof meteor.onContact==='function'){")
 replace('if(handled&&!meteor.boss){','if(handled&&!meteor.boss&&!meteors.includes(meteor)){')
 # A military-generated splash must not be mislabeled as Paulo fire.
 replace('function blast(x,y,z,max=4,playerFire=false){','function blast(x,y,z,max=4,playerFire=false,meteorSource=null){')
 replace('blasts.push({mesh,r:0,max,age:0,playerFire});','blasts.push({mesh,r:0,max,age:0,playerFire,meteorSource});')
 replace('Math.min(5.0,Math.max(2.6,1.05*meteor.size)),true);','Math.min(5.0,Math.max(2.6,1.05*meteor.size)),false,source);')
 replace(' for(const b of blasts){if(m.fragmentGrace>0||b.age>.64||(m.encounterStage&&!b.playerFire))continue;',' for(const b of blasts){if(m.fragmentGrace>0||b.age>.64||(m.encounterStage&&!b.playerFire&&!b.meteorSource))continue;')
 replace(' if(m.hp<=0){\n  b.killCount=', ''' if(m.hp<=0){
  if(b.meteorSource){
   sessionStats.militaryInterceptions++;
   const bySource=sessionStats.militaryInterceptionsBySource;
   if(bySource)bySource[b.meteorSource in bySource?b.meteorSource:'other']++;
   fragmentMeteor(m);
   emitImpact(m.mesh.position.x,m.mesh.position.y,m.mesh.position.z,80*m.size,.7);
   remove(meteors,i);break;
  }
  b.killCount=''')
 # Direct fallback callbacks use the same military contact code (not deletion).
 a=s.index("function removeMilitaryInterceptedMeteor(")
 b=s.index("function handleMilitaryMeteorContact(",a)
 original=s[a:b]
 replace(original,"function removeMilitaryInterceptedMeteor(m,source='other'){\n return handleMilitaryMeteorContact(m,{source});\n}\n")
 # A Colossus child retains its falling momentum, with a minimum plausible
 # descent speed instead of almost stopping at separation.
 replace(' const vel=new THREE.Vector3(vx,vy,vz);\n const fragHp',' const vel=new THREE.Vector3(vx,parent?.boss?Math.min(vy,-12,(parent.vel?.y??-12)*.65):vy,vz);\n const fragHp')
 # Gravity already present. Remove the arbitrary airborne TTL for physical
 # fragments: they must actually contact the world rather than expire.
 replace('  if(m.ttl<=0){remove(meteors,i);continue;}}','  // Physical airborne chunks retire via contact, not a timeout.\n }')
 return s
if __name__=='__main__':
 p=pathlib.Path(sys.argv[1]); raw=p.read_bytes()
 if blob(raw)!=BASE: raise SystemExit('Wrong source blob '+blob(raw))
 s=raw.decode(); changed=patch(s)
 if '--apply' in sys.argv:p.write_bytes(changed.encode())
 else:print(''.join(difflib.unified_diff(s.splitlines(True),changed.splitlines(True),fromfile='a/src/game.js',tofile='b/src/game.js')),end='')
