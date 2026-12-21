import * as THREE from 'three';
import { buildGunshipHelicopter, captureVehicleResources, releaseVehicleResources } from '../rendering/realistic-vehicles.js';

// Evaluation08 Batch D: Military Helicopter Gunships (Waves 15-16 + finale).
// Reuses helicopter-crash trajectories, gas/breath disruption, dual meteor/Paulo targeting,
// rotor animations, and model-accurate nav/beacon lighting.

export const GUNSHIP_WAVE_CONFIG = Object.freeze({
  15: Object.freeze({ maxCount: 1, speed: 17.5, fireCooldown: 2.3, rocketSpeed: 42, interceptCooldown: 3.4, hp: 6 }),
  16: Object.freeze({ maxCount: 2, speed: 19.5, fireCooldown: 1.9, rocketSpeed: 46, interceptCooldown: 2.8, hp: 7 }),
  17: Object.freeze({ maxCount: 3, speed: 21.0, fireCooldown: 1.65, rocketSpeed: 50, interceptCooldown: 2.3, hp: 8 })
});

const SHARED_PROJ_GEO = new THREE.ConeGeometry(0.24, 1.15, 7);
const SHARED_FLAME_GEO = new THREE.ConeGeometry(0.26, 1.25, 6);
const SHARED_DEBRIS_GEO = new THREE.BoxGeometry(0.85, 0.24, 0.45);
const SHARED_ROCKET_MAT = new THREE.MeshBasicMaterial({ color: 0xff6b2c, fog: false });
const SHARED_FLAME_MAT = new THREE.MeshBasicMaterial({ color: 0xffde59, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const SHARED_INTERCEPT_MAT = new THREE.MeshBasicMaterial({ color: 0xffe488, fog: false });
const SHARED_SCORCH_DEBRIS_MAT = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.9, metalness: 0.2 });
const GAS_TINT = new THREE.Color(0x69b54b);
const SCORCH_TINT = new THREE.Color(0x2d2622);

