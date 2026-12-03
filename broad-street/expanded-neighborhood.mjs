/**
 * North Broad Street Expanded Neighborhood Renderer (Zones A, B, C)
 *
 * Renders 2,972+ calibrated Philadelphia L&I building footprints, surveyed side
 * streets & alleys, parks/playgrounds/open lots, signature neighborhood
 * landmarks (Uptown Theater, James S. White Hall, churches, schools, Temple
 * campus), and West Broad / flanking street environmental realism assets.
 *
 * Preserves existing mapped-data.json, district.js, and Review35-43 assets
 * with zero geometry or ID collisions. Uses spatial sector batching, vertex-colored
 * extruded masonry/roofs, InstancedMesh facade assemblies, and distance LOD.
 */

import { populateBuildingTemplates } from './philadelphia-rowhouse-system.mjs';
import { buildNeighborhoodLandmarksV2, isLandmarkCandidateV2 } from './neighborhood-landmarks-v2.mjs';
import { buildCorridorStreetscapeExtras } from './corridor-architecture-v4.mjs';

function createStandaloneEnvBank(T) {
  const mats = {
    darkIron: new T.MeshStandardMaterial({ color: 0x262a2f, roughness: 0.48, metalness: 0.62 }),
    streetLuminaire: new T.MeshStandardMaterial({ color: 0xffe9b5, emissive: 0xffd27a, emissiveIntensity: 0.2, roughness: 0.3 }),
    woodBark: new T.MeshStandardMaterial({ color: 0x5d493a, roughness: 0.92, metalness: 0.02 }),
    foliage: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02 })
  };
  return {
    mats,
    dispose() {
      for (const m of Object.values(mats)) m.dispose();
    }
  };
}

const SECTOR_COLS = [
  { id: 'X0-lehigh', minX: -1260, maxX: -840 },
  { id: 'X1-north', minX: -840, maxX: -480 },
  { id: 'X2-dauphin', minX: -480, maxX: -120 },
  { id: 'X3-broad-core', minX: -120, maxX: 220 },
  { id: 'X4-south-temple', minX: 220, maxX: 600 },
  { id: 'X5-girard', minX: 600, maxX: 980 }
];
const SECTOR_ROWS = [
  { id: 'Z0-east10', minZ: -800, maxZ: -440 },
  { id: 'Z1-east', minZ: -440, maxZ: -120 },
  { id: 'Z2-corridor', minZ: -120, maxZ: 120 },
  { id: 'Z3-west', minZ: 120, maxZ: 440 },
  { id: 'Z4-west18', minZ: 440, maxZ: 800 }
];

function sectorFor(cx, cz) {
  const col = SECTOR_COLS.find(c => cx >= c.minX && cx < c.maxX) || SECTOR_COLS[SECTOR_COLS.length - 1];
  const row = SECTOR_ROWS.find(r => cz >= r.minZ && cz < r.maxZ) || SECTOR_ROWS[SECTOR_ROWS.length - 1];
  return `${col.id}__${row.id}`;
}

/** Fast self-contained merge of non-indexed BufferGeometries with position/normal/color. */
function mergeColoredGeometries(T, geos) {
  if (!geos.length) return null;
  let totalVerts = 0;
  for (const g of geos) totalVerts += g.attributes.position.count;
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of geos) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const c = g.attributes.color.array;
    pos.set(p, offset * 3);
    norm.set(n, offset * 3);
    col.set(c, offset * 3);
    offset += g.attributes.position.count;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(norm, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/** Normalize masonry tones away from harsh neon/pastel extremes into authentic weathered Philadelphia tones. */
function normalizeMasonryHex(T, hex, seed = 0) {
  const c = new T.Color(hex || 0x8d5748);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  const jitter = ((seed % 11) - 5) * 0.009;
  hsl.s = Math.min(0.46, hsl.s * 0.88);
  hsl.l = Math.max(0.20, Math.min(0.56, hsl.l + jitter));
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return c;
}

/** Build vertex-colored ExtrudeGeometry for a building polygon with subtle base AO, plinth & masonry coursing. */
function buildColoredExtrusion(T, ring, height, wallHex, roofHex, baseY = 0, trimHex = null, seed = 0) {
  if (!ring || ring.length < 3 || height <= 0) return null;
  const shape = new T.Shape();
  shape.moveTo(ring[0][0], -ring[0][1]);
  for (let i = 1; i < ring.length; i++) shape.lineTo(ring[i][0], -ring[i][1]);
  shape.closePath();

  const raw = new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  raw.rotateX(-Math.PI / 2);
  if (baseY !== 0) raw.translate(0, baseY, 0);
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();

  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  const wc = normalizeMasonryHex(T, wallHex, seed);
  const rc = new T.Color(roofHex);
  const tc = trimHex !== null ? new T.Color(trimHex) : wc;

  for (let i = 0; i < pos.count; i++) {
    const ny = nrm.getY(i);
    const py = pos.getY(i);
    if (ny > 0.65) {
      cols[i * 3] = rc.r;
      cols[i * 3 + 1] = rc.g;
      cols[i * 3 + 2] = rc.b;
    } else {
      // Subtle grounded plinth + masonry coursing modulation + directional shade
      const isPlinth = trimHex !== null && py < 1.05 && height >= 6.0;
      const ao = py < 1.1 ? 0.86 : py > height - 0.8 ? 1.05 : 1.0;
      const sideShade = Math.abs(nrm.getZ(i)) > 0.6 ? 0.94 : 1.0;
      const courseMod = 1.0 + 0.024 * Math.sin(py * 9.5) + 0.015 * Math.sin(py * 2.0);
      const mul = ao * sideShade * courseMod;
      const baseR = isPlinth ? wc.r * 0.62 + tc.r * 0.38 : wc.r;
      const baseG = isPlinth ? wc.g * 0.62 + tc.g * 0.38 : wc.g;
      const baseB = isPlinth ? wc.b * 0.62 + tc.b * 0.38 : wc.b;
      cols[i * 3] = Math.min(1, baseR * mul);
      cols[i * 3 + 1] = Math.min(1, baseG * mul);
      cols[i * 3 + 2] = Math.min(1, baseB * mul);
    }
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  // Drop unused uv to match uniform merged buffers cleanly
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}

/** Build thin colored flat ground polygon extrusion for parks, courts, lots. */
function buildGroundPatch(T, ring, hex, topY = 0.116, thickness = 0.04) {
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
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}

/** Signed polygon area in (x, z) space: positive => clockwise in Viewer coords. */
function ringSignedArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    a += x0 * z1 - x1 * z0;
  }
  return a * 0.5;
}

/** Checks if a road/park/lot coordinate lies in the preserved central Broad surface slab. */
function inPreservedBroadRoad(x, z) {
  return x >= -718 && x <= 388 && z >= -16.2 && z <= 6.2;
}

