// Campaign waves 1–14 share the same finite schedule. Wave 15 keeps its orbital encounter.
const FIRST_ENTRY = 2.8;
const ENTRY_SPACING = .72;
const WARNING_LEAD = 2.3;
const WARNING_TAIL = 5.2;
const POWERUPS = ['blue_fireball', 'green_breath', 'super_speed', 'purple_ram'];

const OPENING = [
  [{time: 3, lanes: ['school']}],
  [{time: 3, lanes: ['school']}, {time: 29, lanes: ['block']}],
  [{time: 5, lanes: ['school']}, {time: 17, lanes: ['street', 'block']}],
  [{time: 4, lanes: ['school', 'street']}, {time: 19, lanes: ['school', 'block']}],
  [{time: 3, lanes: ['school', 'street']}, {time: 17, lanes: ['school', 'block']},
    {time: 31, lanes: ['street', 'block', 'street']}]
];
const OPENING_SPEEDS = [12, 15.5, 18.5, 22, 25];
const OPENING_HP = [2.5, 2.5, 3, 4, 5];
const OPENING_DRIFT = [0, 5, 12, 22, 34];
const OPENING_SCHOOL_IMPACT = [.25, .45, .65, .85, 1];
const OPENING_BLOCK_BUDGET = [0, 14, 21, 31, 44];