export function createGunships({
  scene,
  dragon,
  getWave = () => 1,
  beginCrash = null,
  flyCrash = null,
  landCrash = null,
  onDragonHit = null,
  onMeteorIntercept = null,
  onMeteorContact = null,
  onBlast = null,
  onImpact = null,
  onIgnite = null,
  onMessage = null,
  onSound = null,
  getObstacleBounds = () => []
} = {}) {
  const gunships = [];
  const rockets = [];
  const crashDebris = [];
  let nextId = 1;
  let spawnTimer = 1.8;
  let announcedWave = 0;
  let totalInterceptions = 0;
  let totalCrashes = 0;
  let totalDisrupted = 0;

  const _delta = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  function tintMaterials(root, targetColor, blend) {
    const map = new Map();
    root.traverse(o => {
      if (!o.isMesh || !o.material?.isMeshStandardMaterial) return;
      const orig = o.material;
      if (!map.has(orig)) {
        const cloned = orig.clone();
        cloned.color.lerp(targetColor, blend);
        cloned.roughness = 0.85;
        map.set(orig, cloned);
      }
      o.material = map.get(orig);
    });
    return [...map.values()];
  }

  function spawnGunship(waveNum = getWave(), forcedX = null) {
    const cfg = GUNSHIP_WAVE_CONFIG[waveNum] || (waveNum >= 17 ? GUNSHIP_WAVE_CONFIG[17] : null);
    if (!cfg) return null;
    const live = gunships.filter(g => !g.crashing && !g.crashed);
    if (live.length >= cfg.maxCount) return null;

    const id = nextId++;
    const root = new THREE.Group();
    root.name = `military-gunship-${id}`;
    const model = buildGunshipHelicopter(THREE, root);
    captureVehicleResources(THREE, root);
    const dir = id % 2 === 0 ? -1 : 1;
    const GUNSHIP_SECTORS = [
      { anchorX: -170, minX: -280, maxX: -48 },
      { anchorX: 175, minX: 52, maxX: 310 },
      { anchorX: -355, minX: -445, maxX: -245 },
      { anchorX: 385, minX: 270, maxX: 515 }
    ];
    const sector = GUNSHIP_SECTORS[(id - 1) % GUNSHIP_SECTORS.length];
    const startX = forcedX !== null ? forcedX : sector.anchorX;
    const startY = 26 + (id % 2) * 5;
    const startZ = 14 + (id % 2 === 0 ? -3.5 : 3.5);
    root.position.set(startX, startY, startZ);
    root.rotation.order = 'YXZ';
    root.rotation.y = dir > 0 ? 0 : Math.PI;
    scene.add(root);

    const g = {
      id,
      root,
      model,
      dir,
      hp: cfg.hp,
      maxHp: cfg.hp,
      speed: cfg.speed,
      heading: dir > 0 ? 0 : Math.PI,
      vel: new THREE.Vector3(dir * cfg.speed * 0.6, 0, 0),
      pitch: 0,
      roll: 0,
      sectorAnchorX: forcedX !== null ? forcedX : sector.anchorX,
      sectorMinX: forcedX !== null ? Math.min(sector.minX, forcedX - 85) : sector.minX,
      sectorMaxX: forcedX !== null ? Math.max(sector.maxX, forcedX + 85) : sector.maxX,
      fireCooldown: 1.1 + Math.random() * 0.8,
      telegraphTimer: 0,
      interceptCooldown: cfg.interceptCooldown * 0.5,
      flashTimer: 0,
      disorientTime: 0,
      gasHit: false,
      crashing: false,
      crashed: false,
      crash: null,
      crashTimer: 0,
      extraMaterials: [],
      loiterSeed: id * 1.9
    };
    gunships.push(g);
    if (announcedWave < waveNum) {
      announcedWave = waveNum;
      onMessage?.(waveNum >= 17
        ? 'HEAVY GUNSHIP SQUADRON CLOSING ON NORTH BROAD!'
        : `MILITARY GUNSHIP DEPLOYED (WAVE ${waveNum}) — USE GAS OR FIRE BREATH TO DISRUPT`);
    }
    return g;
  }

  function triggerEmergencyDescent(g, gas = false, reason = 'gunship') {
    if (!g || g.crashing || g.crashed) return false;
    g.crashing = true;
    g.gasHit = Boolean(gas);
    g.model.muzzleFlash.visible = false;
    if (gas) {
      g.extraMaterials.push(...tintMaterials(g.root, GAS_TINT, 0.58));
    } else {
      g.extraMaterials.push(...tintMaterials(g.root, SCORCH_TINT, 0.42));
    }
    if (typeof beginCrash === 'function') {
      g.crash = beginCrash(g.root, g.vel.clone(), { gas, role: reason, variant: 3 });
    } else {
      g.crash = {
        fallback: true,
        vel: new THREE.Vector3(g.vel.x * 0.65, -7.5, (Math.random() - 0.5) * 4),
        spinRate: gas ? 3.8 : 2.6
      };
    }
    totalCrashes++;
    const p = g.root.position;
    onImpact?.(p.x, p.y, p.z, 64, 0.85);
    onSound?.('crash', { x: p.x });
    return true;
  }

  function finalizeCrash(g) {
    if (!g || g.crashed) return;
    g.crashed = true;
    g.crashTimer = 0;
    const p = g.root.position;
    onBlast?.(p.x, Math.max(0.8, p.y), p.z, 5.8);
    onImpact?.(p.x, Math.max(0.6, p.y), p.z, 90, 1.3);
    onIgnite?.(p.x, 0.3, p.z);
    if (Math.random() < 0.85) onIgnite?.(p.x + (g.id % 2 === 0 ? 3.2 : -3.2), 0.3, p.z);
    if (typeof landCrash === 'function' && g.crash && !g.crash.fallback) {
      landCrash(g.crash, g.root);
    }
    // Varied crash wreck tilt & secondary fuselage/rotor debris scatter
    const rollSign = g.id % 2 === 0 ? 1 : -1;
    g.root.rotation.z = rollSign * (0.24 + (g.id % 3) * 0.11);
    g.root.rotation.x = (g.id % 3 - 1) * 0.16;
    for (let d = 0; d < 5; d++) {
      const piece = new THREE.Mesh(SHARED_DEBRIS_GEO, SHARED_SCORCH_DEBRIS_MAT);
      piece.position.set(p.x, Math.max(1.2, p.y + 0.6), p.z);
      piece.scale.set(0.7 + (d % 3) * 0.35, 1, 0.8 + (d % 2) * 0.4);
      scene.add(piece);
      crashDebris.push({
        mesh: piece,
        vel: new THREE.Vector3((Math.random() - 0.5) * 18, 6 + Math.random() * 10, (Math.random() - 0.5) * 10),
        life: 2.8 + Math.random() * 1.2
      });
    }
    g.extraMaterials.push(...tintMaterials(g.root, SCORCH_TINT, 0.52));
    g.model.beacon.visible = false;
    g.model.bellyStrobe.visible = false;
    g.model.cockpitGlow.visible = false;
  }

  function removeGunshipAt(idx) {
    const g = gunships[idx];
    if (!g) return;
    g.root.removeFromParent();
    releaseVehicleResources(g.root);
    for (const m of g.extraMaterials) m?.dispose?.();
    gunships.splice(idx, 1);
  }

  function launchProjectile(g, targetPos, targetMeteor = null, speed = 44, salvoCount = 1) {
    const origin = g.root.position.clone().add(new THREE.Vector3(Math.cos(g.heading) * 2.1, -0.5, -Math.sin(g.heading) * 2.1));
    const aim = targetPos.clone().sub(origin);
    if (aim.lengthSq() < 1e-4) aim.set(g.dir, 0, 0);
    else aim.normalize();
    const isIntercept = Boolean(targetMeteor);
    for (let k = 0; k < salvoCount; k++) {
      const mGroup = new THREE.Group();
      const body = new THREE.Mesh(SHARED_PROJ_GEO, isIntercept ? SHARED_INTERCEPT_MAT : SHARED_ROCKET_MAT);
      mGroup.add(body);
      const tailFlame = new THREE.Mesh(SHARED_FLAME_GEO, SHARED_FLAME_MAT);
      tailFlame.position.set(0, -1.05, 0);
      tailFlame.rotation.x = Math.PI;
      mGroup.add(tailFlame);
      const offsetSpread = salvoCount > 1 ? (k === 0 ? -0.45 : 0.45) : 0;
      mGroup.position.copy(origin).add(new THREE.Vector3(0, offsetSpread * 0.6, offsetSpread));
      const shotAim = aim.clone();
      if (salvoCount > 1) {
        shotAim.y += offsetSpread * 0.08;
        shotAim.z += offsetSpread * 0.05;
        shotAim.normalize();
      }
      mGroup.quaternion.setFromUnitVectors(_up, shotAim);
      scene.add(mGroup);
      rockets.push({
        mesh: mGroup,
        flame: tailFlame,
        vel: shotAim.multiplyScalar(speed),
        targetMeteor,
        flaming: true,
        deflected: false,
        resolved: false,
        life: 4.5
      });
    }
    g.flashTimer = 0.22;
    g.model.muzzleFlash.visible = true;
    onSound?.('warning', { x: origin.x });
  }

  function update(dt, elapsed, meteors = [], playerShots = [], paused = false) {
    if (paused || dt <= 0) return;
    const wave = Number(getWave()) || 1;
    const cfg = GUNSHIP_WAVE_CONFIG[wave] || (wave >= 17 ? GUNSHIP_WAVE_CONFIG[17] : null);
    const activeWave = wave >= 15;

    if (activeWave && cfg) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        if (gunships.filter(g => !g.crashing && !g.crashed).length < cfg.maxCount) {
          spawnGunship(wave);
        }
        spawnTimer = 5.5;
      }
    }

    const dragonPos = dragon?.position;
    const obstacles = getObstacleBounds?.() ?? [];
    const crashRotors = g => [[g.model.rotor, 'y', 1], [g.model.tail, 'z', 0.8]];

    for (let i = gunships.length - 1; i >= 0; i--) {
      const g = gunships[i];
      const pos = g.root.position;

      if (g.crashed) {
        g.crashTimer += dt;
        if (g.crashTimer >= 8.5) removeGunshipAt(i);
        continue;
      }

      if (g.crashing) {
        if (g.model.rotorBlurDisc?.material?.uniforms?.uOpacity) {
          g.model.rotorBlurDisc.material.uniforms.uOpacity.value = 0.22;
        }
        let touched = false;
        if (typeof flyCrash === 'function' && g.crash && !g.crash.fallback) {
          touched = Boolean(flyCrash(g.crash, g.root, dt, crashRotors(g)));
        } else {
          g.crash.vel.y -= 13.5 * dt;
          pos.addScaledVector(g.crash.vel, dt);
          g.root.rotation.y += dt * g.crash.spinRate;
          g.root.rotation.z = THREE.MathUtils.lerp(g.root.rotation.z, -0.38, dt * 3);
          g.model.rotor.rotation.y += dt * 11;
          touched = pos.y <= 1.25;
        }
        if (touched || pos.y <= 1.2) {
          pos.y = Math.max(1.1, pos.y);
          finalizeCrash(g);
        }
        continue;
      }

      // Leaving gunship waves -> climb out cleanly
      if (!activeWave) {
        g.vel.x = THREE.MathUtils.lerp(g.vel.x, g.dir * 26, Math.min(1, dt * 2.5));
        g.vel.y = THREE.MathUtils.lerp(g.vel.y, 12, Math.min(1, dt * 2.5));
        pos.addScaledVector(g.vel, dt);
        if (Math.abs(pos.x) > 160 || pos.y > 95) removeGunshipAt(i);
        continue;
      }

      // Spin main & tail rotors and animate aviation lights
      g.model.rotor.rotation.y += dt * (g.disorientTime > 0 ? 12 : 24);
      g.model.tail.rotation.z += dt * 36;
      const blink = Math.floor(elapsed * 8.5 + g.id) % 2 === 0;
      g.model.beacon.visible = blink;
      g.model.bellyStrobe.visible = !blink;
      g.flashTimer = Math.max(0, g.flashTimer - dt);
      g.model.muzzleFlash.visible = g.flashTimer > 0;

      g.disorientTime = Math.max(0, g.disorientTime - dt);
      g.fireCooldown = Math.max(0, g.fireCooldown - dt);
      g.interceptCooldown = Math.max(0, g.interceptCooldown - dt);

      if (g.disorientTime > 0) {
        // Disrupted unstable wobble
        const s = Math.min(1, g.disorientTime / 1.5);
        g.vel.x += Math.sin(elapsed * 7 + g.id) * dt * 16 * s;
        g.vel.y = THREE.MathUtils.lerp(g.vel.y, Math.cos(elapsed * 9 + g.id) * 6 * s - 2.0, dt * 3);
        pos.addScaledVector(g.vel, dt);
        pos.y = Math.max(8, pos.y);
        g.heading += dt * 2.4 * s;
        g.root.rotation.y = g.heading;
        g.root.rotation.z = Math.sin(elapsed * 11) * 0.25 * s;
        g.root.rotation.x = Math.cos(elapsed * 13) * 0.30 * s;
      } else {
        // Distributed Broad Street sector patrol (no school clustering, bounded local engagement)
        const dragonInSector = dragonPos && dragonPos.x >= g.sectorMinX - 55 && dragonPos.x <= g.sectorMaxX + 55;
        const localTargetX = dragonInSector ? dragonPos.x : g.sectorAnchorX;
        const orbitX = (localTargetX * 0.45 + g.sectorAnchorX * 0.55) + Math.sin(elapsed * 0.58 + g.loiterSeed) * 42;
        const aimX = THREE.MathUtils.clamp(orbitX, g.sectorMinX, g.sectorMaxX);
        const aimY = THREE.MathUtils.clamp((dragonInSector ? Math.max(20, dragonPos.y + 4) : 28) + Math.cos(elapsed * 0.8 + g.loiterSeed) * 5.0, 19, 48);
        const aimZ = THREE.MathUtils.clamp(15 + Math.sin(elapsed * 0.7 + g.loiterSeed) * 4.5, 9, 23);

        g.vel.x = THREE.MathUtils.lerp(g.vel.x, THREE.MathUtils.clamp((aimX - pos.x) * 1.4, -g.speed, g.speed), Math.min(1, dt * 2.2));
        g.vel.y = THREE.MathUtils.lerp(g.vel.y, THREE.MathUtils.clamp((aimY - pos.y) * 1.5, -10, 10), Math.min(1, dt * 2.5));
        g.vel.z = THREE.MathUtils.lerp(g.vel.z, THREE.MathUtils.clamp((aimZ - pos.z) * 1.5, -8, 8), Math.min(1, dt * 2.5));
        pos.addScaledVector(g.vel, dt);

        // Building clearance & multi-gunship separation
        for (let bi = 0; bi < obstacles.length; bi++) {
          const bb = obstacles[bi];
          if (!bb?.min || !bb?.max) continue;
          if (pos.x > bb.min.x - 2 && pos.x < bb.max.x + 2 && pos.z > bb.min.z - 2 && pos.z < bb.max.z + 2 && pos.y < bb.max.y + 2) {
            pos.y = bb.max.y + 2.2;
            g.vel.y = Math.max(g.vel.y, 5);
          }
        }
        for (let j = i - 1; j >= 0; j--) {
          const other = gunships[j];
          if (!other || other.crashing || other.crashed) continue;
          _delta.subVectors(pos, other.root.position);
          const dist = _delta.length();
          if (dist > 0.01 && dist < 11) {
            _delta.normalize().multiplyScalar(dt * 14);
            pos.add(_delta);
          }
        }

        // Aim nose & chin turret toward active combat target
        if (dragonPos) {
          g.dir = dragonPos.x >= pos.x ? 1 : -1;
          const targetHeading = g.dir > 0 ? 0 : Math.PI;
          const diff = Math.atan2(Math.sin(targetHeading - g.heading), Math.cos(targetHeading - g.heading));
          g.heading += diff * Math.min(1, dt * 4.5);
        }
        g.root.rotation.y = g.heading;
        g.root.rotation.z = THREE.MathUtils.clamp(-g.vel.x * 0.014, -0.20, 0.20);
        g.root.rotation.x = THREE.MathUtils.clamp(g.vel.z * 0.018, -0.18, 0.18);

        // Meteor interception (skips powerups & boss) + hostile rocket salvo + active chin turret slew
        let didIntercept = false;
        let aimTargetPos = dragonPos ? dragonPos : null;
        if (g.interceptCooldown <= 0 && meteors?.length) {
          let best = null, bestDist = 52;
          for (let mi = 0; mi < meteors.length; mi++) {
            const m = meteors[mi];
            if (!m || m.grounded || m.background || m.visualOnly || m.isPowerup || m.boss || !m.mesh) continue;
            if (m.mesh.position.y < 10 || m.mesh.position.y > 78) continue;
            const d = m.mesh.position.distanceTo(pos);
            if (d < bestDist) { bestDist = d; best = m; }
          }
          if (best) {
            g.interceptCooldown = cfg ? cfg.interceptCooldown : 2.8;
            const lead = best.vel ? best.vel.clone().multiplyScalar(Math.min(0.45, bestDist / 50)) : new THREE.Vector3();
            aimTargetPos = best.mesh.position.clone().add(lead);
            launchProjectile(g, aimTargetPos, best, (cfg ? cfg.rocketSpeed : 46) * 1.15);
            didIntercept = true;
          }
        }
        if (!didIntercept && dragonPos && pos.distanceTo(dragonPos) < 92) {
          if (g.telegraphTimer > 0) {
            g.telegraphTimer -= dt;
            g.flashTimer = 0.08;
            g.model.muzzleFlash.visible = Math.floor(elapsed * 18) % 2 === 0;
            if (g.telegraphTimer <= 0) {
              g.fireCooldown = (cfg ? cfg.fireCooldown : 2.3) + 0.45;
              launchProjectile(g, dragonPos.clone(), null, cfg ? cfg.rocketSpeed : 44, 2);
            }
          } else if (g.fireCooldown <= 0) {
            g.telegraphTimer = 0.62;
            onSound?.('warning', { x: pos.x });
          }
        } else {
          g.telegraphTimer = 0;
        }
        if (g.model.turret && aimTargetPos) {
          const dx = Math.abs(aimTargetPos.x - pos.x) + Math.abs(aimTargetPos.z - pos.z) * 0.2;
          const dy = aimTargetPos.y - pos.y;
          g.model.turret.rotation.z = THREE.MathUtils.clamp(Math.atan2(dy, Math.max(4, dx)), -0.65, 0.45);
        }
      }

      // Meteor collision on gunship airframe triggers crash + meteor contact
      for (let mi = 0; mi < (meteors?.length ?? 0); mi++) {
        const m = meteors[mi];
        if (!m || m.grounded || m.background || m.visualOnly || m.isPowerup || !m.mesh) continue;
        if (m.mesh.position.distanceTo(pos) < Math.max(2.8, (m.size || 1.2) + 1.6)) {
          if (!onMeteorContact?.({ meteor: m, projectile: null, point: m.mesh.position, aircraft: g, source: 'gunship' })) {
            if (m.boss) m.hp = Math.max(1, (m.hp || 100) - 10);
            else { m.hp = 0; onMeteorIntercept?.(m, 'gunship'); }
          }
          triggerEmergencyDescent(g, false, 'meteor-collision');
          break;
        }
      }
    }

    // Update gunship air-to-air / air-to-dragon rockets
    for (let ri = rockets.length - 1; ri >= 0; ri--) {
      const r = rockets[ri];
      r.life -= dt;
      if (r.targetMeteor && !r.deflected && !r.targetMeteor.grounded && r.targetMeteor.mesh) {
        _dir.subVectors(r.targetMeteor.mesh.position, r.mesh.position);
        const speed = r.vel.length();
        if (_dir.lengthSq() > 1e-4) {
          r.vel.lerp(_dir.normalize().multiplyScalar(speed), Math.min(1, dt * 6));
        }
      }
      if (r.deflected) r.vel.y -= 10 * dt;
      if (r.flame) r.flame.scale.setScalar(0.85 + Math.sin(elapsed * 32 + ri) * 0.25);
      r.mesh.position.addScaledVector(r.vel, dt);
      if (r.vel.lengthSq() > 1e-4) {
        r.mesh.quaternion.setFromUnitVectors(_up, r.vel.clone().normalize());
      }

      let hit = false;
      if (!r.resolved && !r.deflected) {
        if (r.targetMeteor && meteors?.includes(r.targetMeteor) && !r.targetMeteor.grounded && r.targetMeteor.mesh) {
          if (r.mesh.position.distanceTo(r.targetMeteor.mesh.position) <= Math.max(2.6, (r.targetMeteor.size || 1.5) + 1.4)) {
            totalInterceptions++;
            const mp = r.mesh.position.clone();
            if (!onMeteorContact?.({ meteor: r.targetMeteor, projectile: r, point: mp, velocity: r.vel, isRocket: true, source: 'gunship' })) {
              if (r.targetMeteor.boss) r.targetMeteor.hp = Math.max(1, (r.targetMeteor.hp || 100) - 10);
              else { r.targetMeteor.hp = 0; onMeteorIntercept?.(r.targetMeteor, 'gunship'); }
            }
            onBlast?.(mp.x, mp.y, mp.z, 2.4);
            onImpact?.(mp.x, mp.y, mp.z, 36, 0.7);
            r.resolved = true;
            hit = true;
          }
        } else if (!r.targetMeteor && dragonPos && r.mesh.position.distanceTo(dragonPos) <= 2.3) {
          onBlast?.(r.mesh.position.x, r.mesh.position.y, r.mesh.position.z, 2.0);
          onDragonHit?.('GUNSHIP ROCKET');
          r.resolved = true;
          hit = true;
        }
      }

      if (hit || r.life <= 0 || Math.abs(r.mesh.position.x) > 650 || r.mesh.position.y < 0.2 || r.mesh.position.y > 160) {
        r.mesh.removeFromParent();
        rockets.splice(ri, 1);
      }
    }

    for (let di = crashDebris.length - 1; di >= 0; di--) {
      const d = crashDebris[di];
      d.life -= dt;
      d.vel.y -= 20 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += dt * 7;
      d.mesh.rotation.z += dt * 5;
      if (d.mesh.position.y < 0.3) { d.mesh.position.y = 0.3; d.vel.y *= -0.25; d.vel.x *= 0.6; }
      if (d.life <= 0) { d.mesh.removeFromParent(); crashDebris.splice(di, 1); }
    }
  }

  function applyGas(pos, radius = 5.6) {
    if (!pos) return 0;
    let hits = 0;
    const rSq = radius * radius;
    for (const g of gunships) {
      if (g.crashing || g.crashed) continue;
      if (g.root.position.distanceToSquared(pos) <= rSq) {
        if (triggerEmergencyDescent(g, true, 'gas')) {
          onMessage?.('GAS CLOUD INCAPACITATES GUNSHIP TURBINES!');
          hits++;
        }
      }
    }
    return hits;
  }

  function interceptRockets(pos, radius = 2.6) {
    if (!pos) return 0;
    let count = 0;
    const rSq = radius * radius;
    for (let ri = rockets.length - 1; ri >= 0; ri--) {
      const r = rockets[ri];
      if (r.resolved || r.deflected) continue;
      if (r.mesh.position.distanceToSquared(pos) <= rSq) {
        r.resolved = true;
        const p = r.mesh.position;
        onBlast?.(p.x, p.y, p.z, 1.8);
        onImpact?.(p.x, p.y, p.z, 26, 0.6);
        r.mesh.removeFromParent();
        rockets.splice(ri, 1);
        count++;
      }
    }
    return count;
  }

  function applyBreath(pos, radius = 3.2, isMega = false, isStream = false) {
    if (!pos) return 0;
    let hits = interceptRockets(pos, radius + (isMega ? 2.8 : isStream ? 1.4 : 0.6));
    const rSq = radius * radius;
    for (const g of gunships) {
      if (g.crashing || g.crashed) continue;
      if (g.root.position.distanceToSquared(pos) <= rSq) {
        const dmg = isMega ? 4 : (isStream ? 2 : 1);
        g.hp -= dmg;
        g.disorientTime = Math.max(g.disorientTime, isMega ? 3.2 : 1.6);
        totalDisrupted++;
        const gp = g.root.position;
        onImpact?.(gp.x, gp.y, gp.z, 28, 0.65);
        if (g.hp <= 0) {
          triggerEmergencyDescent(g, false, isMega ? 'mega-breath' : 'fire-breath');
          onMessage?.('DRAGON FIRE DOWNS MILITARY GUNSHIP!');
        }
        hits++;
      }
    }
    return hits;
  }

  function deflectWind(origin, direction, dt = 0.016, isGreenGale = false) {
    if (!origin || !direction) return 0;
    let rocketsDeflected = 0;
    const coneLen = isGreenGale ? 58 : 48;
    const spreadBase = isGreenGale ? 12 : 7;
    for (const r of rockets) {
      if (r.resolved) continue;
      _delta.subVectors(r.mesh.position, origin);
      const along = _delta.dot(direction);
      if (along <= 0 || along >= coneLen) continue;
      _dir.copy(_delta).addScaledVector(direction, -along);
      if (_dir.length() >= spreadBase + along * 0.34) continue;
      r.vel.addScaledVector(direction, dt * (isGreenGale ? 68 : 44));
      r.targetMeteor = null;
      if (!r.deflected) {
        r.deflected = true;
        r.life = Math.min(r.life, 1.3);
        rocketsDeflected++;
        onImpact?.(r.mesh.position.x, r.mesh.position.y, r.mesh.position.z, 16, 0.45);
      }
    }
    return rocketsDeflected;
  }

  function applyWind(origin, direction, dt = 0.016, isGreenGale = false) {
    if (!origin || !direction) return 0;
    let affected = 0;
    for (const g of gunships) {
      if (g.crashing || g.crashed) continue;
      _delta.subVectors(g.root.position, origin);
      const along = _delta.dot(direction);
      if (along <= 0 || along >= 52) continue;
      _dir.copy(_delta).addScaledVector(direction, -along);
      const across = _dir.length();
      if (across >= (isGreenGale ? 12 : 7) + along * 0.34) continue;
      g.vel.addScaledVector(direction, dt * (isGreenGale ? 56 : 28));
      g.vel.y += dt * 7;
      if (g.disorientTime <= 0) totalDisrupted++;
      g.disorientTime = Math.max(g.disorientTime, isGreenGale ? 4.5 : 3.0);
      affected++;
    }
    return affected;
  }

  function reset() {
    while (gunships.length) removeGunshipAt(gunships.length - 1);
    while (rockets.length) {
      rockets.pop().mesh.removeFromParent();
    }
    while (crashDebris.length) {
      crashDebris.pop().mesh.removeFromParent();
    }
    spawnTimer = 1.8;
    announcedWave = 0;
    totalInterceptions = 0;
    totalCrashes = 0;
    totalDisrupted = 0;
  }

  function stats() {
    return {
      wave: Number(getWave()) || 1,
      active: gunships.filter(g => !g.crashing && !g.crashed).length,
      crashing: gunships.filter(g => g.crashing && !g.crashed).length,
      crashed: gunships.filter(g => g.crashed).length,
      rockets: rockets.length,
      interceptions: totalInterceptions,
      totalCrashes,
      totalDisrupted,
      units: gunships.map(g => ({
        id: g.id,
        hp: g.hp,
        crashing: g.crashing,
        crashed: g.crashed,
        gasHit: g.gasHit,
        disorientTime: +g.disorientTime.toFixed(2),
        x: +g.root.position.x.toFixed(2),
        y: +g.root.position.y.toFixed(2),
        z: +g.root.position.z.toFixed(2)
      }))
    };
  }

  return {
    spawnGunship,
    triggerEmergencyDescent,
    update,
    applyGas,
    applyBreath,
    interceptRockets,
    deflectWind,
    applyWind,
    reset,
    clear: reset,
    getGunships: () => gunships,
    getRockets: () => rockets,
    stats
  };
}
