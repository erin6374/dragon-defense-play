// Presentation-only campaign progression; the encounter schedule remains authoritative.
// W9 is a temporary break in storm cover, not a reset of the clock or city damage.
const phases=[0,.08,.19,.32,.39,.44,.49,.53,.55,.56,.57,.58,.59,.60,.61,.62,.63];
const darkness=[0,.04,.12,.30,.46,.64,.78,.86,.86,.87,.88,.89,.90,.91,.92,.94,.95];
const storms=[.15,.30,.48,.65,.45,.58,.70,.82,.35,.45,.60,.75,.65,.75,.88,.95,1];
const crowdCaps=[64,60,54,46,40,34,28,20,22,20,16,12,4,3,2,0,0];
const crowdSeeds=[38,34,30,24,20,16,12,8,12,10,8,6,2,1,0,0,0];
const carCaps=[18,18,17,16,15,14,13,12,12,12,11,10,10,10,9,9,8];
export const E08_ENVIRONMENT=Object.freeze(phases.map((phase,i)=>Object.freeze({
  wave:i+1,phase,darkness:darkness[i],storm:storms[i],crowdCap:crowdCaps[i],
  crowdSeed:crowdSeeds[i],carCap:carCaps[i],
  crowdInterval:1.8+i*.24
})));
export function e08Environment(wave){
 const n=Number(wave);
 return E08_ENVIRONMENT[Math.max(0,Math.min(E08_ENVIRONMENT.length-1,(Number.isFinite(n)?Math.floor(n):1)-1))];
}
export function approachEnvironment(current,target,dt,rate=.45){
 const delta=Number.isFinite(dt)?Math.max(0,dt):0;
 return current+(target-current)*(1-Math.exp(-delta*rate));
}
