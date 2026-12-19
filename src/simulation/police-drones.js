import * as THREE from 'three';

// Evaluation08 Batch B + Director Item G: Persistent tactical drones across Waves 6-17.
// Wave 5: police helicopter only (0 drones); Waves 6-12: blue/white police visuals;
// Waves 13-17: stealth black military drone visuals with high-altitude atmospheric pursuit (below orbital space).

export function droneVariantForWave(wave) {
  return Number(wave) >= 13 ? 'military' : 'police';
}

export const POLICE_DRONE_CONFIG = Object.freeze({
  5: Object.freeze({ maxCount: 1, patrolSpeed: 11.0, shockCooldown: 5.4, shockCharge: 0.95, shockReach: 14.5, interceptInterval: 9.5, spawnInterval: 5.5, maxAltitude: 120, variant: 'police' }),
  6: Object.freeze({ maxCount: 2, patrolSpeed: 12.5, shockCooldown: 4.7, shockCharge: 0.85, shockReach: 15.0, interceptInterval: 8.0, spawnInterval: 4.5, maxAltitude: 125, variant: 'police' }),
  7: Object.freeze({ maxCount: 3, patrolSpeed: 14.0, shockCooldown: 4.1, shockCharge: 0.78, shockReach: 15.5, interceptInterval: 6.5, spawnInterval: 3.8, maxAltitude: 130, variant: 'police' }),
  8: Object.freeze({ maxCount: 4, patrolSpeed: 15.5, shockCooldown: 3.5, shockCharge: 0.70, shockReach: 16.0, interceptInterval: 5.4, spawnInterval: 3.2, maxAltitude: 135, variant: 'police' }),
  9: Object.freeze({ maxCount: 1, patrolSpeed: 12.0, shockCooldown: 6.0, shockCharge: 1.0, shockReach: 13.5, interceptInterval: 7.5, spawnInterval: 7.5, avoidSchoolRadius: 28, maxAltitude: 140, variant: 'police' }),
  10: Object.freeze({ maxCount: 1, patrolSpeed: 12.5, shockCooldown: 5.8, shockCharge: 0.95, shockReach: 13.5, interceptInterval: 7.0, spawnInterval: 7.0, avoidSchoolRadius: 28, maxAltitude: 140, variant: 'police' }),
  11: Object.freeze({ maxCount: 2, patrolSpeed: 13.0, shockCooldown: 5.4, shockCharge: 0.92, shockReach: 14.0, interceptInterval: 6.5, spawnInterval: 6.5, avoidSchoolRadius: 28, maxAltitude: 145, variant: 'police' }),
  12: Object.freeze({ maxCount: 2, patrolSpeed: 13.5, shockCooldown: 5.0, shockCharge: 0.88, shockReach: 14.0, interceptInterval: 6.0, spawnInterval: 6.2, avoidSchoolRadius: 28, maxAltitude: 145, variant: 'police' }),
  13: Object.freeze({ maxCount: 2, patrolSpeed: 16.0, shockCooldown: 4.0, shockCharge: 0.72, shockReach: 15.5, interceptInterval: 5.2, spawnInterval: 4.8, maxAltitude: 150, variant: 'military' }),
  14: Object.freeze({ maxCount: 2, patrolSpeed: 16.8, shockCooldown: 3.8, shockCharge: 0.70, shockReach: 15.8, interceptInterval: 4.8, spawnInterval: 4.5, maxAltitude: 155, variant: 'military' }),
  15: Object.freeze({ maxCount: 3, patrolSpeed: 17.5, shockCooldown: 3.6, shockCharge: 0.68, shockReach: 16.0, interceptInterval: 4.5, spawnInterval: 4.2, maxAltitude: 160, variant: 'military' }),
  16: Object.freeze({ maxCount: 3, patrolSpeed: 18.2, shockCooldown: 3.4, shockCharge: 0.65, shockReach: 16.5, interceptInterval: 4.2, spawnInterval: 4.0, maxAltitude: 165, variant: 'military' }),
  17: Object.freeze({ maxCount: 2, patrolSpeed: 19.0, shockCooldown: 3.6, shockCharge: 0.68, shockReach: 16.5, interceptInterval: 4.6, spawnInterval: 5.0, maxAltitude: 168, variant: 'military' })
});

