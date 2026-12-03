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

import { createEnvironmentalMaterialBank } from '../src/rendering/environment/environmental-atlases.js';
import { applyEnvironmentalSurfaceRealism } from '../src/rendering/environment/surface-realism.js';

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

/** Build vertex-colored ExtrudeGeometry for a building polygon with subtle base AO & roof shade. */
function buildColoredExtrusion(T, ring, height, wallHex, roofHex, baseY = 0) {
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
  const wc = new T.Color(wallHex);
  const rc = new T.Color(roofHex);

  for (let i = 0; i < pos.count; i++) {
    const ny = nrm.getY(i);
    const py = pos.getY(i);
    if (ny > 0.65) {
      cols[i * 3] = rc.r;
      cols[i * 3 + 1] = rc.g;
      cols[i * 3 + 2] = rc.b;
    } else {
      // Subtle grounded darkening at sidewalk level + slight sun/eave lift
      const ao = py < 1.2 ? 0.84 : py > height - 0.8 ? 1.05 : 1.0;
      const sideShade = Math.abs(nrm.getZ(i)) > 0.6 ? 0.94 : 1.0;
      const mul = ao * sideShade;
      cols[i * 3] = Math.min(1, wc.r * mul);
      cols[i * 3 + 1] = Math.min(1, wc.g * mul);
      cols[i * 3 + 2] = Math.min(1, wc.b * mul);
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
    if (withColors && transforms[i].c !== undefined) {
      im.setColorAt(i, col.setHex(transforms[i].c));
    }
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.computeBoundingSphere();
  return im;
}

/**
 * Builds and mounts the entire expanded neighborhood geometry, street network,
 * parks/open spaces, landmarks, and West Broad environmental props into `scene`.
 */
export function buildExpandedNeighborhoodLayer(T, scene, dataset, { onNight = null } = {}) {
  const root = new T.Group();
  root.name = 'expanded-neighborhood-root';
  scene.add(root);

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
      group.add(shellGroup, detailGroup);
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
        wallGeos: [],
        winMatrices: [],
        litWinMatrices: [],
        trimTransforms: [],
        stoopTransforms: [],
        doorTransforms: [],
        roofUnitMatrices: []
      });
    }
  }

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
    roughness: 0.25,
    metalness: 0.22
  });
  const litGlassMat = new T.MeshStandardMaterial({
    color: 0x3b4d58,
    emissive: 0xffe09a,
    emissiveIntensity: 0.0,
    roughness: 0.25,
    metalness: 0.15
  });
  const trimMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.04
  });
  const roofUnitMat = new T.MeshStandardMaterial({
    color: 0x9aa09a,
    roughness: 0.65,
    metalness: 0.28
  });
  const roadMat = new T.MeshStandardMaterial({
    name: 'expanded-asphalt',
    color: 0x45494d,
    roughness: 0.88,
    metalness: 0.04
  });
  const sidewalkMat = new T.MeshStandardMaterial({
    name: 'expanded-concrete',
    color: 0xbcb9ad,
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

  // Base expanded Philadelphia terrain platform well below existing aerial (y=+0.10)
  const baseTerrainGeo = new T.PlaneGeometry(2360, 1700);
  baseTerrainGeo.rotateX(-Math.PI * 0.5);
  const baseTerrainMat = new T.MeshStandardMaterial({
    color: 0x999588,
    roughness: 0.96,
    metalness: 0.0
  });
  const baseTerrain = new T.Mesh(baseTerrainGeo, baseTerrainMat);
  baseTerrain.position.set(-140, -0.24, 0);
  baseTerrain.name = 'expanded-urban-terrain-base';
  root.add(baseTerrain);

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
  const roofShades = [0x505358, 0x5c5e62, 0x46484d, 0x625e57];
  const landmarkGroup = new T.Group();
  landmarkGroup.name = 'expanded-landmarks';
  root.add(landmarkGroup);

  for (const b of dataset.buildings) {
    const secKey = sectorFor(b.cx, b.cz);
    const sec = sectorMap.get(secKey);
    const roofHex = b.kind === 'church' ? 0x454952 : roofShades[b.seed % roofShades.length];

    const ext = buildColoredExtrusion(T, b.p, b.h, b.c, roofHex, 0);
    if (ext) sec.wallGeos.push(ext);

    // Zone C keeps pure batched extruded shells + occasional tall-tower glass bands
    if (b.zone === 'C') {
      if (b.h >= 24 && b.p.length >= 4) {
        // Horizontal architectural spandrel ring on tall Zone C landmarks (SERC / Gladfelter / Eng)
        const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
        for (let i = 0; i < b.p.length; i++) {
          const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
          const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
          if (len < 12) continue;
          const yaw = -Math.atan2(dz, dx);
          const nx = (dz / len) * areaSign, nz = (-dx / len) * areaSign;
          for (let lv = 2; lv < b.stories - 1; lv += 2) {
            const wy = (lv + 0.5) * (b.h / b.stories);
            pushTr(
              sec.winMatrices,
              (ax + bx) * 0.5 + nx * 0.12,
              wy,
              (az + bz) * 0.5 + nz * 0.12,
              len * 0.86,
              1.35,
              0.18,
              yaw
            );
          }
        }
      }
      continue;
    }

    // Zone A & B architectural detailing:
    // Parapet trim lip & roof equipment on Zone A / B commercial, institutional, multi-story
    if (b.zone === 'A' || b.kind !== 'rowhouse') {
      const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
      for (let i = 0; i < b.p.length; i++) {
        const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
        const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
        if (len < 3.0) continue;
        const yaw = -Math.atan2(dz, dx);
        const nx = (dz / len) * areaSign, nz = (-dx / len) * areaSign;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;

        // Top masonry cornice / coping on primary & wide edges
        if (len >= 3.6) {
          pushTr(sec.trimTransforms, mx + nx * 0.12, b.h - 0.12, mz + nz * 0.12, len + 0.12, 0.34, 0.28, yaw, b.tc);
        }

        // Only add multi-story fenestration on exterior street-facing / exposed edges
        const isPartyWallGuess = b.kind === 'rowhouse' && len > Math.min(b.w, b.d) * 1.45;
        if (isPartyWallGuess) continue;

        const baySpacing = b.kind === 'institutional' || b.kind === 'commercial' ? 3.2 : 2.15;
        const bays = Math.min(12, Math.max(1, Math.floor((len - 0.8) / baySpacing)));
        const levels = Math.min(11, Math.max(1, b.stories));
        const floorH = b.h / levels;
        const isBroadSide = Math.abs(nz) > 0.65 || len > 9.5;
        if (!isBroadSide && b.zone === 'B') continue;

        for (let lv = 0; lv < levels; lv++) {
          const wy = (lv + 0.54) * floorH;
          if (lv === 0 && (b.kind === 'commercial' || b.kind === 'mixed-apartment')) {
            // Storefront transom band + ground display glass
            pushTr(sec.winMatrices, mx + nx * 0.10, floorH * 0.45, mz + nz * 0.10, Math.min(len * 0.82, bays * baySpacing), floorH * 0.64, 0.16, yaw);
            pushTr(sec.trimTransforms, mx + nx * 0.16, floorH * 0.86, mz + nz * 0.16, len * 0.90, 0.26, 0.32, yaw, b.ac);
            continue;
          }
          for (let k = 0; k < bays; k++) {
            const t = (k + 0.5) / bays;
            const px = ax + dx * t, pz = az + dz * t;
            const winW = Math.min(1.18, (len / bays) * 0.50);
            const winH = Math.min(1.75, floorH * 0.52);
            const isLit = ((b.seed + lv * 7 + k * 13) % 5) === 0;
            pushTr(isLit ? sec.litWinMatrices : sec.winMatrices, px + nx * 0.08, wy, pz + nz * 0.08, winW, winH, 0.14, yaw);
            if (b.zone === 'A') {
              // Limestone / stone window lintel header & sill on Zone A facades
              pushTr(sec.trimTransforms, px + nx * 0.11, wy + winH * 0.54, pz + nz * 0.11, winW * 1.12, 0.14, 0.18, yaw, b.tc);
            }
          }
        }

        // Rowhouse ground-floor entrance steps & door in Zone A
        if (b.zone === 'A' && b.kind === 'rowhouse' && len >= 3.4 && len <= 7.8) {
          const dShift = (b.seed % 2 === 0 ? -0.26 : 0.26) * len;
          const dxDoor = mx + (dx / len) * dShift, dzDoor = mz + (dz / len) * dShift;
          pushTr(sec.doorTransforms, dxDoor + nx * 0.09, 1.15, dzDoor + nz * 0.09, 0.96, 2.25, 0.18, yaw, b.ac);
          pushTr(sec.stoopTransforms, dxDoor + nx * 0.52, 0.26, dzDoor + nz * 0.52, 1.35, 0.52, 0.88, yaw, 0xb8b2a5);
        }
      }
    }

    // Rooftop HVAC & mechanical bulkheads on larger Zone A/B structures (strictly inside footprint)
    if (b.area >= 220 && b.h >= 6.0 && b.kind !== 'church') {
      if (pointInRing(b.cx, b.cz, b.p)) {
        pushTr(sec.roofUnitMatrices, b.cx, b.h + 0.52, b.cz, Math.min(3.4, b.w * 0.24), 1.04, Math.min(3.0, b.d * 0.22));
      }
      const rx2 = b.cx + b.w * 0.14, rz2 = b.cz - b.d * 0.14;
      if (b.area >= 700 && pointInRing(rx2, rz2, b.p)) {
        pushTr(sec.roofUnitMatrices, rx2, b.h + 0.85, rz2, Math.min(4.8, b.w * 0.20), 1.7, Math.min(4.4, b.d * 0.20));
      }
    }

    // Specific Recognizable Landmarks (Uptown Theater, Churches, Broad Station)
    if (b.kind === 'landmark-theater') {
      // 2240-48 N BROAD ST — Historic Uptown Theater Art Deco Pylon Tower + Cantilevered Marquee over Broad St sidewalk
      const frontEdgeZ = Math.min(...b.p.map(pt => pt[1]));
      const frontCenterX = b.p.filter(pt => pt[1] < frontEdgeZ + 6).reduce((s, pt, _, a) => s + pt[0] / a.length, 0) || b.cx;
      const tower = new T.Mesh(new T.BoxGeometry(3.4, 8.2, 4.4), new T.MeshStandardMaterial({ color: 0xd6c7ae, roughness: 0.72 }));
      tower.position.set(frontCenterX, b.h + 3.6, frontEdgeZ + 5.0);
      const blade = new T.Mesh(new T.BoxGeometry(0.68, 12.5, 1.5), marqueeGlowMat);
      blade.position.set(frontCenterX, Math.min(b.h - 2.0, 22.0), frontEdgeZ + 0.6);
      const marquee = new T.Mesh(new T.BoxGeometry(11.5, 1.45, 3.2), marqueeGlowMat);
      marquee.position.set(frontCenterX, 4.4, frontEdgeZ - 0.8);
      landmarkGroup.add(tower, blade, marquee);
    } else if (b.kind === 'church' && b.zone !== 'C') {
      // Corner spire anchored safely inside the church footprint
      let sx = b.cx - b.w * 0.20, sz = b.cz + b.d * 0.20;
      if (!pointInRing(sx, sz, b.p)) { sx = b.cx; sz = b.cz; }
      if (pointInRing(sx, sz, b.p)) {
        const spireBase = new T.Mesh(new T.BoxGeometry(3.0, 4.0, 3.0), new T.MeshStandardMaterial({ color: b.tc, roughness: 0.85 }));
        spireBase.position.set(sx, b.h + 1.9, sz);
        const spireCone = new T.Mesh(new T.ConeGeometry(2.0, 5.2, 4), new T.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.75 }));
        spireCone.rotation.y = Math.PI * 0.25;
        spireCone.position.set(sx, b.h + 6.4, sz);
        landmarkGroup.add(spireBase, spireCone);
      }
    } else if (b.kind === 'landmark-station') {
      // 2601 N Broad St Station — Classical limestone cornice portico columns
      const southZ = Math.max(...b.p.map(pt => pt[1]));
      const entablature = new T.Mesh(new T.BoxGeometry(20.0, 2.2, 3.0), new T.MeshStandardMaterial({ color: 0xcfc7b4, roughness: 0.8 }));
      entablature.position.set(b.cx, 11.2, southZ + 0.8);
      landmarkGroup.add(entablature);
    }
  }

  // Finalize batched sector meshes & InstancedMeshes
  for (const sec of sectorMap.values()) {
    const mergedShell = mergeColoredGeometries(T, sec.wallGeos);
    if (mergedShell) {
      const m = new T.Mesh(mergedShell, vertexWallMat);
      m.name = `sector-shells-${sec.key}`;
      sec.shellGroup.add(m);
    }
    const addInst = (name, mat, list, useColor = false) => {
      const im = makeBatch(T, `${name}-${sec.key}`, unitBox, mat, list, useColor);
      if (im) sec.detailGroup.add(im);
    };
    addInst('windows', dayGlassMat, sec.winMatrices, false);
    addInst('windows-lit', litGlassMat, sec.litWinMatrices, false);
    addInst('trim-lintels', trimMat, sec.trimTransforms, true);
    addInst('doors', trimMat, sec.doorTransforms, true);
    addInst('stoops', trimMat, sec.stoopTransforms, true);
    addInst('roof-equipment', roofUnitMat, sec.roofUnitMatrices, false);
  }

  // -------------------------------------------------------------------------
  // 2. EXPANDED STREETS, SIDEWALKS & REAL OPEN SPACES (Parks, Pitches, Lots)
  // -------------------------------------------------------------------------
  const roadTransforms = [];
  const walkTransforms = [];
  const stripeTransforms = [];

  for (const r of dataset.roads) {
    const mx = (r.x0 + r.x1) * 0.5, mz = (r.z0 + r.z1) * 0.5;
    if (inPreservedBroadRoad(mx, mz) && /Broad/i.test(r.name)) continue;
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    const yaw = Math.atan2(r.x1 - r.x0, r.z1 - r.z0);
    // Road asphalt slab cleanly at topY = 0.120 (above aerial 0.10 & open spaces 0.112)
    pushTr(roadTransforms, mx, 0.065, mz, r.w, 0.11, len + 0.6, yaw);

    // Flanking left/right concrete sidewalk curbs (never spanning across the asphalt!)
    const outsideAerialRoad = mx < -718 || mx > 388 || mz < -112 || mz > 6;
    if (outsideAerialRoad && r.w >= 9.0 && len >= 8) {
      const nx = Math.cos(yaw), nz = -Math.sin(yaw);
      const off = r.w * 0.5 + 1.35;
      pushTr(walkTransforms, mx + nx * off, 0.066, mz + nz * off, 2.7, 0.145, len + 0.2, yaw);
      pushTr(walkTransforms, mx - nx * off, 0.066, mz - nz * off, 2.7, 0.145, len + 0.2, yaw);
      if (r.w >= 13.0 && len >= 14) {
        for (let d = -len * 0.35; d <= len * 0.35; d += 9.0) {
          pushTr(stripeTransforms, mx + Math.sin(yaw) * d, 0.128, mz + Math.cos(yaw) * d, 0.16, 0.015, 3.6, yaw);
        }
      }
    }
  }

  // Add complete continuous West Broad Sidewalk slab along extended Broad corridor (`z ~ +6..+10.5`)
  for (let x = -1240; x < 920; x += 240) {
    pushTr(walkTransforms, x + 120, 0.072, 8.4, 240, 0.145, 4.4, 0);
  }

  // Railway Corridors & Viaduct Embankments (SEPTA Regional Rail / North Broad / North Phila)
  const railBedTransforms = [];
  const railSteelTransforms = [];
  for (const rl of (dataset.railways || [])) {
    const mx = (rl.x0 + rl.x1) * 0.5, mz = (rl.z0 + rl.z1) * 0.5;
    const len = Math.hypot(rl.x1 - rl.x0, rl.z1 - rl.z0);
    if (len < 1.5) continue;
    const yaw = Math.atan2(rl.x1 - rl.x0, rl.z1 - rl.z0);
    const nx = Math.cos(yaw), nz = -Math.sin(yaw);
    const bedY = rl.bridge ? 5.2 : 0.16;
    const bedH = rl.bridge ? 0.72 : 0.14;
    pushTr(railBedTransforms, mx, bedY, mz, 3.8, bedH, len + 0.4, yaw);
    pushTr(railSteelTransforms, mx + nx * 0.72, bedY + bedH * 0.5 + 0.06, mz + nz * 0.72, 0.14, 0.12, len + 0.2, yaw);
    pushTr(railSteelTransforms, mx - nx * 0.72, bedY + bedH * 0.5 + 0.06, mz - nz * 0.72, 0.14, 0.12, len + 0.2, yaw);
  }

  const streetsGroup = new T.Group();
  streetsGroup.name = 'expanded-streets-network';
  const roadBatch = makeBatch(T, 'expanded-roads-asphalt', unitBox, roadMat, roadTransforms, false);
  const walkBatch = makeBatch(T, 'expanded-sidewalks-concrete', unitBox, sidewalkMat, walkTransforms, false);
  const stripeBatch = makeBatch(T, 'expanded-road-stripes', unitBox, stripeMat, stripeTransforms, false);
  const railBedMat = new T.MeshStandardMaterial({ color: 0x5d5a53, roughness: 0.94, metalness: 0.05 });
  const railSteelMat = new T.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.52, metalness: 0.65 });
  const railBedBatch = makeBatch(T, 'expanded-rail-ballast', unitBox, railBedMat, railBedTransforms, false);
  const railSteelBatch = makeBatch(T, 'expanded-rail-tracks', unitBox, railSteelMat, railSteelTransforms, false);
  if (walkBatch) streetsGroup.add(walkBatch);
  if (roadBatch) streetsGroup.add(roadBatch);
  if (stripeBatch) streetsGroup.add(stripeBatch);
  if (railBedBatch) streetsGroup.add(railBedBatch);
  if (railSteelBatch) streetsGroup.add(railSteelBatch);
  root.add(streetsGroup);

  // Merge Open Spaces (parks, sports courts, vacant parcels, parking lots) by ground material
  const openGeos = [];
  const parkColors = {
    'park-lawn': 0x4c6e42,
    playground: 0x5c7c4a,
    'community-garden': 0x4a6b3d,
    'pitch-basketball': 0x3b5d6c,
    'pitch-tennis': 0x3c694f,
    'pitch-baseball': 0x5c7d48,
    'pitch-american_football': 0x48703d,
    'parking-lot': 0x3d4145,
    'vacant-lot': 0x737760
  };
  for (const op of dataset.openSpaces) {
    if (inPreservedBroadRoad(op.cx, op.cz)) continue;
    const hex = parkColors[op.kind] ?? 0x67715c;
    const pad = buildGroundPatch(T, op.p, hex, op.kind === 'parking-lot' ? 0.110 : 0.114, 0.045);
    if (pad) openGeos.push(pad);
  }
  const mergedOpen = mergeColoredGeometries(T, openGeos);
  if (mergedOpen) {
    const openMesh = new T.Mesh(mergedOpen, groundPadMat);
    openMesh.name = 'expanded-open-spaces-and-parks';
    root.add(openMesh);
  }

  // Apply existing World-Space Surface Realism shader to newly expanded roads & sidewalks!
  applyEnvironmentalSurfaceRealism(streetsGroup);

  // -------------------------------------------------------------------------
  // 3. REUSE ENVIRONMENTAL ASSET BANK ALONG WEST BROAD & PARKS
  // -------------------------------------------------------------------------
  const bank = createEnvironmentalMaterialBank(T, scene);
  const treeTrunkTransforms = [];
  const treeCanopyTransforms = [];
  const lampPostTransforms = [];
  const lampLuminaireTransforms = [];

  const trunkGeo = new T.CylinderGeometry(0.14, 0.19, 3.1, 7);
  const crownGeo = new T.IcosahedronGeometry(1.75, 1);

  // West Broad St Philadelphia Streetlights & Trees (z ~ +6.6 sidewalk, avoiding intersections)
  const crossApproxX = [-688, -544, -370, -196, -24, 152, 328];
  const nearCrossX = (px) => crossApproxX.some(cx => Math.abs(px - cx) < 16);
  for (let x = -710; x <= 370; x += 26) {
    if (nearCrossX(x)) continue;
    pushTr(lampPostTransforms, x, 3.25, 6.6, 0.16, 6.5, 0.16, 0);
    pushTr(lampLuminaireTransforms, x, 6.45, 6.1, 0.72, 0.16, 0.34, 0);
    if ((Math.abs(x) % 52) < 26) {
      pushTr(treeTrunkTransforms, x + 12, 1.65, 6.8, 1, 1, 1, 0);
      pushTr(treeCanopyTransforms, x + 12, 3.85, 6.8, 1.0, 0.92, 1.0, (x % 6) * 0.5, 0x4b6a3b);
    }
  }
  // Trees in parks & playgrounds
  for (const op of dataset.openSpaces) {
    if (!op.kind.startsWith('park') && op.kind !== 'playground' && op.kind !== 'community-garden') continue;
    for (const [ox, oz] of [[-8, -6], [7, 5], [-5, 9]]) {
      pushTr(treeTrunkTransforms, op.cx + ox, 1.65, op.cz + oz, 1, 1, 1, 0);
      pushTr(treeCanopyTransforms, op.cx + ox, 3.85, op.cz + oz, 1.1, 0.95, 1.1, ox * 0.3, 0x456537);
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
  // 4. DISTANCE LOD & NIGHT SYNC
  // -------------------------------------------------------------------------
  const updateLOD = (camX = -256, camZ = 0, viewSpan = 120) => {
    const wideOverview = viewSpan > 620;
    for (const sec of sectorMap.values()) {
      const dx = camX < sec.minX ? sec.minX - camX : camX > sec.maxX ? camX - sec.maxX : 0;
      const dz = camZ < sec.minZ ? sec.minZ - camZ : camZ > sec.maxZ ? camZ - sec.maxZ : 0;
      const dist = Math.hypot(dx, dz);
      sec.group.visible = dist < 1450;
      sec.detailGroup.visible = !wideOverview && dist < 480;
    }
    parkedGroup.visible = !wideOverview;
  };

  const setNight = (isNight, roomsOn = true) => {
    const d = isNight ? 1 : 0;
    litGlassMat.emissiveIntensity = isNight && roomsOn ? 0.92 : 0.0;
    marqueeGlowMat.emissiveIntensity = isNight ? 1.45 : 0.25;
    bank.mats.streetLuminaire.emissiveIntensity = 0.2 + d * 2.2;
    headlampMat.emissiveIntensity = 0.1 + d * 1.4;
    taillampMat.emissiveIntensity = 0.1 + d * 1.1;
    baseTerrainMat.color.setHex(isNight ? 0x3b3d42 : 0x999588);
    onNight?.(isNight);
  };

  updateLOD(-256, 0, 120);

  return {
    root,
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
        addedBuildings: dataset.counts.totalAddedBuildings,
        zones: dataset.counts.zones,
        roadSegments: dataset.counts.roadSegments,
        openSpaces: dataset.counts.openSpaces,
        parkedWestBroad: parkedWestCount,
        sectorCount: sectorMap.size,
        visibleSectors,
        detailedSectors
      };
    },
    dispose() {
      bank.dispose();
      vehicleBodyMat.dispose();
      vehicleGlassMat.dispose();
      tireMat.dispose();
      headlampMat.dispose();
      taillampMat.dispose();
      unitBox.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
      baseTerrainGeo.dispose();
      vertexWallMat.dispose();
      groundPadMat.dispose();
      dayGlassMat.dispose();
      litGlassMat.dispose();
      trimMat.dispose();
      roofUnitMat.dispose();
      roadMat.dispose();
      sidewalkMat.dispose();
      stripeMat.dispose();
      railBedMat.dispose();
      railSteelMat.dispose();
      marqueeGlowMat.dispose();
      baseTerrainMat.dispose();
      root.clear();
    }
  };
}
