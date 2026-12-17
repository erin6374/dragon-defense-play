#!/usr/bin/env python3
"""Apply the narrow source patch to the exact E07 host, or emit a unified diff.
No GitHub writes, no changes to rescue/radar/flight or finale shutdown.
"""
from pathlib import Path
import argparse, difflib, hashlib, shutil
HERE=Path(__file__).resolve().parent
BASE='f8fd567251ac53cefcc2481cb5a79c7b8aba856f'
def blob(data): return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
IMPORT="import {createMeteorEncounter,meteorBarrageWarning,encounterFragmentPlan} from './simulation/meteor-encounters.js';\n"
ARRAY='const meteors=[],shots=[],blasts=[],debris=[];\n'
ROOT="  meteors.push({mesh,target:new THREE.Vector3(spec.x,1,spec.z),vel:new THREE.Vector3(0,-22.0-Math.random()*4.0,0),trail:0,hp:spec.hp,maxHp:spec.hp,size:spec.size,damage:15,boss:true,burning:true,kind:'molten',fracturePhase:0,colossusName:spec.name,baseScale:mesh.scale.clone(),hitFlash:0});\n"
RESET=' while(skyBursts.length)releaseSkyObject(skyBursts.pop());for(const m of distantStreaks)m.sprite.removeFromParent();distantStreaks.length=0;expandedArchitecture.mirrored.reset();mirroredFires.reset();mirroredFireEnds.fill(0);mirroredFireSlot=0;pursuerIntroDeployed=false;dangerZones.length=0;\n'
PUMP='if(!active)return;\n if(!settling)updateWaveProgress(dt);\n'
COLLISION='''  if(distSq<minDist*minDist){
   const dist=Math.sqrt(distSq);
   meteorColNormal.copy(m.mesh.position).sub(m2.mesh.position).normalize();
   if(dist<0.001)meteorColNormal.set(0,1,0);
   meteorColRelVel.copy(m.vel).sub(m2.vel);
   const impulse=Math.max(2.8,meteorColRelVel.dot(meteorColNormal));
   m.vel.addScaledVector(meteorColNormal,impulse*0.48);
   m2.vel.addScaledVector(meteorColNormal,-impulse*0.48);
   const colDmg=Math.max(1,Math.round((m.size+m2.size)*0.65));
   m.hp-=colDmg;
   m2.hp-=colDmg;
'''
NEW_COLLISION='''  if(distSq<minDist*minDist){
   const colDmg=Math.max(1,Math.round((m.size+m2.size)*0.65));
   const pairDisposition=dd04QueueBossPair(m,m2,colDmg);
   if(pairDisposition==='backpressure')continue;
   const dist=Math.sqrt(distSq);
   meteorColNormal.copy(m.mesh.position).sub(m2.mesh.position).normalize();
   if(dist<0.001)meteorColNormal.set(0,1,0);
   meteorColRelVel.copy(m.vel).sub(m2.vel);
   const impulse=Math.max(2.8,meteorColRelVel.dot(meteorColNormal));
   m.vel.addScaledVector(meteorColNormal,impulse*0.48);
   m2.vel.addScaledVector(meteorColNormal,-impulse*0.48);
   // Retained pair: keep the physical impulse, not a duplicate damage event.
   if(pairDisposition==='pending')continue;
   if(!dd04IsPairBoss(m))m.hp-=colDmg;
   if(!dd04IsPairBoss(m2))m2.hp-=colDmg;
'''
def apply_source(source):
    newroot=ROOT.replace('meteors.push({','const boss={',1).replace('hitFlash:0});','hitFlash:0};\n  if(dd04IsPairBoss(boss))dd04PreparePairBoss(boss);\n  meteors.push(boss);',1)
    replacements=[(IMPORT,IMPORT+"import {createBossContactInbox} from './simulation/dd04-contact-retry-reference.js';\n"),(ARRAY,ARRAY+(HERE/'host-pair-insertion.js').read_text()),(ROOT,newroot),(RESET,' dd04ResetBossPairs();\n'+RESET),(PUMP,'if(!active)return;\n if(!settling)dd04PumpBossPairs();\n if(!settling)updateWaveProgress(dt);\n'),(COLLISION,NEW_COLLISION)]
    for old,new in replacements:
        count=source.count(old)
        if count!=1: raise ValueError(f'expected exactly one anchor, got {count}: {old[:100]}')
        source=source.replace(old,new,1)
    return source
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('checkout',type=Path);p.add_argument('--apply',action='store_true');a=p.parse_args();path=a.checkout/'src/game.js';raw=path.read_bytes()
    if blob(raw)!=BASE: raise SystemExit(f'Wrong host blob {blob(raw)}; require {BASE}. Reconcile overlapping changes rather than force apply.')
    source=raw.decode('utf-8');patched=apply_source(source)
    diff=''.join(difflib.unified_diff(source.splitlines(True),patched.splitlines(True),fromfile='a/src/game.js',tofile='b/src/game.js'))
    print(diff,end='')
    if a.apply:
        additions=[*list((HERE/'src/simulation').glob('*.js')),*list((HERE/'tests').glob('*.mjs'))]
        for item in additions:
            dest=a.checkout/item.relative_to(HERE)
            if dest.exists() and dest.read_bytes()!=item.read_bytes():raise SystemExit(f'Conflict: {dest}')
        for item in additions:
            dest=a.checkout/item.relative_to(HERE);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(item,dest)
        path.write_bytes(patched.encode('utf-8'))
