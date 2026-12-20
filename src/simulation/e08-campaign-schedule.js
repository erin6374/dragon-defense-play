// Authoritative Evaluation08 17-wave narrative campaign schedule (E08-NARRATIVE-17).
// Four chapters of four waves (W1-4, W5-8, W9-12, W13-16) plus Wave 17 Finale.

export const E08_TOTAL_WAVES = 17;
export const E08_FINALE_WAVE = 17;

export const E08_CHAPTERS = Object.freeze([
  Object.freeze({
    chapter: 1,
    start: 1,
    end: 4,
    title: 'FIRST CONTACT',
    guardianTitle: 'First Contact',
    missions: Object.freeze([
      'Defend Tech Freire — split the first meteor',
      'Track incoming waves on Broad Street radar',
      'Intercept multi-front meteor barrages',
      'Hold the Broad Street corridor'
    ]),
    crest: 'Meteor defense across Broad Street',
    cinematic: './campaign/chapter1.html'
  }),
  Object.freeze({
    chapter: 2,
    start: 5,
    end: 8,
    title: 'AIRSPACE INTERFERENCE',
    guardianTitle: 'Airspace Interference',
    missions: Object.freeze([
      'Evade police helicopters while defending the block',
      'Outfly scout police drones and electrical arcs',
      'Manage pursuit interference across dusk waves',
      'Clear the corridor before evacuation begins'
    ]),
    crest: 'Handle police choppers and drones',
    cinematic: './campaign/chapter2.html'
  }),
  Object.freeze({
    chapter: 3,
    start: 9,
    end: 12,
    title: 'EVACUATION',
    guardianTitle: 'Evacuation',
    missions: Object.freeze([
      'Protect the first Chinook rescue transport',
      'Cover two overlapping rescue transports',
      'Hold three landing zones across Broad Street',
      'Escort the four-transport evacuation convoy'
    ]),
    crest: 'Protect neighborhood evacuation transports',
    cinematic: './campaign/chapter1.html'
  }),
  Object.freeze({
    chapter: 4,
    start: 13,
    end: 16,
    title: 'MILITARY ESCALATION',
    guardianTitle: 'Military Escalation',
    missions: Object.freeze([
      'Neutralize ground armor and mobile SAM arrays',
      'Survive escalating rocket barrages and support rescues',
      'Down attacking military helicopter gunships',
      'Break the full occupation before the orbital finale'
    ]),
    crest: 'Push back military armor, rockets, and gunships',
    cinematic: './campaign/chapters3-4.html',
    segment: 'occupation'
  }),
  Object.freeze({
    chapter: 5,
    start: 17,
    end: 17,
    title: 'FINALE',
    guardianTitle: 'Finale',
    missions: Object.freeze([
      'Survive the shield storm, shatter the Colossus & destroy the orbital array'
    ]),
    crest: 'Protect Tech Freire and break the orbital blockade',
    cinematic: './campaign/chapters3-4.html',
    segment: 'finale'
  })
]);

export function e08ChapterForWave(wave) {
  const w = Math.max(1, Math.min(E08_TOTAL_WAVES, Math.floor(Number(wave) || 1)));
  for (let i = E08_CHAPTERS.length - 1; i >= 0; i--) {
    if (w >= E08_CHAPTERS[i].start) return E08_CHAPTERS[i];
  }
  return E08_CHAPTERS[0];
}

export function e08ChapterIndex(wave) {
  return e08ChapterForWave(wave).chapter;
}

export function e08IsChapterEnd(wave) {
  const w = Math.floor(Number(wave) || 0);
  return w === 4 || w === 8 || w === 12 || w === 16;
}

export function e08PhaseRules(wave) {
  const w = Math.max(1, Math.min(E08_TOTAL_WAVES, Math.floor(Number(wave) || 1)));
  return Object.freeze({
    wave: w,
    chapter: e08ChapterIndex(w),
    meteorOnly: w <= 4,
    policeHelicopters: w >= 5 && w <= 8,
    icePursuit: w >= 6 && w <= 8,
    policeDrones: w >= 6 && w <= 12,
    militaryDrones: w >= 13 && w <= 17,
    evacuationRequired: w >= 9 && w <= 12,
    requiredRescueCount: w === 9 ? 1 : w === 10 ? 2 : w === 11 ? 3 : w === 12 ? 4 : 0,
    optionalRescueCount: w >= 13 && w <= 16 ? (w >= 15 ? 2 : 1) : 0,
    optionalSupport: w >= 10 && w <= 16,
    militaryGround: w >= 13 && w <= 17,
    gunships: w >= 15 && w <= 17,
    backgroundBattle: w >= 13 && w <= 17,
    fighters: w === 17,
    orbitalFinale: w === 17,
    hunterMeteors: w >= 5 && w <= 16 && !(w >= 9 && w <= 12)
  });
}

export function migrateCampaignStartWave(value, { legacySave = false } = {}) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (legacySave && n === 15) return E08_FINALE_WAVE;
  return Math.max(1, Math.min(E08_TOTAL_WAVES, n));
}
