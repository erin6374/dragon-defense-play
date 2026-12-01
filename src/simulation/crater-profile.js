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
 return {aspect:.68+next()*.30,depth:Math.min(6.5,1.45+radius*(.42+next()*.22)),phase:next()*Math.PI*2,drift:(next()-.5)*.14,maskRadius:radius*.92};
}
export function craterFootprintsOverlap(a,b){
 // Conservative circular envelope for elliptical mouths: coalesce rather
 // than overlay incompatible bowls. Decorative rims may still intersect.
 return Math.hypot(a.x-b.x,a.z-b.z)<(a.maskRadius??a.radius*1.05)+(b.maskRadius??b.radius*1.05);
}
