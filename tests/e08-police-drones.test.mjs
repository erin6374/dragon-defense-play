import assert from 'node:assert/strict';
import * as THREE from 'three';
import { POLICE_DRONE_CONFIG, buildPoliceDrone, createPoliceDrones } from '../src/simulation/police-drones.js';

let passed = 0;
const check = (cond, msg) => {
  assert.ok(cond, msg);
  passed++;
};

// 1. Escalating Wave 5-8 wave configuration
check(POLICE_DRONE_CONFIG[5].maxCount === 1 && POLICE_DRONE_CONFIG[6].maxCount === 2, 'W5-6 drone cap escalation');
check(POLICE_DRONE_CONFIG[7].maxCount === 3 && POLICE_DRONE_CONFIG[8].maxCount === 4, 'W7-8 drone cap escalation');
check(POLICE_DRONE_CONFIG[8].patrolSpeed > POLICE_DRONE_CONFIG[5].patrolSpeed, 'Drone patrol speed escalates W5->W8');
check(POLICE_DRONE_CONFIG[8].shockCooldown < POLICE_DRONE_CONFIG[5].shockCooldown, 'Shock cadence escalates W5->W8');
check(POLICE_DRONE_CONFIG[8].interceptInterval < POLICE_DRONE_CONFIG[5].interceptInterval, 'Intercept cadence escalates W5->W8');

// 2. Drone hardware geometry & nav mounts
const built = buildPoliceDrone(THREE, 1);
check(built.rotors.length === 4 && Boolean(built.telegraphRing && built.arcLines), 'Quadcopter rotors, telegraph ring, and shock arc initialized');
check(built.root.userData.droneMounts.beaconRed[0] < 0 && built.root.userData.droneMounts.beaconBlue[0] > 0, 'Police beacons mounted cleanly');

// 3. Full controller lifecycle (hover/patrol -> pursuit -> shock -> meteor intercept -> evade -> disengage -> gas/breath crash)
const scene = new THREE.Scene();
const dragon = { position: new THREE.Vector3(0, 18, 15) };
let wave = 5;
const intercepted = [];
const shocks = [];
const ctrl = createPoliceDrones({
  scene,
  dragon,
  getWave: () => wave,
  onMeteorIntercept: m => intercepted.push(m),
  onDragonShock: reason => shocks.push(reason)
});

const d1 = ctrl.spawnDrone(5, 8);
check(Boolean(d1), 'Spawns Wave 5 scout drone');
check(ctrl.spawnDrone(5, -8) === null, 'Wave 5 honors maxCount = 1');

// Advance simulation so d1 pursues & charges shock arc within 13.5u reach
d1.shockCooldown = 0;
for (let step = 0; step < 30; step++) {
  ctrl.update(0.05, step * 0.05, [], [], false);
}
check(shocks.length >= 1, 'Shock pulse fires after readable charge telegraph');

// Meteor interception skips grounded & powerups, hits valid descending meteor
const validMeteor = { grounded: false, background: false, isPowerup: false, mesh: { position: new THREE.Vector3(d1.model.root.position.x + 4, 24, d1.model.root.position.z) } };
const ignoredPowerup = { grounded: false, background: false, isPowerup: 'blue_fireball', mesh: { position: new THREE.Vector3(d1.model.root.position.x, 20, d1.model.root.position.z) } };
d1.interceptCooldown = 0;
ctrl.update(0.05, 2.0, [ignoredPowerup, validMeteor], [], false);
check(intercepted.length === 1 && intercepted[0] === validMeteor, 'Intercepts airborne meteor via shared gameplay hook without touching powerups');

// Shot evasion
const nearShot = { hostile: false, mesh: { position: d1.model.root.position.clone().add(new THREE.Vector3(2, 0, 0)) } };
d1.evadeTimer = 0;
ctrl.update(0.05, 2.05, [], [nearShot], false);
check(d1.state === 'evade' && d1.evadeTimer > 0, 'Evades closely passing dragon fireballs');

// Wing wind pushes & triggers evade
const pushed = ctrl.applyWind(d1.model.root.position.clone().add(new THREE.Vector3(-8, 0, 0)), new THREE.Vector3(1, 0, 0), 0.1, false);
check(pushed === 1, 'Wing gale pushes & disorients drone');

// Wave 8 cap = 4
wave = 8;
for (let k = 0; k < 4; k++) ctrl.spawnDrone(8, -25 + k * 15);
check(ctrl.getDrones().length === 4, 'Wave 8 scales to 4 concurrent drones');

// Wave 9 disengages drones cleanly
wave = 9;
ctrl.update(0.05, 3.0, [], [], false);
check(ctrl.getDrones().every(d => d.state === 'disengage'), 'Drones disengage cleanly when campaign leaves W5-8');

// Gas & breath crash
wave = 7;
ctrl.reset();
const dGas = ctrl.spawnDrone(7, 10);
check(ctrl.applyGas(dGas.model.root.position.clone(), 4.5) === 1 && dGas.state === 'crashing', 'Gas cloud knocks drone into crashing spin');
const dBreath = ctrl.spawnDrone(7, -10);
check(ctrl.applyBreath(dBreath.model.root.position.clone(), 4.0, true) === 1 && dBreath.state === 'crashing', 'Dragon breath knocks drone down');
ctrl.reset();
check(ctrl.getDrones().length === 0, 'Reset cleans up all drone meshes and state');

// 4. Persistent E08 drone progression (W6-12 blue/white police, W13-17 military black, high atmospheric cap below orbital)
let e08Wave = 9;
const highDragon = { position: new THREE.Vector3(60, 125, 15) };
const e08Ctrl = createPoliceDrones({ scene, dragon: highDragon, getWave: () => e08Wave, minWave: 6, maxWave: 17 });
const w9d = e08Ctrl.spawnDrone(9);
check(Boolean(w9d) && w9d.variant === 'police' && Math.abs(w9d.model.root.position.x) >= 28, 'W9 deploys blue/white police drone clear of school');
e08Wave = 14;
const w14d = e08Ctrl.spawnDrone(14, 65);
check(Boolean(w14d) && w14d.variant === 'military' && w14d.model.root.userData.droneVariant === 'military', 'W13+ deploys military black drone visuals');
for (let s = 0; s < 50; s++) e08Ctrl.update(0.1, 10 + s * 0.1, [], [], false);
check(w14d.model.root.position.y > 45 && w14d.model.root.position.y <= POLICE_DRONE_CONFIG[14].maxAltitude, 'Persistent drone pursues into higher atmospheric altitudes while capped below orbital space');
highDragon.position.y = 320;
for (let s = 0; s < 30; s++) e08Ctrl.update(0.1, 20 + s * 0.1, [], [], false);
check(w14d.model.root.position.y <= POLICE_DRONE_CONFIG[14].maxAltitude, 'Drones do not trespass into orbital space');
e08Ctrl.reset();

console.log(JSON.stringify({ passed, failed: 0, suite: 'e08-police-drones' }));
