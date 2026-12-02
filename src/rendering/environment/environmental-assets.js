/**
 * North Broad Street Environmental Asset Library & LOD Sector Renderer
 *
 * Builds shared multi-material BufferGeometry prototypes for all street
 * infrastructure, neighborhood details, surface patches, and vegetation,
 * rendering them via spatial-sector InstancedMesh batches with LOD0/LOD1
 * switching, distance culling, traffic-signal state sync, and building-collapse
 * synchronization.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createEnvironmentalMaterialBank, remapGeometryToAtlasTile } from './environmental-atlases.js';
import { createParkedVehicleFleet } from './parked-vehicles.js';
import { SURFACE_ELEVATIONS } from './environmental-placement-data.js';

export const CORRIDOR_SECTORS = Object.freeze([
  { id: 'S0-north', minX: -500, maxX: -180 },
  { id: 'S1-dauphin', minX: -180, maxX: 0 },
  { id: 'S2-susquehanna', minX: 0, maxX: 180 },
  { id: 'S3-south', minX: 180, maxX: 660 }
]);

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

function createPrototypes() {
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  unitPlane.rotateX(-Math.PI * 0.5);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const eul = new THREE.Euler();

  const buildSpec = (fn) => {
    const buckets = new Map();
    const push = (matKey, geo, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      eul.set(rx, ry, rz);
      q.setFromEuler(eul);
      pos.set(x, y, z);
      scl.set(sx, sy, sz);
      m4.compose(pos, q, scl);
      if (!buckets.has(matKey)) buckets.set(matKey, []);
      buckets.get(matKey).push(prepGeo(geo, m4));
    };
    const box = (matKey, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => push(matKey, unitBox, x, y, z, w, h, d, rx, ry, rz);
    const decal = (matKey, x, y, z, w, d, tileCol = null, tileRow = null) => {
      let g = unitPlane;
      if (tileCol !== null && tileRow !== null) {
        g = remapGeometryToAtlasTile(unitPlane.clone(), tileCol, tileRow);
      }
      push(matKey, g, x, y, z, w, 1, d);
      if (g !== unitPlane) g.dispose();
    };
    fn({ push, box, decal, unitBox, unitPlane });
    const out = {};
    for (const [k, list] of buckets.entries()) {
      out[k] = mergeBucket(list);
    }
    return out;
  };

  const cyl = (r0, r1, h, seg = 10) => new THREE.CylinderGeometry(r0, r1, h, seg);
  const cylPole = cyl(0.08, 0.12, 1, 10);
  const cylThin = cyl(0.04, 0.04, 1, 8);
  const ico = new THREE.IcosahedronGeometry(0.5, 1);

  const prototypes = {
    'traffic-signal-mast': {
      small: false,
      lod0: buildSpec(({ push, box }) => {
        // Concrete base + tapered vertical mast + horizontal cantilever arm (+X after yaw)
        box('concrete', 0, 0.09, 0, 0.56, 0.18, 0.56);
        push('darkIron', cylPole, 0, 3.2, 0, 1.35, 6.2, 1.35);
        box('darkIron', 0, 5.55, 2.7, 0.14, 0.14, 5.4, -0.05, 0, 0);
        // Two 3-aspect traffic signal heads suspended from the mast arm
        for (const az of [2.4, 4.7]) {
          const ay = 5.55 + az * 0.05;
          box('signalYellow', 0, ay - 0.52, az, 0.34, 0.96, 0.30);
          // Lens housings facing both broad directions (+X and -X)
          for (const dir of [-1, 1]) {
            box('signalRed', dir * 0.16, ay - 0.24, az, 0.04, 0.20, 0.20);
            box('signalAmber', dir * 0.16, ay - 0.52, az, 0.04, 0.20, 0.20);
            box('signalGreen', dir * 0.16, ay - 0.80, az, 0.04, 0.20, 0.20);
            box('darkIron', dir * 0.22, ay - 0.13, az, 0.16, 0.04, 0.24);
            box('darkIron', dir * 0.22, ay - 0.41, az, 0.16, 0.04, 0.24);
            box('darkIron', dir * 0.22, ay - 0.69, az, 0.16, 0.04, 0.24);
          }
        }
        // Pedestrian signal box on pole
        box('darkIron', 0, 2.65, 0.22, 0.34, 0.36, 0.24);
      }),
      lod1: buildSpec(({ push, box }) => {
        push('darkIron', cylPole, 0, 3.1, 0, 1.35, 6.2, 1.35);
        box('darkIron', 0, 5.55, 2.7, 0.15, 0.15, 5.4);
        box('signalYellow', 0, 5.05, 3.5, 0.34, 0.92, 0.30);
      })
    },

    'ped-signal-post': {
      small: true,
      lod0: buildSpec(({ push, box }) => {
        box('concrete', 0, 0.06, 0, 0.34, 0.12, 0.34);
        push('darkIron', cylThin, 0, 1.35, 0, 1.6, 2.6, 1.6);
        box('darkIron', 0, 2.55, 0.16, 0.32, 0.34, 0.22);
        box('galvanized', 0, 1.15, 0.09, 0.12, 0.22, 0.08);
      }),
      lod1: buildSpec(({ push }) => {
        push('darkIron', cylThin, 0, 1.3, 0, 1.6, 2.6, 1.6);
      })
    },

    'streetlight-phila': {
      small: false,
      lod0: buildSpec(({ push, box }) => {
        // Fluted Philadelphia grand-boulevard double-arm luminaire pole + district banner
        box('concrete', 0, 0.08, 0, 0.48, 0.16, 0.48);
        push('bronzeMetal', cylPole, 0, 0.42, 0, 1.8, 0.68, 1.8);
        push('darkIron', cylPole, 0, 3.65, 0, 1.15, 6.8, 1.15);
        // Twin curved luminaire arms & LED heads
        for (const sx of [-1, 1]) {
          box('darkIron', sx * 0.72, 6.95, 0, 1.44, 0.09, 0.09, 0, 0, -sx * 0.12);
          box('darkIron', sx * 1.42, 6.98, 0, 0.56, 0.11, 0.30);
          box('streetLuminaire', sx * 1.42, 6.90, 0, 0.46, 0.05, 0.24);
        }
        // Decorative North Broad Street banner
        box('galvanized', 0.46, 5.20, 0, 0.78, 0.04, 0.04);
        box('galvanized', 0.46, 3.15, 0, 0.78, 0.04, 0.04);
        box('bannerBlue', 0.46, 4.18, 0, 0.70, 1.98, 0.03);
        box('safetyYellow', 0.46, 4.18, 0, 0.72, 0.14, 0.035);
      }),
      lod1: buildSpec(({ push, box }) => {
        push('darkIron', cylPole, 0, 3.5, 0, 1.15, 6.8, 1.15);
        box('darkIron', 0, 6.95, 0, 2.8, 0.10, 0.10);
        box('streetLuminaire', -1.35, 6.88, 0, 0.45, 0.06, 0.24);
        box('streetLuminaire', 1.35, 6.88, 0, 0.45, 0.06, 0.24);
      })
    },

    'bus-shelter-septa': {
      small: false,
      lod0: buildSpec(({ box }) => {
        // Charcoal steel frame, glass back/side walls, vaulted canopy, bench & ad lightbox
        for (const sx of [-1.75, 1.75]) {
          for (const sz of [-0.62, 0.52]) {
            box('darkIron', sx, 1.32, sz, 0.09, 2.64, 0.09);
          }
        }
        box('darkIron', 0, 2.66, -0.05, 3.9, 0.10, 1.56);
        box('shelterGlass', 0, 2.71, -0.05, 3.7, 0.04, 1.44);
        box('shelterGlass', 0, 1.36, -0.62, 3.38, 2.18, 0.04);
        box('shelterGlass', -1.75, 1.36, -0.05, 0.04, 2.18, 1.08);
        // Illuminated SEPTA transit map panel on right end
        box('darkIron', 1.75, 1.36, -0.05, 0.14, 2.16, 1.10);
        box('shelterGlow', 1.75, 1.36, -0.05, 0.16, 1.65, 0.86);
        // Perforated metal bench
        box('darkIron', -0.25, 0.48, -0.25, 2.35, 0.07, 0.48);
        for (const bx of [-1.1, 0.6]) box('darkIron', bx, 0.24, -0.25, 0.08, 0.48, 0.42);
      }),
      lod1: buildSpec(({ box }) => {
        box('darkIron', 0, 2.66, -0.05, 3.85, 0.14, 1.52);
        box('shelterGlass', 0, 1.36, -0.60, 3.4, 2.18, 0.06);
        box('shelterGlow', 1.75, 1.36, -0.05, 0.18, 1.8, 0.90);
      })
    },

    'bus-stop-sign': {
      small: true,
      lod0: buildSpec(({ push }) => {
        push('galvanized', cylThin, 0, 1.45, 0, 1.1, 2.9, 1.1);
        const plate = remapGeometryToAtlasTile(new THREE.BoxGeometry(0.62, 0.46, 0.03), 3, 1);
        push('signAtlas', plate, 0, 2.65, 0);
        plate.dispose();
      }),
      lod1: buildSpec(({ push }) => {
        push('galvanized', cylThin, 0, 1.4, 0, 1.1, 2.8, 1.1);
      })
    },

    'fire-hydrant': {
      small: true,
      lod0: buildSpec(({ push }) => {
        const base = cyl(0.18, 0.20, 0.14, 10);
        const barrel = cyl(0.12, 0.14, 0.68, 10);
        const bonnet = cyl(0.16, 0.13, 0.16, 10);
        const nut = cyl(0.045, 0.045, 0.10, 6);
        const nozzle = cyl(0.075, 0.075, 0.34, 8);
        nozzle.rotateZ(Math.PI * 0.5);
        push('hydrantRed', base, 0, 0.07, 0);
        push('hydrantRed', barrel, 0, 0.44, 0);
        push('hydrantRed', bonnet, 0, 0.84, 0);
        push('galvanized', nut, 0, 0.96, 0);
        push('hydrantRed', nozzle, 0, 0.54, 0);
        base.dispose(); barrel.dispose(); bonnet.dispose(); nut.dispose(); nozzle.dispose();
      }),
      lod1: buildSpec(({ box }) => {
        box('hydrantRed', 0, 0.46, 0, 0.30, 0.92, 0.30);
      })
    },

    'parking-kiosk-ppa': {
      small: true,
      lod0: buildSpec(({ box }) => {
        box('concrete', 0, 0.04, 0, 0.54, 0.08, 0.50);
        box('darkIron', 0, 0.84, 0, 0.38, 1.52, 0.36);
        box('bigBellyBlue', 0, 1.18, 0.18, 0.28, 0.42, 0.04);
        // Top solar cap
        box('darkIron', 0, 1.66, 0, 0.42, 0.10, 0.42, -0.25, 0, 0);
      }),
      lod1: buildSpec(({ box }) => {
        box('darkIron', 0, 0.84, 0, 0.38, 1.56, 0.36);
      })
    },

    'storm-drain': {
      small: true,
      lod0: buildSpec(({ box }) => {
        box('darkIron', 0, 0.01, 0, 1.15, 0.02, 0.56);
        for (let i = -3; i <= 3; i++) {
          box('concrete', i * 0.13, 0.022, 0, 0.05, 0.012, 0.44);
        }
      }),
      lod1: null
    },

    'manhole-cover': {
      small: true,
      lod0: buildSpec(({ push }) => {
        const ring = cyl(0.50, 0.52, 0.025, 16);
        const inner = cyl(0.41, 0.41, 0.030, 16);
        push('darkIron', ring, 0, 0.012, 0);
        push('bronzeMetal', inner, 0, 0.015, 0);
        ring.dispose(); inner.dispose();
      }),
      lod1: null
    },

    'curb-ramp-tactile': {
      small: true,
      lod0: buildSpec(({ decal }) => {
        decal('decalAtlas', 0, 0.008, 0, 1.35, 0.72, 3, 3);
      }),
      lod1: null
    },

    'road-arrow-straight': {
      small: true,
      lod0: buildSpec(({ decal }) => {
        const g = remapGeometryToAtlasTile(unitPlane.clone(), 1, 3);
        // Rotate arrow to point +X along Broad eastbound/northbound
        const m = new THREE.Matrix4().makeRotationY(-Math.PI * 0.5);
        g.applyMatrix4(m);
        decal('decalAtlas', 0, 0.008, 0, 1.15, 2.6, null, null);
        g.dispose();
      }),
      lod1: null
    },

    'road-arrow-left': {
      small: true,
      lod0: buildSpec(({ push }) => {
        const g = remapGeometryToAtlasTile(unitPlane.clone(), 2, 3);
        push('decalAtlas', g, 0, 0.008, 0, 2.6, 1, 1.25, 0, -Math.PI * 0.5, 0);
        g.dispose();
      }),
      lod1: null
    },

    'road-bus-zone': {
      small: false,
      lod0: buildSpec(({ box }) => {
        box('safetyYellow', 0, 0.008, -1.25, 14.0, 0.012, 0.14);
        box('safetyYellow', 0, 0.008, 1.25, 14.0, 0.012, 0.14);
        box('safetyYellow', -6.9, 0.008, 0, 0.14, 0.012, 2.5);
        box('safetyYellow', 6.9, 0.008, 0, 0.14, 0.012, 2.5);
      }),
      lod1: null
    },

    'asphalt-patch': {
      small: false,
      lod0: buildSpec(({ box }) => {
        box('asphaltPatch', 0, 0.006, 0, 1.0, 0.012, 1.0);
      }),
      lod1: null
    },

    'curb-paint-red': {
      small: true,
      lod0: buildSpec(({ box }) => {
        box('redPaint', 0, 0.006, 0, 4.2, 0.014, 0.22);
      }),
      lod1: null
    },

    'trash-bin-bigbelly': {
      small: true,
      lod0: buildSpec(({ box }) => {
        // Dual BigBelly solar trash + recycling station
        box('darkIron', -0.32, 0.56, 0, 0.56, 1.12, 0.58);
        box('bigBellyBlue', 0.32, 0.56, 0, 0.56, 1.12, 0.58);
        box('galvanized', 0, 1.16, 0, 1.22, 0.08, 0.60, 0.12, 0, 0);
      }),
      lod1: buildSpec(({ box }) => {
        box('darkIron', 0, 0.56, 0, 1.20, 1.12, 0.58);
      })
    },

    'dumpster-commercial': {
      small: false,
      lod0: buildSpec(({ box }) => {
        box('concrete', 0, 0.04, 0, 2.45, 0.08, 1.85);
        box('dumpsterGreen', 0, 0.72, 0, 2.15, 1.28, 1.48);
        // Slanted top black lids + fork sleeves
        box('darkIron', 0, 1.40, 0, 2.18, 0.10, 1.54, 0.10, 0, 0);
        for (const sx of [-1.10, 1.10]) box('darkIron', sx, 0.65, 0, 0.08, 0.28, 1.10);
      }),
      lod1: buildSpec(({ box }) => {
        box('dumpsterGreen', 0, 0.72, 0, 2.15, 1.32, 1.48);
      })
    },

    'loading-zone': {
      small: false,
      lod0: buildSpec(({ box }) => {
        box('concrete', 0, 0.03, 0, 3.8, 0.06, 2.8);
        for (let i = -2; i <= 2; i++) {
          box('safetyYellow', i * 0.75, 0.065, 0, 0.22, 0.01, 2.6, 0, 0.45, 0);
        }
        // Wooden pallet & cargo crates
        box('woodBark', -0.8, 0.14, -0.3, 1.25, 0.14, 1.05);
        box('hvacBeige', -0.8, 0.66, -0.3, 1.12, 0.90, 0.92);
        box('darkIron', 0.9, 0.42, 0.2, 0.85, 0.72, 0.85);
      }),
      lod1: buildSpec(({ box }) => {
        box('hvacBeige', -0.6, 0.52, -0.2, 1.2, 0.92, 1.0);
      })
    },

    'fence-chainlink': {
      small: false,
      lod0: buildSpec(({ push, box }) => {
        for (const px of [-1.46, 0, 1.46]) push('galvanized', cylThin, px, 1.10, 0, 0.95, 2.20, 0.95);
        box('galvanized', 0, 2.18, 0, 3.0, 0.055, 0.055);
        box('galvanized', 0, 0.12, 0, 3.0, 0.045, 0.045);
        box('chainLink', 0, 1.14, 0, 2.94, 2.02, 0.02);
      }),
      lod1: buildSpec(({ box }) => {
        box('galvanized', 0, 2.16, 0, 3.0, 0.06, 0.06);
        box('galvanized', -1.46, 1.1, 0, 0.08, 2.2, 0.08);
      })
    },

    'fence-ornamental': {
      small: false,
      lod0: buildSpec(({ box }) => {
        // Wrought-iron pickets & masonry base curb
        box('concrete', 0, 0.16, 0, 3.0, 0.32, 0.28);
        box('darkIron', 0, 1.88, 0, 3.0, 0.06, 0.06);
        box('darkIron', 0, 0.50, 0, 3.0, 0.06, 0.06);
        for (let i = -6; i <= 6; i++) {
          box('darkIron', i * 0.22, 1.18, 0, 0.04, 1.56, 0.04);
        }
        box('concrete', -1.48, 1.05, 0, 0.42, 2.10, 0.42);
      }),
      lod1: buildSpec(({ box }) => {
        box('concrete', 0, 0.16, 0, 3.0, 0.32, 0.28);
        box('darkIron', 0, 1.85, 0, 3.0, 0.08, 0.08);
        box('concrete', -1.48, 1.05, 0, 0.42, 2.10, 0.42);
      })
    },

    'gate-metal': {
      small: false,
      lod0: buildSpec(({ box }) => {
        for (const sx of [-1.95, 1.95]) box('darkIron', sx, 1.15, 0, 0.14, 2.30, 0.14);
        for (const y of [0.35, 1.15, 1.95]) box('darkIron', 0, y, 0, 3.85, 0.07, 0.07);
        for (let i = -7; i <= 7; i++) box('darkIron', i * 0.24, 1.15, 0, 0.04, 1.75, 0.04);
      }),
      lod1: buildSpec(({ box }) => {
        box('darkIron', 0, 1.15, 0, 3.9, 0.12, 0.12);
      })
    },

    'bollard-safety': {
      small: true,
      lod0: buildSpec(({ push }) => {
        const post = cyl(0.085, 0.095, 0.96, 10);
        const band = cyl(0.092, 0.092, 0.14, 10);
        push('safetyYellow', post, 0, 0.48, 0);
        push('darkIron', band, 0, 0.80, 0);
        post.dispose(); band.dispose();
      }),
      lod1: buildSpec(({ box }) => {
        box('safetyYellow', 0, 0.48, 0, 0.18, 0.96, 0.18);
      })
    },

    'barrier-jersey': {
      small: false,
      lod0: buildSpec(({ box }) => {
        box('concrete', 0, 0.16, 0, 2.8, 0.32, 0.62);
        box('concrete', 0, 0.56, 0, 2.8, 0.52, 0.30);
        box('safetyYellow', 0, 0.84, 0, 2.6, 0.06, 0.26);
      }),
      lod1: buildSpec(({ box }) => {
        box('concrete', 0, 0.42, 0, 2.8, 0.84, 0.54);
      })
    },

    'rooftop-hvac': {
      small: false,
      lod0: buildSpec(({ push, box }) => {
        box('hvacBeige', 0, 0.58, 0, 2.6, 1.12, 1.75);
        box('galvanized', -0.45, 0.38, 1.10, 0.72, 0.68, 0.65);
        const fan = cyl(0.46, 0.46, 0.14, 12);
        push('darkIron', fan, -0.55, 1.18, 0);
        push('darkIron', fan, 0.55, 1.18, 0);
        fan.dispose();
      }),
      lod1: buildSpec(({ box }) => {
        box('hvacBeige', 0, 0.58, 0, 2.6, 1.14, 1.75);
      })
    },

    'rooftop-vent': {
      small: true,
      lod0: buildSpec(({ push, box }) => {
        box('galvanized', 0, 0.16, 0, 0.64, 0.32, 0.64);
        const dome = cyl(0.28, 0.34, 0.36, 10);
        push('galvanized', dome, 0, 0.48, 0);
        dome.dispose();
      }),
      lod1: buildSpec(({ box }) => {
        box('galvanized', 0, 0.32, 0, 0.62, 0.64, 0.62);
      })
    },

    'hvac-ground': {
      small: true,
      lod0: buildSpec(({ push, box }) => {
        box('concrete', 0, 0.05, 0, 1.15, 0.10, 0.85);
        box('hvacBeige', 0, 0.48, 0, 0.96, 0.76, 0.64);
        const fan = cyl(0.24, 0.24, 0.06, 10);
        push('darkIron', fan, 0, 0.88, 0);
        fan.dispose();
      }),
      lod1: buildSpec(({ box }) => {
        box('hvacBeige', 0, 0.44, 0, 0.96, 0.78, 0.64);
      })
    },

    'entrance-steps': {
      small: true,
      lod0: buildSpec(({ box }) => {
        box('concrete', 0, 0.10, 0.30, 1.65, 0.20, 0.40);
        box('concrete', 0, 0.20, 0.00, 1.65, 0.40, 0.40);
        box('concrete', 0, 0.30, -0.30, 1.65, 0.60, 0.45);
        for (const sx of [-0.78, 0.78]) {
          box('darkIron', sx, 0.72, 0, 0.05, 0.05, 1.05, 0.36, 0, 0);
          box('darkIron', sx, 0.38, 0.42, 0.05, 0.56, 0.05);
        }
      }),
      lod1: buildSpec(({ box }) => {
        box('concrete', 0, 0.25, 0, 1.65, 0.50, 1.05);
      })
    },

    'ada-ramp': {
      small: false,
      lod0: buildSpec(({ box }) => {
        box('concrete', 0, 0.24, 0, 4.4, 0.48, 1.35);
        box('concrete', 1.4, 0.12, 0, 1.6, 0.24, 1.35);
        for (const sz of [-0.62, 0.62]) {
          box('galvanized', 0, 0.86, sz, 4.4, 0.05, 0.05);
          for (const px of [-2.0, 0, 2.0]) box('galvanized', px, 0.65, sz, 0.05, 0.45, 0.05);
        }
      }),
      lod1: buildSpec(({ box }) => {
        box('concrete', 0, 0.24, 0, 4.4, 0.48, 1.35);
      })
    },

    'tree-grate': {
      small: true,
      lod0: buildSpec(({ box }) => {
        for (const sz of [-0.66, 0.66]) box('darkIron', 0, 0.012, sz, 1.52, 0.024, 0.20);
        for (const sx of [-0.66, 0.66]) box('darkIron', sx, 0.012, 0, 0.20, 0.024, 1.12);
      }),
      lod1: null
    },

    'tree-broadleaf': {
      small: false,
      lod0: buildSpec(({ push }) => {
        const trunk = cyl(0.14, 0.22, 3.1, 8);
        push('woodBark', trunk, 0, 1.55, 0);
        trunk.dispose();
        // Multi-lobe organic foliage canopy
        push('foliage', ico, 0, 4.35, 0, 3.2, 2.75, 3.2);
        push('foliage', ico, -0.95, 3.85, 0.55, 2.05, 1.75, 2.05);
        push('foliage', ico, 0.95, 3.95, -0.50, 2.10, 1.85, 2.10);
        push('foliage', ico, 0.10, 4.95, 0.35, 1.95, 1.65, 1.95);
      }),
      lod1: buildSpec(({ push }) => {
        const trunk = cyl(0.16, 0.22, 3.0, 6);
        push('woodBark', trunk, 0, 1.5, 0);
        trunk.dispose();
        push('foliage', ico, 0, 4.35, 0, 3.5, 2.8, 3.5);
      })
    },

    'planter-urban': {
      small: true,
      lod0: buildSpec(({ push, box }) => {
        box('concrete', 0, 0.32, 0, 1.45, 0.64, 0.95);
        box('woodBark', 0, 0.62, 0, 1.25, 0.08, 0.76);
        push('foliage', ico, -0.32, 0.92, 0, 0.72, 0.58, 0.66);
        push('foliage', ico, 0.32, 0.88, 0.05, 0.66, 0.52, 0.62);
      }),
      lod1: buildSpec(({ box }) => {
        box('concrete', 0, 0.32, 0, 1.45, 0.64, 0.95);
      })
    },

    'wheel-stop': {
      small: true,
      lod0: buildSpec(({ box }) => {
        box('concrete', 0, 0.065, 0, 1.83, 0.13, 0.16);
      }),
      lod1: null
    },

    'lot-ada-symbol': {
      small: true,
      lod0: buildSpec(({ decal }) => {
        decal('decalAtlas', 0, 0.008, 0, 1.25, 1.25, 0, 3);
      }),
      lod1: null
    }
  };

  // Fix road-arrow-straight which called decal twice above
  prototypes['road-arrow-straight'].lod0 = buildSpec(({ push }) => {
    const g = remapGeometryToAtlasTile(unitPlane.clone(), 1, 3);
    push('decalAtlas', g, 0, 0.008, 0, 2.5, 1, 1.15, 0, -Math.PI * 0.5, 0);
    g.dispose();
  });

  // Dynamic per-variant signage meshes (for parking-sign & street-name-sign)
  const makeAtlasTileBox = (w, h, d, col, row) => {
    const g = remapGeometryToAtlasTile(new THREE.BoxGeometry(w, h, d), col, row);
    return g;
  };

  const parkingPlateGeos = [0, 1, 2].map(v => makeAtlasTileBox(0.56, 0.72, 0.03, v, 2));
  const streetBladeGeos = new Map([
    ['N BROAD ST', makeAtlasTileBox(1.85, 0.44, 0.04, 0, 0)],
    ['W DAUPHIN ST', makeAtlasTileBox(2.05, 0.44, 0.04, 1, 0)],
    ['W SUSQUEHANNA AVE', makeAtlasTileBox(2.15, 0.44, 0.04, 2, 0)],
    ['W DIAMOND ST', makeAtlasTileBox(2.05, 0.44, 0.04, 3, 0)],
    ['W YORK ST', makeAtlasTileBox(1.85, 0.44, 0.04, 0, 1)],
    ['W CUMBERLAND ST', makeAtlasTileBox(2.10, 0.44, 0.04, 1, 1)],
    ['W NORRIS ST', makeAtlasTileBox(1.90, 0.44, 0.04, 2, 1)],
    ['W BERKS ST', makeAtlasTileBox(1.90, 0.44, 0.04, 2, 1)]
  ]);

  // Add simplified pole proto for parking-sign
  prototypes['parking-sign'] = {
    small: true,
    lod0: buildSpec(({ push }) => {
      push('galvanized', cylThin, 0, 1.45, 0, 0.85, 2.9, 0.85);
    }),
    lod1: buildSpec(({ push }) => {
      push('galvanized', cylThin, 0, 1.4, 0, 0.85, 2.8, 0.85);
    })
  };

  unitBox.dispose();
  unitPlane.dispose();
  cylPole.dispose();
  cylThin.dispose();
  ico.dispose();

  return { prototypes, parkingPlateGeos, streetBladeGeos };
}

/**
 * Instantiates the full North Broad environmental asset library and returns
 * lifecycle, LOD, day/night, signal-state, and telemetry controls.
 */
