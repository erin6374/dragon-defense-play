/* Execute the exact candidate's Wave 17 decision path with controlled inputs. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

const source = await readFile(join(process.argv[2], 'src/game.js'), 'utf8');
const anchor = 'function updateWaveProgress(';
const start = source.indexOf(anchor);
const end = source.indexOf('\nfunction ', start + anchor.length);
if (start < 0 || end < 0) throw Error('Could not isolate candidate wave progression function');
const code = source.slice(start, end);
const line = source.slice(0, start).split('\n').length;

function exercise({ satellitesDown, bossDefeated, threats, liveCraft }) {
  const state = {
    active: true, paused: false, wave: 17, E08_FINALE_WAVE: 17, remaining: 0, rallyLoop: false,
    freeFlightMode: false, tacticalTrialActive: false, trainingMissions: { isActive: () => false },
    chapterSettlement: { active: false }, patrolCampaign: () => false,
    patrolDefense: { isDestroyed: false }, guardianActive: () => false, isChapterEnd: () => false,
    waveStats: [], meteors: Array.from({ length: threats }, () => ({ grounded: false, isPowerup: false })),
    dragon: { position: { x: 0, y: 0, z: 0 } }, orbitalTheater: {
      allSatellitesDestroyed: () => satellitesDown,
      orbitalCraft: Array.from({ length: liveCraft }, () => ({ destroyed: false })),
      allOrbitalCraftDestroyed: () => liveCraft === 0, setBattery() {},
    },
    finalSquadron: { clear() {} }, shots: [], sound() {}, flashAt() {}, message() {},
    cinematicFX: { shock() {} }, schoolShieldUntil: 0, invulnerable: 0,
    satellitesCleared: false, finaleAscentPrompted: false, elapsed: 10, between: 0, bossDefeated,
    won: false, winGame() { state.won = true; },
  };
  runInNewContext(code + '\nfor (let tick = 0; tick < 60; tick++) updateWaveProgress(0.05);',
                  state, { timeout: 1000, filename: 'candidate-wave-progression.js' });
  return { satellitesDown, bossDefeated, threats, liveCraft, victory_called: state.won };
}
const cases = [
  exercise({ satellitesDown: false, bossDefeated: true, threats: 0, liveCraft: 0 }),
  exercise({ satellitesDown: true, bossDefeated: true, threats: 1, liveCraft: 0 }),
  exercise({ satellitesDown: true, bossDefeated: true, threats: 0, liveCraft: 4 }),
  exercise({ satellitesDown: true, bossDefeated: false, threats: 0, liveCraft: 0 }),
  exercise({ satellitesDown: true, bossDefeated: true, threats: 0, liveCraft: 0 }),
];
console.log(JSON.stringify({
  method: 'assisted-candidate-function-isolation', file: 'src/game.js', line, cases,
  complete_objective_gate: !cases[0].victory_called && !cases[1].victory_called
    && !cases[2].victory_called && !cases[3].victory_called && cases[4].victory_called,
}));