const SHARED_GEO = new Map();
function sharedBox(k, x, y, z) {
  if (!SHARED_GEO.has(k)) SHARED_GEO.set(k, new THREE.BoxGeometry(x, y, z));
  return SHARED_GEO.get(k);
}
function sharedCyl(k, rt, rb, h, seg = 12) {
  if (!SHARED_GEO.has(k)) SHARED_GEO.set(k, new THREE.CylinderGeometry(rt, rb, h, seg));
  return SHARED_GEO.get(k);
}
function sharedRing(k, inner, outer) {
  if (!SHARED_GEO.has(k)) {
    const g = new THREE.RingGeometry(inner, outer, 20);
    g.rotateX(-Math.PI / 2);
    SHARED_GEO.set(k, g);
  }
  return SHARED_GEO.get(k);
}

export function buildPoliceDrone(T = THREE, seed = 0, { variant = 'police' } = {}) {
  const isMilitary = variant === 'military';
  const root = new T.Group();
  root.name = `${isMilitary ? 'military' : 'police'}-drone-${seed}`;
  root.userData.droneVariant = isMilitary ? 'military' : 'police';

  const bodyMat = new T.MeshStandardMaterial({ color: isMilitary ? 0x101318 : 0x1b232e, roughness: isMilitary ? 0.44 : 0.36, metalness: isMilitary ? 0.56 : 0.68 });
  const trimMat = new T.MeshStandardMaterial({ color: isMilitary ? 0x1d222b : 0xe6edf5, roughness: isMilitary ? 0.48 : 0.34, metalness: isMilitary ? 0.58 : 0.35 });
  const stripeMat = new T.MeshStandardMaterial({ color: isMilitary ? 0x9b1c24 : 0x1d74d8, roughness: 0.28, emissive: isMilitary ? 0x3b090d : 0x0b336b, emissiveIntensity: 0.72 });
  const rotorMat = new T.MeshBasicMaterial({ color: isMilitary ? 0x5c6674 : 0xb7d4f2, transparent: true, opacity: 0.34, side: T.DoubleSide, depthWrite: false });
  const redStrobeMat = new T.MeshBasicMaterial({ color: isMilitary ? 0xff2424 : 0xff241c, fog: false });
  const blueStrobeMat = new T.MeshBasicMaterial({ color: isMilitary ? 0xff8c1a : 0x2aa8ff, fog: false });
  const shockMat = new T.MeshBasicMaterial({ color: isMilitary ? 0xff6e3a : 0x76ecff, transparent: true, opacity: 0.0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
  const navRedMat = new T.MeshBasicMaterial({ color: 0xff1c1c, fog: false });
  const navGreenMat = new T.MeshBasicMaterial({ color: 0x1aff64, fog: false });

  // Central octagonal quad-frame core & forward optical turret
  const core = new T.Mesh(sharedCyl('core', 0.32, 0.36, 0.24, 8), bodyMat);
  root.add(core);
  const canopy = new T.Mesh(sharedBox('canopy', 0.52, 0.14, 0.46), trimMat);
  canopy.position.set(0, 0.14, 0);
  root.add(canopy);
  const band = new T.Mesh(sharedBox('band', 0.68, 0.07, 0.30), stripeMat);
  band.position.set(0, 0.02, 0);
  root.add(band);

  const gimbal = new T.Mesh(sharedCyl('gimbal', 0.11, 0.09, 0.16, 10), bodyMat);
  gimbal.position.set(0.24, -0.14, 0);
  root.add(gimbal);
  const shockCoil = new T.Mesh(sharedCyl('coil', 0.09, 0.14, 0.14, 10), blueStrobeMat.clone());
  shockCoil.position.set(0, -0.19, 0);
  root.add(shockCoil);

  // Expanding telegraph halo ring when charging shock arc
  const telegraphRing = new T.Mesh(sharedRing('telegraph', 0.48, 0.72), shockMat);
  telegraphRing.position.set(0, -0.05, 0);
  telegraphRing.visible = false;
  root.add(telegraphRing);

  // Alternating police strobe beacons (top red/blue)
  const beaconRed = new T.Mesh(sharedBox('beacon', 0.11, 0.09, 0.11), redStrobeMat);
  beaconRed.position.set(-0.14, 0.24, 0);
  root.add(beaconRed);
  const beaconBlue = new T.Mesh(sharedBox('beacon', 0.11, 0.09, 0.11), blueStrobeMat);
  beaconBlue.position.set(0.14, 0.24, 0);
  root.add(beaconBlue);

  // 4 canted quad-arms with ducted rotor pods & aviation nav LEDs
  const rotors = [];
  const armAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75, -Math.PI * 0.25];
  armAngles.forEach((ang, idx) => {
    const cx = Math.cos(ang), cz = Math.sin(ang);
    const arm = new T.Mesh(sharedBox('arm', 0.56, 0.055, 0.065), bodyMat);
    arm.position.set(cx * 0.42, 0.06, cz * 0.42);
    arm.rotation.y = -ang;
    root.add(arm);

    const shroud = new T.Mesh(sharedCyl('shroud', 0.24, 0.24, 0.075, 14, true), trimMat);
    shroud.position.set(cx * 0.66, 0.10, cz * 0.66);
    root.add(shroud);

    const disc = new T.Mesh(sharedRing('disc', 0.02, 0.22), rotorMat);
    disc.position.set(cx * 0.66, 0.125, cz * 0.66);
    root.add(disc);
    rotors.push(disc);

    // Port (-Z) red, Starboard (+Z) green nav tip
    const nav = new T.Mesh(sharedBox('nav', 0.065, 0.065, 0.065), cz < 0 ? navRedMat : navGreenMat);
    nav.position.set(cx * 0.86, 0.08, cz * 0.86);
    root.add(nav);
  });

  // Reusable dynamic shock arc geometry (9 segments)
  const segs = 9;
  const arcPositions = new Float32Array(segs * 2 * 3);
  const arcGeo = new T.BufferGeometry();
  arcGeo.setAttribute('position', new T.BufferAttribute(arcPositions, 3).setUsage(T.DynamicDrawUsage));
  const arcMat = new T.LineBasicMaterial({ color: 0x86f1ff, transparent: true, opacity: 0.95 });
  const arcLines = new T.LineSegments(arcGeo, arcMat);
  arcLines.frustumCulled = false;
  arcLines.visible = false;

  // Tactical skid legs for silhouette distinction from hovering orbs
  for (const sz of [-0.32, 0.32]) {
    const skid = new T.Mesh(sharedBox('skid', 0.62, 0.04, 0.05), trimMat);
    skid.position.set(0, -0.26, sz);
    root.add(skid);
  }
  root.scale.setScalar(1.68);
  root.userData.droneMounts = {
    beaconRed: [-0.14, 0.24, 0],
    beaconBlue: [0.14, 0.24, 0],
    shockCoil: [0, -0.19, 0],
    rotorSpanMeters: 2.22
  };

  return { root, rotors, beaconRed, beaconBlue, shockCoil, telegraphRing, arcLines, arcGeo, materials: [bodyMat, trimMat, stripeMat, rotorMat, redStrobeMat, blueStrobeMat, shockMat, navRedMat, navGreenMat, shockCoil.material, arcMat] };
}

export function createPoliceDrones({
  scene,
  dragon,
  getWave = () => 1,
  minWave = 5,
  maxWave = 8,
  onMeteorIntercept = null,
  onDragonShock = null,
  onBlast = null,
  onImpact = null,
  onMessage = null,
  onSound = null,
  getObstacleBounds = () => []
} = {}) {
  const drones = [];
  const operational=d=>!['crashing','crashed','disengage'].includes(d.state);
  let spawnTimer = 2.0;
  let nextId = 1;
  let totalInterceptions = 0;
  let totalShocks = 0;
  let totalCrashed = 0;
  let totalEvasions = 0;
  let introMessageWave = 0;
  let nextShockAt = 0;

  const _from = new THREE.Vector3();
  const _to = new THREE.Vector3();
  const _delta = new THREE.Vector3();
  const _dir = new THREE.Vector3();

  function removeDroneAt(idx) {
    const d = drones[idx];
    if (!d) return;
    d.model.root.removeFromParent();
    d.model.arcLines.removeFromParent();
    d.model.arcGeo.dispose();
    for (const m of d.model.materials) m.dispose();
    drones.splice(idx, 1);
  }

  function spawnDrone(waveNum = getWave(), forcedX = null) {
    const cfg = waveNum >= minWave && waveNum <= maxWave ? POLICE_DRONE_CONFIG[waveNum] : null;
    if (!cfg || drones.filter(d => operational(d) && d.variant===cfg.variant).length >= cfg.maxCount) return null;
    const id = nextId++;
    const variant = cfg.variant || droneVariantForWave(waveNum);
    const model = buildPoliceDrone(THREE, id, { variant });
    const side = id % 2 === 0 ? 1 : -1;
    let startX = forcedX !== null ? forcedX : side * (64 + Math.random() * 68);
    if (cfg.avoidSchoolRadius && forcedX === null && Math.abs(startX) < cfg.avoidSchoolRadius) {
      startX = (startX >= 0 ? 1 : -1) * (cfg.avoidSchoolRadius + 16);
    }
    const startY = 17 + Math.random() * 11;
    const startZ = 12 + (id % 3 - 1) * 3.2;
    model.root.position.set(startX, startY, startZ);
    scene.add(model.root);
    scene.add(model.arcLines);

    const drone = {
      id,
      waveSpawned: waveNum,
      variant,
      model,
      state: 'patrol', // patrol | pursuit | evade | intercept | disengage | crashing | crashed
      vel: new THREE.Vector3(-side * cfg.patrolSpeed * 0.65, 0, 0),
      loiterTime: 34 + Math.random() * 12,
      engagementReserve: 18,
      evadeTimer: 0,
      evadeDir: -side,
      disorientTime: 0,
      chargeTime: 0,
      shockCooldown: 2.2 + Math.random() * 1.4,
      interceptCooldown: cfg.interceptInterval * (0.45 + Math.random() * 0.5),
      crashTimer: 0,
      crashReason: null,
      hoverSeed: id * 1.37
    };
    drones.push(drone);
    if (introMessageWave < waveNum) {
      introMessageWave = waveNum;
      if (variant === 'military') {
        if (waveNum === 13) onMessage?.('MILITARY RECON DRONES DEPLOYED — HIGH-ALTITUDE INTERCEPTORS');
      } else {
        onMessage?.(waveNum === 5
          ? 'POLICE SCOUT DRONE DEPLOYED — WATCH SHOCK ARCS'
          : waveNum >= 9
            ? `POLICE PERIMETER DRONES PATROLLING CORRIDOR (WAVE ${waveNum})`
            : `POLICE DRONE SWARM ESCALATING (WAVE ${waveNum})`);
      }
    }
    return drone;
  }

  function crashDrone(d, reason = 'impact') {
    if (!d || d.state === 'crashing' || d.state === 'crashed') return false;
    d.state = 'crashing';
    d.crashReason = reason;
    d.chargeTime = 0;
    d.model.telegraphRing.visible = false;
    d.model.arcLines.visible = false;
    d.vel.y = Math.min(d.vel.y, -4.5);
    d.vel.x += (Math.random() - 0.5) * 9;
    totalCrashed++;
    const p = d.model.root.position;
    onImpact?.(p.x, p.y, p.z, 26, 0.5);
    onSound?.('impact', { x: p.x });
    return true;
  }

  function triggerEvade(d, awayFromX, duration = 1.25) {
    if (!d || d.state === 'crashing' || d.state === 'crashed' || d.state === 'disengage') return false;
    d.evadeTimer = Math.max(d.evadeTimer, duration);
    d.evadeDir = d.model.root.position.x >= awayFromX ? 1 : -1;
    d.chargeTime = 0;
    d.model.telegraphRing.visible = false;
    d.model.arcLines.visible = false;
    d.vel.x = d.evadeDir * 19;
    d.vel.y = 7.5;
    d.state = 'evade';
    totalEvasions++;
    return true;
  }

  function updateShockArc(d, fromPos, toPos, elapsed) {
    const arr = d.model.arcGeo.attributes.position.array;
    const segs = 9;
    const dx = toPos.x - fromPos.x, dy = toPos.y - fromPos.y, dz = toPos.z - fromPos.z;
    for (let i = 0; i < segs; i++) {
      const a = i / segs, b = (i + 1) / segs;
      for (const [k, t] of [[0, a], [1, b]]) {
        const amp = Math.sin(t * Math.PI) * 0.42;
        const jx = Math.cos(elapsed * 42 + i * 3.1 + k) * amp * 0.4;
        const jy = Math.sin(elapsed * 37 + i * 5.7 + k) * amp;
        const jz = Math.cos(elapsed * 29 + i * 4.3 + k) * amp;
        const idx = i * 6 + k * 3;
        arr[idx] = fromPos.x + dx * t + jx;
        arr[idx + 1] = fromPos.y + dy * t + jy;
        arr[idx + 2] = fromPos.z + dz * t + jz;
      }
    }
    d.model.arcGeo.attributes.position.needsUpdate = true;
    d.model.arcLines.visible = true;
  }

  function update(dt, elapsed, meteors = [], shots = [], paused = false) {
    if (paused || dt <= 0) return;
    const wave = Number(getWave()) || 1;
    const cfg = wave >= minWave && wave <= maxWave ? (POLICE_DRONE_CONFIG[wave] || null) : null;
    const activeWave = Boolean(cfg);
    const desiredVariant = cfg?.variant || droneVariantForWave(wave);

    if (activeWave) {
      // Retain same-variant actors across wave boundaries. When the rescue
      // chapter lowers the cap, keep the closest actors and let surplus depart.
      const matching=drones.filter(d=>operational(d)&&d.variant===desiredVariant);
      if(matching.length>cfg.maxCount){
        matching.sort((a,b)=>a.model.root.position.distanceToSquared(dragon.position)-b.model.root.position.distanceToSquared(dragon.position)||a.id-b.id);
        for(const d of matching.slice(cfg.maxCount))d.loiterTime=0;
      }
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const live = drones.filter(d => operational(d)&&d.variant===desiredVariant&&d.loiterTime>0).length;
        if (live < cfg.maxCount) spawnDrone(wave);
        spawnTimer = cfg.spawnInterval;
      }
    }

    const dragonPos = dragon?.position;
    const obstacles = getObstacleBounds?.() ?? [];
    const readyShocks = [];

    for (let i = drones.length - 1; i >= 0; i--) {
      const d = drones[i];
      const pos = d.model.root.position;

      // Crashing & crashed retirement
      if (d.state === 'crashing') {
        d.crashTimer += dt;
        d.vel.y -= 22 * dt;
        pos.addScaledVector(d.vel, dt);
        d.model.root.rotation.x += dt * 9.5;
        d.model.root.rotation.z += dt * 7.8;
        if (pos.y <= 0.35 || d.crashTimer > 4.5) {
          pos.y = 0.35;
          d.state = 'crashed';
          d.crashTimer = 0;
          onBlast?.(pos.x, 0.5, pos.z, 2.2);
          onImpact?.(pos.x, 0.5, pos.z, 20, 0.45);
        }
        continue;
      }
      if (d.state === 'crashed') {
        d.crashTimer += dt;
        if (d.crashTimer >= 2.5) removeDroneAt(i);
        continue;
      }

      // Flashing police strobe LEDs
      const blink = Math.floor(elapsed * 11 + d.id) % 2 === 0;
      d.model.beaconRed.visible = blink;
      d.model.beaconBlue.visible = !blink;
      for (const r of d.model.rotors) r.rotation.y += dt * 26;

      // Disengagement when leaving active wave range, visual variant transition, or loiter ends
      // A finite engagement reserve avoids abandoning a live pursuit at the
      // patrol clock boundary, but never extends a surplus departing actor.
      if(activeWave&&d.variant===desiredVariant&&d.loiterTime>0&&d.loiterTime<8&&['pursuit','evade'].includes(d.state)&&d.engagementReserve>0){
        const keep=Math.min(dt,d.engagementReserve);d.engagementReserve-=keep;d.loiterTime+=keep;
      }
      d.loiterTime -= dt;
      if (d.variant && d.variant !== desiredVariant) {
        d.loiterTime = Math.min(d.loiterTime, 0.2);
      }
      if ((!activeWave || d.loiterTime <= 0) && d.state !== 'disengage') {
        d.state = 'disengage';
        d.chargeTime = 0;
        d.model.telegraphRing.visible = false;
        d.model.arcLines.visible = false;
      }

      if (d.state === 'disengage') {
        const outDir = pos.x >= 0 ? 1 : -1;
        d.vel.x = THREE.MathUtils.lerp(d.vel.x, outDir * 24, Math.min(1, dt * 2.5));
        d.vel.y = THREE.MathUtils.lerp(d.vel.y, 12, Math.min(1, dt * 2.0));
        pos.addScaledVector(d.vel, dt);
        d.model.root.rotation.z = THREE.MathUtils.clamp(-d.vel.x * 0.025, -0.35, 0.35);
        if (Math.abs(pos.x) > 130 || pos.y > 78) removeDroneAt(i);
        continue;
      }

      // Evade incoming dragon shots closely passing the drone
      if (d.evadeTimer <= 0 && shots?.length) {
        for (let si = 0; si < shots.length; si++) {
          const s = shots[si];
          if (!s || s.hostile || !s.mesh) continue;
          if (s.mesh.position.distanceToSquared(pos) < 36) {
            triggerEvade(d, s.mesh.position.x, 1.0);
            break;
          }
        }
      }

      d.evadeTimer = Math.max(0, d.evadeTimer - dt);
      d.shockCooldown = Math.max(0, d.shockCooldown - dt);
      d.interceptCooldown = Math.max(0, d.interceptCooldown - dt);

      // Evasion if dragon rushes directly onto drone
      const distToDragon = dragonPos ? pos.distanceTo(dragonPos) : 999;
      const horizDistToDragon = dragonPos ? Math.hypot(pos.x - dragonPos.x, pos.z - dragonPos.z) : 999;
      if (dragonPos && distToDragon < 5.2 && d.evadeTimer <= 0) {
        triggerEvade(d, dragonPos.x, 1.15);
      }

      const speed = cfg ? cfg.patrolSpeed : 12;
      const maxAlt = cfg?.maxAltitude ?? 135;
      const avoidSchool = Number(cfg?.avoidSchoolRadius) || 0;
      const orbitalCutoff = 215;

      if (d.evadeTimer > 0) {
        d.state = 'evade';
        d.vel.x = THREE.MathUtils.lerp(d.vel.x, d.evadeDir * speed * 1.45, Math.min(1, dt * 5));
        d.vel.y = THREE.MathUtils.lerp(d.vel.y, Math.sin(elapsed * 9 + d.id) * 6.5 + 3.0, Math.min(1, dt * 5));
      } else if (dragonPos && dragonPos.y <= orbitalCutoff && (distToDragon < 44 || horizDistToDragon < 56)) {
        // Stable atmospheric pursuit up to upper atmospheric ceiling (stays below orbital theater)
        d.state = 'pursuit';
        const orbitSide = pos.x >= dragonPos.x ? 1 : -1;
        let aimX = THREE.MathUtils.clamp(dragonPos.x + orbitSide * (6.8 + (d.id % 3) * 1.4) + Math.sin(elapsed * 1.8 + d.hoverSeed) * 2.2, -240, 240);
        if (avoidSchool > 0 && Math.abs(aimX) < avoidSchool && dragonPos.y < 32) {
          aimX = (aimX >= 0 ? 1 : -1) * avoidSchool;
        }
        const aimY = THREE.MathUtils.clamp(dragonPos.y + 2.8 + Math.cos(elapsed * 2.1 + d.hoverSeed) * 1.6, 10, maxAlt);
        const aimZ = THREE.MathUtils.clamp(dragonPos.z + (d.id % 2 === 0 ? -1.8 : 2.0), 9, 22);
        d.vel.x = THREE.MathUtils.lerp(d.vel.x, THREE.MathUtils.clamp((aimX - pos.x) * 2.2, -speed, speed), Math.min(1, dt * 3.2));
        d.vel.y = THREE.MathUtils.lerp(d.vel.y, THREE.MathUtils.clamp((aimY - pos.y) * 2.6, -speed * 1.25, speed * 1.25), Math.min(1, dt * 3.6));
        d.vel.z = THREE.MathUtils.lerp(d.vel.z, THREE.MathUtils.clamp((aimZ - pos.z) * 2.0, -5, 5), Math.min(1, dt * 3.0));
      } else {
        // Distributed Broad Street patrol hover (non-school-camping during rescue waves)
        d.state = 'patrol';
        const sideSign = d.id % 2 === 0 ? 1 : -1;
        const sectorOffset = avoidSchool > 0 ? sideSign * 64 : sideSign * 28;
        let orbitX = sectorOffset + Math.sin(elapsed * 0.55 + d.hoverSeed) * 48;
        if (avoidSchool > 0 && Math.abs(orbitX) < avoidSchool) {
          orbitX = (orbitX >= 0 ? 1 : -1) * (avoidSchool + 10);
        }
        const orbitY = 20 + (d.id % 3) * 6 + Math.sin(elapsed * 1.4 + d.hoverSeed) * 2.8;
        const orbitZ = 15 + Math.cos(elapsed * 0.8 + d.hoverSeed) * 3.5;
        d.vel.x = THREE.MathUtils.lerp(d.vel.x, THREE.MathUtils.clamp((orbitX - pos.x) * 1.4, -speed * 0.85, speed * 0.85), Math.min(1, dt * 2.2));
        d.vel.y = THREE.MathUtils.lerp(d.vel.y, THREE.MathUtils.clamp((orbitY - pos.y) * 1.8, -5, 5), Math.min(1, dt * 2.5));
        d.vel.z = THREE.MathUtils.lerp(d.vel.z, THREE.MathUtils.clamp((orbitZ - pos.z) * 1.8, -4, 4), Math.min(1, dt * 2.5));
      }

      pos.addScaledVector(d.vel, dt);
      pos.y = THREE.MathUtils.clamp(pos.y, 7.5, maxAlt);
      pos.z = THREE.MathUtils.clamp(pos.z, 7.0, 24.5);

      // Keep clear of buildings
      for (let bi = 0; bi < obstacles.length; bi++) {
        const bb = obstacles[bi];
        if (!bb?.min || !bb?.max) continue;
        if (pos.x > bb.min.x - 1.2 && pos.x < bb.max.x + 1.2 && pos.z > bb.min.z - 1.2 && pos.z < bb.max.z + 1.2 && pos.y < bb.max.y + 1.2) {
          pos.y = bb.max.y + 1.4;
          d.vel.y = Math.max(d.vel.y, 4.5);
        }
      }

      // Separation between active drones so swarms stay readable
      for (let j = i - 1; j >= 0; j--) {
        const other = drones[j];
        if (!other || other.state === 'crashing' || other.state === 'crashed') continue;
        _delta.subVectors(pos, other.model.root.position);
        const dSq = _delta.lengthSq();
        if (dSq > 1e-4 && dSq < 18) {
          _delta.normalize().multiplyScalar(dt * 9.0);
          pos.add(_delta);
          other.model.root.position.sub(_delta);
        }
      }

      // Tilt cleanly with motion and yaw camera pod toward Paulo
      if (dragonPos && (d.state === 'pursuit' || d.chargeTime > 0.05)) {
        const yawTarget = Math.atan2(-(dragonPos.z - pos.z), dragonPos.x - pos.x);
        const yawDelta = Math.atan2(Math.sin(yawTarget - d.model.root.rotation.y), Math.cos(yawTarget - d.model.root.rotation.y));
        d.model.root.rotation.y += yawDelta * Math.min(1, dt * 6);
      }
      d.model.root.rotation.z = THREE.MathUtils.clamp(-d.vel.x * 0.028, -0.32, 0.32);
      d.model.root.rotation.x = THREE.MathUtils.clamp(d.vel.z * 0.025, -0.22, 0.22);

      // Occasional meteor interception using shared gameplay meteor interface (skips boss & powerups)
      if (d.interceptCooldown <= 0 && meteors?.length && d.evadeTimer <= 0) {
        let bestMeteor = null;
        let bestDistSq = 29 * 29;
        for (let mi = 0; mi < meteors.length; mi++) {
          const m = meteors[mi];
          if (!m || m.grounded || m.background || m.visualOnly || m.isPowerup || m.boss || !m.mesh) continue;
          const mSq = m.mesh.position.distanceToSquared(pos);
          if (mSq < bestDistSq && m.mesh.position.y > 7 && m.mesh.position.y < 66) {
            bestDistSq = mSq;
            bestMeteor = m;
          }
        }
        if (bestMeteor) {
          d.interceptCooldown = cfg ? cfg.interceptInterval : 7.5;
          d.state = 'intercept';
          const mp = bestMeteor.mesh.position;
          _from.set(pos.x, pos.y - 0.18, pos.z);
          updateShockArc(d, _from, mp, elapsed);
          totalInterceptions++;
          onImpact?.(mp.x, mp.y, mp.z, 28, 0.55);
          onBlast?.(mp.x, mp.y, mp.z, 1.8);
          onMeteorIntercept?.(bestMeteor, mp, pos, 'police_drone');
          continue;
        }
      }

      // Fictional readable shock attack toward Paulo (telegraphed ring -> brief crisp arc)
      const reach = cfg ? cfg.shockReach : 13.5;
      const chargeDur = cfg ? cfg.shockCharge : 0.9;
      if (dragonPos && distToDragon <= reach && d.shockCooldown <= 0 && d.evadeTimer <= 0) {
        d.chargeTime += dt;
        const pct = Math.min(1, d.chargeTime / chargeDur);
        d.model.telegraphRing.visible = true;
        d.model.telegraphRing.scale.setScalar(0.55 + pct * 1.15);
        d.model.telegraphRing.material.opacity = 0.25 + pct * 0.65;
        if (d.chargeTime >= chargeDur) readyShocks.push({d,pos});
        d.model.arcLines.visible = false;
      } else {
        d.chargeTime = Math.max(0, d.chargeTime - dt * 2.5);
        d.model.telegraphRing.visible = d.chargeTime > 0.05;
        if (d.shockCooldown < (cfg ? cfg.shockCooldown - 0.22 : 4.0)) {
          d.model.arcLines.visible = false;
        }
      }
    }
    // One telegraphed pulse across the fleet per 1.8 simulation seconds.
    // Longest-ready drone first, deterministic ID tie-break; not loop order.
    if(readyShocks.length&&elapsed+1e-9>=nextShockAt){
      readyShocks.sort((a,b)=>b.d.chargeTime-a.d.chargeTime||a.d.id-b.d.id);
      const {d,pos}=readyShocks[0];
      nextShockAt=elapsed+1.8;
      d.chargeTime=0;
      d.shockCooldown=cfg?cfg.shockCooldown:4.5;
      d.model.telegraphRing.visible=false;
      _from.set(pos.x,pos.y-0.18,pos.z);
      _to.copy(dragonPos).add(new THREE.Vector3(0,0.4,0));
      updateShockArc(d,_from,_to,elapsed);
      totalShocks++;
      onSound?.('warning',{x:pos.x});
      onDragonShock?.('POLICE DRONE SHOCK PULSE',d);
    }
  }

  function applyGas(pos, radius = 5.5) {
    if (!pos) return 0;
    let hits = 0;
    const rSq = radius * radius;
    for (const d of drones) {
      if (d.state === 'crashing' || d.state === 'crashed') continue;
      if (d.model.root.position.distanceToSquared(pos) <= rSq) {
        if (crashDrone(d, 'gas')) hits++;
      }
    }
    return hits;
  }

  function applyBreath(pos, radius = 4.2, isMega = false) {
    if (!pos) return 0;
    let hits = 0;
    const rSq = radius * radius;
    for (const d of drones) {
      if (d.state === 'crashing' || d.state === 'crashed') continue;
      if (d.model.root.position.distanceToSquared(pos) <= rSq) {
        if (crashDrone(d, isMega ? 'mega-breath' : 'breath')) hits++;
      }
    }
    return hits;
  }

  function interceptShot(pos, radius = 1.6) {
    return applyBreath(pos, radius, false);
  }

  function applyWind(origin, direction, dt = 0.016, isGreenGale = false) {
    if (!origin || !direction) return 0;
    let pushed = 0;
    for (const d of drones) {
      if (d.state === 'crashing' || d.state === 'crashed') continue;
      _delta.subVectors(d.model.root.position, origin);
      const along = _delta.dot(direction);
      if (along <= 0 || along >= 44) continue;
      _dir.copy(_delta).addScaledVector(direction, -along);
      const across = _dir.length();
      if (across >= (isGreenGale ? 11 : 6) + along * 0.30) continue;
      d.vel.addScaledVector(direction, dt * (isGreenGale ? 65 : 34));
      d.vel.y += dt * 10;
      triggerEvade(d, origin.x, isGreenGale ? 2.2 : 1.4);
      pushed++;
    }
    return pushed;
  }

  function reset() {
    while (drones.length) removeDroneAt(drones.length - 1);
    spawnTimer = 2.0;
    nextId = 1;
    totalInterceptions = 0;
    totalShocks = 0;
    totalCrashed = 0;
    totalEvasions = 0;
    introMessageWave = 0;
    nextShockAt = 0;
  }

  function stats() {
    const active = drones.filter(d => d.state !== 'crashed');
    return {
      wave: Number(getWave()) || 1,
      active: active.length,
      states: drones.map(d => ({
        id: d.id,
        variant: d.variant || 'police',
        state: d.state,
        x: +d.model.root.position.x.toFixed(2),
        y: +d.model.root.position.y.toFixed(2),
        z: +d.model.root.position.z.toFixed(2),
        charge: +d.chargeTime.toFixed(2)
      })),
      interceptions: totalInterceptions,
      shocks: totalShocks,
      crashed: totalCrashed,
      evasions: totalEvasions
    };
  }

  return {
    spawnDrone,
    crashDrone,
    triggerEvade,
    update,
    applyGas,
    applyBreath,
    interceptShot,
    applyWind,
    reset,
    clear: reset,
    getDrones: () => drones,
    stats
  };
}
