#!/usr/bin/env python3
from pathlib import Path
import hashlib,sys
root=Path(sys.argv[1] if len(sys.argv)>1 else '.')
game=root/'src/game.js';module=root/'src/simulation/guardian-campaign.js'
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
g=game.read_bytes();m=module.read_bytes()
if blob(g) not in {'ff5b8c4c4e7f11f1972eb355d9b88c98ffa92d70','c9c29229ac985e4d655920d5cd82bf6517fb2305','39e44753e97b0cbd91088e8d647f4cc80e8776ab','64e324dd50cc61eb707499ea0934cfc2369e8705'} or blob(m)!='4d550d06c3f760ac74683cb1de604a7a367db75b':
 raise SystemExit('REFUSED: unexpected base; review narrow edits')
def replace(b,a,c):
 a=a.encode();c=c.encode()
 if b.count(a)!=1:raise SystemExit('REFUSED: nonunique '+str(a))
 return b.replace(a,c)
m=replace(m,'function award(id,kind,at,details=null){','function award(id,kind,at,details=null,{kinetic=false}={}){')
m=replace(m,'const amount=Math.min(value,100-charge);charge+=amount;','const bonus=kinetic===true&&(kind===\'intercept\'||kind===\'early-intercept\')?4:0;\n  const amount=Math.min(value+bonus,100-charge);charge+=amount;')
m=replace(m,"events.push({event:'earned',id,kind,at,amount,charge,details});","events.push({event:'earned',id,kind,at,amount,charge,details,...(bonus?{kineticBonus:Math.max(0,amount-value)}:{})});")
g=replace(g,'function guardianAward(id,kind,details){','function guardianAward(id,kind,details,kinetic=false){')
g=replace(g,'guardian.award(id,kind,elapsed,details)','guardian.award(id,kind,elapsed,details,{kinetic})')
g=replace(g,'parent:m,damage,source,position:{...m.mesh.position},velocity:{...m.vel},...extra};','parent:m,damage,source,position:{...m.mesh.position},velocity:{...m.vel},\n  kinetic:extra.player===true&&dragonLeavingRoof&&!paved&&dragonStun<=0&&(Math.hypot(dragonVelX,dragonVelY)>=26||diveEnergy>=8),\n  mobile:extra.player===true&&dragonLeavingRoof&&!paved&&dragonStun<=0&&Math.hypot(dragonVelX,dragonVelY)>=8.5,...extra};')
g=replace(g,"if(c.player&&!root.kind)root.kind='intercept';\n   if(!root.failed&&!root.live.size&&root.kind)guardianAward(root.id,root.kind,root.redirection??null);","if(c.player){root.kinetic||=c.kinetic;if(!root.kind)root.kind='intercept';}\n   if(!root.failed&&!root.live.size&&root.kind)guardianAward(root.id,root.kind,root.redirection??null,root.kinetic===true);")
g=replace(g,'registerIntercept(m);score+=c.reward','m.guardianKinetic=c.kinetic===true;m.guardianMobile=c.mobile===true;\n  registerIntercept(m);score+=c.reward')
g=replace(g,'const antiChargeMult=antiStationary.state().guardianChargeMultiplier||1;','const antiChargeMult=m.guardianMobile===true?1.35:1;')
g=replace(g,"guardianAward('meteor:'+(m.id??m.mesh.id),timeToImpact>=5&&timeToImpact<90?'early-intercept':'intercept');","guardianAward('meteor:'+(m.id??m.mesh.id),timeToImpact>=5&&timeToImpact<90?'early-intercept':'intercept',null,m.guardianKinetic===true);")
g=replace(g,' if(antiState.strain>0.02&&!rise&&!move)dragonVelY=Math.max(-9,dragonVelY+antiState.hoverDriftVy*dt*2.4);\n',' // Deliberate stationary aiming retains baseline controls; encourage movement through earned charge.\n')
g=replace(g,"if(antiState.campingWarning&&!antiStationaryWarned&&wave>=2&&!trainingMissions?.isActive()){antiStationaryWarned=true;message('HOVER FATIGUE — STAY MOBILE FOR +35% GUARDIAN CHARGE!');}","if(antiState.campingWarning&&!antiStationaryWarned&&guardianActive()&&wave>=2&&!trainingMissions?.isActive()){antiStationaryWarned=true;message('SWOOP INTERCEPTS EARN BONUS GUARDIAN CHARGE');}")
game.write_bytes(g);module.write_bytes(m)
for p in [game,module]:print(p,blob(p.read_bytes()))
