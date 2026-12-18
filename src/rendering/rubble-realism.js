import {createRubbleLedger, RUBBLE_MATERIALS, rubbleRandom, rubbleSeed} from '../simulation/rubble-material-ledger.js';

// Closed, hard-shaded fragments with chipped shoulders and uneven fracture planes.
function fragmentFaces(seed) {
  const rand = rubbleRandom(seed);
  const count = 6 + Math.floor(rand() * 4);
  const rings = [[], [], []];
  for (let i = 0; i < count; i++) {
    const a = (i + (rand() - .5) * .58) * Math.PI * 2 / count;
    const radius = .44 + rand() * .095;
    for (let j = 0; j < 3; j++) {
      const r = radius * (j === 1 ? 1 : .63 + rand() * .29);
      rings[j].push([Math.cos(a) * r, (j - 1) * .37 + (rand() - .5) * .25, Math.sin(a) * r]);
    }
  }
  const faces = [];
  for (let i = 0; i < count; i++) {
    const k = (i + 1) % count;
    faces.push([[.11, -.44, -.07], rings[0][i], rings[0][k]]);
    faces.push([[-.14, .48, .075], rings[2][k], rings[2][i]]);
    for (let j = 0; j < 2; j++) {
      faces.push([rings[j][i], rings[j + 1][k], rings[j][k]]);
      faces.push([rings[j][i], rings[j + 1][i], rings[j + 1][k]]);
    }
  }
  return faces;
}
const fragments = Array.from({length: 14}, (_, index) => fragmentFaces(index + 370));

export function createMovingFracture(THREE) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(fragments[5].flat(2), 3));
  geometry.computeVertexNormals();
  return geometry;
}

const LIMITS = [90, 210, 680];
const targetVolume = [.62, .085, .009];
const tierName = ['coarse', 'intermediate', 'fine'];

function makeBatch(THREE) {
  const vertices = [], colors = [];
  function triangle(a, b, c, color) {
    vertices.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
  }
  function geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  return {triangle, geometry};
}

function clast(THREE, batch, x, y, z, size, material, tier, random, direction) {
  const shape = fragments[Math.floor(random() * fragments.length)];
  const plank = material === 'wood' || material === 'steel';
  const flake = material === 'roof' || material === 'plaster' || (material === 'concrete' && random() < .55);
  const ratios = plank ? [2.5 + random() * 2.0, .18, .48] :
    flake ? [1.25 + random() * .62, .29 + random() * .15, 1.2] :
    [.83 + random() * .66, .54 + random() * .65, .72 + random() * .36];
  const stretch = size / Math.cbrt(ratios[0] * ratios[1] * ratios[2]);
  const sx = ratios[0] * stretch, sy = ratios[1] * stretch, sz = ratios[2] * stretch;
  const rotation = new THREE.Euler((random() - .5) * .75, direction + (random() - .5) * 3.1, (random() - .5) * (plank ? .58 : 1.1));
  const q = new THREE.Quaternion().setFromEuler(rotation);
  const v = new THREE.Vector3();
  const color = new THREE.Color();
  const palette = RUBBLE_MATERIALS[material];
  const tone = .84 + random() * .37;
  for (let i = 0; i < shape.length; i++) {
    const shade = i % 6 === 1 ? 1 : random() < .24 ? 2 : 0;
    color.setHex(palette[shade]).multiplyScalar(tone * (.83 + random() * .35));
    const [a, b, c] = shape[i].map(([vx, vy, vz]) => {
      v.set(vx * sx, vy * sy, vz * sz).applyQuaternion(q);
      return [v.x + x, v.y + y + sy * (tier === 0 ? .22 : .30), v.z + z];
    });
    batch.triangle(a, b, c, color);
  }
}

