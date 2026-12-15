// Read the existing impact target. This hint never changes meteor motion.
export function selectMeteorWarning(meteors,school,buildings,containsParcel=null){
 let warning=null,priority=Infinity;
 for(const meteor of meteors){
  // Upper descent uses the radar's piecewise prediction. Its entry speed
  // alone cannot give a reliable estimate for this local warning.
  if(!meteor||meteor.grounded||meteor.crunching||meteor.harmless||meteor.fragment||meteor.dragonHunter||meteor.testMeteor||meteor.entryTransit||!meteor.mesh?.position||!meteor.target||!Number.isFinite(meteor.vel?.y)||meteor.vel.y>=-.1)continue;
  const target=meteor.target;
  if(!Number.isFinite(target.x)||!Number.isFinite(target.y)||!Number.isFinite(target.z)||!Number.isFinite(meteor.mesh.position.y))continue;
  const street=target.y<3&&target.z>13&&target.z<36;
  const within=building=>Math.abs(building.x-target.x)<building.w/2+1&&
   Math.abs(building.z-target.z)<building.d/2+1;
  const occupied=buildings.some(b=>b!==school&&!b.school&&(containsParcel?containsParcel(b,target.x,target.z):within(b)));
  const hitsSchool=!street&&within(school)&&!occupied;
  const label=meteor.boss?'BOSS':hitsSchool?'SCHOOL':street?'STREET':'BLOCK';
  const y=meteor.mesh.position.y;
  const height=y-(y>=target.y?Math.max(.7,target.y):.7);
  const eta=Math.max(0,height/-meteor.vel.y);
  if(!Number.isFinite(eta)||eta>7)continue;
  const rank=eta+(meteor.boss?-2:hitsSchool?-1:street?.6:0);
  if(rank>=priority)continue;
  priority=rank;
  warning={meteor,target,label,eta};
 }
 return warning;
}

// Project descending threats against Paulo's active flight corridor so an off-top or
// overhead threat aligns a clear red top-edge HUD indicator and clears once intercepted,
// redirected, paused, restarted, or departed clear of the corridor.
export function selectTopEdgeThreatWarning(meteors,dragonPos,{active=true,paused=false,freeFlightMode=false,training=false,dragonVelX=0,corridorHalfX=14,corridorHalfZ=48,maxEta=18}={}){
 if(!active||paused||freeFlightMode||training||!dragonPos||!Number.isFinite(dragonPos.x)||!Number.isFinite(dragonPos.y))return null;
 let best=null,bestScore=Infinity;
 const dz=Number.isFinite(dragonPos.z)?dragonPos.z:15;
 for(const meteor of meteors??[]){
  if(!meteor||meteor.grounded||meteor.crunching||meteor.harmless||meteor.isPowerup||meteor.testMeteor)continue;
  if(meteor.hp!=null&&meteor.hp<=0)continue;
  const p=meteor.mesh?.position,v=meteor.vel;
  if(!p||!v||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.z)||!Number.isFinite(v.y)||v.y>=-0.5)continue;
  if(p.y<dragonPos.y-2.5)continue;
  const vy=-v.y;
  const heightAbove=Math.max(0,p.y-dragonPos.y);
  const eta=heightAbove/vy;
  if(!Number.isFinite(eta)||eta>maxEta)continue;
  const vx=Number.isFinite(v.x)?v.x:0,vz=Number.isFinite(v.z)?v.z:0;
  const projectedX=p.x+vx*eta;
  const projectedZ=p.z+vz*eta;
  const leadX=Number.isFinite(dragonVelX)?Math.max(-8,Math.min(8,dragonVelX*Math.min(eta,1.0)*0.35)):0;
  const corridorCenter=dragonPos.x+leadX*0.5;
  const effectiveHalfX=corridorHalfX+Math.abs(leadX)*0.5;
  const dx=Math.abs(projectedX-corridorCenter);
  if(dx>effectiveHalfX)continue;
  if(Math.abs(projectedZ-dz)>corridorHalfZ)continue;
  const score=eta+dx*0.08+(meteor.dragonHunter?-1.5:meteor.escortThreat?-0.5:0);
  if(score>=bestScore)continue;
  bestScore=score;
  best={
   meteor,
   id:meteor.mesh?.id??meteor.id??null,
   eta,
   projectedX,
   projectedZ,
   worldPos:{x:p.x,y:p.y,z:p.z},
   label:meteor.dragonHunter?'HUNTER OVERHEAD':meteor.escortThreat?'ESCORT THREAT OVERHEAD':meteor.boss?'COLOSSUS OVERHEAD':'THREAT OVERHEAD'
  };
 }
 return best;
}
