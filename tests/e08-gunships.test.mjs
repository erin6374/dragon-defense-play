import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildGunshipHelicopter } from '../src/rendering/realistic-vehicles.js';
import { GUNSHIP_WAVE_CONFIG, createGunships } from '../src/simulation/gunships.js';

let passed = 0;
const check = (cond, msg) => {
  assert.ok(cond, msg);
  passed++;
};

// 1. Gunship airframe & rotor/nav hardware
const root = new THREE.Group();
const built = buildGunshipHelicopter(THREE, root);
check(Boolean(built.rotor && built.tail && built.rotorBlurDisc && built.muzzleFlash), 'Gunship rotors, blur disc & chain gun turret built');
check(root.userData.aircraftVariant === 'military-attack-gunship', 'Gunship variant tag set');
const mounts = root.userData.lightingMounts;
check(mounts.navPort[2] < -2.0 && mounts.navStarboard[2] > 2.0 && mounts.beaconUpper[1] > 1.7, 'Gunship wingtip navs & dorsal tailfin beacon mounted accurately');

// 2. Wave 15-17 gunship controller lifecycle
check(GUNSHIP_WAVE_CONFIG[15].maxCount === 1 && GUNSHIP_WAVE_CONFIG[16].maxCount === 2 && GUNSHIP_WAVE_CONFIG[17].maxCount === 3, 'Waves 15-17 gunship progression');
const scene = new THREE.Scene();
const dragon = { position: new THREE.Vector3(0, 24, 15) };
let wave = 15;
const dragonHits = [];
const contacts = [];
const ignites = [];

const ctrl = createGunships({
  scene,
  dragon,
  getWave: () => wave,
  onDragonHit: r => dragonHits.push(r),
  onMeteorContact: evt => { contacts.push(evt); return true; },
  onIgnite: (x, y, z) => ignites.push({ x, y, z })
});

const g1 = ctrl.spawnGunship(15, 10);
check(Boolean(g1), 'Spawns Wave 15 gunship');
check(ctrl.spawnGunship(15, -10) === null, 'Wave 15 enforces maxCount = 1');

// Spin rotors & fire interceptor rocket at airborne meteor
const initialRotorAngle = g1.model.rotor.rotation.y;
const meteor = {
  grounded: false,
  background: false,
  visualOnly: false,
  isPowerup: false,
  size: 2.6,
  vel: new THREE.Vector3(0, -10, 0),
  mesh: { position: new THREE.Vector3(16, 44, 15) }
};
g1.interceptCooldown = 0;
for (let i = 0; i < 40; i++) {
  meteor.mesh.position.addScaledVector(meteor.vel, 0.05);
  ctrl.update(0.05, i * 0.05, [meteor], [], false);
}
check(g1.model.rotor.rotation.y > initialRotorAngle + 5, 'Gunship main rotor animates continuously');
check(contacts.length >= 1 && contacts[0].meteor === meteor, 'Gunship intercepts airborne meteor and invokes shared onMeteorContact');

// Wing gale & dragon breath disruption + emergency descent/crash
const pushed = ctrl.applyWind(g1.root.position.clone().add(new THREE.Vector3(-12, 0, 0)), new THREE.Vector3(1, 0, 0), 0.1, false);
check(pushed === 1 && g1.disorientTime > 0, 'Wing gale disrupts gunship stability');

// Mega dragon breath downs gunship into emergency descent -> ground crash
g1.hp = 3;
ctrl.applyBreath(g1.root.position.clone(), 4.0, true, false);
check(g1.crashing === true, 'Dragon breath triggers gunship emergency descent');
for (let i = 0; i < 90 && !g1.crashed; i++) {
  ctrl.update(0.05, 5 + i * 0.05, [], [], false);
}
check(g1.crashed === true && ignites.length >= 1, 'Emergency descent culminates in fiery surface crash & wreck');

// Gas incapacitation on Wave 16 dual gunships
wave = 16;
const g2 = ctrl.spawnGunship(16, -12);
const g3 = ctrl.spawnGunship(16, 18);
check(Boolean(g2 && g3), 'Wave 16 spawns 2 concurrent gunships');
const gassed = ctrl.applyGas(g2.root.position.clone(), 5.0);
check(gassed === 1 && g2.crashing && g2.gasHit, 'Gas cloud incapacitates turbines with green coating and descent');

// Flaming rocket volley destroyable by dragon fire and deflectable by dragon breath
const g4 = ctrl.spawnGunship(16, 40);
g4.fireCooldown = 0;
dragon.position.set(55, 24, 15);
for (let i = 0; i < 16 && ctrl.stats().rockets === 0; i++) ctrl.update(0.06, 2 + i * 0.06, [], [], false);
check(ctrl.stats().rockets >= 1, 'Gunship fires readable flaming missile volley after predictable tell');
const rFirst = ctrl.getRockets()[0];
check(Boolean(rFirst?.flaming), 'Gunship missile includes flame visual tail');
const deflectedCount = ctrl.deflectWind(rFirst.mesh.position.clone().add(new THREE.Vector3(-8, 0, 0)), new THREE.Vector3(1, 0, 0), 0.1, true);
check(deflectedCount >= 1 && rFirst.deflected === true, 'Dragon gale breath deflects gunship missile without stale hazard');

// Spawn second volley and destroy via dragon fire breath
g4.fireCooldown = 0;
for (let i = 0; i < 16 && ctrl.getRockets().filter(r => !r.deflected).length === 0; i++) ctrl.update(0.06, 5 + i * 0.06, [], [], false);
const rActive = ctrl.getRockets().find(r => !r.deflected);
const destroyedSalvo = ctrl.interceptRockets(rActive.mesh.position.clone(), 2.5);
check(destroyedSalvo >= 1 && rActive.resolved === true && !ctrl.getRockets().includes(rActive), 'Dragon fire destroys active gunship missile cleanly');

ctrl.reset();
check(ctrl.getGunships().length === 0 && ctrl.stats().rockets === 0, 'Reset cleans up gunships, rockets, and wrecks');

console.log(JSON.stringify({ passed, failed: 0, suite: 'e08-gunships' }));
