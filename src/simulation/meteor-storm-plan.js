export const meteorWorldTop = 375;
export const stormCloudHeights = Object.freeze([138, 211, 292]);
export const upperEntrySeconds = 1.3;

// World X follows North Broad from Cumberland to Polett/Berks.
const NORTH = [['Dauphin', -104], ['York', -268], ['Cumberland', -428]];
const SOUTH = [['Susquehanna', 104], ['Diamond', 264], ['Norris', 426], ['Polett / Berks', 604]];
const NORTH_ROUTES = [[0,1],[1,2],[2,1,0],[0,1,2],[2,1,0],[1,2,1,0],[0,1,2,1]];
const SOUTH_ROUTES = [[0,1],[1,2],[2,3,2],[3,2,1],[1,2,3],[2,3,2,1],[3,2,1,0]];
const OPENING_REGIONS = {
  2: [['Susquehanna', 68, 30]],
  3: [['Dauphin', -104, 43]],
  4: [['Susquehanna', 104, 43], ['Susquehanna / Diamond', 188, 60]],
  5: [['Dauphin', -104, 43], ['Dauphin / York', -200, 52], ['York', -268, 43]]
};

export function stormRegion(wave, entry) {
  if(entry.lane==='evacuation')return {label:entry.corridorLabel,offset:entry.corridorOffset,radius:28};
  if (entry.lane === 'school') return { label: 'Tech Freire', offset: 0, radius: 20 };
  const opening=OPENING_REGIONS[entry.openingWave];
  if(opening){
    const [label,offset,radius]=opening[Math.min(entry.barrage,opening.length)-1];
    return {label,offset,radius};
  }
  const north=wave%2===1;
  const routes=north?NORTH_ROUTES:SOUTH_ROUTES;
  const route=routes[Math.floor((wave-1)/2)%routes.length];
  const [label,offset]=(north?NORTH:SOUTH)[route[(entry.barrage-1+(entry.routeStep??0))%route.length]];
  const radius=north?43:offset>=264?96:43;
  return {label,offset,radius};
}

export function pendingStorm(encounter, wave, extraSeconds = 0) {
  if (!encounter) return null;
  const index = encounter.barrages.findIndex(barrage => barrage.time > encounter.clock);
  if (index < 0) return null;
  const eta = encounter.barrages[index].time - encounter.clock + extraSeconds;
  const regions = new Map();
  for (const entry of encounter.entries) {
    if (entry.barrage !== index + 1 || entry.stage !== 'parent') continue;
    const region = stormRegion(wave, entry);
    regions.set(region.label, region);
  }
  return { wave, eta, regions: [...regions.values()] };
}

export function worldEntryVelocity(entryHeight) {
  return -(meteorWorldTop - entryHeight) / upperEntrySeconds;
}

// The upper segment ends at the old encounter entry height. Keep its precise
// crossing time so simulation and radar can both enter the slower combat leg.
export function crossEntryHeight(y, vy, dt, entry) {
  if (!entry || y + vy * dt > entry.height || vy >= 0) return null;
  const lowerTime = dt - Math.max(0, (entry.height - y) / vy);
  return {y:entry.height - entry.speed * lowerTime, velocity:-entry.speed};
}

// Constant per-class speed from ceiling to intended impact, not a two-stage descent.
export function constantStormLaunch(entry,target,easy=false) {
 const speed=entry.flightSpeed??(entry.stage==='supply'?24:easy?20:entry.speed>=10.7?30:26);
 const drift=entry.drift??7;
 const position={x:target.x+entry.side*drift,y:meteorWorldTop,z:target.z+Math.min(2,drift)};
 const delta={x:target.x-position.x,y:target.y-position.y,z:target.z-position.z};
 const distance=Math.hypot(delta.x,delta.y,delta.z);
 if(!Number.isFinite(distance)||distance<=0||delta.y>=0)throw new RangeError('invalid storm target');
 const seconds=distance/speed;
 return {position,velocity:{x:delta.x/seconds,y:delta.y/seconds,z:delta.z/seconds},seconds,speed};
}
