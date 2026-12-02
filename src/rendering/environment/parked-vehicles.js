/**
 * Parked Vehicle Fleet Library — Instanced & LOD-Aware Static Vehicles
 *
 * Provides 5 realistically proportioned vehicle archetypes (sedan, SUV, pickup,
 * commercial van, delivery truck) with older/newer style variations, varied
 * metallic/matte automotive finishes via instanceColor, and day/night responsive
 * glass & lamps. Strictly static (does not touch active traffic or gameplay).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function prepGeo(geo, matrix = null) {
  let g = geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (g.index) {
    const exp = g.toNonIndexed();
    g.dispose();
    g = exp;
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  for (const k of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  }
  return g;
}

function mergeBucket(geos) {
  if (!geos.length) return null;
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

function createExtrudedProfile(points, width) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.045,
    curveSegments: 6
  });
  geo.translate(0, 0, -width * 0.5);
  return geo;
}

/**
 * Builds shared LOD0 (detailed multi-material) and LOD1 (simplified silhouette)
 * geometries for each parked vehicle archetype. Base sits cleanly at y = 0.
 */
export function buildParkedVehiclePrototypes() {
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.22, 16);
  wheelGeo.rotateX(Math.PI * 0.5);
  const bigWheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.25, 16);
  bigWheelGeo.rotateX(Math.PI * 0.5);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.24, 12);
  hubGeo.rotateX(Math.PI * 0.5);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const eul = new THREE.Euler();

  const makeArchetype = (spec) => {
    const bodyGeos = [];
    const trimGeos = [];
    const glassGeos = [];
    const lampGeos = [];
    const redLampGeos = [];

    const pushBox = (bucket, x, y, z, w, h, d, rz = 0) => {
      eul.set(0, 0, rz);
      q.setFromEuler(eul);
      pos.set(x, y, z);
      scl.set(w, h, d);
      m4.compose(pos, q, scl);
      bucket.push(prepGeo(unitBox, m4));
    };

    const pushExtrude = (bucket, pts, width, x = 0, y = 0, z = 0) => {
      const eg = createExtrudedProfile(pts, width);
      m4.makeTranslation(x, y, z);
      bucket.push(prepGeo(eg, m4));
      eg.dispose();
    };

    const addWheels = (axles, halfTrack, radius) => {
      const wg = radius > 0.39 ? bigWheelGeo : wheelGeo;
      for (const ax of axles) {
        for (const sz of [-halfTrack, halfTrack]) {
          m4.makeTranslation(ax, radius, sz);
          trimGeos.push(prepGeo(wg, m4));
          m4.makeTranslation(ax, radius, sz + Math.sign(sz) * 0.01);
          lampGeos.push(prepGeo(hubGeo, m4));
        }
      }
    };

    spec.build({ pushBox, pushExtrude, addWheels, bodyGeos, trimGeos, glassGeos, lampGeos, redLampGeos });

    // LOD1 simplified silhouette (merged body + cabin box, zero small trim)
    const lod1BodyGeos = [];
    spec.buildLod1({ pushBox, lod1BodyGeos });

    return {
      lod0: {
        body: mergeBucket(bodyGeos),
        trim: mergeBucket(trimGeos),
        glass: mergeBucket(glassGeos),
        headlamp: mergeBucket(lampGeos),
        taillamp: mergeBucket(redLampGeos)
      },
      lod1: {
        body: mergeBucket(lod1BodyGeos)
      }
    };
  };

  const prototypes = {
    'parked-sedan': makeArchetype({
      build({ pushBox, pushExtrude, addWheels, bodyGeos, trimGeos, glassGeos, lampGeos, redLampGeos }) {
        const L = 4.45, hL = L * 0.5;
        pushExtrude(bodyGeos, [
          [-hL, 0.34], [hL, 0.34], [hL, 0.78], [hL - 0.85, 0.92],
          [0.42, 1.38], [-0.95, 1.38], [-hL + 0.45, 0.95], [-hL, 0.86]
        ], 1.66);
        addWheels([-1.32, 1.34], 0.82, 0.35);
        // Bumpers & grille
        pushBox(trimGeos, hL + 0.04, 0.40, 0, 0.14, 0.22, 1.74);
        pushBox(trimGeos, -hL - 0.04, 0.40, 0, 0.14, 0.22, 1.74);
        pushBox(trimGeos, hL + 0.05, 0.64, 0, 0.06, 0.16, 0.86);
        // Windshields & side glazing
        pushBox(glassGeos, 0.72, 1.15, 0, 0.05, 0.52, 1.44, 0.64);
        pushBox(glassGeos, -1.24, 1.16, 0, 0.05, 0.48, 1.42, -0.78);
        for (const sz of [-0.85, 0.85]) {
          pushBox(glassGeos, -0.26, 1.14, sz, 1.56, 0.36, 0.03);
          pushBox(trimGeos, -0.22, 1.14, sz * 1.01, 0.08, 0.38, 0.04);
        }
        // Headlights & taillights
        for (const sz of [-0.62, 0.62]) {
          pushBox(lampGeos, hL + 0.05, 0.68, sz, 0.06, 0.14, 0.28);
          pushBox(redLampGeos, -hL - 0.05, 0.70, sz, 0.06, 0.14, 0.30);
        }
      },
      buildLod1({ pushBox, lod1BodyGeos }) {
        pushBox(lod1BodyGeos, 0, 0.56, 0, 4.42, 0.56, 1.76);
        pushBox(lod1BodyGeos, -0.22, 1.12, 0, 2.05, 0.56, 1.50);
      }
    }),

    'parked-suv': makeArchetype({
      build({ pushBox, pushExtrude, addWheels, bodyGeos, trimGeos, glassGeos, lampGeos, redLampGeos }) {
        const L = 4.76, hL = L * 0.5;
        pushExtrude(bodyGeos, [
          [-hL, 0.40], [hL, 0.40], [hL, 0.96], [hL - 0.82, 1.08],
          [0.55, 1.70], [-hL + 0.25, 1.70], [-hL, 1.12]
        ], 1.78);
        addWheels([-1.42, 1.44], 0.88, 0.41);
        pushBox(trimGeos, hL + 0.05, 0.44, 0, 0.16, 0.24, 1.84);
        pushBox(trimGeos, -hL - 0.05, 0.44, 0, 0.16, 0.24, 1.84);
        pushBox(trimGeos, hL + 0.06, 0.78, 0, 0.06, 0.22, 0.96);
        // Roof rails
        for (const sz of [-0.66, 0.66]) pushBox(trimGeos, -0.55, 1.77, sz, 2.25, 0.06, 0.06);
        // Glass
        pushBox(glassGeos, 0.84, 1.38, 0, 0.05, 0.62, 1.54, 0.52);
        pushBox(glassGeos, -hL + 0.10, 1.38, 0, 0.05, 0.54, 1.50, -0.25);
        for (const sz of [-0.91, 0.91]) {
          pushBox(glassGeos, -0.55, 1.36, sz, 2.45, 0.44, 0.03);
          pushBox(trimGeos, -0.40, 1.36, sz * 1.01, 0.10, 0.46, 0.04);
        }
        for (const sz of [-0.68, 0.68]) {
          pushBox(lampGeos, hL + 0.05, 0.80, sz, 0.06, 0.16, 0.30);
          pushBox(redLampGeos, -hL - 0.05, 0.82, sz, 0.06, 0.22, 0.26);
        }
      },
      buildLod1({ pushBox, lod1BodyGeos }) {
        pushBox(lod1BodyGeos, 0, 0.68, 0, 4.74, 0.64, 1.86);
        pushBox(lod1BodyGeos, -0.45, 1.34, 0, 2.85, 0.66, 1.66);
      }
    }),

    'parked-pickup': makeArchetype({
      build({ pushBox, pushExtrude, addWheels, bodyGeos, trimGeos, glassGeos, lampGeos, redLampGeos }) {
        const L = 5.35, hL = L * 0.5;
        // Cab + hood + bed walls
        pushExtrude(bodyGeos, [
          [-hL, 0.42], [hL, 0.42], [hL, 1.06], [hL - 1.05, 1.14],
          [0.75, 1.82], [-0.45, 1.82], [-0.48, 1.12], [-hL, 1.12]
        ], 1.84);
        // Dark bed liner
        pushBox(trimGeos, -1.55, 0.94, 0, 2.02, 0.34, 1.68);
        addWheels([-1.62, 1.68], 0.92, 0.44);
        pushBox(trimGeos, hL + 0.06, 0.46, 0, 0.18, 0.24, 1.92);
        pushBox(trimGeos, -hL - 0.06, 0.46, 0, 0.18, 0.24, 1.92);
        pushBox(trimGeos, hL + 0.07, 0.82, 0, 0.06, 0.32, 1.05);
        pushBox(glassGeos, 1.06, 1.46, 0, 0.05, 0.60, 1.60, 0.42);
        pushBox(glassGeos, -0.49, 1.46, 0, 0.05, 0.44, 1.54, 0);
        for (const sz of [-0.94, 0.94]) {
          pushBox(glassGeos, 0.15, 1.44, sz, 1.05, 0.44, 0.03);
        }
        for (const sz of [-0.72, 0.72]) {
          pushBox(lampGeos, hL + 0.06, 0.84, sz, 0.06, 0.20, 0.28);
          pushBox(redLampGeos, -hL - 0.06, 0.84, sz, 0.06, 0.26, 0.22);
        }
      },
      buildLod1({ pushBox, lod1BodyGeos }) {
        pushBox(lod1BodyGeos, 0, 0.74, 0, 5.32, 0.68, 1.92);
        pushBox(lod1BodyGeos, 0.22, 1.44, 0, 1.55, 0.68, 1.76);
      }
    }),

    'parked-van': makeArchetype({
      build({ pushBox, pushExtrude, addWheels, bodyGeos, trimGeos, glassGeos, lampGeos, redLampGeos }) {
        const L = 5.45, hL = L * 0.5;
        pushExtrude(bodyGeos, [
          [-hL, 0.40], [hL, 0.40], [hL, 1.15], [hL - 0.58, 2.28],
          [-hL + 0.14, 2.32], [-hL, 2.08]
        ], 1.88);
        addWheels([-1.65, 1.68], 0.92, 0.41);
        pushBox(trimGeos, hL + 0.05, 0.42, 0, 0.16, 0.24, 1.94);
        pushBox(trimGeos, -hL - 0.05, 0.42, 0, 0.16, 0.24, 1.94);
        pushBox(trimGeos, hL + 0.06, 0.82, 0, 0.06, 0.24, 1.02);
        // Roof utility rack
        for (const rx of [-1.8, -0.4, 1.0]) pushBox(trimGeos, rx, 2.37, 0, 0.08, 0.06, 1.62);
        for (const sz of [-0.78, 0.78]) pushBox(trimGeos, -0.4, 2.40, sz, 3.0, 0.06, 0.06);
        pushBox(glassGeos, hL - 0.30, 1.68, 0, 0.05, 0.72, 1.62, 0.48);
        for (const sz of [-0.96, 0.96]) {
          pushBox(glassGeos, 1.42, 1.66, sz, 0.92, 0.54, 0.03);
          pushBox(trimGeos, -0.60, 0.88, sz * 1.01, 2.85, 0.08, 0.03);
        }
        for (const sz of [-0.74, 0.74]) {
          pushBox(lampGeos, hL + 0.05, 0.84, sz, 0.06, 0.20, 0.28);
          pushBox(redLampGeos, -hL - 0.05, 0.96, sz, 0.06, 0.32, 0.20);
        }
      },
      buildLod1({ pushBox, lod1BodyGeos }) {
        pushBox(lod1BodyGeos, 0, 1.32, 0, 5.42, 1.84, 1.96);
      }
    }),

    'parked-truck': makeArchetype({
      build({ pushBox, pushExtrude, addWheels, bodyGeos, trimGeos, glassGeos, lampGeos, redLampGeos }) {
        const L = 6.35, hL = L * 0.5;
        // Cab front
        pushExtrude(bodyGeos, [
          [1.05, 0.44], [hL, 0.44], [hL, 1.24], [hL - 0.52, 1.40],
          [hL - 0.85, 2.28], [1.05, 2.28]
        ], 1.94);
        // Box cargo body (clean contrasting off-white/slate metallic container)
        pushBox(lampGeos, -1.05, 1.72, 0, 4.18, 2.04, 2.12);
        // Cargo rib stiffeners & roll-up rear frame
        pushBox(trimGeos, -3.14, 1.72, 0, 0.08, 2.06, 2.14);
        for (const rx of [-2.4, -1.5, -0.6, 0.3]) {
          for (const sz of [-1.07, 1.07]) pushBox(trimGeos, rx, 1.72, sz, 0.05, 1.96, 0.03);
        }
        addWheels([-1.95, 1.95], 0.96, 0.45);
        pushBox(trimGeos, hL + 0.06, 0.48, 0, 0.18, 0.26, 2.04);
        pushBox(trimGeos, -hL - 0.06, 0.48, 0, 0.18, 0.26, 2.08);
        pushBox(trimGeos, hL + 0.07, 0.92, 0, 0.06, 0.34, 1.15);
        pushBox(glassGeos, hL - 0.65, 1.86, 0, 0.05, 0.68, 1.72, 0.28);
        for (const sz of [-0.99, 0.99]) pushBox(glassGeos, 1.85, 1.84, sz, 0.85, 0.54, 0.03);
        for (const sz of [-0.78, 0.78]) {
          pushBox(lampGeos, hL + 0.06, 0.88, sz, 0.06, 0.20, 0.28);
          pushBox(redLampGeos, -hL - 0.06, 0.78, sz, 0.06, 0.22, 0.24);
        }
      },
      buildLod1({ pushBox, lod1BodyGeos }) {
        pushBox(lod1BodyGeos, 2.05, 1.32, 0, 2.15, 1.78, 1.98);
        pushBox(lod1BodyGeos, -1.05, 1.72, 0, 4.18, 2.04, 2.12);
      }
    })
  };

  unitBox.dispose();
  wheelGeo.dispose();
  bigWheelGeo.dispose();
  hubGeo.dispose();

  return prototypes;
}

