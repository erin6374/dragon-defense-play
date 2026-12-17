#!/usr/bin/env python3
"""Produce a guarded AG-relative patch and disposable executable host fixture.

Never edits an integration checkout. Output contains game.js and module installs.
"""
import pathlib, subprocess, importlib.util, hashlib, difflib, sys, shutil
HERE=pathlib.Path(__file__).resolve().parent
BASE='de9f1626ecd02a16e2c44c6d28a6b4a15639f79a'
BLOB='70cc5124345bae63e48aab3ef47124e458216164'
def blob(raw):return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
def build(raw):
 if blob(raw)!=BLOB:raise ValueError('wrong AG source blob: '+blob(raw))
 spec=importlib.util.spec_from_file_location('increment',HERE.parent/'e08-increment/build-e08-increment.py')
 old=importlib.util.module_from_spec(spec);spec.loader.exec_module(old)
 s=old.patch(raw.decode())
 def replace(a,b):
  nonlocal s
  if s.count(a)!=1:raise ValueError('nonunique anchor '+a[:100])
  s=s.replace(a,b,1)
 def section(a,b,value):
  nonlocal s
  start=s.index(a);end=s.index(b,start);s=s[:start]+value+s[end:]
 replace("import {chooseMeteorTarget}","import {createMeteorContactTransactions} from './simulation/dd04/meteor-contact-transaction.js';\nimport {proposeColossusBreakup} from './simulation/dd04/recovered/meteor-finale-contracts.js';\nimport {chooseMeteorTarget}")
 replace('function addBarrageRock(', (HERE/'host-adapter.js').read_text()+'\nfunction addBarrageRock(')
 replace('function reset(){dd04LegacyRootSequence=0;', 'function reset(){dd04ResetContacts();dd04LegacyRootSequence=0;')
 replace(' if(!settling)updateWaveProgress(dt);',' dd04PumpContacts();\n if(!settling)updateWaveProgress(dt);')
 replace('updateTransientDebris(dt);updateTopEdgeWarning();','dd04PumpContacts();\nupdateTransientDebris(dt);updateTopEdgeWarning();')
 # Queue after shared onContact contract; no military direct HP writes/deletion.
 start=s.index('function handleMilitaryMeteorContact(')
 a=s.index(' if(meteor.boss){',start);b=s.index('\nfunction registerIntercept(',a)
 s=s[:a]+''' const damage=isRocket?2:1;
 return Boolean(dd04Offer(dd04Contact(meteor,meteor.boss?(isRocket?14:10):damage,source,projectile),projectile??meteor).accepted);
}
''' + s[b:]
 # Ordinary shot, stream and mega use the existing canonical damage formula.
 # No legacy HP/effect path executes before capacity admission.
 section('  if(hitIndex>=0){',' }if(s.mesh.position.distanceTo(s.target)', '''   if(hitIndex>=0){
    const m=meteors[hitIndex],base=fireballMeteorDamage(m)*(s.damageMult||1);
    const dealt=m.indestructible?0:(s.mega||(s.isStream&&m.size<2)||m.firstContactSplit?m.hp:base+(s.isStream?4.5:0));
    if(dealt>0){
     const accepted=dd04Offer(dd04Contact(m,dealt,'projectile',s,{player:true,ordinary:!s.blue&&!s.mega&&!s.isStream&&!s.wet}),s);
     if(accepted.accepted)s.life=0;
    }else s.life=0;
   }
''')
 # Commit accepted shots before iterating meteor indices.
 replace('const meteorColNormal=new THREE.Vector3()', 'dd04PumpContacts();\nconst meteorColNormal=new THREE.Vector3()')
 # Both physical-pair sides are one transaction, not two independent inbox entries.
 section('   const dist=Math.sqrt(distSq);','  }\n }\n if(m.hp<=0)', '''    dd04LegacyIdentity(m);dd04LegacyIdentity(m2);
    const pair=dd04PairEpisode(m,m2);
    const colDmg=Math.max(1,Math.round((m.size+m2.size)*.65));
    const result=dd04Offer([
     dd04Contact(m,colDmg,'physical',null,{id:`physical:${pair.id}:${m.id}`}),
     dd04Contact(m2,colDmg,'physical',null,{id:`physical:${pair.id}:${m2.id}`})],pair);
    if(result.accepted&&result.status!=='duplicate'){
     const dist=Math.sqrt(distSq);
     meteorColNormal.copy(m.mesh.position).sub(m2.mesh.position).normalize();
     if(dist<.001)meteorColNormal.set(0,1,0);
     meteorColRelVel.copy(m.vel).sub(m2.vel);
     const impulse=Math.max(2.8,meteorColRelVel.dot(meteorColNormal));
     m.vel.addScaledVector(meteorColNormal,impulse*.48);
     m2.vel.addScaledVector(meteorColNormal,-impulse*.48);
     sound('meteorCollision',{x:m.mesh.position.x});
    }
''')
 # Purple and speed ram share terminal admission, leaving ordinary slow proximity alone.
 section('  if(elapsed<purpleRamUntil){\n   if(m.guardianRoot)', ' if(elapsed<purpleRamUntil&&orbitalTheater', '''   const purple=elapsed<purpleRamUntil,dragonSpeed=Math.hypot(dragonVelX,dragonVelY);
   if(purple||isBoosting||isDiving||Math.abs(dragonVelX)>13.5||dragonSpeed>15){
    const result=dd04Offer(dd04Contact(m,Math.max(1,m.hp),'dragon',null,
     {id:`dragon:${m.id}`,player:true,reward:purple?350:m.isMassive?500:250,ram:!purple}),m);
    if(result.accepted)continue;
   }
  }
''')
 # Ground damage stays host-owned and is emitted once after actual boss retirement.
 replace('   if(m.boss){groundFireball(m.target.x,m.target.y,m.target.z,8);damage(m.target.x,m.target.z,m.target.y,m);remove(meteors,i);continue;}', '''    if(m.boss){
     dd04Offer(dd04Contact(m,Math.max(1,m.hp),'ground',null,{id:`ground:${m.id}`,position:{...m.target}}),m);
     continue;
    }''')
 # World contact must not overtake a previously sampled contact under backpressure.
 replace('  if(openingImpact||(m.dragonHunter', '   if(dd04HasPending(m))continue;\n   if(openingImpact||(m.dragonHunter')
 replace('  // Roof breach triggers progressive crunching through the building', '''  if(dd04HasPending(m)&&(sweepHit||m.mesh.position.y<=.7)){
   if(sweepHit)m.mesh.position.copy(sweepHit);else m.mesh.position.y=.7;
   continue;
  }
  // Roof breach triggers progressive crunching through the building''')
 # AoE source identity survives blast expiration while its queued contact waits.
 section(' if(!m.hitBlasts)m.hitBlasts=new Set();if(m.hitBlasts.has(b))', '\n }}\ndd04PumpContacts();', ''' if(!m.hitBlasts)m.hitBlasts=new Set();if(m.hitBlasts.has(b))continue;
 const force=fireballMeteorDamage(m,b.playerFire||b.meteorSource==='dd04-player',shockDamage(dist,reach,easyMode()));
 if(force>0){
  const player=b.playerFire||b.meteorSource==='dd04-player';
  const result=dd04Offer(dd04Contact(m,force,player?'aoe':b.meteorSource??'environment',b,
   {player,blast:player?b:null,reward:Math.round((100+wave*10)*m.damage)}),b);
  if(result.accepted)m.hitBlasts.add(b);
 }''')
 # Pending sampled inputs count as real threats until committed or stale, including finale drain.
 replace(' if(tacticalTrialActive){updateTacticalTrial(dt);return;}', ' if(dd04Contacts.size||dd04DeferredInputs.size){between=0;return;}\n if(tacticalTrialActive){updateTacticalTrial(dt);return;}')
 # Rescue support uses the same contact admission, retaining its existing actor
 # cooldown but avoiding a second direct damage/retirement engine.
 section('   threat.hp-=dist<38?2:1;', '  if(threat)return {x:threat.mesh.position.x', '''   dd04Offer(dd04Contact(threat,dist<38?2:1,'support',null),threat);
   supportStats.assists++;
  }
''')
 return s
def main():
 out=pathlib.Path(sys.argv[1]).resolve()
 if out==HERE or (out/'src/game.js').exists():raise SystemExit('Use a new disposable output directory')
 raw=subprocess.check_output(['git','show',BASE+':src/game.js'])
 patched=build(raw);out.mkdir(parents=True,exist_ok=True)
 (out/'game.js').write_bytes(patched.encode())
 for name in ['fireball-balance.js','meteor-encounters.js']:
  (out/name).write_bytes(subprocess.check_output(['git','show',BASE+':src/simulation/'+name]))
 target=out/'simulation/dd04';target.mkdir(parents=True,exist_ok=True)
 shutil.copyfile(HERE/'meteor-contact-transaction.js',target/'meteor-contact-transaction.js')
 recovered=HERE.parent/'recovery/dd04_atomic_retry_handoff/src/simulation'
 shutil.copytree(recovered,target/'recovered',dirs_exist_ok=True)
 (out/'e08-atomic.patch').write_text(''.join(difflib.unified_diff(raw.decode().splitlines(True),patched.splitlines(True),fromfile='a/src/game.js',tofile='b/src/game.js')),encoding='utf8')
 print('base',BLOB,'patched',blob(patched.encode()))
if __name__=='__main__':main()
