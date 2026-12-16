import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildHelicopter,
  buildChinookHelicopter,
  buildGunshipHelicopter,
  createRescueStreetWash
} from '../src/rendering/realistic-vehicles.js';
import { createUrbanLifeRealism } from '../src/rendering/showcase-urban-halos.js';
import { createMilitaryOccupation } from '../src/simulation/military-occupation.js';
import { createPoliceDrones } from '../src/simulation/police-drones.js';
import { createGunships } from '../src/simulation/gunships.js';
import { createFinalSquadron } from '../src/simulation/final-squadron.js';
import { batchRigidOpaqueVehicle } from '../src/rendering/rigid-batch.js';

let passed = 0;
const check = (cond, msg) => {
  assert.ok(cond, msg);
  passed++;
};

// 1. Perf rigid batcher compatibility on ALL helicopter/gunship hulls while keeping emissive/nav lights unbaked
const hRoot = new THREE.Group();
const heli = buildHelicopter(THREE, hRoot, 2);
check(Boolean(hRoot.getObjectByName('batched-helicopter-hull')), 'Single-rotor hull batched');
check(heli.navPort.parent === hRoot && heli.beacon.parent === hRoot && heli.bellyStrobe.parent === hRoot, 'Single-rotor lights excluded from rigid batch');

const cRoot = new THREE.Group();
const chinook = buildChinookHelicopter(THREE, cRoot);
check(Boolean(cRoot.getObjectByName('batched-chinook-hull')), 'Chinook hull batched');
check(chinook.navPort.parent === cRoot && chinook.landingLight.parent === cRoot && chinook.beaconFront.parent === cRoot, 'Chinook lights excluded from rigid batch');

const gRoot = new THREE.Group();
const gunship = buildGunshipHelicopter(THREE, gRoot);
check(Boolean(gRoot.getObjectByName('batched-gunship-hull')), 'Gunship hull batched');
check(gunship.navPort.parent === gRoot && gunship.beacon.parent === gRoot && gunship.turret.parent === gRoot, 'Gunship lights & slew turret preserved');

// 2. Perf CircleGeometry street wash + brighter day/night shader preserved
const wash = createRescueStreetWash(THREE);
check(wash.mesh.geometry.type === 'CircleGeometry' && wash.mesh.scale.x === 23 && wash.mesh.scale.y === 16, 'Optimized CircleGeometry street wash preserved');

// 3. Military tanks & rocket arrays keep dynamic hull (for gas tint) & spinning radarDish while batching static wheels/armor
const scene = new THREE.Scene();
const dragon = { position: new THREE.Vector3(0, 26, 15) };
const sources = [];
const mil = createMilitaryOccupation({
  scene,
  dragon,
  getWave: () => 13,
  onDragonHit: () => {},
  onMeteorHit: (m, src) => { sources.push(src); return true; },
  onMeteorContact: evt => { sources.push(evt.source); return true; },
  onBlast: () => {},
  onMessage: () => {}
});
const tankPresentation = mil.presentVehicle();
const rocketPresentation = mil.presentRocketArray();
check(Boolean(tankPresentation.getObjectByName('batched-tank-hull')) && Boolean(rocketPresentation.getObjectByName('batched-rocket-hull')), 'Tank & Rocket Array static hulls batched');

// Boss & Powerup immunity across ALL AI interceptors
const bossMeteor = { grounded: false, background: false, visualOnly: false, isPowerup: false, boss: true, hp: 120, size: 9, vel: new THREE.Vector3(0, -10, 0), mesh: { position: new THREE.Vector3(18, 46, 15) } };
const powerupMeteor = { grounded: false, background: false, visualOnly: false, isPowerup: 'blue_fireball', boss: false, hp: 3, size: 2.8, vel: new THREE.Vector3(0, -10, 0), mesh: { position: new THREE.Vector3(20, 46, 15) } };

const droneSources = [];
const drones = createPoliceDrones({ scene, dragon, getWave: () => 7, onMeteorIntercept: (m, mp, pos, src) => droneSources.push({ m, src }) });
const d = drones.spawnDrone(7, 0);
d.interceptCooldown = 0;
drones.update(0.05, 1.0, [bossMeteor, powerupMeteor], [], false);
check(droneSources.length === 0, 'Police drones never intercept boss or powerup meteors');

const gunSources = [];
const gs = createGunships({ scene, dragon, getWave: () => 15, onMeteorContact: evt => { gunSources.push(evt); return true; } });
const g = gs.spawnGunship(15, 0);
g.interceptCooldown = 0;
gs.update(0.05, 1.0, [bossMeteor, powerupMeteor], [], false);
check(gunSources.length === 0 && bossMeteor.hp === 120, 'Gunships skip targeting boss & powerup meteors');

const squadSources = [];
const squad = createFinalSquadron(scene);
squad.start();
for (let k = 0; k < 25; k++) squad.update(0.05, dragon, () => {}, () => {}, [bossMeteor, powerupMeteor], (m, src) => squadSources.push({ m, src }));
check(squadSources.length === 0 && bossMeteor.hp === 120, 'Final squadron never intercepts boss or powerup meteors');

// 4. Unified showcase halos emit across evacuation, helicopters, police drones, gunships, and fighters
const haloScene = new THREE.Scene();
const halos = createUrbanLifeRealism(haloScene, { enabled: true, furniture: false });
halos.update(0.16, {
  camera: { position: new THREE.Vector3(0, 22, 60), quaternion: new THREE.Quaternion() },
  darkness: 0.85,
  helicopters: [{ root: hRoot, beacon: heli.beacon, crashing: false, retired: false, variant: 2 }],
  evacuationActors: [{ phase: 'loading', role: 'evacuation', direction: 1, yaw: 0, chopperPos: [0, 1.2, 18], landingPoint: [0, 1.0, 18], departure: { visible: true } }],
  policeDrones: [d],
  gunships: [g],
  fighters: squad.getFighters()
});
check(halos.stats().activeHalos >= 10, 'Unified additive halos active across all aircraft categories');

console.log(JSON.stringify({ passed, failed: 0, suite: 'e08-compatibility-and-attribution' }));