/**
 * Instantiates parked vehicles grouped into spatial X-sectors for LOD and culling.
 */
export function createParkedVehicleFleet(THREE_NS, scene, placements, sectors) {
  const prototypes = buildParkedVehiclePrototypes();
  const envMap = scene?.environment || null;

  const mats = {
    body: new THREE_NS.MeshStandardMaterial({ color: 0xffffff, metalness: 0.44, roughness: 0.34, envMap, envMapIntensity: 0.85 }),
    trim: new THREE_NS.MeshStandardMaterial({ color: 0x1d2126, metalness: 0.25, roughness: 0.76 }),
    glass: new THREE_NS.MeshPhysicalMaterial({
      color: 0x243b49,
      metalness: 0.35,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMap,
      envMapIntensity: 2.0
    }),
    headlamp: new THREE_NS.MeshStandardMaterial({ color: 0xe9ecf0, emissive: 0xffe4b2, emissiveIntensity: 0.06, roughness: 0.22 }),
    taillamp: new THREE_NS.MeshStandardMaterial({ color: 0x8f1a18, emissive: 0xd9251e, emissiveIntensity: 0.08, roughness: 0.26 })
  };

  const vehicles = placements.filter(p => p.category === 'parked-vehicle');
  const root = new THREE_NS.Group();
  root.name = 'env-parked-vehicles-fleet';
  scene.add(root);

  const sectorGroups = sectors.map((sec, idx) => {
    const group = new THREE_NS.Group();
    group.name = `env-vehicles-sector-${idx}`;
    const lod0 = new THREE_NS.Group();
    lod0.name = 'lod0';
    const lod1 = new THREE_NS.Group();
    lod1.name = 'lod1';
    lod1.visible = false;
    group.add(lod0, lod1);
    root.add(group);
    return { ...sec, group, lod0, lod1, items: [] };
  });

  for (const v of vehicles) {
    const sec = sectorGroups.find(s => v.x >= s.minX && v.x < s.maxX) || sectorGroups[sectorGroups.length - 1];
    sec.items.push(v);
  }

  const m4 = new THREE_NS.Matrix4();
  const pos = new THREE_NS.Vector3();
  const scl = new THREE_NS.Vector3();
  const q = new THREE_NS.Quaternion();
  const eul = new THREE_NS.Euler();
  const color = new THREE_NS.Color();
  const white = new THREE_NS.Color(0xdadcd6);

  let totalDrawObjects = 0;
  let totalTrianglesLod0 = 0;
  let totalTrianglesLod1 = 0;

  for (const sec of sectorGroups) {
    if (!sec.items.length) continue;
    const byType = new Map();
    for (const item of sec.items) {
      if (!byType.has(item.assetId)) byType.set(item.assetId, []);
      byType.get(item.assetId).push(item);
    }
    for (const [assetId, list] of byType.entries()) {
      const proto = prototypes[assetId];
      if (!proto) continue;

      // LOD0 channels
      for (const [channel, geo] of Object.entries(proto.lod0)) {
        if (!geo) continue;
        const im = new THREE_NS.InstancedMesh(geo, mats[channel], list.length);
        im.name = `${assetId}-${channel}-lod0`;
        im.receiveShadow = channel === 'body';
        im.castShadow = false;
        list.forEach((v, i) => {
          const styleScale = v.vehicleStyle === 'classic' || v.vehicleStyle === 'boxy' ? 0.97 : 1.02;
          pos.set(v.x, v.y, v.z);
          eul.set(0, v.yaw, 0);
          q.setFromEuler(eul);
          scl.set(styleScale, styleScale, styleScale);
          m4.compose(pos, q, scl);
          im.setMatrixAt(i, m4);
          if (channel === 'body') {
            im.setColorAt(i, color.setHex(v.colorHex ?? 0x7c858e));
          } else if (channel === 'headlamp' && assetId === 'parked-truck') {
            im.setColorAt(i, white);
          }
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        sec.lod0.add(im);
        totalDrawObjects++;
        totalTrianglesLod0 += (geo.attributes.position.count / 3) * list.length;
      }

      // LOD1 simplified channel
      if (proto.lod1.body) {
        const im1 = new THREE_NS.InstancedMesh(proto.lod1.body, mats.body, list.length);
        im1.name = `${assetId}-lod1`;
        list.forEach((v, i) => {
          pos.set(v.x, v.y, v.z);
          eul.set(0, v.yaw, 0);
          q.setFromEuler(eul);
          scl.set(1, 1, 1);
          m4.compose(pos, q, scl);
          im1.setMatrixAt(i, m4);
          im1.setColorAt(i, color.setHex(v.colorHex ?? 0x7c858e));
        });
        im1.instanceMatrix.needsUpdate = true;
        if (im1.instanceColor) im1.instanceColor.needsUpdate = true;
        im1.computeBoundingSphere();
        sec.lod1.add(im1);
        totalTrianglesLod1 += (proto.lod1.body.attributes.position.count / 3) * list.length;
      }
    }
  }

  return {
    root,
    sectorGroups,
    stats: {
      vehicleCount: vehicles.length,
      drawObjectsLod0: totalDrawObjects,
      trianglesLod0: Math.round(totalTrianglesLod0),
      trianglesLod1: Math.round(totalTrianglesLod1)
    },
    setNight(darkness) {
      const d = Math.max(0, Math.min(1, darkness));
      mats.glass.envMapIntensity = 2.0 - d * 1.1;
      mats.headlamp.emissiveIntensity = 0.06 + d * 0.25;
      mats.taillamp.emissiveIntensity = 0.08 + d * 0.42;
    },
    dispose() {
      for (const proto of Object.values(prototypes)) {
        for (const g of Object.values(proto.lod0)) g?.dispose();
        for (const g of Object.values(proto.lod1)) g?.dispose();
      }
      for (const m of Object.values(mats)) m.dispose();
    }
  };
}
