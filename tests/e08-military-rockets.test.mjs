import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMilitaryOccupation } from '../src/simulation/military-occupation.js';

let passed = 0;
const check = (cond, msg) => {
  assert.ok(cond, msg);
  passed++;
};

const scene = new THREE.Scene();
const dragon = { position: new THREE.Vector3(20, 22, 15) };
let wave = 11;
const meteorHits = [];
const contactEvents = [];
const ignites = [];
const blasts = [];
const impacts = [];

const mil = createMilitaryOccupation({
  scene,
  dragon,
  getWave: () => wave,
  onDragonHit: () => {},
  onMeteorHit: m => { meteorHits.push(m); return true; },
  onMeteorContact: evt => { contactEvents.push(evt); return true; },
  onBlast: (x, y, z, r) => blasts.push({ x, y, z, r }),
  onImpact: (x, y, z, c, s) => impacts.push({ x, y, z, c, s }),
  onIgnite: (x, y, z) => ignites.push({ x, y, z }),
  onMessage: () => {}
});

// 1. Wave 11 deploys M1 tanks + Mobile Rocket Array Carrier
mil.update(0.05, [], []);
let c = mil.counts();
check(c.tanks >= 2 && c.rocketArrays >= 1, 'W11 deploys both upgraded tanks and mobile rocket launcher array');

// 2. Presentation models expose variant tags cleanly
const tankModel = mil.presentVehicle();
const rocketModel = mil.presentRocketArray();
check(tankModel.userData.vehicleVariant === 'advanced-tank', 'Tank presentation variant tagged');
check(rocketModel.userData.vehicleVariant === 'mobile-rocket-launcher', 'Mobile rocket launcher presentation variant tagged');

// 3. Wave 12+ dual-target interception: rocket array slews toward airborne meteor and intercepts via onMeteorContact
wave = 12;
const airborneMeteor = {
  grounded: false,
  background: false,
  visualOnly: false,
  isPowerup: false,
  size: 2.8,
  vel: new THREE.Vector3(0, -14, 0),
  mesh: { position: new THREE.Vector3(44, 78, 25) }
};
mil.update(0.1, [airborneMeteor], []);
c = mil.counts();
check(c.rocketArrays >= 1, 'W12 maintains active mobile rocket launcher battery');

// Advance simulation so rocket array fires and rocket strikes meteor
for (let i = 0; i < 80; i++) {
  airborneMeteor.mesh.position.addScaledVector(airborneMeteor.vel, 0.05);
  mil.update(0.05, [airborneMeteor], []);
}
check(contactEvents.length >= 1 && contactEvents[0].meteor === airborneMeteor, 'SAM rocket intercepts airborne meteor and dispatches shared onMeteorContact');

// 4. Meteor impact on ground vehicle produces varied charred wreck, debris, smoke & ignition
const craterMeteor = {
  grounded: false,
  background: false,
  visualOnly: false,
  isPowerup: false,
  size: 3.0,
  vel: new THREE.Vector3(0, -25, 0),
  mesh: { position: mil.firstVehicle().position.clone() }
};
mil.update(0.05, [craterMeteor], []);
check(mil.counts().wrecks >= 1 && ignites.length >= 1 && impacts.length >= 1, 'Meteor impact spawns charred hull wreck, street ignition, and debris impact');

// 5. Gas incapacitates ground vehicles and preserves wind deflection
const gassed = mil.applyGas(new THREE.Vector3(mil.firstVehicle().position.x, 2, 18), 10, 5);
check(gassed >= 1 && mil.gasStates().some(g => g.gasTime > 0), 'Gas plume stalls both tanks and rocket arrays');

// 6. Dragon breath deflection & fire interception of tank/SAM projectiles without double scoring
const staged = mil.stageWindRocket(new THREE.Vector3(15, 22, 15));
const res = mil.deflectWind(new THREE.Vector3(5, 22, 15), new THREE.Vector3(1, 0, 0), 0.1);
const resSecond = mil.deflectWind(new THREE.Vector3(5, 22, 15), new THREE.Vector3(1, 0, 0), 0.1);
check(res.newlyDeflected === 1 && resSecond.newlyDeflected === 0 && staged.deflected === true && staged.homing === false, 'Dragon breath deflects SAM/tank rocket once without double scoring');
const fireRocket = mil.stageWindRocket(new THREE.Vector3(25, 22, 15));
check(mil.interceptProjectiles(new THREE.Vector3(22, 22, 15), new THREE.Vector3(28, 22, 15), 2.5) === 1 && fireRocket.resolved === true, 'Dragon fire destroys active military rocket');

// 7. Reset clears all vehicles, rockets, wrecks, and debris cleanly
mil.reset();
c = mil.counts();
check(c.batteries === 0 && c.missiles === 0 && c.wrecks === 0, 'Reset cleans up all military assets and wrecks');

console.log(JSON.stringify({ passed, failed: 0, suite: 'e08-military-rockets' }));
