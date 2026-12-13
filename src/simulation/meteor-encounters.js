// Campaign waves 1–14 share the same finite schedule. Wave 15 keeps its orbital encounter.
const FIRST_ENTRY = 2.8;
const ENTRY_SPACING = .72;
const WARNING_LEAD = 2.3;
const WARNING_TAIL = 5.2;
const POWERUPS = ['blue_fireball', 'green_breath', 'fire_stream', 'purple_ram'];

export function createMeteorEncounter(wave, difficulty) {
  if (wave < 1 || wave >= 15) return null;
  const easy = difficulty === 'easy';
  const hard = difficulty === 'hard';
  const count = wave <= 4 ? 2 : wave <= 9 ? 3 : hard ? 5 : 4;
  const interval = easy ? 16 : hard ? 12.5 : 14.5;
  const barrages = [];
  const entries = [];
  for (let index = 0; index < count; index++) {
    const time = FIRST_ENTRY + index * interval;
    const size = 10.8 + Math.min(2.4, (wave - 1) * .19) + index * .35;
    const parents = easy && wave === 1 ? 2 : hard && wave >= 5 ? 4 : 3;
    const side = (wave + index) % 2 === 1 ? 1 : -1;
    // The last regional barrage leaves a lane for interceptors returning to school.
    const regionalFinale=!hard&&count>2&&index===count-1;
    const lanes=parents===2?['school','block']:[regionalFinale?'street':'school','street','block','street'];
    barrages.push({time, parents});
    for (let slot = 0; slot < parents; slot++) {
      entries.push({
        time: time + slot * ENTRY_SPACING,
        barrage: index + 1,
        stage: 'parent',
        lane: lanes[slot],
        side: slot >= 2 || regionalFinale&&slot===0 ? -side : side,
        size: size - slot * .65,
        height: 106 + slot * 4,
        speed: (easy ? 6.3 : hard ? 10.7 : 8.2) + (wave - 1) * .1,
        hp: hard ? 7.5 : 5
      });
    }
    if (wave >= 4 && index === 0) {
      entries.push({time: time + parents * ENTRY_SPACING, barrage: 1, stage: 'supply',
        lane: 'street', side: -side, size: 2.8, height: 90, speed: 16, hp: 2,
        powerup: POWERUPS[(wave - 4) % POWERUPS.length]});
    }
  }
  return {entries, barrages, clock: 0, announced: 0};
}

export function meteorBarrageWarning(encounter) {
  if (!encounter) return null;
  for (let index = encounter.barrages.length - 1; index >= 0; index--) {
    const {time, parents} = encounter.barrages[index];
    const eta = time - encounter.clock;
    if (eta <= WARNING_LEAD && eta >= -WARNING_TAIL) {
      return {number: index + 1, total: encounter.barrages.length, parents, eta};
    }
  }
  return null;
}

// A parent leaves two large shards. Each shard leaves one fast fireball,
// so a split never creates a long tail of tiny, evasive targets.
export function encounterFragmentPlan(meteor) {
  switch (meteor.encounterStage) {
    case 'parent':
      return {stage: 'shard', spread: [-1, 1], size: 4.2, hp: 2,
        speed: Math.max(meteor.encounterEasy ? 14 : 17, -meteor.vel.y * 1.35)};
    case 'shard':
      return {stage: 'fireball', spread: [0], size: 1.75, hp: 1,
        speed: Math.max(meteor.encounterEasy ? 22 : 27, -meteor.vel.y * 1.35)};
    default:
      return null;
  }
}