export function createMeteorEncounter(wave, difficulty, {opening = true, physical = false, campaign = 'e07'} = {}) {
  if (campaign === 'e08') {
    if (wave < 1 || wave >= 17) return null;
    if (opening && wave <= 4) return createE08OpeningEncounter(wave, difficulty);
    const easy = difficulty === 'easy';
    const hard = difficulty === 'hard';
    // E08 rescue chapter has its own sparse, independent corridor fronts.
    if (wave >= 9 && wave <= 12) return createEvacuationEncounter(wave, difficulty);
    const count = wave <= 4 ? 2 : wave <= 8 ? 3 : hard ? 5 : 4;
    const interval = (easy ? 16 : hard ? 12.2 : 14.2) - (physical ? Math.min(1.6, Math.max(0, wave - 6) * .16) : 0);
    const barrages = [];
    const entries = [];
    for (let index = 0; index < count; index++) {
      const time = FIRST_ENTRY + index * interval;
      const size = 10.6 + Math.min(2.6, (wave - 1) * .17) + index * .32;
      const originalParents = easy && wave === 1 ? 2 : hard && wave >= 5 ? 4 : 3;
      const parents = originalParents + (physical && wave >= 8 && index < (wave >= 13 ? 2 : 1) ? 1 : 0);
      const side = (wave + index) % 2 === 1 ? 1 : -1;
      const regionalFinale = !hard && count > 2 && index === count - 1;
      const lanes = originalParents === 2 ? ['school', 'block'] : [regionalFinale ? 'street' : 'school', 'street', 'block', 'street'];
      if (parents > originalParents) lanes[originalParents] = 'block';
      barrages.push({time, parents});
      for (let slot = 0; slot < parents; slot++) {
        entries.push({
          time: time + slot * ENTRY_SPACING,
          barrage: index + 1,
          stage: 'parent',
          lane: lanes[slot],
          side: slot >= 2 || (regionalFinale && slot === 0) ? -side : side,
          size: size - slot * .6 + (physical && lanes[slot] === 'block' ? Math.max(0, (wave - 6) * .22) : 0),
          height: 106 + slot * 4,
          speed: (easy ? 6.2 : hard ? 10.6 : 8.1) + (wave - 1) * .09,
          hp: hard ? 7.5 : 5,
          fragmentDepth: wave >= 3 ? 2 : 1
        });
      }
      if (wave >= 4 && index === 0) {
        entries.push({
          time: time + parents * ENTRY_SPACING,
          barrage: 1,
          stage: 'supply',
          lane: 'street',
          side: -side,
          size: 2.8,
          height: 90,
          speed: 16,
          hp: 2,
          powerup: POWERUPS[(wave - 4) % POWERUPS.length]
        });
      }
    }
    return {entries, barrages, clock: 0, announced: 0};
  }
  if (wave < 1 || wave >= 15) return null;
  if (opening && OPENING[wave - 1]) return createOpeningEncounter(wave, difficulty);
  const easy = difficulty === 'easy';
  const hard = difficulty === 'hard';
  const count = wave <= 4 ? 2 : wave <= 9 ? 3 : hard ? 5 : 4;
  const interval = (easy ? 16 : hard ? 12.5 : 14.5)-(physical?Math.min(1.5,(wave-6)*.18):0);
  const barrages = [];
  const entries = [];
  for (let index = 0; index < count; index++) {
    const time = FIRST_ENTRY + index * interval;
    const size = 10.8 + Math.min(2.4, (wave - 1) * .19) + index * .35;
    const originalParents = easy && wave === 1 ? 2 : hard && wave >= 5 ? 4 : 3;
    const parents=originalParents+(physical&&wave>=8&&index<(wave>=11?2:1)?1:0);
    const side = (wave + index) % 2 === 1 ? 1 : -1;
    // The last regional barrage leaves a lane for interceptors returning to school.
    const regionalFinale=!hard&&count>2&&index===count-1;
    const lanes=originalParents===2?['school','block']:[regionalFinale?'street':'school','street','block','street'];
    if(parents>originalParents)lanes[originalParents]='block';
    barrages.push({time, parents});
    for (let slot = 0; slot < parents; slot++) {
      entries.push({
        time: time + slot * ENTRY_SPACING,
        barrage: index + 1,
        stage: 'parent',
        lane: lanes[slot],
        side: slot >= 2 || regionalFinale&&slot===0 ? -side : side,
        size: size - slot * .65+(physical&&lanes[slot]==='block'?Math.max(0,(wave-6)*.24):0),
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

// Fixed airspace geography, not a transport's landing site, heading or predicted position.
// Successive single large rocks leave time to intercept before the next front.
const EVACUATION_REGIONS = [
  {label:'North Broad / Dauphin',offset:-145,z:-4},
  {label:'South Broad / Diamond',offset:216,z:3},
  {label:'North Broad / York',offset:-310,z:4},
  {label:'South Broad / Susquehanna',offset:69,z:-3},
  {label:'South Broad / Norris',offset:370,z:0}
];
function createEvacuationEncounter(wave,difficulty){
 const tier=wave-9,easy=difficulty==='easy',hard=difficulty==='hard';
 const count=[3,4,4,5][tier];
 const interval=(easy?18:hard?14:16)-tier*.6;
 const entries=[],barrages=[];
 for(let i=0;i<count;i++){
  const time=5+i*interval,region=EVACUATION_REGIONS[(i+tier)%EVACUATION_REGIONS.length];
  const side=(i+tier)%2?1:-1;
  barrages.push({time,parents:1});
  entries.push({time,barrage:i+1,stage:'parent',lane:'evacuation',side,
   corridorOffset:region.offset,corridorLabel:region.label,corridorZ:region.z,
   size:11.5+tier*.65+i*.22,height:375,flightSpeed:(easy?19:hard?23:21)+tier*.65,
   speed:21+tier*.65,drift:10+tier*2,hp:(hard?4.5:easy?2.5:3)+tier*.25,fragmentDepth:1});
 }
 // One ordinary pickup, outside the main parent arrivals.
 entries.push({time:12,barrage:1,stage:'supply',lane:'street',side:-1,size:2.8,height:375,speed:24,hp:2,powerup:POWERUPS[tier]});
 entries.sort((a,b)=>a.time-b.time);
 return {entries,barrages,clock:0,announced:0,evacuationCorridor:true,warningLead:9};
}

function createOpeningEncounter(wave, difficulty) {
  const index = wave - 1;
  const easy = difficulty === 'easy';
  const hard = difficulty === 'hard';
  const speed = OPENING_SPEEDS[index] * (easy ? .9 : hard ? 1.1 : 1);
  const entries = [];
  const barrages = OPENING[index].map(({time, lanes}, barrage) => {
    // Even an untouched Easy lead meteor resolves before the second threat arrives.
    if (wave === 2 && barrage === 1 && easy) time += 2;
    const side = (wave + barrage) % 2 === 1 ? 1 : -1;
    lanes.forEach((lane, slot) => entries.push({
      time: time + slot * (wave === 3 ? 3 : 1.8), barrage: barrage + 1, stage: 'parent',
      lane, side: slot === 0 ? side : -side, size: wave === 1 ? 13 : 9.2 + wave * .42 - slot * .4,
      height: 375, speed, flightSpeed: speed, drift: OPENING_DRIFT[index], schoolImpact: OPENING_SCHOOL_IMPACT[index],
      hp: OPENING_HP[index] + (hard && wave > 2 ? 1 : 0),
      fragmentDepth: wave === 1 ? 0 : wave <= 3 ? 1 : 2, openingWave: wave
    }));
    if (wave >= 4 && barrage === 0) {
      entries.push({time: time + lanes.length * 1.8 + 1, barrage: 1, stage: 'supply',
        lane: 'street', side: -side, size: 2.8, height: 375, speed: 24, hp: 2,
        powerup: POWERUPS[wave - 4], openingWave: wave});
    }
    return {time, parents: lanes.length};
  });
  const blockBudget = OPENING_BLOCK_BUDGET[index] * (easy ? .72 : hard ? 1.22 : 1);
  return {entries, barrages, clock: 0, announced: 0, blockBudget};
}

// E08 First Contact (W1-4): first meteor always splits on initial hit (fragmentDepth >= 1),
// progressively spans Broad Street, and has zero evacuation/hostile-aircraft distractions.
function createE08OpeningEncounter(wave, difficulty) {
  const index = wave - 1;
  const easy = difficulty === 'easy';
  const hard = difficulty === 'hard';
  const speed = OPENING_SPEEDS[index] * (easy ? .9 : hard ? 1.1 : 1);
  const e08Opening = [
    [{time: 3, lanes: ['school']}, {time: 18, lanes: ['street', 'block']}],
    [{time: 3, lanes: ['school', 'street']}, {time: 21, lanes: ['block', 'street']}],
    [{time: 4, lanes: ['school', 'block']}, {time: 18, lanes: ['street', 'block', 'school']}],
    [{time: 3.5, lanes: ['school', 'street']}, {time: 17, lanes: ['school', 'block']}, {time: 30, lanes: ['street', 'block', 'street']}]
  ][index];
  const entries = [];
  const barrages = e08Opening.map(({time, lanes}, barrage) => {
    if (wave === 2 && barrage === 1 && easy) time += 2;
    const side = (wave + barrage) % 2 === 1 ? 1 : -1;
    lanes.forEach((lane, slot) => entries.push({
      time: time + slot * (wave === 3 ? 2.6 : 1.8), barrage: barrage + 1, stage: 'parent',
      lane, side: slot === 0 ? side : -side, size: wave === 1 && barrage === 0 ? 13 : 9.2 + wave * .42 - slot * .4,
      height: 375, speed, flightSpeed: speed, drift: OPENING_DRIFT[index], schoolImpact: OPENING_SCHOOL_IMPACT[index],
      hp: OPENING_HP[index] + (hard && wave > 2 ? 1 : 0),
      fragmentDepth: wave <= 2 ? 1 : 2, openingWave: wave
    }));
    if (wave >= 4 && barrage === 0) {
      entries.push({time: time + lanes.length * 1.8 + 1, barrage: 1, stage: 'supply',
        lane: 'street', side: -side, size: 2.8, height: 375, speed: 24, hp: 2,
        powerup: POWERUPS[wave - 4], openingWave: wave});
    }
    return {time, parents: lanes.length};
  });
  const blockBudget = OPENING_BLOCK_BUDGET[index] * (easy ? .72 : hard ? 1.22 : 1);
  return {entries, barrages, clock: 0, announced: 0, blockBudget};
}

export function meteorBarrageWarning(encounter) {
  if (!encounter) return null;
  for (let index = encounter.barrages.length - 1; index >= 0; index--) {
    const {time, parents} = encounter.barrages[index];
    const eta = time - encounter.clock;
    if (eta <= (encounter.warningLead??WARNING_LEAD) && eta >= -WARNING_TAIL) {
      return {number: index + 1, total: encounter.barrages.length, parents, eta};
    }
  }
  return null;
}

// A parent leaves two large shards. Each shard leaves one fast fireball,
// so a split never creates a long tail of tiny, evasive targets.
export function encounterFragmentPlan(meteor) {
  if (meteor.fragmentDepth === 0) return null;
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
