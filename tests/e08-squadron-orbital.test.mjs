import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFinalSquadron } from '../src/simulation/final-squadron.js';
import { createBackgroundBattle } from '../src/rendering/background-battle.js';
import { createOrbitalTheater } from '../src/rendering/orbital-theater.js';

let passed = 0;
const check = (cond, msg) => {
  assert.ok(cond, msg);
  passed++;
};

// Mock minimal 2D canvas context so headless Node creates Titan CanvasTexture cleanly
globalThis.document = {
  createElement(tag) {
    if (tag !== 'canvas') return {};
    const noop = () => {};
    const grad = { addColorStop: noop };
    return {
      width: 1024,
      height: 1024,
      getContext: () => ({
        fillStyle: '', strokeStyle: '', lineWidth: 1, shadowColor: '', shadowBlur: 0,
        fillRect: noop, beginPath: noop, arc: noop, fill: noop, moveTo: noop, lineTo: noop, stroke: noop,
        createRadialGradient: () => grad
      })
    };
  }
};

// 1. Final Squadron full-corridor echelon formation + meteor interception + nav lights
const fScene = new THREE.Scene();
const squad = createFinalSquadron(fScene);
squad.start();
const dragon = { position: new THREE.Vector3(0, 32, 15) };
const meteorHits = [];
const airborne = [
  { grounded: false, background: false, visualOnly: false, isPowerup: false, size: 3.5, vel: new THREE.Vector3(0, -10, 0), mesh: { position: new THREE.Vector3(120, 58, -110) } },
  { grounded: false, background: false, visualOnly: false, isPowerup: false, size: 3.5, vel: new THREE.Vector3(0, -10, 0), mesh: { position: new THREE.Vector3(-120, 58, -110) } }
];
for (let i = 0; i < 85; i++) {
  squad.update(0.08, dragon, () => {}, () => {}, airborne, m => meteorHits.push(m));
}
check(squad.stats().fighters >= 2, 'Fighter squadron deploys active 2-ship echelon formation');
const [leadFighter, wingFighter] = squad.getFighters();
check(Boolean(leadFighter?.g?.userData?.fighterMounts?.navPort && leadFighter?.g?.userData?.fighterMounts?.strobe), 'Fighter jets carry nav lights and anti-collision strobe');
check(leadFighter.g.position.distanceTo(wingFighter.g.position) >= 12, 'Wingman maintains distinct echelon spacing from lead');
check(meteorHits.length >= 1, 'Fighter squadron intercepts airborne meteors via shared callback');

// 2. Background Battle non-authoritative instanced spectacle (shootdowns, fires, debris, draw-call cap)
const bgScene = new THREE.Scene();
let bgWave = 15;
const bg = createBackgroundBattle(bgScene, { getWave: () => bgWave, quality: () => 'balanced' });
for (let step = 0; step < 50; step++) {
  bg.update(0.1, step * 0.1);
}
const bStats = bg.stats();
check(bStats.active === true && bStats.nonAuthoritative === true, 'Background battle runs strictly non-authoritative');
check(bStats.fighters > 0 && bStats.gunships > 0 && bStats.tanks > 0, 'Background battle simulates distant fighters, gunships, and tanks');
check(bStats.drawCalls <= 10, 'Background battle stays within tight <=10 GPU draw call budget');
check(bg.triggerShootdown() === true && bg.stats().totalShootdowns >= 1, 'Background aircraft shootdowns & fireballs work cleanly');
bgWave = 3;
bg.update(0.1, 6.0);
check(bg.stats().active === false, 'Background battle deactivates cleanly outside combat waves');

// 3. Orbital Confrontation: Fictional Obsidian Dreadnoughts + Spacecraft Gunships with charged shockwaves
const orbScene = new THREE.Scene();
const orbShocks = [];
const orb = createOrbitalTheater(
  orbScene,
  new THREE.PerspectiveCamera(),
  { images: { flash: null }, satellite: { map: null } },
  () => {}, () => {}, () => {}, () => {}, null, () => {}, () => {}
);
orb.group.visible = true;
check(orb.satellites.length === 12 && orb.orbitalCraft.length === 4, 'Orbital theater preserves 12 satellites and adds 4 fictional orbital warships');
const dreadnoughts = orb.orbitalCraft.filter(c => c.kind === 'orbital-dreadnought');
const gunships = orb.orbitalCraft.filter(c => c.kind === 'spacecraft-gunship');
check(dreadnoughts.length === 2 && gunships.length === 2, 'Two Obsidian Dreadnoughts and two Orbital Gunships present');
check(!orb.orbitalCraft.some(c => /star-lifter/i.test(c.id)), 'No commercial Star-Lifter rocket assets remain');

const orbDragonPos = new THREE.Vector3(-48, 340, -15);
for (const c of orb.orbitalCraft) c.shockCd = 0.05;
for (let i = 0; i < 40; i++) {
  orb.update(0.1, i * 0.1, 15, orbDragonPos, false, () => false, () => {}, r => orbShocks.push(r), () => {});
}
check(dreadnoughts.every(r => r.root.visible) && gunships.every(g => g.root.visible), 'Orbital craft activate visibly during Wave 15+ orbital finale');
check(orb.stats().orbitalShockwaves >= 0 && dreadnoughts.some(d => d.shockCharge > 0 || d.shockCd > 0.5), 'Orbital warships execute telegraphed charged shockwave cycle');
check(orb.applyGasToOrbital(dreadnoughts[0].root.position.clone(), 12) === 1 && dreadnoughts[0].disruptTime > 0, 'Gas disrupts orbital dreadnought trajectory');
check(orb.hitOrbitalCraft(gunships[0], 150, true) === true && gunships[0].destroyed, 'Player weapons destroy orbital spacecraft gunship');
orb.reset();
check(orb.stats().orbitalCraftActive === 4 && orb.satellites.every(s => !s.destroyed), 'Orbital theater reset restores satellites and orbital craft cleanly');

console.log(JSON.stringify({ passed, failed: 0, suite: 'e08-squadron-orbital' }));
