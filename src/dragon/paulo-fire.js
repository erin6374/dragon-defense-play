// Ordinary fire is a focused, faster projectile, NOT a stream or Mega shot.
// Keep the existing collision classification and finite campaign reach.
export const ORDINARY_FIRE=Object.freeze({speed:128,normalCooldown:.09,easyCooldown:.08,size:1.45,damage:1.4,legacyRange:64*3.8});
export function shotProfile({wet=false,mega=false,stream=false,blue=false,rapid=false,easy=false,forwardSpeed=0}={}){
  const ordinary=!wet&&!mega&&!stream&&!blue;
  // Convert forward momentum to reduced lead time. Lifetime still limits range.
  const carry=Number.isFinite(forwardSpeed)?Math.min(16,Math.max(0,forwardSpeed)*.35):0;
  return {
    ordinary,
    speed:wet?45:mega?120:stream?78:blue?84:ORDINARY_FIRE.speed+carry,
    cooldown:stream?.038:rapid?.045:ordinary?(easy?ORDINARY_FIRE.easyCooldown:ORDINARY_FIRE.normalCooldown):easy?.12:mega?.048:blue?.14:.24,
    size:wet?1.3:mega?3.6:stream?1.8:blue?2.6:ORDINARY_FIRE.size,
    damage:wet?.5:mega?15:blue?3:stream?2.2:ORDINARY_FIRE.damage
  };
}
export function shotLifetime(profile,{stream=false,mega=false,campaignReach=null}={}){
  if(stream)return .75;
  if(mega)return 1.2;
  if(campaignReach!==null)return campaignReach/profile.speed;
  return profile.ordinary?ORDINARY_FIRE.legacyRange/profile.speed:3.8;
}
