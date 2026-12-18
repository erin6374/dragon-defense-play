// Game damage budget, not an engineering model. Ordinary legacy impacts
// cannot instantly level an intact parcel. Preserve the established small
// and medium budgets; cap the old 85%/100% ordinary tiers at 50%.
export function legacyMeteorBudget(size=1.8){
 const n=Number.isFinite(size)?size:1.8;
 return n<1.35?0:n<1.8?.10:n<3?.25:.50;
}
// Full collapse is terminal only after the owner has lost more than 80%.
// Tolerance keeps arithmetic such as .7 + .1 on the standing side.
export const FULL_COLLAPSE_INTEGRITY=.20;
export function collapseAtIntegrity(damage,remainingIntegrity=FULL_COLLAPSE_INTEGRITY){
 if(!Number.isFinite(damage))return 0;
 const bounded=Math.max(0,Math.min(1,damage));
 return bounded>1-remainingIntegrity+1e-8?1:bounded;
}
export function legacyDamageTarget(current,requested,terminal=false){
 if(terminal)return 1;
 const before=Number.isFinite(current)?Math.max(0,Math.min(1,current)):0;
 const next=Math.max(before,Number.isFinite(requested)?Math.max(0,Math.min(1,requested)):before);
 return collapseAtIntegrity(next);
}
export function legacyStructuralLimit(count,damage){
 return Math.max(0,Math.min(count,Math.floor(count*Math.max(0,Math.min(1,damage))+1e-8)));
}
