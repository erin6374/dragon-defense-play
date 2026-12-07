import { mergeColoredGeometries } from './expanded-architecture-shell.js';
import { closedRing, EXPANDED_OFFSET, rectangle } from '../simulation/expanded-architecture-intake.js';
import { populateBuildingTemplates } from '../../broad-street/philadelphia-rowhouse-system.mjs';
import { buildNeighborhoodLandmarksV2, isLandmarkCandidateV2 } from '../../broad-street/neighborhood-landmarks-v2.mjs';

export const SECTOR_COLS = Object.freeze([
  { id: 'X0-lehigh', minX: -1260, maxX: -840 },
  { id: 'X1-north', minX: -840, maxX: -480 },
  { id: 'X2-dauphin', minX: -480, maxX: -120 },
  { id: 'X3-broad-core', minX: -120, maxX: 220 },
  { id: 'X4-south-temple', minX: 220, maxX: 600 },
  { id: 'X5-girard', minX: 600, maxX: 980 }
]);

export const SECTOR_ROWS = Object.freeze([
  { id: 'Z0-east10', minZ: -800, maxZ: -440 },
  { id: 'Z1-east', minZ: -440, maxZ: -120 },
  { id: 'Z2-corridor', minZ: -120, maxZ: 120 },
  { id: 'Z3-west', minZ: 120, maxZ: 440 },
  { id: 'Z4-west18', minZ: 440, maxZ: 800 }
]);

export function sectorFor(cx, cz, nearWest = false) {
  const col = SECTOR_COLS.find(c => cx >= c.minX && cx < c.maxX) || SECTOR_COLS[SECTOR_COLS.length - 1];
  const row = SECTOR_ROWS.find(r => cz >= r.minZ && cz < r.maxZ) || SECTOR_ROWS[SECTOR_ROWS.length - 1];
  return `${col.id}__${row.id}:${nearWest ? 1 : 0}`;
}

export function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}

export function ringSignedArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    a += x0 * z1 - x1 * z0;
  }
  return a * 0.5;
}

function distPtSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  if (l2 < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function buildNeighborGrid(buildings) {
  const grid = new Map();
  for (const b of buildings) {
    const gx = Math.floor(b.cx / 40), gz = Math.floor(b.cz / 40);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const k = `${gx + dx},${gz + dz}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(b);
      }
    }
  }
  const isEdgeAbuttingNeighbor = (b, mx, mz) => {
    const k = `${Math.floor(b.cx / 40)},${Math.floor(b.cz / 40)}`;
    const list = grid.get(k);
    if (!list) return false;
    for (const n of list) {
      if (n.id === b.id) continue;
      if (Math.hypot(n.cx - b.cx, n.cz - b.cz) > Math.max(b.w, b.d) + Math.max(n.w, n.d) + 2) continue;
      if (Math.abs(n.h - b.h) > 6.5 && n.h < b.h - 4.0) continue;
      for (let j = 0; j < n.p.length; j++) {
        const [ax, az] = n.p[j], [bx, bz] = n.p[(j + 1) % n.p.length];
        if (distPtSeg(mx, mz, ax, az, bx, bz) < 0.72) return true;
      }
    }
    return false;
  };
  const propClearOfBuildings = (px, pz) => {
    const k = `${Math.floor(px / 40)},${Math.floor(pz / 40)}`;
    const list = grid.get(k);
    if (!list) return true;
    for (const b of list) {
      if (pointInRing(px, pz, b.p)) return false;
      for (let j = 0; j < b.p.length; j++) {
        const [ax, az] = b.p[j], [bx, bz] = b.p[(j + 1) % b.p.length];
        if (distPtSeg(px, pz, ax, az, bx, bz) < 1.35) return false;
      }
    }
    return true;
  };
  return { isEdgeAbuttingNeighbor, propClearOfBuildings };
}

export function createTransformPusher(T) {
  const m = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), scl = new T.Vector3(), eul = new T.Euler();
  return (arr, x, y, z, w, h, d, yaw = 0, c = undefined) => {
    pos.set(x, y, z);
    eul.set(0, yaw, 0);
    quat.setFromEuler(eul);
    scl.set(w, h, d);
    m.compose(pos, quat, scl);
    arr.push(c === undefined ? { m: m.clone() } : { m: m.clone(), c });
  };
}

export function makeInstancedBatch(T, name, geo, mat, transforms, withColors = false) {
  if (!transforms.length) return null;
  const im = new T.InstancedMesh(geo, mat, transforms.length);
  im.name = name;
  const col = new T.Color();
  for (let i = 0; i < transforms.length; i++) {
    im.setMatrixAt(i, transforms[i].m);
    if (withColors) im.setColorAt(i, col.setHex(transforms[i].c !== undefined ? transforms[i].c : 0xffe09a));
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.computeBoundingSphere();
  return im;
}

export function createSectorTemplateBucket(key, minX, maxX, minZ, maxZ, nearWest) {
  return {
    key, minX, maxX, minZ, maxZ, nearWest,
    buildings: [],
    winMatrices: [],
    litWinMatrices: [],
    trimTransforms: [],
    sashTransforms: [],
    stoopTransforms: [],
    doorTransforms: [],
    bayTransforms: [],
    awningTransforms: [],
    ironTransforms: [],
    roofPitchTransforms: [],
    roofUnitMatrices: []
  };
}

export { populateBuildingTemplates, buildNeighborhoodLandmarksV2, isLandmarkCandidateV2 };

function inPreservedBroadRoad(x, z) {
  return x >= -718 && x <= 388 && z >= -16.2 && z <= 6.2;
}

function buildGroundPatch(T, ring, hex, topY = 0.114, thickness = 0.04) {
  if (!ring || ring.length < 3) return null;
  const shape = new T.Shape();
  shape.moveTo(ring[0][0], -ring[0][1]);
  for (let i = 1; i < ring.length; i++) shape.lineTo(ring[i][0], -ring[i][1]);
  shape.closePath();
  const raw = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  raw.rotateX(-Math.PI / 2);
  raw.translate(0, topY - thickness, 0);
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  const count = geo.attributes.position.count;
  const cols = new Float32Array(count * 3);
  const c = new T.Color(hex);
  for (let i = 0; i < count; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}

function createClusteredCrownGeo(T) {
  const specs = [
    { r: 1.45, scale: [1.12, 0.88, 1.08], offset: [0, 0, 0] },
    { r: 1.18, offset: [0.75, -0.22, 0.42] },
    { r: 1.12, offset: [-0.70, -0.18, 0.35] }
  ];
  const geos = specs.map(({ r, scale, offset }) => {
    const raw = new T.IcosahedronGeometry(r, 1);
    if (scale) raw.scale(...scale);
    raw.translate(...offset);
    const nonIdx = raw.index ? raw.toNonIndexed() : raw;
    if (nonIdx !== raw) raw.dispose();
    return nonIdx;
  });
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nrm = new Float32Array(total * 3);
  let off = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, off * 3);
    nrm.set(g.attributes.normal.array, off * 3);
    off += g.attributes.position.count;
    g.dispose();
  }
  const merged = new T.BufferGeometry();
  merged.setAttribute('position', new T.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new T.BufferAttribute(nrm, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Mounts restored Showcase terrain, surveyed streets/sidewalks, SEPTA/Reading railways,
 * deduplicated open spaces/parks, and clustered trees into `root` while preserving Broad St,
 * Park13, T04.4, and authored A01-A03 public realm placements.
 */
export function buildExpandedEnvironmentLayers(T, root, dataset, {
  placement, atmosphere, craterPatchFn = null, propClearOfBuildings,
  materials, objects, pushTr, protectedRouteIndex
}) {
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const ownedDisposables = [unitBox];

  const baseTerrainMat = new T.MeshStandardMaterial({ color: 0x999588, roughness: 0.96, metalness: 0.0 });
  const roadMat = new T.MeshStandardMaterial({ name: 'expanded-asphalt', color: 0x45494d, roughness: 0.88, metalness: 0.04 });
  const sidewalkMat = new T.MeshStandardMaterial({ name: 'expanded-concrete', color: 0xb0ada1, roughness: 0.92, metalness: 0.02 });
  const stripeMat = new T.MeshBasicMaterial({ color: 0xe6cb6e });
  const groundPadMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02 });
  const railBedMat = new T.MeshStandardMaterial({ color: 0x5d5a53, roughness: 0.94, metalness: 0.05 });
  const railSteelMat = new T.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.52, metalness: 0.65 });
  const railGirderMat = new T.MeshStandardMaterial({ color: 0x363b40, roughness: 0.62, metalness: 0.45 });
  const railPierMat = new T.MeshStandardMaterial({ color: 0x8d887e, roughness: 0.90, metalness: 0.04 });
  const woodBarkMat = new T.MeshStandardMaterial({ color: 0x5d493a, roughness: 0.92, metalness: 0.02 });
  const foliageMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02 });

  const envMats = [baseTerrainMat, roadMat, sidewalkMat, stripeMat, groundPadMat, railBedMat, railSteelMat, railGirderMat, railPierMat, woodBarkMat, foliageMat];
  materials.push(...envMats);

  craterPatchFn?.(baseTerrainMat, 'expanded-terrain-crater');
  craterPatchFn?.(roadMat, 'expanded-road-crater');
  craterPatchFn?.(sidewalkMat, 'expanded-walk-crater');
  craterPatchFn?.(groundPadMat, 'expanded-open-crater');

  if (atmosphere) {
    atmosphere.patch(baseTerrainMat, 'ground', false);
    atmosphere.patch(roadMat, 'asphalt', false);
    atmosphere.patch(sidewalkMat, 'concrete', false);
    atmosphere.patch(groundPadMat, 'ground', false);
    for (const rm of [railBedMat, railSteelMat, railGirderMat, railPierMat, woodBarkMat]) atmosphere.patch(rm, 'masonry', false);
    atmosphere.patch(foliageMat, 'foliage', false);
  }

  // 1. Broad-corridor-preserving terrain perimeter strips (game y = -0.58, cleanly 1cm under VIEWER_TERRAIN -0.57)
  const terrainGroup = new T.Group();
  terrainGroup.name = 'expanded-urban-terrain-base';
  for (const st of [
    { cx: -140, cz: -470, w: 2360, d: 760 },
    { cx: -140, cz: 440, w: 2360, d: 820 },
    { cx: -1025, cz: -30, w: 590, d: 120 },
    { cx: 720, cz: -30, w: 640, d: 120 }
  ]) {
    const g = new T.PlaneGeometry(st.w, st.d);
    g.rotateX(-Math.PI * 0.5);
    const m = new T.Mesh(g, baseTerrainMat);
    m.position.set(st.cx, -0.24, st.cz);
    terrainGroup.add(m);
    objects.push(m);
  }
  root.add(terrainGroup);

  // 2. Surveyed Streets, Sidewalks & Crosswalks (deduplicated against protected routes / Park13 / Broad St)
  const roadTransforms = [], walkTransforms = [], stripeTransforms = [];
  const roadEndGrid = new Map();
  const addRoadEnd = (x, z, ux, uz, w) => {
    const k = `${Math.round(x / 3)},${Math.round(z / 3)}`;
    if (!roadEndGrid.has(k)) roadEndGrid.set(k, []);
    roadEndGrid.get(k).push({ x, z, ux, uz, w });
  };
  for (const r of dataset.roads) {
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    if (len < 1.0) continue;
    addRoadEnd(r.x0, r.z0, (r.x1 - r.x0) / len, (r.z1 - r.z0) / len, r.w);
    addRoadEnd(r.x1, r.z1, (r.x1 - r.x0) / len, (r.z1 - r.z0) / len, r.w);
  }
  const crossRoadHalfWidthAt = (px, pz, ux, uz) => {
    const gx = Math.round(px / 3), gz = Math.round(pz / 3);
    let maxW = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const e of roadEndGrid.get(`${gx + dx},${gz + dz}`) || []) {
        if (Math.hypot(e.x - px, e.z - pz) > 4.0) continue;
        if (Math.abs(e.ux * ux + e.uz * uz) < 0.72) maxW = Math.max(maxW, e.w * 0.5 + 0.4);
      }
    }
    return maxW;
  };

  let mountedRoads = 0;
  for (const r of dataset.roads) {
    const mx = (r.x0 + r.x1) * 0.5, mz = (r.z0 + r.z1) * 0.5;
    if (inPreservedBroadRoad(mx, mz)) continue;
    if (mz > -120 && mz < 8.5 && mx >= -718 && mx <= 388) continue;
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    if (len < 0.5) continue;
    const ux = (r.x1 - r.x0) / len, uz = (r.z1 - r.z0) / len;
    const nx = -uz * (r.w * 0.45), nz = ux * (r.w * 0.45);
    const roadPoly = [[closedRing([
      [r.x0 + nx, r.z0 + nz], [r.x1 + nx, r.z1 + nz], [r.x1 - nx, r.z1 - nz], [r.x0 - nx, r.z0 - nz]
    ])]];
    if (protectedRouteIndex?.conflicts(roadPoly).some(c => c.kind === 'park13-road')) continue;

    mountedRoads++;
    const yaw = Math.atan2(r.x1 - r.x0, r.z1 - r.z0);
    pushTr(roadTransforms, mx, -0.06, mz, r.w, 0.36, len + 0.8, yaw);

    const outsideAerialRoad = mx < -718 || mx > 388 || mz < -112 || mz > 6;
    if (outsideAerialRoad && r.w >= 9.0 && len >= 8) {
      const trim0 = crossRoadHalfWidthAt(r.x0, r.z0, ux, uz);
      const trim1 = crossRoadHalfWidthAt(r.x1, r.z1, ux, uz);
      const walkLen = len - trim0 - trim1;
      if (walkLen >= 2.2) {
        const shift = (trim0 - trim1) * 0.5;
        const wmx = mx + ux * shift, wmz = mz + uz * shift;
        const sNx = Math.cos(yaw), sNz = -Math.sin(yaw);
        const off = r.w * 0.5 + 1.35;
        pushTr(walkTransforms, wmx + sNx * off, -0.04, wmz + sNz * off, 2.7, 0.36, walkLen + 0.1, yaw);
        pushTr(walkTransforms, wmx - sNx * off, -0.04, wmz - sNz * off, 2.7, 0.36, walkLen + 0.1, yaw);
      }
      if (r.w >= 13.0 && len >= 14) {
        for (let d = -len * 0.35; d <= len * 0.35; d += 9.0) {
          pushTr(stripeTransforms, mx + Math.sin(yaw) * d, 0.128, mz + Math.cos(yaw) * d, 0.16, 0.015, 3.6, yaw);
        }
      }
      if (Math.abs(mx) < 550 && Math.abs(mz) < 280 && trim0 > 3.5 && len >= 14) {
        const cx = r.x0 + ux * (trim0 + 0.9), cz = r.z0 + uz * (trim0 + 0.9);
        const sNx = Math.cos(yaw), sNz = -Math.sin(yaw);
        for (let s = -r.w * 0.36; s <= r.w * 0.36; s += 1.1) {
          pushTr(stripeTransforms, cx + sNx * s, 0.126, cz + sNz * s, 0.42, 0.014, 1.55, yaw);
        }
      }
    }
  }
  for (let x = -1240; x < 920; x += 240) {
    const cx = x + 120;
    if (cx > -720 && cx < 390) continue;
    pushTr(walkTransforms, cx, -0.03, 8.4, 240, 0.34, 4.4, 0);
  }

  // 3. SEPTA & Reading Railway Infrastructure
  const railBedTransforms = [], railSteelTransforms = [], railGirderTransforms = [], railPierTransforms = [];
  let mountedRails = 0;
  for (const rl of (dataset.railways || [])) {
    const mx = (rl.x0 + rl.x1) * 0.5, mz = (rl.z0 + rl.z1) * 0.5;
    const len = Math.hypot(rl.x1 - rl.x0, rl.z1 - rl.z0);
    if (len < 1.5) continue;
    mountedRails++;
    const yaw = Math.atan2(rl.x1 - rl.x0, rl.z1 - rl.z0);
    const nx = Math.cos(yaw), nz = -Math.sin(yaw);
    const crossesBroad = !rl.bridge && mx > -1115 && mx < -915 && (Math.min(Math.abs(rl.z0), Math.abs(rl.z1)) < 16 || rl.z0 * rl.z1 <= 0);
    if (crossesBroad) {
      for (const sideZ of [-14.2, 14.2]) {
        const t = (sideZ - rl.z0) / (rl.z1 - rl.z0 || 1e-6);
        if (t >= 0 && t <= 1) pushTr(railPierTransforms, rl.x0 + (rl.x1 - rl.x0) * t, 0.55, sideZ, 6.2, 1.1, 0.65, 0);
      }
      continue;
    }
    const bedY = rl.bridge ? 5.2 : 0.14, bedH = rl.bridge ? 0.72 : 0.10;
    pushTr(railBedTransforms, mx, bedY, mz, 3.8, bedH, len + 0.4, yaw);
    pushTr(railSteelTransforms, mx + nx * 0.72, bedY + bedH * 0.5 + 0.06, mz + nz * 0.72, 0.14, 0.12, len + 0.2, yaw);
    pushTr(railSteelTransforms, mx - nx * 0.72, bedY + bedH * 0.5 + 0.06, mz - nz * 0.72, 0.14, 0.12, len + 0.2, yaw);
    if (rl.bridge) {
      pushTr(railGirderTransforms, mx + nx * 2.05, bedY + 0.35, mz + nz * 2.05, 0.22, 1.42, len + 0.3, yaw);
      pushTr(railGirderTransforms, mx - nx * 2.05, bedY + 0.35, mz - nz * 2.05, 0.22, 1.42, len + 0.3, yaw);
      if (Math.abs(mz) > 12.5 && len >= 8) pushTr(railPierTransforms, mx, (bedY - bedH * 0.5) * 0.5 - 0.1, mz, 3.4, bedY - bedH * 0.5 + 0.2, 1.15, yaw);
    }
  }

  const streetsGroup = new T.Group();
  streetsGroup.name = 'expanded-streets-network';
  for (const [name, mat, list] of [
    ['expanded-sidewalks-concrete', sidewalkMat, walkTransforms],
    ['expanded-roads-asphalt', roadMat, roadTransforms],
    ['expanded-road-stripes', stripeMat, stripeTransforms],
    ['expanded-rail-ballast', railBedMat, railBedTransforms],
    ['expanded-rail-tracks', railSteelMat, railSteelTransforms],
    ['expanded-rail-girders', railGirderMat, railGirderTransforms],
    ['expanded-rail-piers', railPierMat, railPierTransforms]
  ]) {
    const im = makeInstancedBatch(T, name, unitBox, mat, list, false);
    if (im) { streetsGroup.add(im); objects.push(im); }
  }
  root.add(streetsGroup);

  // 4. Open Spaces, Parks, Sports Pitches & Parking/Vacant Lots (deduplicated against A01/A02 realm & T04.4 apron & Park13)
  const openGeos = [];
  const parkColors = {
    'park-lawn': 0x3e5436, playground: 0x485c3d, 'community-garden': 0x3a5234,
    'pitch-basketball': 0x394b57, 'pitch-tennis': 0x375544, 'pitch-baseball': 0x4a5e3c,
    'pitch-american_football': 0x3f5737, 'parking-lot': 0x3a3d42, 'vacant-lot': 0x5d604e
  };
  let mountedOpenSpaces = 0;
  for (const op of (dataset.openSpaces || [])) {
    if (inPreservedBroadRoad(op.cx, op.cz)) continue;
    const polys = [[closedRing(op.p)]];
    const hits = placement.conflicts(polys);
    if (hits.some(h => ['authored-realm', 't044-apron', 't044-prop', 'park13-owner', 'protected-route', 'review37-lot', 'mapped-owner', 'district-owner', 'school'].includes(h.kind) || h.kind.startsWith('protected'))) continue;
    const pad = buildGroundPatch(T, op.p, parkColors[op.kind] ?? 0x525947, op.kind === 'parking-lot' ? 0.110 : 0.114, 0.36);
    if (pad) { openGeos.push(pad); mountedOpenSpaces++; }
  }
  const mergedOpen = mergeColoredGeometries(T, openGeos);
  if (mergedOpen) {
    const openMesh = new T.Mesh(mergedOpen, groundPadMat);
    openMesh.name = 'expanded-open-spaces-and-parks';
    root.add(openMesh);
    objects.push(openMesh);
  }

  // 5. Clustered Vegetation in Parks, Playgrounds & Community Gardens
  const trunkGeo = new T.CylinderGeometry(0.14, 0.21, 3.1, 7);
  const crownGeo = createClusteredCrownGeo(T);
  ownedDisposables.push(trunkGeo, crownGeo);
  const treeTrunkTransforms = [], treeCanopyTransforms = [];
  const treeFoliageShades = [0x3a5330, 0x476036, 0x55683c, 0x2f4627];
  const [, , oz] = EXPANDED_OFFSET;

  for (const op of (dataset.openSpaces || [])) {
    if (!op.kind.startsWith('park') && op.kind !== 'playground' && op.kind !== 'community-garden') continue;
    for (const [ti, [oxx, ozz]] of [[-8, -6], [7, 5], [-5, 9]].entries()) {
      const tx = op.cx + oxx, tz = op.cz + ozz;
      if (tz + oz > 34 && tz + oz < 115) continue; // Keep adaptive camera sightline corridor unobstructed
      if (!propClearOfBuildings(tx, tz)) continue;
      const shade = treeFoliageShades[Math.abs(Math.round(tx + ti)) % treeFoliageShades.length];
      pushTr(treeTrunkTransforms, tx, 1.65, tz, 1, 1, 1, 0);
      pushTr(treeCanopyTransforms, tx, 3.85, tz, 1.05, 0.92, 1.05, oxx * 0.45, shade);
    }
  }
  const propsGroup = new T.Group();
  propsGroup.name = 'expanded-env-props';
  const trunkBatch = makeInstancedBatch(T, 'expanded-tree-trunks', trunkGeo, woodBarkMat, treeTrunkTransforms, false);
  const crownBatch = makeInstancedBatch(T, 'expanded-tree-crowns', crownGeo, foliageMat, treeCanopyTransforms, true);
  if (trunkBatch) { propsGroup.add(trunkBatch); objects.push(trunkBatch); }
  if (crownBatch) { propsGroup.add(crownBatch); objects.push(crownBatch); }
  root.add(propsGroup);

  return {
    baseTerrainMat,
    streetsGroup,
    propsGroup,
    counts: {
      roads: mountedRoads,
      rails: mountedRails,
      openSpaces: mountedOpenSpaces,
      trees: treeTrunkTransforms.length
    },
    disposeGeos() {
      for (const g of ownedDisposables) g.dispose();
    },
    setNight(darkness) {
      baseTerrainMat.color.setRGB(0.56 - darkness * 0.35, 0.544 - darkness * 0.325, 0.495 - darkness * 0.255);
    }
  };
}