/** Creates an InstancedMesh from an array of { matrix, colorHex? } entries. */
function makeBatch(T, name, geo, mat, transforms, withColors = false) {
  if (!transforms.length) return null;
  const im = new T.InstancedMesh(geo, mat, transforms.length);
  im.name = name;
  const col = new T.Color();
  for (let i = 0; i < transforms.length; i++) {
    im.setMatrixAt(i, transforms[i].m);
    if (withColors) {
      im.setColorAt(i, col.setHex(transforms[i].c !== undefined ? transforms[i].c : 0xffe09a));
    }
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.computeBoundingSphere();
  return im;
}

function createClusteredCrownGeo(T) {
  const lobeA = new T.IcosahedronGeometry(1.45, 1);
  lobeA.scale(1.12, 0.88, 1.08);
  const lobeB = new T.IcosahedronGeometry(1.18, 1);
  lobeB.translate(0.75, -0.22, 0.42);
  const lobeC = new T.IcosahedronGeometry(1.12, 1);
  lobeC.translate(-0.70, -0.18, 0.35);
  const geos = [lobeA, lobeB, lobeC].map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  let off = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, off * 3);
    nrm.set(g.attributes.normal.array, off * 3);
    off += g.attributes.position.count;
    g.dispose();
  }
  lobeA.dispose();
  lobeB.dispose();
  lobeC.dispose();
  const merged = new T.BufferGeometry();
  merged.setAttribute('position', new T.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new T.BufferAttribute(nrm, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds and mounts the entire expanded neighborhood geometry, street network,
 * parks/open spaces, landmarks, and West Broad environmental props into `scene`.
 */
export function buildExpandedNeighborhoodLayer(T, scene, dataset, options = {}) {
  const {
    onNight = null,
    mountParent = null,
    excludedBinIds = null,
    gameIntegration = null,
    envBankFactory = null,
    onStreetsGroup = null
  } = options;
  const root = new T.Group();
  root.name = 'expanded-neighborhood-root';
  (mountParent || scene).add(root);

  const sectorMap = new Map();
  for (const col of SECTOR_COLS) {
    for (const row of SECTOR_ROWS) {
      const key = `${col.id}__${row.id}`;
      const group = new T.Group();
      group.name = `env-sector-${key}`;
      const shellGroup = new T.Group();
      shellGroup.name = 'shells';
      const detailGroup = new T.Group();
      detailGroup.name = 'details';
      const litGroup = new T.Group();
      litGroup.name = 'night-windows';
      group.add(shellGroup, detailGroup, litGroup);
      root.add(group);
      sectorMap.set(key, {
        key,
        minX: col.minX,
        maxX: col.maxX,
        minZ: row.minZ,
        maxZ: row.maxZ,
        cx: (col.minX + col.maxX) * 0.5,
        cz: (row.minZ + row.maxZ) * 0.5,
        group,
        shellGroup,
        detailGroup,
        litGroup,
        wallGeos: [],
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
        roofUnitMatrices: [],
        shopInteriorTransforms: [],
        shopGlassTransforms: [],
        blindBackingTransforms: []
      });
    }
  }
  const corridorOccluderGroup = new T.Group();
  corridorOccluderGroup.name = 'expanded-west-camera-corridor-occluder';
  root.add(corridorOccluderGroup);
  const corridorOccluderBucket = {
    key: 'west-camera-corridor-occluder',
    minX: -1260,
    maxX: 980,
    minZ: 3,
    maxZ: 143,
    cx: -140,
    cz: 73,
    group: corridorOccluderGroup,
    shellGroup: new T.Group(),
    detailGroup: new T.Group(),
    wallGeos: [],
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
    roofUnitMatrices: [],
    shopInteriorTransforms: [],
    shopGlassTransforms: [],
    blindBackingTransforms: []
  };
  corridorOccluderBucket.shellGroup.name = 'shells';
  corridorOccluderBucket.detailGroup.name = 'details';
  corridorOccluderBucket.litGroup = new T.Group();
  corridorOccluderBucket.litGroup.name = 'night-windows';
  corridorOccluderGroup.add(corridorOccluderBucket.shellGroup, corridorOccluderBucket.detailGroup, corridorOccluderBucket.litGroup);

  // Materials (consolidated shared bank)
  const vertexWallMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04
  });
  const groundPadMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02
  });
  const dayGlassMat = new T.MeshStandardMaterial({
    color: 0x3b4d58,
    roughness: 0.14,
    metalness: 0.20
  });
  const shopGlassMat = new T.MeshStandardMaterial({
    color: 0x45606c,
    roughness: 0.12,
    metalness: 0.26,
    transparent: true,
    opacity: 0.62,
    depthWrite: false
  });
  const shopInteriorMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffd794,
    emissiveIntensity: 0.28,
    roughness: 0.75,
    metalness: 0.02
  });
  const litGlassMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.0,
    roughness: 0.22,
    metalness: 0.12
  });
  const trimMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.04
  });
  const roofUnitMat = new T.MeshStandardMaterial({
    color: 0x7d8280,
    roughness: 0.72,
    metalness: 0.22
  });
  const ironRailingMat = new T.MeshStandardMaterial({
    color: 0x22262b,
    roughness: 0.52,
    metalness: 0.55
  });
  const awningMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02
  });
  const roadMat = new T.MeshStandardMaterial({
    name: 'expanded-asphalt',
    color: 0x45494d,
    roughness: 0.88,
    metalness: 0.04
  });
  const sidewalkMat = new T.MeshStandardMaterial({
    name: 'expanded-concrete',
    color: 0xb0ada1,
    roughness: 0.92,
    metalness: 0.02
  });
  const stripeMat = new T.MeshBasicMaterial({ color: 0xe6cb6e });
  const marqueeGlowMat = new T.MeshStandardMaterial({
    color: 0xd9433e,
    emissive: 0xffaa44,
    emissiveIntensity: 0.25,
    roughness: 0.4
  });

  const patchMat = gameIntegration?.onPatchMaterial;
  let corridorMats = null;
  if (patchMat) {
    patchMat(vertexWallMat, 'masonry', false);
    patchMat(groundPadMat, 'ground', false);
    patchMat(dayGlassMat, 'glass', false);
    patchMat(shopGlassMat, 'glass', false);
    patchMat(shopInteriorMat, 'litGlass', false);
    patchMat(litGlassMat, 'litGlass', false);
    patchMat(trimMat, 'masonry', false);
    patchMat(roofUnitMat, 'masonry', false);
    patchMat(ironRailingMat, 'masonry', false);
    patchMat(awningMat, 'masonry', false);
    patchMat(roadMat, 'asphalt', false);
    patchMat(sidewalkMat, 'concrete', false);
    if (gameIntegration?.smoothCorridorEye) {
        corridorMats = {
        vertexWallMat: patchMat(vertexWallMat.clone(), 'masonry', true),
        dayGlassMat: patchMat(dayGlassMat.clone(), 'glass', true),
        shopGlassMat: patchMat(shopGlassMat.clone(), 'glass', true),
        shopInteriorMat: patchMat(shopInteriorMat.clone(), 'litGlass', true),
        litGlassMat: patchMat(litGlassMat.clone(), 'litGlass', true),
        trimMat: patchMat(trimMat.clone(), 'masonry', true),
        roofUnitMat: patchMat(roofUnitMat.clone(), 'masonry', true),
        ironRailingMat: patchMat(ironRailingMat.clone(), 'masonry', true),
        awningMat: patchMat(awningMat.clone(), 'masonry', true),
        marqueeGlowMat: patchMat(marqueeGlowMat.clone(), 'litGlass', true)
      };
    }
  }

  // Base expanded Philadelphia terrain platform well below existing aerial (y=+0.10)
  const baseTerrainMat = new T.MeshStandardMaterial({
    color: 0x999588,
    roughness: 0.96,
    metalness: 0.0
  });
  if (gameIntegration?.craterPatchFn) {
    gameIntegration.craterPatchFn(baseTerrainMat, 'expanded-terrain-crater');
  }
  const baseTerrainGroup = new T.Group();
  baseTerrainGroup.name = 'expanded-urban-terrain-base';
  if (gameIntegration?.preserveBroadCorridor) {
    // Keep Broad St crater/subway-chasm corridor uncovered by baseTerrain plane
    // East strip: z in [-850, -90], West strip: z in [+30, +850], North flank x < -730, South flank x > 400
    const strips = [
      { cx: -140, cz: -470, w: 2360, d: 760 },
      { cx: -140, cz: 440, w: 2360, d: 820 },
      { cx: -1025, cz: -30, w: 590, d: 120 },
      { cx: 720, cz: -30, w: 640, d: 120 }
    ];
    for (const st of strips) {
      const g = new T.PlaneGeometry(st.w, st.d);
      g.rotateX(-Math.PI * 0.5);
      const m = new T.Mesh(g, baseTerrainMat);
      m.position.set(st.cx, -0.24, st.cz);
      baseTerrainGroup.add(m);
    }
  } else {
    const baseTerrainGeo = new T.PlaneGeometry(2360, 1700);
    baseTerrainGeo.rotateX(-Math.PI * 0.5);
    const baseTerrain = new T.Mesh(baseTerrainGeo, baseTerrainMat);
    baseTerrain.position.set(-140, -0.24, 0);
    baseTerrainGroup.add(baseTerrain);
  }
  root.add(baseTerrainGroup);

  // Reusable unit BoxGeometries for InstancedMesh detail layers
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const tmpM = new T.Matrix4();
  const tmpPos = new T.Vector3();
  const tmpQuat = new T.Quaternion();
  const tmpScl = new T.Vector3();
  const tmpEul = new T.Euler();
  const pushTr = (arr, x, y, z, w, h, d, yaw = 0, c = undefined) => {
    tmpPos.set(x, y, z);
    tmpEul.set(0, yaw, 0);
    tmpQuat.setFromEuler(tmpEul);
    tmpScl.set(w, h, d);
    tmpM.compose(tmpPos, tmpQuat, tmpScl);
    arr.push(c === undefined ? { m: tmpM.clone() } : { m: tmpM.clone(), c });
  };

  // -------------------------------------------------------------------------
  // 1. BUILDINGS (Zones A, B, C) & SIGNATURE LANDMARKS
  // -------------------------------------------------------------------------
  const roofShades = [0x32353b, 0x3d4047, 0x46423d, 0x2b2e34, 0x51413a, 0x42474a];
  const landmarkGroup = new T.Group();
  landmarkGroup.name = 'expanded-landmarks';
  root.add(landmarkGroup);

  // Spatial neighbor grid for fast party-wall / abutting-edge detection
  const neighborGrid = new Map();
  for (const b of dataset.buildings) {
    const gx = Math.floor(b.cx / 40), gz = Math.floor(b.cz / 40);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const k = `${gx + dx},${gz + dz}`;
        if (!neighborGrid.has(k)) neighborGrid.set(k, []);
        neighborGrid.get(k).push(b);
      }
    }
  }
  const distPtSeg = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    if (l2 < 1e-8) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  };
  const isEdgeAbuttingNeighbor = (b, mx, mz) => {
    const k = `${Math.floor(b.cx / 40)},${Math.floor(b.cz / 40)}`;
    const list = neighborGrid.get(k);
    if (!list) return false;
    for (const n of list) {
      if (n.id === b.id) continue;
      if (Math.hypot(n.cx - b.cx, n.cz - b.cz) > Math.max(b.w, b.d) + Math.max(n.w, n.d) + 2) continue;
      if (Math.abs(n.h - b.h) > 6.5 && n.h < b.h - 4.0) continue; // Upper stories above low neighbor stay visible
      for (let j = 0; j < n.p.length; j++) {
        const [ax, az] = n.p[j], [bx, bz] = n.p[(j + 1) % n.p.length];
        if (distPtSeg(mx, mz, ax, az, bx, bz) < 0.72) return true;
      }
    }
    return false;
  };

  let zoneATemplatedCount = 0;
  let zoneALandmarkCount = 0;
  let zoneAAccessoryCount = 0;
  let rowhousesTemplatedCount = 0;
  let excludedDestructibleCount = 0;

  const isExcludedBuilding = (b) => {
    if (!excludedBinIds || !excludedBinIds.size) return false;
    const rawId = String(b.id || '').replace(/^li-/, '');
    const rawBin = String(b.bin || '').replace(/^li-/, '');
    return excludedBinIds.has(rawId) || (rawBin && excludedBinIds.has(rawBin));
  };
  const isWestCameraCorridor = (b) => !!(gameIntegration?.cameraCorridorCutout && b.cz >= 3 && b.cz <= 143);

  const activeBuildings = [];
  const mainLandmarkBuildings = [];
  const corridorLandmarkBuildings = [];
  for (const b of dataset.buildings) {
    if (isExcludedBuilding(b)) {
      excludedDestructibleCount++;
      continue;
    }
    activeBuildings.push(b);
    const inCamCorridor = isWestCameraCorridor(b);
    const sec = inCamCorridor ? corridorOccluderBucket : sectorMap.get(sectorFor(b.cx, b.cz));
    if (inCamCorridor) corridorLandmarkBuildings.push(b);
    else mainLandmarkBuildings.push(b);

    const roofHex = b.roofColor || (b.kind === 'church' ? 0x3e424a : roofShades[b.seed % roofShades.length]);
    // Landmark-accurate roof envelopes so stepped towers, ziggurats, pediments & chimneys peak INSIDE surveyed b.h
    let shellH = b.h;
    if (b.id === 'li-1000272') shellH = Math.min(b.h, 23.6);       // Uptown 4-story office + auditorium main roof; ziggurat reaches 32.07m
    else if (b.id === 'li-1067440') shellH = Math.min(b.h, 15.2);  // North Broad Station Classical waiting hall; pediment/monitor <= 23.99m
    else if (b.id === 'li-1067443') shellH = Math.min(b.h, 24.8);  // E.A. Wright 6-story factory loft; stack/penthouse <= 36.17m

    const ext = buildColoredExtrusion(T, b.p, shellH + 0.26, b.c, roofHex, -0.26, b.zone === 'A' ? b.tc : null, b.seed || 0);
    if (ext) sec.wallGeos.push(ext);

    const res = populateBuildingTemplates(b, sec, { pushTr, ringSignedArea, pointInRing, isEdgeAbuttingNeighbor });
    if (res.refinedZoneA) zoneATemplatedCount++;
    else if (b.zone === 'A' && isLandmarkCandidateV2(b)) zoneALandmarkCount++;
    else if (b.zone === 'A' && b.kind === 'accessory') zoneAAccessoryCount++;
    if (res.templatedRowhouse) rowhousesTemplatedCount++;
  }
  const zoneARefinedCount = zoneATemplatedCount + zoneALandmarkCount + zoneAAccessoryCount;

  const landmarksSystem = buildNeighborhoodLandmarksV2(T, landmarkGroup, mainLandmarkBuildings, {
    pointInRing,
    ringSignedArea,
    pushTr,
    makeBatch,
    mergeColoredGeometries,
    isEdgeAbuttingNeighbor,
    mats: { marqueeGlowMat },
    onPatchMaterial: patchMat,
    corridorFade: false
  });
  const corridorLandmarksSystem = corridorLandmarkBuildings.length
    ? buildNeighborhoodLandmarksV2(T, corridorOccluderGroup, corridorLandmarkBuildings, {
        pointInRing,
        ringSignedArea,
        pushTr,
        makeBatch,
        mergeColoredGeometries,
        isEdgeAbuttingNeighbor,
        mats: { marqueeGlowMat: corridorMats?.marqueeGlowMat || marqueeGlowMat },
        onPatchMaterial: patchMat,
        corridorFade: !!gameIntegration?.smoothCorridorEye
      })
    : null;

  // Finalize batched sector meshes & InstancedMeshes
  const allBuckets = [...sectorMap.values()];
  if (corridorOccluderBucket.wallGeos.length || corridorOccluderBucket.winMatrices.length) {
    allBuckets.push(corridorOccluderBucket);
  }
  for (const sec of allBuckets) {
    const isCor = sec === corridorOccluderBucket && !!corridorMats;
    const mBank = isCor
      ? corridorMats
      : { vertexWallMat, dayGlassMat, shopGlassMat, shopInteriorMat, litGlassMat, trimMat, roofUnitMat, ironRailingMat, awningMat };
    const mergedShell = mergeColoredGeometries(T, sec.wallGeos);
    if (mergedShell) {
      const m = new T.Mesh(mergedShell, mBank.vertexWallMat);
      m.name = `sector-shells-${sec.key}`;
      sec.shellGroup.add(m);
    }
    const addInst = (name, mat, list, useColor = false, targetGroup = sec.detailGroup) => {
      const im = makeBatch(T, `${name}-${sec.key}`, unitBox, mat, list, useColor);
      if (im) targetGroup.add(im);
    };
    addInst('windows', mBank.dayGlassMat, sec.winMatrices, false);
    addInst('window-blinds', mBank.trimMat, sec.blindBackingTransforms, true);
    addInst('shop-interiors', mBank.shopInteriorMat, sec.shopInteriorTransforms, true, sec.litGroup || sec.detailGroup);
    addInst('shop-glass', mBank.shopGlassMat, sec.shopGlassTransforms, false);
    addInst('windows-lit', mBank.litGlassMat, sec.litWinMatrices, true, sec.litGroup || sec.detailGroup);
    addInst('trim-lintels', mBank.trimMat, sec.trimTransforms, true);
    addInst('window-sashes', mBank.trimMat, sec.sashTransforms, true);
    addInst('doors', mBank.trimMat, sec.doorTransforms, true);
    addInst('stoops', mBank.trimMat, sec.stoopTransforms, true);
    addInst('oriel-bays', mBank.trimMat, sec.bayTransforms, true);
    addInst('awnings', mBank.awningMat, sec.awningTransforms, true);
    addInst('iron-railings', mBank.ironRailingMat, sec.ironTransforms, false);
    addInst('roof-mansards', mBank.trimMat, sec.roofPitchTransforms, true);
    addInst('roof-equipment', mBank.roofUnitMat, sec.roofUnitMatrices, false);
  }

  // -------------------------------------------------------------------------
  // 2. EXPANDED STREETS, SIDEWALKS (INTERSECTION-TRIMMED) & REAL OPEN SPACES
  // -------------------------------------------------------------------------
  const roadTransforms = [];
  const walkTransforms = [];
  const stripeTransforms = [];

  // Index road endpoints to detect cross-street intersections vs collinear block continuations
  const roadEndGrid = new Map();
  const addRoadEnd = (x, z, ux, uz, w) => {
    const k = `${Math.round(x / 3)},${Math.round(z / 3)}`;
    if (!roadEndGrid.has(k)) roadEndGrid.set(k, []);
    roadEndGrid.get(k).push({ x, z, ux, uz, w });
  };
  for (const r of dataset.roads) {
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    if (len < 1.0) continue;
    const ux = (r.x1 - r.x0) / len, uz = (r.z1 - r.z0) / len;
    addRoadEnd(r.x0, r.z0, ux, uz, r.w);
    addRoadEnd(r.x1, r.z1, ux, uz, r.w);
  }
  const crossRoadHalfWidthAt = (px, pz, ux, uz) => {
    const gx = Math.round(px / 3), gz = Math.round(pz / 3);
    let maxW = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = roadEndGrid.get(`${gx + dx},${gz + dz}`);
        if (!list) continue;
        for (const e of list) {
          if (Math.hypot(e.x - px, e.z - pz) > 4.0) continue;
          const dot = Math.abs(e.ux * ux + e.uz * uz);
          if (dot < 0.72) maxW = Math.max(maxW, e.w * 0.5 + 0.4);
        }
      }
    }
    return maxW;
  };

  for (const r of dataset.roads) {
    const mx = (r.x0 + r.x1) * 0.5, mz = (r.z0 + r.z1) * 0.5;
    if (inPreservedBroadRoad(mx, mz) && (gameIntegration?.preserveBroadCorridor || /Broad/i.test(r.name))) continue;
    if (gameIntegration?.preserveBroadCorridor && mz > -120 && mz < 8.5 && mx >= -718 && mx <= 388) continue;
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    if (len < 0.5) continue;
    const yaw = Math.atan2(r.x1 - r.x0, r.z1 - r.z0);
    // Grounded road asphalt slab seated into baseTerrain (-0.24) with topY = 0.120
    pushTr(roadTransforms, mx, -0.06, mz, r.w, 0.36, len + 0.8, yaw);

    // Flanking left/right concrete sidewalk curbs (trimmed cleanly at cross-street intersections!)
    const outsideAerialRoad = mx < -718 || mx > 388 || mz < -112 || mz > 6;
    if (outsideAerialRoad && r.w >= 9.0 && len >= 8) {
      const ux = (r.x1 - r.x0) / len, uz = (r.z1 - r.z0) / len;
      const trim0 = crossRoadHalfWidthAt(r.x0, r.z0, ux, uz);
      const trim1 = crossRoadHalfWidthAt(r.x1, r.z1, ux, uz);
      const walkLen = len - trim0 - trim1;
      if (walkLen >= 2.2) {
        const shift = (trim0 - trim1) * 0.5;
        const wmx = mx + ux * shift, wmz = mz + uz * shift;
        const nx = Math.cos(yaw), nz = -Math.sin(yaw);
        const off = r.w * 0.5 + 1.35;
        // Grounded sidewalk topY = 0.140, bottom = -0.22 (meets baseTerrain cleanly)
        pushTr(walkTransforms, wmx + nx * off, -0.04, wmz + nz * off, 2.7, 0.36, walkLen + 0.1, yaw);
        pushTr(walkTransforms, wmx - nx * off, -0.04, wmz - nz * off, 2.7, 0.36, walkLen + 0.1, yaw);
      }
      if (r.w >= 13.0 && len >= 14) {
        for (let d = -len * 0.35; d <= len * 0.35; d += 9.0) {
          pushTr(stripeTransforms, mx + Math.sin(yaw) * d, 0.128, mz + Math.cos(yaw) * d, 0.16, 0.015, 3.6, yaw);
        }
      }
      // Subtle crosswalk bars at major Zone A intersections
      if (Math.abs(mx) < 550 && Math.abs(mz) < 280 && trim0 > 3.5 && len >= 14) {
        const cx = r.x0 + ux * (trim0 + 0.9), cz = r.z0 + uz * (trim0 + 0.9);
        for (let s = -r.w * 0.36; s <= r.w * 0.36; s += 1.1) {
          const nx = Math.cos(yaw), nz = -Math.sin(yaw);
          pushTr(stripeTransforms, cx + nx * s, 0.126, cz + nz * s, 0.42, 0.014, 1.55, yaw);
        }
      }
    }
  }

  // Add complete continuous West Broad Sidewalk slab along extended Broad corridor (outside preserved review38 span in game mode)
  for (let x = -1240; x < 920; x += 240) {
    const cx = x + 120;
    if (gameIntegration?.preserveBroadCorridor && cx > -720 && cx < 390) continue;
    pushTr(walkTransforms, cx, -0.03, 8.4, 240, 0.34, 4.4, 0);
  }

  // Railway Corridors, North Broad Underpass & Viaduct Embankments (SEPTA / Reading)
  const railBedTransforms = [];
  const railSteelTransforms = [];
  const railGirderTransforms = [];
  const railPierTransforms = [];
  for (const rl of (dataset.railways || [])) {
    const mx = (rl.x0 + rl.x1) * 0.5, mz = (rl.z0 + rl.z1) * 0.5;
    const len = Math.hypot(rl.x1 - rl.x0, rl.z1 - rl.z0);
    if (len < 1.5) continue;
    const yaw = Math.atan2(rl.x1 - rl.x0, rl.z1 - rl.z0);
    const nx = Math.cos(yaw), nz = -Math.sin(yaw);
    // Reading Main Line passes UNDER North Broad St at North Broad Station (x in [-1110, -920], crossing Broad z in [-14, +14])
    const crossesBroadSpan = !rl.bridge && mx > -1115 && mx < -915 &&
      (Math.min(Math.abs(rl.z0), Math.abs(rl.z1)) < 16 || rl.z0 * rl.z1 <= 0);
    if (crossesBroadSpan) {
      // Render carved limestone portal parapet walls & corner granite pylons flanking Broad St underpass
      for (const sideZ of [-14.2, 14.2]) {
        const t = (sideZ - rl.z0) / (rl.z1 - rl.z0 || 1e-6);
        if (t >= 0 && t <= 1) {
          const px = rl.x0 + (rl.x1 - rl.x0) * t;
          pushTr(railPierTransforms, px, 0.70, sideZ, 7.2, 1.40, 0.72, 0);
          pushTr(railGirderTransforms, px, 1.46, sideZ, 7.6, 0.22, 0.90, 0);
          pushTr(railPierTransforms, px - 3.6, 1.05, sideZ, 0.95, 2.10, 1.05, 0);
          pushTr(railPierTransforms, px + 3.6, 1.05, sideZ, 0.95, 2.10, 1.05, 0);
        }
      }
      continue;
    }
    const bedY = rl.bridge ? 5.2 : 0.14;
    const bedH = rl.bridge ? 0.72 : 0.10;
    pushTr(railBedTransforms, mx, bedY, mz, 3.8, bedH, len + 0.4, yaw);
    pushTr(railSteelTransforms, mx + nx * 0.72, bedY + bedH * 0.5 + 0.06, mz + nz * 0.72, 0.14, 0.12, len + 0.2, yaw);
    pushTr(railSteelTransforms, mx - nx * 0.72, bedY + bedH * 0.5 + 0.06, mz - nz * 0.72, 0.14, 0.12, len + 0.2, yaw);
    if (rl.bridge) {
      // Flanking steel plate-girder webs + concrete support piers outside roadway centerline
      pushTr(railGirderTransforms, mx + nx * 2.05, bedY + 0.35, mz + nz * 2.05, 0.22, 1.42, len + 0.3, yaw);
      pushTr(railGirderTransforms, mx - nx * 2.05, bedY + 0.35, mz - nz * 2.05, 0.22, 1.42, len + 0.3, yaw);
      if (Math.abs(mz) > 12.5 && len >= 8) {
        pushTr(railPierTransforms, mx, (bedY - bedH * 0.5) * 0.5 - 0.1, mz, 3.4, bedY - bedH * 0.5 + 0.2, 1.15, yaw);
      }
    }
  }

  const streetsGroup = new T.Group();
  streetsGroup.name = 'expanded-streets-network';
  const roadBatch = makeBatch(T, 'expanded-roads-asphalt', unitBox, roadMat, roadTransforms, false);
  const walkBatch = makeBatch(T, 'expanded-sidewalks-concrete', unitBox, sidewalkMat, walkTransforms, false);
  const stripeBatch = makeBatch(T, 'expanded-road-stripes', unitBox, stripeMat, stripeTransforms, false);
  const railBedMat = new T.MeshStandardMaterial({ color: 0x5d5a53, roughness: 0.94, metalness: 0.05 });
  const railSteelMat = new T.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.52, metalness: 0.65 });
  const railGirderMat = new T.MeshStandardMaterial({ color: 0x363b40, roughness: 0.62, metalness: 0.45 });
  const railPierMat = new T.MeshStandardMaterial({ color: 0x8d887e, roughness: 0.90, metalness: 0.04 });
  const railBedBatch = makeBatch(T, 'expanded-rail-ballast', unitBox, railBedMat, railBedTransforms, false);
  const railSteelBatch = makeBatch(T, 'expanded-rail-tracks', unitBox, railSteelMat, railSteelTransforms, false);
  const railGirderBatch = makeBatch(T, 'expanded-rail-girders', unitBox, railGirderMat, railGirderTransforms, false);
  const railPierBatch = makeBatch(T, 'expanded-rail-piers', unitBox, railPierMat, railPierTransforms, false);
  if (walkBatch) streetsGroup.add(walkBatch);
  if (roadBatch) streetsGroup.add(roadBatch);
  if (stripeBatch) streetsGroup.add(stripeBatch);
  if (railBedBatch) streetsGroup.add(railBedBatch);
  if (railSteelBatch) streetsGroup.add(railSteelBatch);
  if (railGirderBatch) streetsGroup.add(railGirderBatch);
  if (railPierBatch) streetsGroup.add(railPierBatch);
  root.add(streetsGroup);

  // Merge Open Spaces (parks, sports courts, vacant parcels, parking lots) by ground material
  const openGeos = [];
  const lotFenceIronTr = [];
  const lotCurbStoneTr = [];
  const lotStripeWhiteTr = [];
  const parkColors = {
    'park-lawn': 0x3e5436,
    playground: 0x485c3d,
    'community-garden': 0x3a5234,
    'pitch-basketball': 0x394b57,
    'pitch-tennis': 0x375544,
    'pitch-baseball': 0x4a5e3c,
    'pitch-american_football': 0x3f5737,
    'parking-lot': 0x34373c,
    'vacant-lot': 0x4b5640
  };
  for (const op of dataset.openSpaces) {
    if (inPreservedBroadRoad(op.cx, op.cz)) continue;
    const isNearCorridor = Math.abs(op.cz) < 220 && op.cx > -950 && op.cx < 650;
    const baseHex = parkColors[op.kind] ?? 0x525947;
    // Slight realistic parcel variation for vacant meadow/gravel lots
    const hex = op.kind === 'vacant-lot' && ((Math.round(Math.abs(op.cx + op.cz)) % 3) === 0)
      ? 0x535c47
      : baseHex;
    const pad = buildGroundPatch(T, op.p, hex, op.kind === 'parking-lot' ? 0.112 : 0.116, 0.36);
    if (pad) openGeos.push(pad);

    // Street-level completeness (Milestone 4): curb aprons, wheel stops / stall striping, and lot perimeter fencing
    if (isNearCorridor && Array.isArray(op.p) && op.p.length >= 3) {
      if (op.kind === 'parking-lot') {
        const minX = Math.min(...op.p.map((p) => p[0])), maxX = Math.max(...op.p.map((p) => p[0]));
        const minZ = Math.min(...op.p.map((p) => p[1])), maxZ = Math.max(...op.p.map((p) => p[1]));
        const spanX = maxX - minX, spanZ = maxZ - minZ;
        if (spanX >= 9 && spanZ >= 9) {
          // Perimeter concrete wheel-curb borders + realistic parking stall paint lines
          for (let i = 0; i < op.p.length; i++) {
            const [ax, az] = op.p[i], [bx, bz] = op.p[(i + 1) % op.p.length];
            const len = Math.hypot(bx - ax, bz - az);
            if (len < 4.0) continue;
            const yaw = -Math.atan2(bz - az, bx - ax);
            pushTr(lotCurbStoneTr, (ax + bx) * 0.5, 0.15, (az + bz) * 0.5, len, 0.14, 0.22, yaw, 0xb6b2a6);
          }
          const stalls = Math.min(12, Math.floor((spanX - 4) / 3.1));
          for (let s = 1; s < stalls; s++) {
            const sx = minX + 2.0 + s * 3.1;
            pushTr(lotStripeWhiteTr, sx, 0.122, minZ + 3.4, 0.12, 0.02, 4.4, 0);
            if (spanZ >= 18) pushTr(lotStripeWhiteTr, sx, 0.122, maxZ - 3.4, 0.12, 0.02, 4.4, 0);
          }
        }
      } else if (op.kind === 'vacant-lot' && op.area >= 45) {
        // Low post-and-rail wood/chainlink edge along street-facing perimeter + concrete sidewalk apron
        let bestEdge = null;
        for (let i = 0; i < op.p.length; i++) {
          const [ax, az] = op.p[i], [bx, bz] = op.p[(i + 1) % op.p.length];
          const len = Math.hypot(bx - ax, bz - az);
          const mz = (az + bz) * 0.5;
          if (len >= 3.8 && (!bestEdge || Math.abs(mz) < Math.abs(bestEdge.mz))) {
            bestEdge = { ax, az, bx, bz, len, mz };
          }
        }
        if (bestEdge) {
          const { ax, az, bx, bz, len } = bestEdge;
          const yaw = -Math.atan2(bz - az, bx - ax);
          const posts = Math.min(8, Math.max(2, Math.round(len / 2.8) + 1));
          pushTr(lotCurbStoneTr, (ax + bx) * 0.5, 0.14, (az + bz) * 0.5, len, 0.12, 0.22, yaw, 0xb3afa3);
          pushTr(lotFenceIronTr, (ax + bx) * 0.5, 0.92, (az + bz) * 0.5, len, 0.06, 0.05, yaw, 0x3b4046);
          for (let p = 0; p < posts; p++) {
            const t = p / Math.max(1, posts - 1);
            pushTr(lotFenceIronTr, ax + (bx - ax) * t, 0.58, az + (bz - az) * t, 0.09, 1.04, 0.09, yaw, 0x3b4046);
          }
        }
      }
    }
  }
  const mergedOpen = mergeColoredGeometries(T, openGeos);
  if (mergedOpen) {
    const openMesh = new T.Mesh(mergedOpen, groundPadMat);
    openMesh.name = 'expanded-open-spaces-and-parks';
    root.add(openMesh);
  }
  const lotCurbMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.90, metalness: 0.02 });
  const lotFenceMat = new T.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.65, metalness: 0.45 });
  const lotStripeMat = new T.MeshStandardMaterial({ color: 0xd8d4c6, roughness: 0.85, metalness: 0.02 });
  if (patchMat) {
    patchMat(lotCurbMat, 'masonry', false);
    patchMat(lotFenceMat, 'masonry', false);
    patchMat(lotStripeMat, 'masonry', false);
  }
  const lotCurbBatch = makeBatch(T, 'expanded-lot-curbs', unitBox, lotCurbMat, lotCurbStoneTr, true);
  const lotFenceBatch = makeBatch(T, 'expanded-lot-fences', unitBox, lotFenceMat, lotFenceIronTr, false);
  const lotStripeBatch = makeBatch(T, 'expanded-lot-parking-stripes', unitBox, lotStripeMat, lotStripeWhiteTr, false);
  if (lotCurbBatch) root.add(lotCurbBatch);
  if (lotFenceBatch) root.add(lotFenceBatch);
  if (lotStripeBatch) root.add(lotStripeBatch);

  const corridorStreetscape = buildCorridorStreetscapeExtras(T, root, dataset, {
    buildGroundPatch,
    pushTr,
    makeBatch,
    mergeColoredGeometries,
    patchMat,
    unitBox
  });

  // Apply optional surface-realism shader or crater discard patch
  if (gameIntegration?.craterPatchFn) {
    gameIntegration.craterPatchFn(roadMat, 'expanded-road-crater');
    gameIntegration.craterPatchFn(sidewalkMat, 'expanded-walk-crater');
    gameIntegration.craterPatchFn(groundPadMat, 'expanded-open-crater');
  }
  onStreetsGroup?.(streetsGroup);

  // -------------------------------------------------------------------------
  // 3. REUSE ENVIRONMENTAL ASSET BANK ALONG WEST BROAD & PARKS
  // -------------------------------------------------------------------------
  const bank = envBankFactory ? envBankFactory(T, scene) : createStandaloneEnvBank(T);
  if (patchMat) {
    patchMat(baseTerrainMat, 'ground', false);
    patchMat(railBedMat, 'masonry', false);
    patchMat(railSteelMat, 'masonry', false);
    patchMat(railGirderMat, 'masonry', false);
    patchMat(railPierMat, 'masonry', false);
    patchMat(bank.mats.foliage, 'foliage', false);
    patchMat(bank.mats.woodBark, 'masonry', false);
  }
  const treeTrunkTransforms = [];
  const treeCanopyTransforms = [];
  const lampPostTransforms = [];
  const lampLuminaireTransforms = [];
  const treeFoliageShades = [0x3a5330, 0x476036, 0x55683c, 0x2f4627];

  const trunkGeo = new T.CylinderGeometry(0.14, 0.21, 3.1, 7);
  const crownGeo = createClusteredCrownGeo(T);

  // West Broad St Philadelphia Streetlights & Trees (z ~ +6.6 sidewalk, avoiding intersections & buildings)
  const crossApproxX = [-688, -544, -370, -196, -24, 152, 328];
  const nearCrossX = (px) => crossApproxX.some(cx => Math.abs(px - cx) < 16) || (px >= -314 && px <= -280);
  const propClearOfBuildings = (px, pz) => {
    const k = `${Math.floor(px / 40)},${Math.floor(pz / 40)}`;
    const list = neighborGrid.get(k);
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
  for (let x = -710; x <= 370; x += 26) {
    if (nearCrossX(x)) continue;
    // Keep clear of preserved C02 publicRealm / pedestrian lanes (z_game ~ 29 => z_viewer ~ 6.94)
    if (gameIntegration?.preserveBroadCorridor) continue;
    if (propClearOfBuildings(x, 6.6)) {
      pushTr(lampPostTransforms, x, 3.25, 6.6, 0.16, 6.5, 0.16, 0);
      pushTr(lampLuminaireTransforms, x, 6.45, 6.1, 0.72, 0.16, 0.34, 0);
    }
    if ((Math.abs(x) % 52) < 26 && propClearOfBuildings(x + 12, 6.8)) {
      pushTr(treeTrunkTransforms, x + 12, 1.65, 6.8, 1, 1, 1, 0);
      pushTr(treeCanopyTransforms, x + 12, 3.85, 6.8, 1.0, 0.92, 1.0, (x % 6) * 0.5, 0x4b6a3b);
    }
  }
  // Trees in parks & playgrounds
  for (const op of dataset.openSpaces) {
    if (!op.kind.startsWith('park') && op.kind !== 'playground' && op.kind !== 'community-garden') continue;
    for (const [ti, [ox, oz]] of [[-8, -6], [7, 5], [-5, 9]].entries()) {
      const shade = treeFoliageShades[Math.abs(Math.round(op.cx + ox + ti)) % treeFoliageShades.length];
      pushTr(treeTrunkTransforms, op.cx + ox, 1.65, op.cz + oz, 1, 1, 1, 0);
      pushTr(treeCanopyTransforms, op.cx + ox, 3.85, op.cz + oz, 1.05, 0.92, 1.05, ox * 0.45, shade);
    }
  }

  const propsGroup = new T.Group();
  propsGroup.name = 'expanded-env-props';
  const postBatch = makeBatch(T, 'west-broad-lamp-posts', unitBox, bank.mats.darkIron, lampPostTransforms, false);
  const lumBatch = makeBatch(T, 'west-broad-luminaires', unitBox, bank.mats.streetLuminaire, lampLuminaireTransforms, false);
  const trunkBatch = makeBatch(T, 'expanded-tree-trunks', trunkGeo, bank.mats.woodBark, treeTrunkTransforms, false);
  const crownBatch = makeBatch(T, 'expanded-tree-crowns', crownGeo, bank.mats.foliage, treeCanopyTransforms, true);
  if (postBatch) propsGroup.add(postBatch);
  if (lumBatch) propsGroup.add(lumBatch);
  if (trunkBatch) propsGroup.add(trunkBatch);
  if (crownBatch) propsGroup.add(crownBatch);
  root.add(propsGroup);

  // Reuse environmental bank styles for instanced West Broad parked fleet (zero three/addons dependency)
  const carPalette = [0xb8bec4, 0x454f59, 0xe6e7e2, 0x1e2733, 0x6e2428, 0x223b5a, 0x2c4738, 0xb5a68e];
  const carBodyTr = [];
  const carCabinTr = [];
  const carWheelTr = [];
  const carHeadTr = [];
  const carTailTr = [];
  let parkedWestCount = 0;
  for (let x = -660; x <= 320; x += 15.5) {
    if (nearCrossX(x)) continue;
    if (gameIntegration?.preserveBroadCorridor) continue;
    parkedWestCount++;
    const idx = Math.abs(Math.round(x));
    const isVan = idx % 5 === 0;
    const isSuv = idx % 3 === 0 && !isVan;
    const len = isVan ? 5.1 : isSuv ? 4.65 : 4.35;
    const wid = isVan ? 1.98 : isSuv ? 1.90 : 1.80;
    const col = carPalette[idx % carPalette.length];
    const cz = 4.45;
    pushTr(carBodyTr, x, 0.56, cz, len, isVan ? 0.92 : 0.68, wid, 0, col);
    pushTr(carCabinTr, x + (isVan ? -0.35 : 0.25), isVan ? 1.48 : 1.14, cz, isVan ? len * 0.72 : len * 0.50, isVan ? 0.96 : 0.54, wid * 0.86, 0);
    for (const dxw of [-len * 0.30, len * 0.30]) {
      for (const dzw of [-wid * 0.44, wid * 0.44]) {
        pushTr(carWheelTr, x + dxw, 0.34, cz + dzw, 0.62, 0.52, 0.22, 0);
      }
    }
    pushTr(carHeadTr, x - len * 0.49, 0.56, cz - wid * 0.32, 0.08, 0.16, 0.26, 0);
    pushTr(carHeadTr, x - len * 0.49, 0.56, cz + wid * 0.32, 0.08, 0.16, 0.26, 0);
    pushTr(carTailTr, x + len * 0.49, 0.58, cz - wid * 0.32, 0.08, 0.16, 0.24, 0);
    pushTr(carTailTr, x + len * 0.49, 0.58, cz + wid * 0.32, 0.08, 0.16, 0.24, 0);
  }
  const vehicleBodyMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.32 });
  const vehicleGlassMat = new T.MeshStandardMaterial({ color: 0x26323c, roughness: 0.18, metalness: 0.35 });
  const tireMat = new T.MeshStandardMaterial({ color: 0x202225, roughness: 0.88, metalness: 0.05 });
  const headlampMat = new T.MeshStandardMaterial({ color: 0xf0ead6, emissive: 0xfff0c2, emissiveIntensity: 0.1, roughness: 0.25 });
  const taillampMat = new T.MeshStandardMaterial({ color: 0x6e1e1e, emissive: 0xff2b22, emissiveIntensity: 0.1, roughness: 0.35 });
  const parkedGroup = new T.Group();
  parkedGroup.name = 'expanded-west-broad-parked-vehicles';
  const cbBatch = makeBatch(T, 'west-parked-bodies', unitBox, vehicleBodyMat, carBodyTr, true);
  const ccBatch = makeBatch(T, 'west-parked-cabins', unitBox, vehicleGlassMat, carCabinTr, false);
  const cwBatch = makeBatch(T, 'west-parked-wheels', unitBox, tireMat, carWheelTr, false);
  const chBatch = makeBatch(T, 'west-parked-headlamps', unitBox, headlampMat, carHeadTr, false);
  const ctBatch = makeBatch(T, 'west-parked-taillamps', unitBox, taillampMat, carTailTr, false);
  for (const b of [cbBatch, ccBatch, cwBatch, chBatch, ctBatch]) if (b) parkedGroup.add(b);
  root.add(parkedGroup);

  // -------------------------------------------------------------------------
  // 4. DISTANCE LOD, FRUSTUM SECTOR CULLING & NIGHT SYNC
  // -------------------------------------------------------------------------
  const sectorBoxes = new Map();
  for (const sec of allBuckets) {
    sectorBoxes.set(
      sec.key,
      new T.Box3(
        new T.Vector3(sec.minX, -2, sec.minZ),
        new T.Vector3(sec.maxX, 72, sec.maxZ)
      )
    );
  }

  const lodFrustum = new T.Frustum();
  const lodProj = new T.Matrix4();
  const lodWorldBox = new T.Box3();
  let lastCorridorVisible = true;
  let lastCulledFrustumCount = 0;

  const updateLOD = (camX = -256, camZ = 0, viewSpan = 120, lodOpts = null) => {
    const wideOverview = viewSpan > 620;
    const maxDist = lodOpts?.maxDist ?? 1450;
    const detailDist = lodOpts?.detailDist ?? 480;
    const camera = lodOpts?.camera ?? null;
    const showCorridor = lodOpts?.showCorridor ?? true;

    corridorOccluderGroup.visible = !!(showCorridor || gameIntegration?.smoothCorridorEye);
    lastCorridorVisible = corridorOccluderGroup.visible;

    let hasFrustum = false;
    if (camera && camera.projectionMatrix && camera.matrixWorldInverse) {
      root.updateWorldMatrix(true, false);
      lodProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      lodFrustum.setFromProjectionMatrix(lodProj);
      hasFrustum = true;
    }

    lastCulledFrustumCount = 0;
    for (const sec of sectorMap.values()) {
      const dx = camX < sec.minX ? sec.minX - camX : camX > sec.maxX ? camX - sec.maxX : 0;
      const dz = camZ < sec.minZ ? sec.minZ - camZ : camZ > sec.maxZ ? camZ - sec.maxZ : 0;
      const dist = Math.hypot(dx, dz);
      let visible = dist < maxDist;
      if (visible && hasFrustum) {
        lodWorldBox.copy(sectorBoxes.get(sec.key)).applyMatrix4(root.matrixWorld);
        if (!lodFrustum.intersectsBox(lodWorldBox)) {
          visible = false;
          lastCulledFrustumCount++;
        }
      }
      sec.group.visible = visible;
      sec.detailGroup.visible = visible && !wideOverview && dist < detailDist;
      if (sec.litGroup) sec.litGroup.visible = visible && dist < 1150;
    }
    if (corridorOccluderGroup.visible) {
      corridorOccluderBucket.detailGroup.visible = !wideOverview;
      if (corridorOccluderBucket.litGroup) corridorOccluderBucket.litGroup.visible = true;
    }
    parkedGroup.visible = !wideOverview && !gameIntegration?.preserveBroadCorridor;
  };

  const setNight = (isNight, roomsOn = true) => {
    const d = typeof isNight === 'number' ? Math.max(0, Math.min(1, isNight)) : isNight ? 1 : 0;
    const activeGlow = d > 0.18 && roomsOn ? Math.max(0, (d - 0.18) / 0.82) : 0;
    litGlassMat.emissiveIntensity = activeGlow * 1.60;
    if (corridorMats?.litGlassMat) corridorMats.litGlassMat.emissiveIntensity = activeGlow * 1.60;
    shopInteriorMat.emissiveIntensity = 0.28 + d * 1.35;
    if (corridorMats?.shopInteriorMat) corridorMats.shopInteriorMat.emissiveIntensity = 0.28 + d * 1.35;
    corridorStreetscape?.setNight?.(d);
    marqueeGlowMat.emissiveIntensity = 0.25 + d * 1.45;
    if (corridorMats?.marqueeGlowMat) corridorMats.marqueeGlowMat.emissiveIntensity = 0.25 + d * 1.45;
    landmarksSystem.setNight(d);
    corridorLandmarksSystem?.setNight(d);
    bank.mats.streetLuminaire.emissiveIntensity = 0.2 + d * 2.4;
    headlampMat.emissiveIntensity = 0.1 + d * 1.5;
    taillampMat.emissiveIntensity = 0.1 + d * 1.2;
    baseTerrainMat.color.setRGB(
      0.56 - d * 0.35,
      0.544 - d * 0.325,
      0.495 - d * 0.255
    );
    onNight?.(d);
  };

  updateLOD(-256, 0, 120);

  return {
    root,
    corridorOccluderGroup,
    sectors: [...sectorMap.values()],
    parkedGroup,
    updateLOD,
    setNight,
    stats() {
      let visibleSectors = 0, detailedSectors = 0;
      for (const s of sectorMap.values()) {
        if (s.group.visible) visibleSectors++;
        if (s.group.visible && s.detailGroup.visible) detailedSectors++;
      }
      return {
        addedBuildings: activeBuildings.length,
        datasetTotalBuildings: dataset.counts.totalAddedBuildings,
        excludedDestructibleCount,
        zones: dataset.counts.zones,
        zoneARefinedCount,
        zoneATemplatedCount,
        zoneALandmarkCount,
        zoneAAccessoryCount,
        rowhousesTemplatedCount,
        landmarksReconstructedCount: landmarksSystem.reconstructedCount + (corridorLandmarksSystem?.reconstructedCount || 0),
        roadSegments: dataset.counts.roadSegments,
        railSegments: (dataset.railways || []).length,
        openSpaces: dataset.counts.openSpaces,
        parkedWestBroad: parkedWestCount,
        sectorCount: sectorMap.size,
        visibleSectors,
        detailedSectors,
        frustumCulledSectors: lastCulledFrustumCount,
        corridorOccluderVisible: lastCorridorVisible
      };
    },
    dispose() {
      landmarksSystem.dispose();
      corridorLandmarksSystem?.dispose();
      bank.dispose();
      ironRailingMat.dispose();
      awningMat.dispose();
      vehicleBodyMat.dispose();
      vehicleGlassMat.dispose();
      tireMat.dispose();
      headlampMat.dispose();
      taillampMat.dispose();
      unitBox.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
      baseTerrainGroup.traverse(o => { if (o.isMesh) o.geometry?.dispose(); });
      vertexWallMat.dispose();
      groundPadMat.dispose();
      dayGlassMat.dispose();
      shopGlassMat.dispose();
      shopInteriorMat.dispose();
      litGlassMat.dispose();
      corridorStreetscape?.dispose?.();
      trimMat.dispose();
      roofUnitMat.dispose();
      roadMat.dispose();
      sidewalkMat.dispose();
      stripeMat.dispose();
      railBedMat.dispose();
      railSteelMat.dispose();
      railGirderMat.dispose();
      railPierMat.dispose();
      marqueeGlowMat.dispose();
      baseTerrainMat.dispose();
      lotCurbMat.dispose();
      lotFenceMat.dispose();
      lotStripeMat.dispose();
      if (corridorMats) {
        for (const m of Object.values(corridorMats)) m.dispose();
      }
      root.clear();
    }
  };
}