function samples(ledger, tier, groups) {
  const fraction = material => material === 'glass' ? [0, .2, .8][tier] :
    [ledger.profile.tiers[0], ledger.profile.tiers[1], 1 - ledger.profile.tiers[0] - ledger.profile.tiers[1]][tier];
  let total = 0;
  const fields = [];
  for (const cell of groups) {
    for (const [material, solid] of [...cell.materials.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const volume = solid * fraction(material);
      if (volume <= 0) continue;
      total += volume;
      fields.push({cell, material, end: total});
    }
  }
  const count = Math.min(LIMITS[tier], Math.ceil(total / targetVolume[tier]));
  const pieces = [];
  let index = 0;
  const ranks = new Map();
  for (let i = 0; i < count; i++) {
    while (fields[index].end < total * (i + .5) / count) index++;
    const field = fields[index];
    const key = field.cell.key + ':' + field.material;
    const rank = ranks.get(key) ?? 0;
    ranks.set(key, rank + 1);
    pieces.push({...field, size: Math.cbrt(Math.min(total / count, targetVolume[tier] * 4) * 1.1), rank});
  }
  return pieces;
}

function build(THREE, owner, ledger) {
  const batch = makeBatch(THREE), fine = makeBatch(THREE);
  const {profile, cellSize} = ledger;
  const cells = [...ledger.cells.values()].filter(cell => cell.volume > 0).sort((a, b) => a.key.localeCompare(b.key));
  const patches = new Map();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const cell of cells) {
    const cx = cell.x / cell.volume, cz = cell.z / cell.volume;
    const [ix, iz] = cell.key.split(':').map(Number);
    const rng = rubbleRandom(rubbleSeed(owner.id + '/' + cell.key));
    const rx = cellSize * (.85 + rng() * .48);
    const rz = cellSize * (.83 + rng() * .56);
    const rise = Math.pow(cell.volume / (profile.compact * cellSize ** 2), .80) * .66;
    patches.set(cell.key, {cx, cz, rx, rz, rise, a: rng() * 6});
    minX = Math.min(minX, ix - 2); maxX = Math.max(maxX, ix + 2);
    minZ = Math.min(minZ, iz - 2); maxZ = Math.max(maxZ, iz + 2);
  }
  function height(x, z) {
    const ix = Math.round(x / cellSize), iz = Math.round(z / cellSize);
    let y = 0;
    for (let u = ix - 2; u <= ix + 2; u++) for (let v = iz - 2; v <= iz + 2; v++) {
      const p = patches.get(u + ':' + v);
      if (!p) continue;
      const dx = (x - p.cx) / p.rx, dz = (z - p.cz) / p.rz;
      const r = Math.hypot(dx, dz);
      const edge = .95 + .12 * Math.sin(Math.atan2(dz, dx) * 5 + p.a);
      if (r < edge) y += p.rise * (1 - (r / edge) ** 1.45) ** 1.6;
    }
    return y;
  }
  const direction = (rubbleSeed(owner.id) % 100) * .061;
  const counts = {};
  for (let tier = 0; tier < 3; tier++) {
    const pieces = samples(ledger, tier, cells);
    for (const {cell, material, size, rank} of pieces) {
      const rng = rubbleRandom(rubbleSeed(owner.id + '/' + cell.key + '/' + material + '/' + tier + '/' + rank));
      const theta = rng() * Math.PI * 2, radius = Math.sqrt(rng()) * cellSize * (tier === 2 ? 1.04 : .86);
      const x = cell.x / cell.volume + Math.cos(theta) * radius;
      const z = cell.z / cell.volume + Math.sin(theta) * radius;
      const ground = height(x, z);
      const apparent = size * (.52 + rng() ** .65 * .95);
      clast(THREE, tier === 2 ? fine : batch, x, .04 + ground * (.83 + rng() * .18), z, apparent, material, tier, rng, direction + theta * .28);
    }
    counts[tierName[tier]] = pieces.length;
  }
  // A continuous low aggregate surface fills interstices and remains at far LOD.
  // Its lobes are shaped by deposited solids. The void ratio is a visual input.
  const step = cellSize / 4;
  const groundColor = new THREE.Color();
  const heights = new Map();
  for (let z = minZ * 4; z <= maxZ * 4; z++) for (let x = minX * 4; x <= maxX * 4; x++) {
    const px = x * step, pz = z * step, y = height(px, pz);
    const rand = rubbleRandom(rubbleSeed(owner.id + '/bed/' + x + ':' + z));
    heights.set(x + ':' + z, [px + (rand() - .5) * step * .46, .017 + y * (.88 + rand() * .23), pz + (rand() - .5) * step * .46]);
  }
  let bedTriangles = 0;
  for (let z = minZ * 4; z < maxZ * 4; z++) for (let x = minX * 4; x < maxX * 4; x++) {
    const rand = rubbleRandom(rubbleSeed(owner.id + '/color/' + x + ':' + z));
    const a = heights.get(x + ':' + z), b = heights.get((x + 1) + ':' + z);
    const c = heights.get(x + ':' + (z + 1)), d = heights.get((x + 1) + ':' + (z + 1));
    for (const triangle of [[a, c, b], [b, c, d]]) {
      if (triangle.every(p => p[1] < .042)) continue;
      groundColor.setHex(profile.colors[Math.floor(rand() * 3)]).multiplyScalar(.58 + rand() * .36);
      batch.triangle(...triangle, groundColor);
      bedTriangles++;
    }
  }
  return {main: batch.geometry(), fine: fine.geometry(), counts, bedTriangles};
}

