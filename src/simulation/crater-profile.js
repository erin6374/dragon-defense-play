// P06: provisional visual geometry. World axes match road mask; radius remains
// conservative gameplay obstruction extent. The train slot is fictional.
export const FICTIONAL_TRAIN_SLOT=Object.freeze({x:0,z:18});
export function isDesignatedTrainReveal(x,z,requested){
 return requested===true&&Math.abs(x-FICTIONAL_TRAIN_SLOT.x)<1e-6&&Math.abs(z-FICTIONAL_TRAIN_SLOT.z)<1e-6;
}
export function craterProfile(x,z,radius){
 if(![x,z,radius].every(Number.isFinite)||radius<=0)throw Error('Invalid crater profile');
 let seed=Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)^Math.imul(Math.round(radius*100),83492791);
 const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 return {aspect:.68+next()*.30,depth:Math.min(8.5,1.65+radius*(.54+next()*.26)),phase:next()*Math.PI*2,drift:(next()-.5)*.14,maskRadius:radius*.92};
}
export function craterFootprintsOverlap(a,b){
 // Conservative circular envelope for elliptical mouths: coalesce rather
 // than overlay incompatible bowls. Decorative rims may still intersect.
 return Math.hypot(a.x-b.x,a.z-b.z)<(a.maskRadius??a.radius*1.05)+(b.maskRadius??b.radius*1.05);
}

// Interior irregularity vanishes at the mouth and bottom, preserving mask coverage.
export function bowlVertex(radius,profile,frac,angle){
 const {aspect=1,depth=3,phase=0,drift=0}=profile;
 const irregular=(Math.sin(3*angle+phase)*.09+Math.cos(5*angle-phase)*.045)*Math.sin(Math.PI*frac);
 const radial=radius*(.98-.82*frac+irregular);
 const offset=drift*radius*frac;
 return [Math.cos(angle)*radial+offset*Math.cos(phase),frac===0?.02:-depth*Math.pow(frac,1.22)*(1+.09*Math.sin(angle+phase)*Math.sin(Math.PI*frac)),(Math.sin(angle)*radial+offset*Math.sin(phase))*aspect];
}
