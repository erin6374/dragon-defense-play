export const meteorWorldTop = 375;
export const stormCloudHeights = Object.freeze([138, 211, 292]);
export const upperEntrySeconds = 1.3;

// Use the scheduler's wave and barrage numbers as the seed. Every barrage
// keeps its school slot and changes the section approached by its other roots.
export function stormRegion(wave, entry) {
  if (entry.lane === 'school') return { label: 'Tech Freire', offset: 0, radius: 20 };
  const reach = [64, 94, 122][(wave + entry.barrage - 2) % 3];
  const side = (wave + entry.barrage) % 2 === 0 ? -1 : 1;
  return { label: side < 0 ? 'North Broad' : 'South Broad', offset: side * reach, radius: 27 };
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
 const speed=entry.stage==='supply'?24:easy?20:entry.speed>=10.7?30:26;
 const position={x:target.x+entry.side*7,y:meteorWorldTop,z:target.z+2};
 const delta={x:target.x-position.x,y:target.y-position.y,z:target.z-position.z};
 const distance=Math.hypot(delta.x,delta.y,delta.z);
 if(!Number.isFinite(distance)||distance<=0||delta.y>=0)throw new RangeError('invalid storm target');
 const seconds=distance/speed;
 return {position,velocity:{x:delta.x/seconds,y:delta.y/seconds,z:delta.z/seconds},seconds,speed};
}
