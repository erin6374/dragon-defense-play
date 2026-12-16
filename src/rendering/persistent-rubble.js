// Owner-scoped persistent broken rubble heaps commensurate with modeled structural material.
// Bounded instanced representation (3 draw calls total, zero per-frame physics overhead).

function hashSeed(key) {
  let s = 2166136261;
  const str = String(key);
  for (let i = 0; i < str.length; i++) {
    s = Math.imul(s ^ str.charCodeAt(i), 16777619);
  }
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function estimateStructuralVolume(building) {
  const w = Math.max(2, Number(building?.w) || 10);
  const d = Math.max(2, Number(building?.d) || 10);
  const h = Math.max(3, Number(building?.h) || 10);
  const stories = Math.max(1, Math.round(h / 3.4));
  const wallVol = 2 * (w + d) * h * 0.36;
  const slabVol = stories * w * d * 0.21;
  return +(wallVol + slabVol).toFixed(2);
}

function buildOwnerPieces(ownerKey, building) {
  const w = Math.max(3, Number(building.w) || 10);
  const d = Math.max(3, Number(building.d) || 10);
  const h = Math.max(3, Number(building.h) || 10);
  const cx = Number(building.x) || 0;
  const cz = Number(building.z) || 0;
  const isSchool = Boolean(building.school);
  const structuralVol = estimateStructuralVolume(building);
  const random = hashSeed(ownerKey);

  // Target visual rubble volume scales with structural material (bulked ~1.25x for voids),
  // distributed across varied masonry slabs, angular rubble, and chunks.
  const targetPieces = isSchool
    ? 96
    : Math.max(28, Math.min(68, Math.round(18 + structuralVol * 0.08)));

  const palette = isSchool
    ? [0x8f4b3d, 0xb2afa5, 0x725c4b, 0x45494c, 0x62564e, 0x9b8e80]
    : [0x9a644c, 0x7d4c3b, 0xaba396, 0x6c655d, 0x4e4a47, 0xb9aa98];

  const pieces = [];
  const halfW = w * 0.5 + 0.9;
  const halfD = d * 0.5 + 0.9;
  const peakHeight = Math.min(h * 0.34, Math.max(1.8, 1.3 + h * 0.19));

  // Maintain a low-res local pile height grid so upper fragments stack into irregular heaps
  // instead of floating or forming a flat slab.
  const gxN = 6, gzN = 6;
  const pileGrid = new Float32Array(gxN * gzN);

  for (let i = 0; i < targetPieces; i++) {
    const tier = i < Math.ceil(targetPieces * 0.42) ? 0 : (i < Math.ceil(targetPieces * 0.78) ? 1 : 2);
    const rx = (random() - 0.5) * 2;
    const rz = (random() - 0.5) * 2;
    // Concentrate core mass toward center while allowing plausible sidewalk/lot spill
    const bias = tier === 0 ? 0.88 : tier === 1 ? 0.74 : 0.62;
    const lx = rx * halfW * bias;
    const lz = rz * halfD * bias;
    const radialNorm = Math.min(1, Math.hypot(lx / halfW, lz / halfD));

    const isSlab = i % 3 === 0 || tier === 0 && i % 2 === 0;
    const baseSpan = Math.min(3.4, Math.max(0.85, Math.min(w, d) * (tier === 0 ? 0.22 : 0.15)));
    const pw = baseSpan * (isSlab ? (0.85 + random() * 0.65) : (0.55 + random() * 0.65));
    const pd = baseSpan * (isSlab ? (0.65 + random() * 0.55) : (0.48 + random() * 0.55));
    const ph = isSlab
      ? Math.max(0.24, Math.min(0.75, 0.26 + random() * 0.44))
      : Math.max(0.32, Math.min(1.45, 0.38 + random() * 0.92 * (1 - radialNorm * 0.35)));

    const gx = Math.max(0, Math.min(gxN - 1, Math.floor(((lx / halfW) * 0.5 + 0.5) * gxN)));
    const gz = Math.max(0, Math.min(gzN - 1, Math.floor(((lz / halfD) * 0.5 + 0.5) * gzN)));
    const cellIdx = gz * gxN + gx;
    const moundCap = peakHeight * Math.max(0.18, 1 - radialNorm * radialNorm * 0.86);
    const currentFloor = Math.min(moundCap, pileGrid[cellIdx]);
    const py = currentFloor + ph * 0.42;
    pileGrid[cellIdx] = Math.min(moundCap + 0.45, currentFloor + ph * 0.68);

    const kind = isSlab ? 'slab' : (i % 2 === 0 ? 'chunk' : 'angular');
    pieces.push({
      x: cx + lx,
      y: py,
      z: cz + lz,
      w: pw,
      h: ph,
      d: pd,
      volume: +(pw * ph * pd).toFixed(3),
      pitch: (random() - 0.5) * (isSlab ? 0.48 : 0.85),
      yaw: random() * Math.PI * 2,
      roll: (random() - 0.5) * (isSlab ? 0.52 : 0.85),
      kind,
      color: palette[Math.floor(random() * palette.length)]
    });
  }
  return { pieces, structuralVol };
}

export function createPersistentRubbleSystem(THREE, scene, { capacity = 1800 } = {}) {
  const root = new THREE.Group();
  root.name = 'persistent-building-rubble-heaps';
  scene.add(root);

  const unit = g => {
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    const s = g.boundingBox.getSize(new THREE.Vector3());
    g.translate(-c.x, -c.y, -c.z);
    g.scale(1 / Math.max(0.001, s.x), 1 / Math.max(0.001, s.y), 1 / Math.max(0.001, s.z));
    return g;
  };

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.04 });
  const meshes = {
    slab: new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, capacity),
    chunk: new THREE.InstancedMesh(unit(new THREE.DodecahedronGeometry(0.5, 0)), mat, capacity),
    angular: new THREE.InstancedMesh(unit(new THREE.TetrahedronGeometry(0.5)), mat, capacity)
  };

  for (const [kind, mesh] of Object.entries(meshes)) {
    mesh.name = `persistent-rubble-${kind}`;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    root.add(mesh);
  }

  const owners = new Map();
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let visible = true;

  function sync() {
    const counts = { slab: 0, chunk: 0, angular: 0 };
    for (const key of [...owners.keys()].sort()) {
      const entry = owners.get(key);
      for (let i = 0; i < entry.visibleCount; i++) {
        const p = entry.pieces[i];
        const m = meshes[p.kind];
        if (!m || counts[p.kind] >= capacity) continue;
        const idx = counts[p.kind]++;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.pitch, p.yaw, p.roll);
        dummy.scale.set(p.w, p.h, p.d);
        dummy.updateMatrix();
        m.setMatrixAt(idx, dummy.matrix);
        m.setColorAt(idx, tint.setHex(p.color));
      }
    }
    for (const [kind, m] of Object.entries(meshes)) {
      m.count = counts[kind];
      m.visible = visible && m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  function updateBuilding(ownerKey, building, damage) {
    if (!ownerKey || !building) return false;
    const dmg = Math.max(0, Math.min(1, Number(damage) || 0));
    if (dmg < 0.35) {
      if (owners.delete(ownerKey)) {
        sync();
        return true;
      }
      return false;
    }
    let entry = owners.get(ownerKey);
    if (!entry) {
      const built = buildOwnerPieces(ownerKey, building);
      entry = {
        ownerKey,
        building,
        pieces: built.pieces,
        structuralVol: built.structuralVol,
        damage: 0,
        visibleCount: 0
      };
      owners.set(ownerKey, entry);
    }
    const frac = dmg >= 1 ? 1 : Math.max(0.18, (dmg - 0.35) / 0.65);
    const nextCount = dmg >= 1 ? entry.pieces.length : Math.max(4, Math.ceil(entry.pieces.length * frac));
    if (entry.visibleCount === nextCount && Math.abs(entry.damage - dmg) < 0.01) return false;
    entry.damage = dmg;
    entry.visibleCount = nextCount;
    sync();
    return true;
  }

  function syncBuildings(targetBuildings = [], school = null, schoolDamage = 0) {
    let changed = false;
    for (const b of targetBuildings) {
      if (!b || b.background || b.school) continue;
      const key = `bldg:${b.id ?? b.name ?? `${b.x}:${b.z}`}`;
      const dmg = Number(b.damage) || 0;
      if (dmg >= 0.35 || owners.has(key)) {
        if (updateBuilding(key, b, dmg)) changed = true;
      }
    }
    if (school) {
      const key = 'school:tech-freire';
      if (schoolDamage >= 1 || owners.has(key)) {
        if (updateBuilding(key, school, schoolDamage)) changed = true;
      }
    }
    return changed;
  }

  function clearOwner(ownerKey) {
    if (owners.delete(ownerKey)) {
      sync();
      return true;
    }
    return false;
  }

  function clear() {
    if (!owners.size) return;
    owners.clear();
    sync();
  }

  function setVisible(on) {
    visible = Boolean(on);
    for (const m of Object.values(meshes)) {
      m.visible = visible && m.count > 0;
    }
  }

  function describeOwner(ownerKey) {
    const entry = owners.get(ownerKey);
    if (!entry) return null;
    const active = entry.pieces.slice(0, entry.visibleCount);
    const representedVolume = +active.reduce((s, p) => s + p.volume, 0).toFixed(2);
    const maxHeight = +active.reduce((mx, p) => Math.max(mx, p.y + p.h * 0.5), 0).toFixed(2);
    return {
      ownerKey,
      damage: entry.damage,
      pieceCount: active.length,
      originalEstimatedStructuralVolume: entry.structuralVol,
      representedRubbleVolume: representedVolume,
      volumeRatio: +(representedVolume / Math.max(1, entry.structuralVol)).toFixed(3),
      maxHeight
    };
  }

  function stats() {
    let pieces = 0;
    let totalStructuralVolume = 0;
    let totalRepresentedVolume = 0;
    for (const entry of owners.values()) {
      pieces += entry.visibleCount;
      totalStructuralVolume += entry.structuralVol;
      for (let i = 0; i < entry.visibleCount; i++) totalRepresentedVolume += entry.pieces[i].volume;
    }
    return {
      owners: owners.size,
      pieces,
      capacityPerShape: capacity,
      drawCalls: Object.values(meshes).filter(m => m.visible).length,
      triangles: meshes.slab.count * 12 + meshes.chunk.count * 36 + meshes.angular.count * 4,
      totalStructuralVolume: +totalStructuralVolume.toFixed(2),
      totalRepresentedVolume: +totalRepresentedVolume.toFixed(2),
      visible
    };
  }

  return {
    root,
    updateBuilding,
    syncBuildings,
    clearOwner,
    clear,
    setVisible,
    describeOwner,
    stats
  };
}
