import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildHelicopter, buildChinookHelicopter } from '../src/rendering/realistic-vehicles.js';
import { createUrbanLifeRealism } from '../src/rendering/showcase-urban-halos.js';
import { rescueFleetPlan, rescueFleetPlanE08 } from '../src/simulation/rescue-fleet.js';

let passed = 0;
const check = (cond, msg) => {
  assert.ok(cond, msg);
  passed++;
};

// 1. Single-rotor helicopter navigation & anti-collision light placement
const heliGroup = new THREE.Group();
const heli = buildHelicopter(THREE, heliGroup, 1);
const hMounts = heliGroup.userData.lightingMounts;
check(Boolean(hMounts && heli.bellyStrobe && heli.searchlightCone && heli.navAftWhite), 'Single-rotor mounts exposed');
// Dorsal beacon must sit aft of main rotor hub (not overlapping [0, 1.5, 0])
check(hMounts.beaconUpper[0] <= -5.0 && hMounts.beaconUpper[1] >= 1.5, 'Single-rotor dorsal beacon on tailfin crown');
check(hMounts.beaconBelly[1] < -0.35, 'Single-rotor belly anti-collision strobe under fuselage');
check(hMounts.navPort[2] < -0.9 && hMounts.navStarboard[2] > 0.9, 'Single-rotor nav lights on horizontal stabilizer wingtips');
check(hMounts.navAftWhite[0] < hMounts.beaconUpper[0], 'Single-rotor aft white nav at tailfin trailing tip');
check(hMounts.searchlightMount[0] >= 1.2 && hMounts.searchlightMount[1] < -0.4, 'Single-rotor chin searchlight forward/under cabin');

// 2. Chinook tandem helicopter navigation & anti-collision light placement
const chinookGroup = new THREE.Group();
const chinook = buildChinookHelicopter(THREE, chinookGroup);
const cMounts = chinookGroup.userData.lightingMounts;
check(Boolean(cMounts && chinook.landingLight && chinook.navAftWhite && chinook.bellyStrobe), 'Chinook mounts exposed');
const fwdDistToRotor = Math.hypot(cMounts.beaconUpperFwd[0] - 3.8, cMounts.beaconUpperFwd[2]);
const aftDistToRotor = Math.hypot(cMounts.beaconUpperAft[0] - (-4.2), cMounts.beaconUpperAft[2]);
check(fwdDistToRotor >= 0.70 && aftDistToRotor >= 0.70, 'Chinook anti-collision beacons clear of tandem rotor hubs');
check(cMounts.navPort[2] < -1.4 && cMounts.navStarboard[2] > 1.4, 'Chinook red/green nav lights mounted on wide sponson tips');
check(cMounts.beaconBelly[1] <= 0.4 && cMounts.landingLight[0] > 5.0, 'Chinook belly strobe and nose landing light mounted accurately');
check(Boolean(chinook.beaconFlare?.isSprite && chinook.bellyStrobe?.isSprite && chinook.bellyLight), 'Chinook beaconFlare & bellyStrobe use soft radial sprites without spherical orb shells');
check(chinook.beaconFront?.material?.fog === false && chinook.beaconFlare?.material?.fog === false && chinook.bellyStrobe?.material?.fog === false, 'Chinook anti-collision beacons bypass distance fog');
check(heli.beacon?.material?.fog === false && heli.bellyStrobe?.material?.fog === false, 'Single-rotor support beacons bypass distance fog');

// 3. Evaluation08 wave progression (Waves 9-12: 1, 2, 3, 4 required transports; E07 preserved)
for (const w of [1, 3, 5, 7, 8]) {
  check(rescueFleetPlanE08(w).length === 0, `E08 Wave ${w} has zero required rescue fleet`);
}
for (const [wave, reqCount, supCount] of [[9, 1, 0], [10, 2, 1], [11, 3, 1], [12, 4, 2]]) {
  const plan = rescueFleetPlanE08(wave, 'normal');
  const req = plan.filter(x => x.role === 'evacuation');
  const sup = plan.filter(x => x.role === 'support');
  check(req.length === reqCount, `E08 Wave ${wave} required transports=${reqCount}`);
  check(sup.length === supCount, `E08 Wave ${wave} optional support=${supCount}`);
  check(req.every(x => x.requiredGate === true), `E08 Wave ${wave} transports gate completion`);
  check(sup.every(x => x.requiredGate === false), `E08 Wave ${wave} support does not gate completion`);
  check(new Set(plan.map(x => x.landingX)).size === plan.length, `E08 Wave ${wave} distinct landing sites`);
}
check(rescueFleetPlan(12).filter(x => x.role === 'evacuation').length === 4, 'E07 default Wave 12 plan preserved');
check(rescueFleetPlan(12, 'normal', { campaign: 'e08' }).filter(x => x.role === 'evacuation').length === 4, 'E08 campaign selector works');

// 4. Halos update emits model-aligned halos for helicopters & evacuation actors
const scene = new THREE.Scene();
const halos = createUrbanLifeRealism(scene, { enabled: true, furniture: false });
halos.update(0.16, {
  camera: { position: new THREE.Vector3(0, 14, 48), quaternion: new THREE.Quaternion() },
  darkness: 0.9,
  helicopters: [{ root: heliGroup, beacon: heli.beacon, crashing: false, retired: false, variant: 1 }],
  evacuationActors: [{ phase: 'loading', role: 'evacuation', direction: 1, yaw: 0, chopperPos: [12, 1.2, 18], landingPoint: [12, 1.0, 18], departure: { visible: true } }]
});
check(halos.stats().activeHalos >= 4, 'Halos emitted for aircraft nav/anti-collision & LZ markers');

console.log(JSON.stringify({ passed, failed: 0, suite: 'e08-rescue-lighting' }));
