#!/usr/bin/env python3
"""Small early Guardian campaign pacing correction; no threat deletion."""
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')/'src/game.js'
b=p.read_bytes()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
if blob(b)!='ab3b600e4e3c6a5eed7984d5c86b7cab0ecc2912':raise SystemExit('REFUSED unexpected host '+blob(b))
old=b''' if(remaining<=0)return;
 const warning=meteorBarrageWarning(encounter);'''
new=b''' if(remaining<=0)return;
 // Early Guardian fronts are still rostered and telegraphed. Once a whole
 // front is genuinely cleared, shorten only the idle interval before the
 // next front. Never accelerate a live threat, pickup, escort or pending
 // contact, and never fast-forward the clock itself.
 if(wave<=4&&guardianActive()&&!referenceCampaignFixture&&!rallyLoop&&
    !meteors.some(m=>!m.grounded)&&!dd04Contacts.size&&!dd04DeferredInputs.size&&!evacuationChapter?.isActive()){
  const index=encounter.entries.length-remaining;
  const next=encounter.entries[index],previous=encounter.entries[index-1];
  if(previous&&next.stage==='parent'&&next.barrage>previous.barrage){
   const mode=readCampaignDifficulty(),lead=mode==='easy'?5.5:mode==='hard'?4:4.5;
   const delta=next.time-encounter.clock-lead;
   if(delta>0){
    for(let i=index;i<encounter.entries.length;i++)encounter.entries[i].time-=delta;
    for(let i=next.barrage-1;i<encounter.barrages.length;i++)encounter.barrages[i].time-=delta;
    encounter.idleSecondsRecovered=(encounter.idleSecondsRecovered??0)+delta;
   }
  }
 }
 const warning=meteorBarrageWarning(encounter);'''
if b.count(old)!=1:raise SystemExit('REFUSED nonunique scheduler')
b=b.replace(old,new)
p.write_bytes(b);print('host result',blob(b))