export function createRubbleRealism(THREE, scene) {
  const root = new THREE.Group();
  root.name = 'DD06 settled component rubble';
  scene.add(root);
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .96});
  const owners = new Map(), dirty = new Set();
  let untilFlush = 0;

  function register(owner) {
    owners.set(owner, {ledger: createRubbleLedger(owner)});
  }
  function deposit(part, overflow) {
    const e = owners.get(part.building);
    if (!e?.ledger.deposit(part, overflow)) return false;
    dirty.add(part.building);
    return true;
  }
  function release(e) {
    if (!e.group) return;
    root.remove(e.group);
    e.main.geometry.dispose();
    e.detail.geometry.dispose();
    e.group = e.main = e.detail = null;
    e.metrics = null;
  }
  function update(dt) {
    untilFlush -= dt;
    if (!dirty.size || untilFlush > 0) return;
    untilFlush = .1;
    for (const owner of dirty) {
      const e = owners.get(owner);
      const next = build(THREE, owner, e.ledger);
      if (!e.group) {
        e.group = new THREE.Group();
        e.group.position.set(owner.x, 0, owner.z);
        e.group.name = 'settled-rubble:' + owner.id;
        e.main = new THREE.Mesh(next.main, material);
        e.detail = new THREE.Mesh(next.fine, material);
        const lod = new THREE.LOD();
        lod.addLevel(e.detail, 0);
        lod.addLevel(new THREE.Object3D(), Math.max(33, e.ledger.cellSize * 13), .10);
        e.group.add(e.main, lod);
        root.add(e.group);
      } else {
        e.main.geometry.dispose();
        e.detail.geometry.dispose();
        e.main.geometry = next.main;
        e.detail.geometry = next.fine;
      }
      e.metrics = {pieces: next.counts, bedTriangles: next.bedTriangles,
        triangles: (next.main.attributes.position.count + next.fine.attributes.position.count) / 3,
        meshes: 2};
    }
    dirty.clear();
  }
  function reset() {
    dirty.clear();
    untilFlush = 0;
    for (const e of owners.values()) { release(e); e.ledger.reset(); }
  }
  function dispose() {
    reset();
    owners.clear();
    root.removeFromParent();
    material.dispose();
  }
  return {root, register, deposit, update, reset, dispose,
    deposited: part => !!owners.get(part.building)?.ledger.has(part),
    has: owner => owners.has(owner),
    report(owner) {
      const e = owners.get(owner);
      return e ? {...e.ledger.report(), render: e.metrics ?? null} : null;
    }};
}