export function createEnvironmentalRealismSystem(THREE_NS, scene, manifest, { buildings = [] } = {}) {
  const root = new THREE_NS.Group();
  root.name = 'north-broad-environmental-realism';
  scene.add(root);

  const bank = createEnvironmentalMaterialBank(THREE_NS, scene);
  const { prototypes, parkingPlateGeos, streetBladeGeos } = createPrototypes();
  const vehicleFleet = createParkedVehicleFleet(THREE_NS, scene, manifest.items, CORRIDOR_SECTORS);
  root.add(vehicleFleet.root);

  // Build spatial sectors for static & neighborhood props
  const sectors = CORRIDOR_SECTORS.map((sec, idx) => {
    const group = new THREE_NS.Group();
    group.name = `env-props-sector-${idx}`;
    const lod0 = new THREE_NS.Group();
    lod0.name = 'lod0';
    const lod0Small = new THREE_NS.Group();
    lod0Small.name = 'lod0-small';
    const lod1 = new THREE_NS.Group();
    lod1.name = 'lod1';
    lod1.visible = false;
    group.add(lod0, lod0Small, lod1);
    root.add(group);
    return { ...sec, group, lod0, lod0Small, lod1, items: [] };
  });

  const nonVehicleItems = manifest.items.filter(it => it.category !== 'parked-vehicle');
  for (const item of nonVehicleItems) {
    const sec = sectors.find(s => item.x >= s.minX && item.x < s.maxX) || sectors[sectors.length - 1];
    sec.items.push(item);
  }

  // Track building-owned instances (rooftop HVAC/vents, ground HVAC) so collapsing hides them
  const buildingBoundInstances = new Map();
  const registerBuildingBound = (buildingId, im, index, matrix) => {
    if (!buildingId) return;
    if (!buildingBoundInstances.has(buildingId)) buildingBoundInstances.set(buildingId, []);
    buildingBoundInstances.get(buildingId).push({ im, index, matrix: matrix.clone(), visible: true });
  };

  // Light pools placed cleanly on top of Broad St road asphalt (y = -0.194)
  const lightPoolItems = nonVehicleItems.filter(it => it.assetId === 'streetlight-phila');
  const poolGeo = new THREE_NS.PlaneGeometry(14.5, 11.0);
  poolGeo.rotateX(-Math.PI * 0.5);
  const streetPoolBatch = lightPoolItems.length
    ? new THREE_NS.InstancedMesh(poolGeo, bank.mats.streetPoolDecal, lightPoolItems.length)
    : null;
  if (streetPoolBatch) {
    streetPoolBatch.name = 'env-streetlight-pools';
    const m = new THREE_NS.Matrix4();
    lightPoolItems.forEach((p, i) => {
      const roadZ = p.curbSide === 'east' ? p.z + 3.8 : p.z - 3.8;
      m.makeTranslation(p.x, SURFACE_ELEVATIONS.road + 0.011, roadZ);
      streetPoolBatch.setMatrixAt(i, m);
    });
    streetPoolBatch.instanceMatrix.needsUpdate = true;
    streetPoolBatch.visible = false;
    root.add(streetPoolBatch);
  }

  const m4 = new THREE_NS.Matrix4();
  const pos = new THREE_NS.Vector3();
  const scl = new THREE_NS.Vector3();
  const q = new THREE_NS.Quaternion();
  const eul = new THREE_NS.Euler();
  const color = new THREE_NS.Color();
  const foliagePalette = [0x3d5932, 0x4b6a3b, 0x577542, 0x354d2b, 0x627d48];
  const patchPalette = [0x3b3e42, 0x2f3236, 0x474a4f, 0x34373c];

  let totalDrawObjects = streetPoolBatch ? 1 : 0;
  let totalInstances = lightPoolItems.length;
  let totalTrianglesLod0 = 0;

  for (const sec of sectors) {
    // Group by (assetId, isSmall) -> materialize per material bucket
    const byAsset = new Map();
    for (const it of sec.items) {
      if (!byAsset.has(it.assetId)) byAsset.set(it.assetId, []);
      byAsset.get(it.assetId).push(it);
    }

    for (const [assetId, list] of byAsset.entries()) {
      if (assetId === 'street-name-sign') {
        // Group street blades by exact label for clean atlas tile UVs
        const byLabel = new Map();
        for (const it of list) {
          const lbl = it.streetLabel || 'W DAUPHIN ST';
          if (!byLabel.has(lbl)) byLabel.set(lbl, []);
          byLabel.get(lbl).push(it);
        }
        const broadGeo = streetBladeGeos.get('N BROAD ST');
        const imBroad = new THREE_NS.InstancedMesh(broadGeo, bank.mats.signAtlas, list.length);
        imBroad.name = 'street-blade-broad';
        list.forEach((it, i) => {
          pos.set(it.x, it.y + 5.75, it.z);
          eul.set(0, Math.PI * 0.5, 0);
          q.setFromEuler(eul);
          scl.set(1, 1, 1);
          m4.compose(pos, q, scl);
          imBroad.setMatrixAt(i, m4);
        });
        imBroad.instanceMatrix.needsUpdate = true;
        sec.lod0Small.add(imBroad);
        totalDrawObjects++;
        totalInstances += list.length;

        for (const [lbl, sub] of byLabel.entries()) {
          const g = streetBladeGeos.get(lbl) || streetBladeGeos.get('W DAUPHIN ST');
          const imCross = new THREE_NS.InstancedMesh(g, bank.mats.signAtlas, sub.length);
          imCross.name = `street-blade-${lbl}`;
          sub.forEach((it, i) => {
            pos.set(it.x, it.y + 5.30, it.z);
            eul.set(0, 0, 0);
            q.setFromEuler(eul);
            scl.set(1, 1, 1);
            m4.compose(pos, q, scl);
            imCross.setMatrixAt(i, m4);
          });
          imCross.instanceMatrix.needsUpdate = true;
          sec.lod0Small.add(imCross);
          totalDrawObjects++;
          totalInstances += sub.length;
        }
        continue;
      }

      const proto = prototypes[assetId];
      if (!proto) continue;

      const targetLod0 = proto.small ? sec.lod0Small : sec.lod0;
      for (const [matKey, geo] of Object.entries(proto.lod0)) {
        if (!geo || !bank.mats[matKey]) continue;
        const im = new THREE_NS.InstancedMesh(geo, bank.mats[matKey], list.length);
        im.name = `${assetId}-${matKey}-lod0`;
        list.forEach((it, i) => {
          pos.set(it.x, it.y, it.z);
          eul.set(0, it.yaw ?? 0, 0);
          q.setFromEuler(eul);
          if (Array.isArray(it.scale)) scl.set(it.scale[0], it.scale[1], it.scale[2]);
          else scl.setScalar(it.scale ?? 1);
          m4.compose(pos, q, scl);
          im.setMatrixAt(i, m4);
          if (matKey === 'foliage') {
            const idx = Math.abs(Math.round(it.x + it.z * 3)) % foliagePalette.length;
            im.setColorAt(i, color.setHex(foliagePalette[idx]));
          } else if (matKey === 'asphaltPatch') {
            const idx = Math.abs(Math.round((it.shade ?? 0) * 10)) % patchPalette.length;
            im.setColorAt(i, color.setHex(patchPalette[idx]));
          }
          if (it.parentBuildingId) {
            registerBuildingBound(it.parentBuildingId, im, i, m4);
          }
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        targetLod0.add(im);
        totalDrawObjects++;
        totalInstances += list.length;
        totalTrianglesLod0 += (geo.attributes.position.count / 3) * list.length;
      }

      if (assetId === 'parking-sign') {
        for (let v = 0; v < 3; v++) {
          const sub = list.filter(it => (it.variant ?? 0) === v);
          if (!sub.length) continue;
          const im = new THREE_NS.InstancedMesh(parkingPlateGeos[v], bank.mats.signAtlas, sub.length);
          im.name = `parking-sign-plate-${v}`;
          sub.forEach((it, i) => {
            pos.set(it.x, it.y + 2.45, it.z);
            eul.set(0, it.yaw ?? 0, 0);
            q.setFromEuler(eul);
            scl.set(1, 1, 1);
            m4.compose(pos, q, scl);
            im.setMatrixAt(i, m4);
          });
          im.instanceMatrix.needsUpdate = true;
          sec.lod0Small.add(im);
          totalDrawObjects++;
          totalInstances += sub.length;
        }
      }

      if (proto.lod1) {
        for (const [matKey, geo] of Object.entries(proto.lod1)) {
          if (!geo || !bank.mats[matKey]) continue;
          const im1 = new THREE_NS.InstancedMesh(geo, bank.mats[matKey], list.length);
          im1.name = `${assetId}-${matKey}-lod1`;
          list.forEach((it, i) => {
            pos.set(it.x, it.y, it.z);
            eul.set(0, it.yaw ?? 0, 0);
            q.setFromEuler(eul);
            if (Array.isArray(it.scale)) scl.set(it.scale[0], it.scale[1], it.scale[2]);
            else scl.setScalar(it.scale ?? 1);
            m4.compose(pos, q, scl);
            im1.setMatrixAt(i, m4);
            if (matKey === 'foliage') {
              const idx = Math.abs(Math.round(it.x + it.z * 3)) % foliagePalette.length;
              im1.setColorAt(i, color.setHex(foliagePalette[idx]));
            }
            if (it.parentBuildingId) {
              registerBuildingBound(it.parentBuildingId, im1, i, m4);
            }
          });
          im1.instanceMatrix.needsUpdate = true;
          if (im1.instanceColor) im1.instanceColor.needsUpdate = true;
          im1.computeBoundingSphere();
          sec.lod1.add(im1);
        }
      }
    }
  }

  const zeroMatrix = new THREE_NS.Matrix4().makeScale(0, 0, 0);
  const sectorDist = (sec, camX) => {
    if (camX < sec.minX) return sec.minX - camX;
    if (camX > sec.maxX) return camX - sec.maxX;
    return 0;
  };

  let lastLodCamX = NaN;
  let lastLodCamY = NaN;
  const updateLOD = (camX = 0, camY = 34) => {
    if (Math.abs(camX - lastLodCamX) < 4 && Math.abs(camY - lastLodCamY) < 6) return;
    lastLodCamX = camX;
    lastLodCamY = camY;
    const highAlt = camY >= 105;

    for (const sec of sectors) {
      const d = sectorDist(sec, camX);
      if (d > 460) {
        sec.group.visible = false;
      } else {
        sec.group.visible = true;
        const useLod0 = !highAlt && d <= 165;
        sec.lod0.visible = useLod0;
        sec.lod0Small.visible = useLod0 && d <= 135;
        sec.lod1.visible = !useLod0;
      }
    }

    for (const vsec of vehicleFleet.sectorGroups) {
      const d = sectorDist(vsec, camX);
      if (d > 420) {
        vsec.group.visible = false;
      } else {
        vsec.group.visible = true;
        const useLod0 = !highAlt && d <= 165;
        vsec.lod0.visible = useLod0;
        vsec.lod1.visible = !useLod0;
      }
    }
  };

  const syncBuildingVisibility = (activeBuildings = buildings) => {
    for (const b of activeBuildings) {
      const entries = buildingBoundInstances.get(b.id);
      if (!entries) continue;
      const shouldShow = (b.damage ?? 0) < 1 && !b.fullCollapseReconciled;
      for (const e of entries) {
        if (e.visible === shouldShow) continue;
        e.visible = shouldShow;
        e.im.setMatrixAt(e.index, shouldShow ? e.matrix : zeroMatrix);
        e.im.instanceMatrix.needsUpdate = true;
      }
    }
  };

  updateLOD(0, 34);

  return {
    root,
    bank,
    vehicleFleet,
    sectors,
    updateLOD,
    syncBuildingVisibility,
    setSignals(isRed) {
      bank.mats.signalRed.color.setHex(isRed ? 0xff3b30 : 0x2a1414);
      bank.mats.signalGreen.color.setHex(isRed ? 0x162b1c : 0x22ed62);
    },
    setNight(darkness, brownout = 1) {
      const d = Math.max(0, Math.min(1, darkness));
      const b = Math.max(0, Math.min(1, brownout));
      bank.mats.streetLuminaire.emissiveIntensity = 0.15 + d * 2.4 * b;
      bank.mats.shelterGlow.emissiveIntensity = 0.12 + d * 1.15 * b;
      bank.mats.shelterGlass.envMapIntensity = 1.8 - d * 0.9;
      if (streetPoolBatch) {
        const op = d * 0.62 * b;
        bank.mats.streetPoolDecal.opacity = op;
        streetPoolBatch.visible = op > 0.015;
      }
      vehicleFleet.setNight(d);
    },
    stats() {
      let visibleSectors = 0;
      let lod0Sectors = 0;
      for (const s of sectors) {
        if (s.group.visible) visibleSectors++;
        if (s.group.visible && s.lod0.visible) lod0Sectors++;
      }
      return {
        totalPlacements: manifest.inventory.totalPlacements,
        uniqueAssetTypes: manifest.inventory.uniqueAssetTypes,
        byCategory: manifest.inventory.byCategory,
        totalDrawObjects: totalDrawObjects + vehicleFleet.stats.drawObjectsLod0,
        totalInstances: totalInstances + vehicleFleet.stats.vehicleCount,
        trianglesLod0: Math.round(totalTrianglesLod0) + vehicleFleet.stats.trianglesLod0,
        parkedVehicles: vehicleFleet.stats,
        visibleSectors,
        lod0Sectors,
        visible: root.visible
      };
    },
    dispose() {
      bank.dispose();
      vehicleFleet.dispose();
      poolGeo.dispose();
      for (const g of parkingPlateGeos) g.dispose();
      for (const g of streetBladeGeos.values()) g.dispose();
      for (const p of Object.values(prototypes)) {
        for (const g of Object.values(p.lod0 || {})) g?.dispose();
        for (const g of Object.values(p.lod1 || {})) g?.dispose();
      }
      root.clear();
    }
  };
}
