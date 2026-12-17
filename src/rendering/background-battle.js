import * as THREE from 'three';

// Evaluation08 Batch E: Scalable non-authoritative background battle spectacle.
// Uses capped InstancedMesh pools (distant fighters, gunships, tanks, meteors, tracer/SAM beams,
// fireball blossoms, falling crash trails, smoke plumes, and debris chunks).
// Strictly visual — zero interaction with foreground health, school damage, or collision authority.

export function createBackgroundBattle(scene, { getWave = () => 1, quality = () => 'balanced', minWave = 11 } = {}) {
  const root = new THREE.Group();
  root.name = 'background-battle-theater';
  root.visible = false;
  scene.add(root);

  const MAX_FIGHTERS = 10;
  const MAX_GUNSHIPS = 6;
  const MAX_TANKS = 8;
  const MAX_METEORS = 14;
  const MAX_TRACERS = 44;
  const MAX_FIREBALLS = 18;
  const MAX_SMOKE = 80;
  const MAX_DEBRIS = 42;
  const MAX_FIRES = 12;

  // Build compound silhouette BufferGeometries (still 1 InstancedMesh draw call per type, zero box-brick placeholders)
  function mergePartBoxes(parts) {
    const geos = [];
    for (const [x, y, z, w, h, d, ry = 0, rz = 0] of parts) {
      const b = new THREE.BoxGeometry(w, h, d);
      if (ry) b.rotateY(ry);
      if (rz) b.rotateZ(rz);
      b.translate(x, y, z);
      const nonIdx = b.index ? b.toNonIndexed() : b;
      if (nonIdx !== b) b.dispose();
      geos.push(nonIdx);
    }
    let total = 0;
    for (const g of geos) total += g.attributes.position.count;
    const pos = new Float32Array(total * 3), norm = new Float32Array(total * 3);
    let off = 0;
    for (const g of geos) {
      const p = g.attributes.position, n = g.attributes.normal;
      pos.set(p.array, off);
      if (n) norm.set(n.array, off);
      off += p.count * 3;
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.computeBoundingSphere();
    return merged;
  }
  const fighterGeo = mergePartBoxes([
    [0.2, 0, 0, 5.8, 0.55, 1.15],           // Fuselage + nose
    [-0.4, -0.05, -2.0, 2.8, 0.12, 3.0, -0.32, 0], // Port delta wing
    [-0.4, -0.05, 2.0, 2.8, 0.12, 3.0, 0.32, 0],   // Starboard delta wing
    [-2.3, 0.72, 0, 1.4, 1.25, 0.22, 0, -0.25]     // Vertical tailfin
  ]);
  const fighterMat = new THREE.MeshStandardMaterial({ color: 0x4b5b6b, roughness: 0.42, metalness: 0.55 });
  const gunshipGeo = mergePartBoxes([
    [-0.3, 0.08, 0, 4.8, 1.05, 1.15],       // Attack fuselage
    [-4.0, 0.32, 0, 4.2, 0.42, 0.45],       // Tailboom
    [-6.0, 1.05, 0, 0.85, 1.45, 0.16, 0, -0.25], // Tailfin
    [-0.1, 0.05, 0, 0.95, 0.16, 4.2],       // Weapon stub wings
    [0, 1.55, 0, 8.6, 0.08, 0.34],          // Main rotor span bar
    [0, 1.55, 0, 0.34, 0.08, 8.6]           // Cross rotor blade
  ]);
  const gunshipMat = new THREE.MeshStandardMaterial({ color: 0x3b443b, roughness: 0.52, metalness: 0.42 });
  const tankGeo = mergePartBoxes([
    [0, 0.48, 0, 6.2, 0.96, 2.8],           // Armored hull
    [-0.1, 1.28, 0, 3.0, 0.72, 2.1],        // Turret
    [2.6, 1.32, 0, 3.8, 0.24, 0.24]         // Elevated main gun / rocket rail
  ]);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x45513b, roughness: 0.82, metalness: 0.20 });
  const meteorGeo = new THREE.DodecahedronGeometry(1, 1);
  const meteorMat = new THREE.MeshBasicMaterial({ color: 0xff7030 });
  const tracerGeo = new THREE.CylinderGeometry(0.14, 0.22, 1, 5);
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd06e, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
  const fireballGeo = new THREE.SphereGeometry(1, 8, 6);
  const fireballMat = new THREE.MeshBasicMaterial({ color: 0xff8530, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const smokeGeo = new THREE.SphereGeometry(1, 6, 5);
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x2a2626, transparent: true, opacity: 0.45, depthWrite: false });
  const debrisGeo = new THREE.BoxGeometry(0.85, 0.45, 0.65);
  const debrisMat = new THREE.MeshStandardMaterial({ color: 0x241f1c, roughness: 0.9, metalness: 0.25 });
  const fireGeo = new THREE.ConeGeometry(1.6, 4.2, 6);
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xff5a18, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });

  function makeInstanced(geo, mat, cap, name) {
    const im = new THREE.InstancedMesh(geo, mat, cap);
    im.name = name;
    im.count = 0;
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(im);
    return im;
  }

  const fighterMesh = makeInstanced(fighterGeo, fighterMat, MAX_FIGHTERS, 'bg-battle-fighters');
  const gunshipMesh = makeInstanced(gunshipGeo, gunshipMat, MAX_GUNSHIPS, 'bg-battle-gunships');
  const tankMesh = makeInstanced(tankGeo, tankMat, MAX_TANKS, 'bg-battle-tanks');
  const meteorMesh = makeInstanced(meteorGeo, meteorMat, MAX_METEORS, 'bg-battle-meteors');
  const tracerMesh = makeInstanced(tracerGeo, tracerMat, MAX_TRACERS, 'bg-battle-tracers');
  const fireballMesh = makeInstanced(fireballGeo, fireballMat, MAX_FIREBALLS, 'bg-battle-fireballs');
  const smokeMesh = makeInstanced(smokeGeo, smokeMat, MAX_SMOKE, 'bg-battle-smoke');
  const debrisMesh = makeInstanced(debrisGeo, debrisMat, MAX_DEBRIS, 'bg-battle-debris');
  const fireMesh = makeInstanced(fireGeo, fireMat, MAX_FIRES, 'bg-battle-fires');

  const fighters = [];
  const gunships = [];
  const tanks = [];
  const bgMeteors = [];
  const tracers = [];
  const fireballs = [];
  const smokePuffs = [];
  const debrisChunks = [];
  const streetFires = [];
  let meteorClock = 0.6;
  let totalShootdowns = 0;
  let totalVehicleDestructions = 0;
  let totalInterceptions = 0;

  const _dummy = new THREE.Object3D();
  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();

  function scaleFactor() {
    const q = quality?.() || 'balanced';
    return q === 'mobile' ? 0.55 : (q === 'cinematic' ? 1.0 : 0.8);
  }

  function spawnFireball(x, y, z, maxScale = 6.5, life = 0.9) {
    if (fireballs.length >= MAX_FIREBALLS) fireballs.shift();
    fireballs.push({ x, y, z, scale: 0.8, maxScale, life, ttl: life });
  }

  function spawnSmoke(x, y, z, scale = 2.0, life = 2.6) {
    if (smokePuffs.length >= MAX_SMOKE) smokePuffs.shift();
    smokePuffs.push({ x, y, z, vy: 2.2 + Math.random() * 2.4, scale, life, ttl: life });
  }

  function spawnDebrisBurst(x, y, z, count = 5) {
    for (let i = 0; i < count; i++) {
      if (debrisChunks.length >= MAX_DEBRIS) debrisChunks.shift();
      debrisChunks.push({
        x, y, z,
        vx: (Math.random() - 0.5) * 26,
        vy: 8 + Math.random() * 14,
        vz: (Math.random() - 0.5) * 14,
        rx: Math.random() * 3, rz: Math.random() * 3,
        life: 2.4 + Math.random() * 0.8
      });
    }
  }

  function spawnGroundFire(x, z) {
    if (streetFires.length >= MAX_FIRES) streetFires.shift();
    streetFires.push({ x, y: 1.6, z, phase: Math.random() * 6, life: 9.0 + Math.random() * 4.0 });
  }

  function seedUnits(waveNum) {
    const k = scaleFactor();
    const isFinale = waveNum >= (minWave >= 13 ? 17 : 15);
    const wantFighters = isFinale ? Math.round(MAX_FIGHTERS * k) : (waveNum >= minWave + 2 ? 4 : 0);
    const wantGunships = waveNum >= minWave + 2 ? Math.round(MAX_GUNSHIPS * k) : (waveNum >= minWave + 1 ? 2 : 0);
    const wantTanks = waveNum >= minWave ? Math.round(MAX_TANKS * k) : 0;

    while (fighters.length < wantFighters) {
      const idx = fighters.length;
      const side = idx % 2 === 0 ? 1 : -1;
      fighters.push({
        x: (Math.random() - 0.5) * 960,
        y: 78 + (idx % 4) * 14,
        z: -135 - (idx % 4) * 65,
        vx: side * (48 + (idx % 3) * 10),
        vz: (Math.random() - 0.5) * 8,
        side,
        crashing: false,
        vy: 0,
        fireCd: Math.random() * 1.4,
        smokeCd: 0
      });
    }
    while (gunships.length < wantGunships) {
      const idx = gunships.length;
      const side = idx % 2 === 0 ? -1 : 1;
      gunships.push({
        x: -440 + idx * (880 / Math.max(1, wantGunships - 1)) + (Math.random() - 0.5) * 40,
        y: 42 + (idx % 3) * 9,
        z: -115 - (idx % 3) * 52,
        vx: side * (18 + (idx % 3) * 4),
        side,
        crashing: false,
        vy: 0,
        fireCd: Math.random() * 1.6,
        smokeCd: 0
      });
    }
    while (tanks.length < wantTanks) {
      const idx = tanks.length;
      tanks.push({
        x: -460 + idx * (920 / Math.max(1, wantTanks - 1)) + (Math.random() - 0.5) * 28,
        y: 0.75,
        z: -102 - (idx % 4) * 34,
        vx: (idx % 2 === 0 ? 1 : -1) * 5.2,
        fireCd: 0.6 + Math.random() * 1.8,
        respawn: 0
      });
    }
  }

  function update(dt, elapsed = 0) {
    const wave = Number(getWave()) || 1;
    if (wave < minWave) {
      if (root.visible) reset();
      return;
    }
    root.visible = true;
    seedUnits(wave);

    // Spawn falling background meteors across full visible city skyline pan
    meteorClock -= dt;
    const capMeteors = Math.max(4, Math.round(MAX_METEORS * scaleFactor()));
    if (meteorClock <= 0 && bgMeteors.length < capMeteors) {
      meteorClock = wave >= 15 ? 0.34 : 0.62;
      const mx = (Math.random() - 0.5) * 1080;
      const mz = -105 - Math.random() * 270;
      bgMeteors.push({
        x: mx,
        y: 165 + Math.random() * 55,
        z: mz,
        vx: (Math.random() - 0.5) * 20,
        vy: -(32 + Math.random() * 18),
        vz: (Math.random() - 0.5) * 10,
        size: 1.8 + Math.random() * 2.4,
        smokeCd: 0
      });
    }

    // Update distant tanks across city corridor -> fire upward SAM/tracer arcs
    for (let i = 0; i < tanks.length; i++) {
      const t = tanks[i];
      if (t.respawn > 0) {
        t.respawn -= dt;
        continue;
      }
      t.x += t.vx * dt;
      if (t.x > 520) { t.x = 520; t.vx = -Math.abs(t.vx); }
      if (t.x < -520) { t.x = -520; t.vx = Math.abs(t.vx); }
      t.fireCd -= dt;
      if (t.fireCd <= 0 && tracers.length < MAX_TRACERS) {
        t.fireCd = 1.6 + Math.random() * 2.2;
        const targetM = bgMeteors.find(m => Math.abs(m.x - t.x) < 160 && m.y > 22);
        const tx = targetM ? targetM.x : t.x + (Math.random() - 0.5) * 110;
        const ty = targetM ? targetM.y : 110 + Math.random() * 45;
        const tz = targetM ? targetM.z : t.z - 25;
        _dir.set(tx - t.x, ty - t.y, tz - t.z).normalize().multiplyScalar(85);
        tracers.push({ x: t.x, y: t.y + 1.5, z: t.z, vx: _dir.x, vy: _dir.y, vz: _dir.z, len: 5.2, life: 1.4, fromAir: false });
      }
    }

    // Update distant gunships across city skyline
    for (let i = 0; i < gunships.length; i++) {
      const g = gunships[i];
      if (g.crashing) {
        g.vy -= 22 * dt;
        g.x += g.vx * 0.7 * dt;
        g.y += g.vy * dt;
        g.smokeCd -= dt;
        if (g.smokeCd <= 0) { g.smokeCd = 0.08; spawnSmoke(g.x, g.y, g.z, 2.2, 2.5); }
        if (g.y <= 1.2) {
          spawnFireball(g.x, 2.2, g.z, 7.5, 1.1);
          spawnDebrisBurst(g.x, 2.2, g.z, 6);
          spawnGroundFire(g.x, g.z);
          g.crashing = false;
          g.vy = 0;
          g.x = (i % 2 === 0 ? -1 : 1) * 480;
          g.y = 44 + (i % 3) * 9;
        }
        continue;
      }
      g.x += g.vx * dt;
      g.y += Math.sin(elapsed * 1.4 + i) * dt * 2.2;
      if (g.x > 540) { g.x = 540; g.vx = -Math.abs(g.vx); }
      if (g.x < -540) { g.x = -540; g.vx = Math.abs(g.vx); }
      g.fireCd -= dt;
      if (g.fireCd <= 0 && tracers.length < MAX_TRACERS) {
        g.fireCd = 1.4 + Math.random() * 1.8;
        const targetM = bgMeteors.find(m => Math.abs(m.x - g.x) < 220) || bgMeteors[0];
        if (targetM) {
          _dir.set(targetM.x - g.x, targetM.y - g.y, targetM.z - g.z).normalize().multiplyScalar(95);
          tracers.push({ x: g.x, y: g.y, z: g.z, vx: _dir.x, vy: _dir.y, vz: _dir.z, len: 4.5, life: 1.2, fromAir: true });
        }
      }
    }

    // Update distant fighter squadron spanning skyline pan
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (f.crashing) {
        f.vy -= 26 * dt;
        f.x += f.vx * 0.65 * dt;
        f.y += f.vy * dt;
        f.smokeCd -= dt;
        if (f.smokeCd <= 0) { f.smokeCd = 0.06; spawnSmoke(f.x, gOrZero(f.y), f.z, 2.6, 2.8); }
        if (f.y <= 1.5) {
          spawnFireball(f.x, 2.5, f.z, 9.0, 1.2);
          spawnDebrisBurst(f.x, 2.5, f.z, 7);
          spawnGroundFire(f.x, f.z);
          f.crashing = false;
          f.vy = 0;
          f.x = -f.side * 560;
          f.y = 84 + (i % 4) * 12;
        }
        continue;
      }
      f.x += f.vx * dt;
      f.z += Math.sin(elapsed * 0.7 + i) * 6 * dt;
      if (f.x > 580) f.x = -580;
      if (f.x < -580) f.x = 580;
      f.fireCd -= dt;
      if (f.fireCd <= 0 && tracers.length < MAX_TRACERS) {
        f.fireCd = 1.2 + Math.random() * 1.6;
        const targetM = bgMeteors.find(m => Math.abs(m.x - f.x) < 240);
        if (targetM) {
          _dir.set(targetM.x - f.x, targetM.y - f.y, targetM.z - f.z).normalize().multiplyScalar(115);
          tracers.push({ x: f.x, y: f.y, z: f.z, vx: _dir.x, vy: _dir.y, vz: _dir.z, len: 5.5, life: 1.1, fromAir: true });
        }
      }
    }

    // Update tracers & intercept background meteors
    for (let i = tracers.length - 1; i >= 0; i--) {
      const tr = tracers[i];
      tr.life -= dt;
      tr.x += tr.vx * dt; tr.y += tr.vy * dt; tr.z += tr.vz * dt;
      for (let mi = bgMeteors.length - 1; mi >= 0; mi--) {
        const m = bgMeteors[mi];
        if ((m.x - tr.x) ** 2 + (m.y - tr.y) ** 2 + (m.z - tr.z) ** 2 < (m.size + 4.5) ** 2) {
          spawnFireball(m.x, m.y, m.z, 5.2 + m.size, 0.85);
          spawnSmoke(m.x, m.y, m.z, 3.0, 2.2);
          bgMeteors.splice(mi, 1);
          tr.life = 0;
          totalInterceptions++;
          break;
        }
      }
      if (tr.life <= 0) tracers.splice(i, 1);
    }

    // Update background meteors & occasional dramatic shootdowns / vehicle impacts
    for (let i = bgMeteors.length - 1; i >= 0; i--) {
      const m = bgMeteors[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
      m.smokeCd -= dt;
      if (m.smokeCd <= 0) { m.smokeCd = 0.14; spawnSmoke(m.x, m.y, m.z, m.size * 0.75, 1.4); }

      // Occasional meteor strikes distant fighter or gunship mid-air!
      let consumed = false;
      for (const f of fighters) {
        if (!f.crashing && Math.abs(f.x - m.x) < 12 && Math.abs(f.y - m.y) < 12 && Math.abs(f.z - m.z) < 28) {
          f.crashing = true; f.vy = -8; totalShootdowns++;
          spawnFireball(f.x, f.y, f.z, 6.2, 0.9);
          spawnDebrisBurst(f.x, f.y, f.z, 4);
          bgMeteors.splice(i, 1);
          consumed = true;
          break;
        }
      }
      if (consumed) continue;
      for (const g of gunships) {
        if (!g.crashing && Math.abs(g.x - m.x) < 11 && Math.abs(g.y - m.y) < 10 && Math.abs(g.z - m.z) < 24) {
          g.crashing = true; g.vy = -6; totalShootdowns++;
          spawnFireball(g.x, g.y, g.z, 5.5, 0.85);
          bgMeteors.splice(i, 1);
          consumed = true;
          break;
        }
      }
      if (consumed) continue;

      if (m.y <= 1.2) {
        spawnFireball(m.x, 2.0, m.z, 6.0 + m.size * 1.4, 1.0);
        spawnDebrisBurst(m.x, 1.8, m.z, 5);
        spawnGroundFire(m.x, m.z);
        for (const t of tanks) {
          if (t.respawn <= 0 && Math.hypot(t.x - m.x, t.z - m.z) < 18) {
            t.respawn = 9.0;
            totalVehicleDestructions++;
            spawnFireball(t.x, 2.5, t.z, 7.2, 1.1);
          }
        }
        bgMeteors.splice(i, 1);
      }
    }

    // Update transient effects (fireballs, smoke, debris, ground fires)
    for (let i = fireballs.length - 1; i >= 0; i--) {
      const fb = fireballs[i];
      fb.life -= dt;
      const p = 1 - Math.max(0, fb.life / fb.ttl);
      fb.scale = 0.9 + Math.sin(Math.min(1, p) * Math.PI) * fb.maxScale;
      if (fb.life <= 0) fireballs.splice(i, 1);
    }
    for (let i = smokePuffs.length - 1; i >= 0; i--) {
      const sp = smokePuffs[i];
      sp.life -= dt; sp.y += sp.vy * dt; sp.scale += dt * 1.6;
      if (sp.life <= 0) smokePuffs.splice(i, 1);
    }
    for (let i = debrisChunks.length - 1; i >= 0; i--) {
      const d = debrisChunks[i];
      d.life -= dt; d.vy -= 24 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      d.rx += dt * 7; d.rz += dt * 6;
      if (d.y < 0.2) { d.y = 0.2; d.vy *= -0.3; d.vx *= 0.65; }
      if (d.life <= 0) debrisChunks.splice(i, 1);
    }
    for (let i = streetFires.length - 1; i >= 0; i--) {
      const sf = streetFires[i];
      sf.life -= dt;
      if (Math.random() < dt * 2.5) spawnSmoke(sf.x, 3.2, sf.z, 1.8, 2.2);
      if (sf.life <= 0) streetFires.splice(i, 1);
    }

    function uploadInstanced(mesh, count) {
      mesh.count = count;
      if (count > 0) {
        mesh.instanceMatrix.clearUpdateRanges?.();
        mesh.instanceMatrix.addUpdateRange?.(0, count * 16);
        mesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Sync InstancedMeshes with bounded range uploads
    fighters.forEach((f, idx) => {
      _dummy.position.set(f.x, f.y, f.z);
      _dummy.rotation.set(f.crashing ? elapsed * 6 : 0, f.vx >= 0 ? 0 : Math.PI, f.crashing ? 0.5 : 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      fighterMesh.setMatrixAt(idx, _dummy.matrix);
    });
    uploadInstanced(fighterMesh, fighters.length);

    gunships.forEach((g, idx) => {
      _dummy.position.set(g.x, g.y, g.z);
      _dummy.rotation.set(g.crashing ? elapsed * 5 : 0, g.vx >= 0 ? 0 : Math.PI, g.crashing ? 0.45 : -0.06);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      gunshipMesh.setMatrixAt(idx, _dummy.matrix);
    });
    uploadInstanced(gunshipMesh, gunships.length);

    let liveTanks = 0;
    for (const t of tanks) {
      if (t.respawn > 0) continue;
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(0, t.vx >= 0 ? 0 : Math.PI, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      tankMesh.setMatrixAt(liveTanks++, _dummy.matrix);
    }
    uploadInstanced(tankMesh, liveTanks);

    bgMeteors.forEach((m, idx) => {
      _dummy.position.set(m.x, m.y, m.z);
      _dummy.rotation.set(elapsed * 2 + idx, elapsed * 1.5, 0);
      _dummy.scale.setScalar(m.size);
      _dummy.updateMatrix();
      meteorMesh.setMatrixAt(idx, _dummy.matrix);
    });
    uploadInstanced(meteorMesh, bgMeteors.length);

    tracers.forEach((tr, idx) => {
      _dummy.position.set(tr.x, tr.y, tr.z);
      _dir.set(tr.vx, tr.vy, tr.vz).normalize();
      _dummy.quaternion.setFromUnitVectors(_up, _dir);
      _dummy.scale.set(1, tr.len, 1);
      _dummy.updateMatrix();
      tracerMesh.setMatrixAt(idx, _dummy.matrix);
    });
    uploadInstanced(tracerMesh, tracers.length);

    fireballs.forEach((fb, idx) => {
      _dummy.position.set(fb.x, fb.y, fb.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(fb.scale);
      _dummy.updateMatrix();
      fireballMesh.setMatrixAt(idx, _dummy.matrix);
    });
    uploadInstanced(fireballMesh, fireballs.length);

    smokePuffs.forEach((sp, idx) => {
      _dummy.position.set(sp.x, sp.y, sp.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(sp.scale);
      _dummy.updateMatrix();
      smokeMesh.setMatrixAt(idx, _dummy.matrix);
    });
    uploadInstanced(smokeMesh, smokePuffs.length);

    debrisChunks.forEach((d, idx) => {
      _dummy.position.set(d.x, d.y, d.z);
      _dummy.rotation.set(d.rx, 0, d.rz);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      debrisMesh.setMatrixAt(idx, _dummy.matrix);
    });
    uploadInstanced(debrisMesh, debrisChunks.length);

    streetFires.forEach((sf, idx) => {
      _dummy.position.set(sf.x, sf.y, sf.z);
      _dummy.rotation.set(0, sf.phase, 0);
      _dummy.scale.setScalar(0.85 + 0.25 * Math.sin(elapsed * 9 + sf.phase));
      _dummy.updateMatrix();
      fireMesh.setMatrixAt(idx, _dummy.matrix);
    });
    uploadInstanced(fireMesh, streetFires.length);
  }

  function gOrZero(v) { return Number.isFinite(v) ? v : 0; }

  function triggerShootdown() {
    const f = fighters.find(x => !x.crashing && (x.respawn ?? 0) <= 0);
    if (f) {
      f.crashing = true;
      f.vy = -9;
      totalShootdowns++;
      spawnFireball(f.x, f.y, f.z, 7.0, 1.0);
      return true;
    }
    return false;
  }

  function reset() {
    fighters.length = 0; gunships.length = 0; tanks.length = 0;
    bgMeteors.length = 0; tracers.length = 0; fireballs.length = 0;
    smokePuffs.length = 0; debrisChunks.length = 0; streetFires.length = 0;
    fighterMesh.count = gunshipMesh.count = tankMesh.count = meteorMesh.count = 0;
    tracerMesh.count = fireballMesh.count = smokeMesh.count = debrisMesh.count = fireMesh.count = 0;
    meteorClock = 0.6;
    totalShootdowns = 0; totalVehicleDestructions = 0; totalInterceptions = 0;
    root.visible = false;
  }

  function dispose() {
    reset();
    root.removeFromParent();
    for (const g of [fighterGeo, gunshipGeo, tankGeo, meteorGeo, tracerGeo, fireballGeo, smokeGeo, debrisGeo, fireGeo]) g.dispose();
    for (const m of [fighterMat, gunshipMat, tankMat, meteorMat, tracerMat, fireballMat, smokeMat, debrisMat, fireMat]) m.dispose();
  }

  return {
    root,
    update,
    reset,
    dispose,
    triggerShootdown,
    stats: () => ({
      active: root.visible,
      nonAuthoritative: true,
      fighters: fighters.length,
      gunships: gunships.length,
      tanks: tanks.filter(t => t.respawn <= 0).length,
      meteors: bgMeteors.length,
      fireballs: fireballs.length,
      smoke: smokePuffs.length,
      debris: debrisChunks.length,
      fires: streetFires.length,
      totalShootdowns,
      totalVehicleDestructions,
      totalInterceptions,
      drawCalls: root.visible ? 9 : 0
    })
  };
}
