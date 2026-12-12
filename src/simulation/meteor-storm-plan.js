export const meteorWorldTop = 375;
export const stormCloudHeights = Object.freeze([138, 211, 292]);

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

export function worldEntryVelocity(legacySeconds, targetHeight) {
  return -(meteorWorldTop - targetHeight) / legacySeconds;
}
