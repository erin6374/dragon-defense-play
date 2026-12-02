/**
 * North Broad Street Environmental Realism — Viewer-Aligned Placement System
 *
 * Derives all street, sidewalk, curb, junction, driveway, parking-lot, and
 * rooftop coordinates directly from the authorized Broad Street Viewer sources
 * (broad-street-grid-data, review35, review37, review38, review39, viewer-parcels).
 *
 * Zero edits to Viewer masters or active traffic lanes. Excludes T04.4 private
 * GLB derivative assets while populating the broader Broad Street corridor.
 */
import { BROAD_EXTENTS, JUNCTIONS, curbAt } from '../../../broad-street/broad-street-grid-data.mjs';
import { DRIVEWAY_MOUTHS } from '../../../broad-street/broad-street-surface-review35.mjs';
import { GROUND_ZONES } from '../../../broad-street/block-ground-review37.mjs';
import { FIXTURES } from '../../../broad-street/public-realm-review38.mjs';
import { LANDSCAPE_ZONES } from '../../../broad-street/public-landscape-review39.mjs';
import { VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z, containsParcel } from '../../simulation/viewer-parcels.js';
import { BROAD_LANES } from '../../simulation/road-corridors.js';

export const NEAR_STATIC_Y_OFFSET = -0.34;
export const SURFACE_ELEVATIONS = Object.freeze({
  road: 0.135 + NEAR_STATIC_Y_OFFSET,        // -0.205 m
  walk: 0.290 + NEAR_STATIC_Y_OFFSET,        // -0.050 m
  curb: 0.340 + NEAR_STATIC_Y_OFFSET,        //  0.000 m
  lot: 0.134 + NEAR_STATIC_Y_OFFSET,         // -0.206 m
  r37Walk: 0.255 + NEAR_STATIC_Y_OFFSET,     // -0.085 m
  landscape: 0.155 + NEAR_STATIC_Y_OFFSET    // -0.185 m
});

const GAME_BROAD_MIN_X = BROAD_EXTENTS[0] + VIEWER_TO_GAME_X; // -460.12
const GAME_BROAD_MAX_X = BROAD_EXTENTS[1] + VIEWER_TO_GAME_X; // +641.88

export const GAME_JUNCTIONS = JUNCTIONS.map(j => ({
  name: j.name,
  x: j.x + VIEWER_TO_GAME_X,
  half: j.half
}));

export const GAME_DRIVEWAYS = DRIVEWAY_MOUTHS.map(d => ({
  id: d.id,
  x0: d.x0 + VIEWER_TO_GAME_X,
  x1: d.x1 + VIEWER_TO_GAME_X,
  backZ: d.back + VIEWER_TO_GAME_Z
}));

export const REVIEW38_EXCLUSIONS = FIXTURES.map(f => ({
  id: f.id,
  type: f.type,
  x: f.x + VIEWER_TO_GAME_X,
  z: f.z + VIEWER_TO_GAME_Z
}));

export const REVIEW39_ZONES = LANDSCAPE_ZONES.map(([id, kind, x0, z0, x1, z1]) => ({
  id,
  kind,
  minX: x0 + VIEWER_TO_GAME_X,
  minZ: z0 + VIEWER_TO_GAME_Z,
  maxX: x1 + VIEWER_TO_GAME_X,
  maxZ: z1 + VIEWER_TO_GAME_Z
}));

export const REVIEW37_LOTS = GROUND_ZONES
  .filter(([, kind]) => kind === 'lot')
  .map(([id, kind, x0, z0, x1, z1]) => ({
    id,
    kind,
    minX: x0 + VIEWER_TO_GAME_X,
    minZ: z0 + VIEWER_TO_GAME_Z,
    maxX: x1 + VIEWER_TO_GAME_X,
    maxZ: z1 + VIEWER_TO_GAME_Z
  }));

/** Deterministic PRNG for reproducible placement & asset variation. */
export function createSeededRng(seed = 20261202) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Exact Broad Street curb/sidewalk envelope in game metres at world X. */
export function broadCurbBounds(gameX) {
  const [viewerWest, viewerEast] = curbAt(gameX - VIEWER_TO_GAME_X);
  const eastCurbZ = viewerWest + VIEWER_TO_GAME_Z;
  const westCurbZ = viewerEast + VIEWER_TO_GAME_Z;
  const eastWalkInnerZ = Math.max(-19.55 + VIEWER_TO_GAME_Z, viewerWest - 3.45 + VIEWER_TO_GAME_Z);
  const westWalkOuterZ = Math.min(9.5 + VIEWER_TO_GAME_Z, viewerEast + 3.20 + VIEWER_TO_GAME_Z);
  return {
    eastCurbZ,
    westCurbZ,
    eastWalkInnerZ,
    westWalkOuterZ,
    centerZ: (eastCurbZ + westCurbZ) * 0.5
  };
}

/** Returns true if x lies within margin metres of any cross-street junction mouth. */
export function nearJunction(x, margin = 3.2) {
  return GAME_JUNCTIONS.some(j => Math.abs(x - j.x) < j.half + margin);
}

/** Returns true if x lies within margin metres of any Review35 driveway mouth. */
export function nearDriveway(x, margin = 1.6) {
  return GAME_DRIVEWAYS.some(d => x >= d.x0 - margin && x <= d.x1 + margin);
}

/** Returns true if (x,z) is close to an existing Review38 public-realm fixture. */
export function nearReview38Fixture(x, z, radius = 2.6) {
  return REVIEW38_EXCLUSIONS.some(f => Math.hypot(x - f.x, z - f.z) < radius);
}

/** Returns true if z-span overlaps any active moving Broad Street traffic lane. */
export function overlapsTrafficLane(z, halfD = 0.9, minClearance = 1.25) {
  return BROAD_LANES.some(laneZ => Math.abs(z - laneZ) < halfD + minClearance);
}

/** Returns true if (x,z) footprint overlaps any non-background or background building. */
export function overlapsAnyBuilding(x, z, halfW, halfD, buildings = [], schoolBounds = null) {
  if (schoolBounds) {
    if (
      x + halfW > schoolBounds.min.x - 0.15 &&
      x - halfW < schoolBounds.max.x + 0.15 &&
      z + halfD > schoolBounds.min.z - 0.15 &&
      z - halfD < schoolBounds.max.z + 0.15
    ) {
      return true;
    }
  }
  for (const b of buildings) {
    if (b.background) continue;
    if (
      Math.abs(x - b.x) < b.w * 0.5 + halfW &&
      Math.abs(z - b.z) < b.d * 0.5 + halfD
    ) {
      if (!b.polys || containsParcel(b, x, z) || containsParcel(b, x - halfW, z - halfD) || containsParcel(b, x + halfW, z + halfD)) {
        return true;
      }
      // Also guard AABB overlap closely around rectangular parcels
      if (Math.abs(x - b.x) < b.w * 0.5 + halfW * 0.5 && Math.abs(z - b.z) < b.d * 0.5 + halfD * 0.5) {
        return true;
      }
    }
  }
  return false;
}

const VEHICLE_PALETTE = [
  { name: 'silver', hex: 0xb8bec4, metalness: 0.58, roughness: 0.28 },
  { name: 'slate', hex: 0x454f59, metalness: 0.52, roughness: 0.34 },
  { name: 'white', hex: 0xe6e7e2, metalness: 0.22, roughness: 0.38 },
  { name: 'midnight', hex: 0x1e2733, metalness: 0.56, roughness: 0.30 },
  { name: 'burgundy', hex: 0x6e2428, metalness: 0.48, roughness: 0.34 },
  { name: 'navy', hex: 0x223b5a, metalness: 0.50, roughness: 0.32 },
  { name: 'forest', hex: 0x2c4738, metalness: 0.44, roughness: 0.36 },
  { name: 'champagne', hex: 0xb5a68e, metalness: 0.45, roughness: 0.38 },
  { name: 'bronze', hex: 0x6c5340, metalness: 0.42, roughness: 0.42 },
  { name: 'cobalt', hex: 0x2c5c94, metalness: 0.55, roughness: 0.28 },
  { name: 'weathered-tan', hex: 0x9b8f7a, metalness: 0.14, roughness: 0.62 },
  { name: 'industrial-white', hex: 0xdcdad2, metalness: 0.12, roughness: 0.54 }
];

const CROSS_STREET_NAMES = {
  Cumberland: 'W CUMBERLAND ST',
  York: 'W YORK ST',
  Dauphin: 'W DAUPHIN ST',
  Susquehanna: 'W SUSQUEHANNA AVE',
  Diamond: 'W DIAMOND ST',
  Norris: 'W NORRIS ST',
  'Polett / Berks': 'W BERKS ST'
};

/**
 * Generates the complete deterministic environmental placement manifest
 * across North Broad Street, parking lots, side streets, and building roofs.
 */
export function buildEnvironmentalPlacements({ buildings = [], schoolBounds = null } = {}) {
  const rng = createSeededRng(20261202);
  const items = [];
  let seq = 0;

  const pushItem = (category, assetId, x, y, z, opts = {}) => {
    const yaw = opts.yaw ?? 0;
    const scale = opts.scale ?? 1;
    const id = `${assetId}-${++seq}`;
    items.push({
      id,
      category,
      assetId,
      x: +x.toFixed(3),
      y: +y.toFixed(3),
      z: +z.toFixed(3),
      yaw: +yaw.toFixed(4),
      scale: typeof scale === 'number' ? +scale.toFixed(3) : scale,
      ...opts
    });
  };

  // -------------------------------------------------------------------------
  // 1. STREET INFRASTRUCTURE
  // -------------------------------------------------------------------------

  // 1A. Traffic Signal Mast Arms + Street Name Signs at all 7 Broad junctions
  for (const j of GAME_JUNCTIONS) {
    const b = broadCurbBounds(j.x);
    const label = CROSS_STREET_NAMES[j.name] || j.name.toUpperCase();
    // Diagonal northeast & southwest corner mast poles for authentic Philly signal layout
    const corners = [
      { x: j.x - j.half - 1.4, z: b.eastCurbZ - 0.52, armYaw: Math.PI * 0.5, side: 'east' },
      { x: j.x + j.half + 1.4, z: b.westCurbZ + 0.52, armYaw: -Math.PI * 0.5, side: 'west' }
    ];
    for (const c of corners) {
      pushItem('street-infra', 'traffic-signal-mast', c.x, SURFACE_ELEVATIONS.walk, c.z, {
        yaw: c.armYaw,
        junction: j.name,
        streetLabel: label,
        side: c.side,
        lodFarSkip: false
      });
      pushItem('street-infra', 'street-name-sign', c.x, SURFACE_ELEVATIONS.walk, c.z, {
        yaw: c.armYaw,
        streetLabel: label,
        broadLabel: 'N BROAD ST',
        junction: j.name
      });
    }
    // Pedestrian crossing signal pedestals on opposite diagonal corners
    pushItem('street-infra', 'ped-signal-post', j.x + j.half + 1.2, SURFACE_ELEVATIONS.walk, b.eastCurbZ - 0.52, { yaw: 0 });
    pushItem('street-infra', 'ped-signal-post', j.x - j.half - 1.2, SURFACE_ELEVATIONS.walk, b.westCurbZ + 0.52, { yaw: Math.PI });

    // Tactile yellow ADA curb ramps at all 4 corners of each Broad intersection
    for (const sx of [-1, 1]) {
      const rx = j.x + sx * (j.half + 0.75);
      pushItem('street-infra', 'curb-ramp-tactile', rx, SURFACE_ELEVATIONS.walk + 0.006, b.eastCurbZ - 0.55, { yaw: sx < 0 ? Math.PI : 0 });
      pushItem('street-infra', 'curb-ramp-tactile', rx, SURFACE_ELEVATIONS.walk + 0.006, b.westCurbZ + 0.55, { yaw: sx < 0 ? Math.PI : 0 });
    }

    // Approach lane arrows & stop-zone arrows on Broad St
    pushItem('street-infra', 'road-arrow-straight', j.x - j.half - 11.5, SURFACE_ELEVATIONS.road + 0.008, 10.0, { yaw: 0 });
    pushItem('street-infra', 'road-arrow-left', j.x - j.half - 11.5, SURFACE_ELEVATIONS.road + 0.008, 13.5, { yaw: 0 });
    pushItem('street-infra', 'road-arrow-left', j.x + j.half + 11.5, SURFACE_ELEVATIONS.road + 0.008, 19.0, { yaw: Math.PI });
    pushItem('street-infra', 'road-arrow-straight', j.x + j.half + 11.5, SURFACE_ELEVATIONS.road + 0.008, 23.0, { yaw: Math.PI });
  }

  // Driveway tactile aprons
  for (const d of GAME_DRIVEWAYS) {
    const b = broadCurbBounds((d.x0 + d.x1) * 0.5);
    pushItem('street-infra', 'curb-ramp-tactile', d.x0 - 0.35, SURFACE_ELEVATIONS.walk + 0.005, b.eastCurbZ - 0.65, { yaw: Math.PI * 0.5 });
    pushItem('street-infra', 'curb-ramp-tactile', d.x1 + 0.35, SURFACE_ELEVATIONS.walk + 0.005, b.eastCurbZ - 0.65, { yaw: -Math.PI * 0.5 });
  }

  // 1B. Philadelphia-style Streetlights (East & West curbs, staggered every ~24m)
  const streetlightXPositions = [];
  for (let x = -422; x <= 576; x += 24) {
    if (nearJunction(x, 4.5) || nearDriveway(x, 2.0)) continue;
    const b = broadCurbBounds(x);
    const ez = b.eastCurbZ - 0.50;
    const wz = b.westCurbZ + 0.50;
    if (!nearReview38Fixture(x, ez, 4.2)) {
      pushItem('street-infra', 'streetlight-phila', x, SURFACE_ELEVATIONS.walk, ez, {
        yaw: 0,
        curbSide: 'east',
        hasBanner: Math.abs(x) < 290
      });
      streetlightXPositions.push({ x, z: ez, side: 'east' });
    }
    const wx = x + 12;
    if (wx <= 576 && !nearJunction(wx, 4.5)) {
      const wb = broadCurbBounds(wx);
      pushItem('street-infra', 'streetlight-phila', wx, SURFACE_ELEVATIONS.walk, wb.westCurbZ + 0.50, {
        yaw: Math.PI,
        curbSide: 'west',
        hasBanner: Math.abs(wx) < 290
      });
      streetlightXPositions.push({ x: wx, z: wb.westCurbZ + 0.50, side: 'west' });
    }
  }

  // 1C. SEPTA Bus Stops & Glass Transit Shelters (with stop poles & adjacent benches)
  const busStopSpecs = [
    { x: -16.5, side: 'west', route: 'ROUTE 4 • NORTHBOUND' },
    { x: -118.0, side: 'east', route: 'ROUTE 4 • DAUPHIN' },
    { x: 56.0, side: 'west', route: 'ROUTE 4 • SUSQUEHANNA' },
    { x: 236.0, side: 'east', route: 'ROUTE 4 • DIAMOND' },
    { x: -292.0, side: 'west', route: 'ROUTE 4 • YORK' }
  ];
  for (const bs of busStopSpecs) {
    const b = broadCurbBounds(bs.x);
    const isEast = bs.side === 'east';
    const sz = isEast ? b.eastWalkInnerZ + 1.05 : b.westWalkOuterZ - 1.05;
    if (nearJunction(bs.x, 5.5) || nearDriveway(bs.x, 2.5) || nearReview38Fixture(bs.x, sz, 3.0)) continue;
    pushItem('street-infra', 'bus-shelter-septa', bs.x, SURFACE_ELEVATIONS.walk, sz, {
      yaw: isEast ? 0 : Math.PI,
      route: bs.route
    });
    pushItem('street-infra', 'bus-stop-sign', bs.x + (isEast ? 2.6 : -2.6), SURFACE_ELEVATIONS.walk, isEast ? b.eastCurbZ - 0.52 : b.westCurbZ + 0.52, {
      yaw: isEast ? 0 : Math.PI
    });
    // Bus lane pavement marking box in curb strip
    pushItem('street-infra', 'road-bus-zone', bs.x, SURFACE_ELEVATIONS.road + 0.007, isEast ? b.eastCurbZ + 1.35 : b.westCurbZ - 1.35, { yaw: 0 });
  }

  // 1D. Fire Hydrants along Broad curbs (skip york-hydrant at -260.92 and driveways/crosswalks)
  for (let x = -405; x <= 550; x += 68) {
    const b = broadCurbBounds(x);
    const ez = b.eastCurbZ - 0.48;
    if (!nearJunction(x, 4.0) && !nearDriveway(x, 2.2) && !nearReview38Fixture(x, ez, 4.0)) {
      pushItem('street-infra', 'fire-hydrant', x, SURFACE_ELEVATIONS.walk, ez, { yaw: 0 });
      pushItem('surface-realism', 'curb-paint-red', x, SURFACE_ELEVATIONS.curb + 0.004, b.eastCurbZ - 0.11, { yaw: 0 });
    }
    const wx = x + 34;
    if (wx <= 550 && !nearJunction(wx, 4.0)) {
      const wb = broadCurbBounds(wx);
      pushItem('street-infra', 'fire-hydrant', wx, SURFACE_ELEVATIONS.walk, wb.westCurbZ + 0.48, { yaw: Math.PI });
      pushItem('surface-realism', 'curb-paint-red', wx, SURFACE_ELEVATIONS.curb + 0.004, wb.westCurbZ + 0.11, { yaw: Math.PI });
    }
  }

  // 1E. PPA Parking Kiosks & Regulatory Parking Signs
  for (let x = -385; x <= 485; x += 48) {
    if (nearJunction(x, 6.0) || nearDriveway(x, 2.5)) continue;
    const b = broadCurbBounds(x);
    const ez = b.eastCurbZ - 0.52;
    if (!nearReview38Fixture(x, ez, 3.0)) {
      pushItem('street-infra', 'parking-kiosk-ppa', x, SURFACE_ELEVATIONS.walk, ez, { yaw: 0 });
    }
    const signX = x + 15;
    if (!nearJunction(signX, 5.0) && !nearDriveway(signX, 2.0)) {
      const sb = broadCurbBounds(signX);
      pushItem('street-infra', 'parking-sign', signX, SURFACE_ELEVATIONS.walk, sb.eastCurbZ - 0.48, { yaw: 0, variant: Math.floor(rng() * 3) });
      pushItem('street-infra', 'parking-sign', signX - 6, SURFACE_ELEVATIONS.walk, sb.westCurbZ + 0.48, { yaw: Math.PI, variant: Math.floor(rng() * 3) });
    }
  }

  // 1F. Manhole Covers, Gutter Storm Drains, and Asphalt Road Repair Patches
  for (let x = -430; x <= 575; x += 28) {
    const b = broadCurbBounds(x);
    if (!nearJunction(x, 2.0)) {
      // Cast-iron gutter storm drains aligned with streetWaterRunoff gutters
      pushItem('street-infra', 'storm-drain', x, SURFACE_ELEVATIONS.road + 0.006, b.eastCurbZ + 0.45, { yaw: 0 });
      pushItem('street-infra', 'storm-drain', x + 14, SURFACE_ELEVATIONS.road + 0.006, b.westCurbZ - 0.45, { yaw: Math.PI });
    }
    // Cast-iron utility manholes along road center-adjacent lane boundaries (safe spacing)
    const mx = x + 9;
    const mz = (Math.abs(Math.floor(x / 28)) % 2 === 0) ? 11.7 : 21.0;
    pushItem('street-infra', 'manhole-cover', mx, SURFACE_ELEVATIONS.road + 0.007, mz, { yaw: rng() * Math.PI });
  }

  // Asphalt road repair patches (varying sizes and weathered shades along corridor)
  for (let x = -415; x <= 545; x += 22) {
    const px = x + (rng() - 0.5) * 10;
    const b = broadCurbBounds(px);
    const pz = b.eastCurbZ + 2.5 + rng() * (b.westCurbZ - b.eastCurbZ - 5.0);
    pushItem('surface-realism', 'asphalt-patch', px, SURFACE_ELEVATIONS.road + 0.005, pz, {
      yaw: (rng() - 0.5) * 0.08,
      scale: [2.2 + rng() * 3.8, 1, 1.4 + rng() * 2.1],
      shade: rng()
    });
  }

  // -------------------------------------------------------------------------
  // 2. NEIGHBORHOOD DETAILS
  // -------------------------------------------------------------------------

  // 2A. BigBelly Solar Trash & Recycling Stations at corners & bus stops
  for (const j of GAME_JUNCTIONS) {
    const b = broadCurbBounds(j.x);
    for (const sx of [-1, 1]) {
      const tx = j.x + sx * (j.half + 2.8);
      if (!nearReview38Fixture(tx, b.eastCurbZ - 0.65, 2.4)) {
        pushItem('neighborhood', 'trash-bin-bigbelly', tx, SURFACE_ELEVATIONS.walk, b.eastCurbZ - 0.65, { yaw: 0 });
      }
      pushItem('neighborhood', 'trash-bin-bigbelly', tx, SURFACE_ELEVATIONS.walk, b.westCurbZ + 0.65, { yaw: Math.PI });
    }
  }
  // Mid-block trash bins near Tech Freire & commercial blocks
  for (const x of [-42, -19, 20, 44, 128, 194]) {
    const b = broadCurbBounds(x);
    if (!nearReview38Fixture(x, b.eastCurbZ - 0.65, 2.5)) {
      pushItem('neighborhood', 'trash-bin-bigbelly', x, SURFACE_ELEVATIONS.walk, b.eastCurbZ - 0.65, { yaw: 0 });
    }
  }

  // 2B. Commercial Dumpsters & Loading Areas (strictly off sidewalks/roads, in rear/side service zones)
  const dumpsterSpots = [
    { x: 29.0, z: -15.5, y: SURFACE_ELEVATIONS.lot, yaw: 0 },        // 2219-11 rear courtyard
    { x: 47.0, z: -15.5, y: SURFACE_ELEVATIONS.lot, yaw: Math.PI },  // 2219-11 east rear
    { x: 141.0, z: -64.0, y: SURFACE_ELEVATIONS.lot, yaw: Math.PI * 0.5 }, // ArchWell south service lot
    { x: 185.0, z: -45.5, y: SURFACE_ELEVATIONS.lot, yaw: 0 },       // McDonald's rear service corner
    { x: -424.0, z: -46.0, y: SURFACE_ELEVATIONS.lot, yaw: 0 },      // AutoZone rear service corner
    { x: -163.0, z: -49.5, y: SURFACE_ELEVATIONS.r37Walk - 0.12, yaw: Math.PI } // PECO rear alley
  ];
  for (const ds of dumpsterSpots) {
    if (!overlapsAnyBuilding(ds.x, ds.z, 1.3, 1.0, buildings, schoolBounds)) {
      pushItem('neighborhood', 'dumpster-commercial', ds.x, ds.y, ds.z, { yaw: ds.yaw });
    }
  }

  const loadingSpots = [
    { x: 140.5, z: -55.0, y: SURFACE_ELEVATIONS.lot, yaw: Math.PI * 0.5 },
    { x: 204.5, z: -29.0, y: SURFACE_ELEVATIONS.lot, yaw: -Math.PI * 0.5 },
    { x: -414.0, z: -44.0, y: SURFACE_ELEVATIONS.lot, yaw: 0 },
    { x: 38.0, z: -14.5, y: SURFACE_ELEVATIONS.lot, yaw: 0 }
  ];
  for (const ls of loadingSpots) {
    if (!overlapsAnyBuilding(ls.x, ls.z, 1.8, 1.4, buildings, schoolBounds)) {
      pushItem('neighborhood', 'loading-zone', ls.x, ls.y, ls.z, { yaw: ls.yaw });
    }
  }

  // 2C. Chain-Link & Ornamental Metal Fences, Gates, Safety Bollards, Concrete Barriers
  // Ornamental wrought-iron perimeter fence segments along Berean Church, Mitten Hall & Tech Freire rear court
  const fenceRuns = [
    // Tech Freire adjacent vacant lot frontage & PECO substation perimeter
    { kind: 'fence-chainlink', x0: 25.0, x1: 31.6, z: 1.05, y: SURFACE_ELEVATIONS.walk, yaw: 0 },
    { kind: 'fence-chainlink', x0: -162.0, x1: -138.0, z: -48.5, y: SURFACE_ELEVATIONS.lot, yaw: 0 },
    // East flanking rear service perimeter behind 2219-11 N Broad
    { kind: 'fence-ornamental', x0: 32.0, x1: 47.0, z: -18.5, y: SURFACE_ELEVATIONS.lot, yaw: 0 },
    // Berean Church (2101-07 N Broad) side ornamental fence
    { kind: 'fence-ornamental', x0: 212.0, x1: 217.0, z: 0.9, y: SURFACE_ELEVATIONS.walk, yaw: 0 },
    // Mitten Hall Campus Green perimeter ornamental fence along Broad St frontage
    { kind: 'fence-ornamental', x0: 478.0, x1: 502.5, z: -3.4, y: SURFACE_ELEVATIONS.landscape, yaw: 0 }
  ];
  for (const run of fenceRuns) {
    const len = Math.abs(run.x1 - run.x0);
    const count = Math.max(1, Math.floor(len / 3.0));
    const step = len / count;
    for (let i = 0; i < count; i++) {
      const fx = Math.min(run.x0, run.x1) + (i + 0.5) * step;
      if (!overlapsAnyBuilding(fx, run.z, step * 0.45, 0.25, buildings, schoolBounds)) {
        pushItem('neighborhood', run.kind, fx, run.y, run.z, { yaw: run.yaw, scale: [step / 3.0, 1, 1] });
      }
    }
  }
  // Security gates at rear courtyard & vacant lot
  if (!overlapsAnyBuilding(27.6, 1.05, 0.8, 0.25, buildings, schoolBounds)) {
    pushItem('neighborhood', 'gate-metal', 27.6, SURFACE_ELEVATIONS.walk, 1.05, { yaw: 0 });
  }
  if (!overlapsAnyBuilding(30.5, -18.5, 0.8, 0.25, buildings, schoolBounds)) {
    pushItem('neighborhood', 'gate-metal', 30.5, SURFACE_ELEVATIONS.lot, -18.5, { yaw: 0 });
  }

  // Safety bollards at corners, driveways, and Tech Freire plaza
  for (const j of GAME_JUNCTIONS) {
    const b = broadCurbBounds(j.x);
    for (const sx of [-1, 1]) {
      const bx = j.x + sx * (j.half + 0.45);
      pushItem('neighborhood', 'bollard-safety', bx, SURFACE_ELEVATIONS.walk, b.eastCurbZ - 0.42, { yaw: 0 });
      pushItem('neighborhood', 'bollard-safety', bx, SURFACE_ELEVATIONS.walk, b.westCurbZ + 0.42, { yaw: 0 });
    }
  }
  for (const d of GAME_DRIVEWAYS) {
    const b = broadCurbBounds((d.x0 + d.x1) * 0.5);
    pushItem('neighborhood', 'bollard-safety', d.x0 - 0.55, SURFACE_ELEVATIONS.walk, b.eastCurbZ - 0.48, { yaw: 0 });
    pushItem('neighborhood', 'bollard-safety', d.x1 + 0.55, SURFACE_ELEVATIONS.walk, b.eastCurbZ - 0.48, { yaw: 0 });
  }
  for (const bx of [-7.5, -5.8, 5.8, 7.5]) {
    pushItem('neighborhood', 'bollard-safety', bx, SURFACE_ELEVATIONS.walk, 4.65, { yaw: 0 });
  }

  // Concrete Jersey barriers at Watts dead-end & PECO / substation perimeter
  for (const bz of [-56.0, -54.0, -52.0]) {
    pushItem('neighborhood', 'barrier-jersey', 164.0, SURFACE_ELEVATIONS.r37Walk - 0.12, bz, { yaw: Math.PI * 0.5 });
  }
  for (const bx of [-154.0, -150.0, -146.0, -142.0]) {
    pushItem('neighborhood', 'barrier-jersey', bx, SURFACE_ELEVATIONS.walk, 1.15, { yaw: 0 });
  }

  // 2D. Exterior Ground HVAC Units & Rooftop Mechanical Equipment / Vents
  // Mount rooftop units only on non-school, non-far-background Viewer parcels with flat/accessible roofs
  for (const b of buildings) {
    if (b.school || b.background || b.h < 4.5 || b.w < 4.5 || b.d < 6.0) continue;
    // Skip Berean Church pitched/spire roof
    if (b.id === '1005656') continue;
    const roofY = b.h;
    const insetZ = b.z - b.d * 0.15;
    if (b.w >= 12) {
      pushItem('neighborhood', 'rooftop-hvac', b.x - b.w * 0.20, roofY, insetZ, {
        yaw: 0,
        parentBuildingId: b.id,
        scale: b.w > 22 ? 1.35 : 1.0
      });
      pushItem('neighborhood', 'rooftop-vent', b.x + b.w * 0.22, roofY, insetZ - 1.5, {
        yaw: rng() * Math.PI,
        parentBuildingId: b.id
      });
    } else {
      pushItem('neighborhood', 'rooftop-vent', b.x + (rng() - 0.5) * (b.w * 0.35), roofY, insetZ, {
        yaw: rng() * Math.PI,
        parentBuildingId: b.id
      });
    }
    // Exterior ground HVAC condenser at rear wall where clear of roads/lots
    const hvacZ = b.z - b.d * 0.5 - 0.55;
    if (hvacZ > -50 && !overlapsAnyBuilding(b.x, hvacZ, 0.7, 0.5, buildings, schoolBounds)) {
      pushItem('neighborhood', 'hvac-ground', b.x, SURFACE_ELEVATIONS.lot, hvacZ, {
        yaw: Math.PI,
        parentBuildingId: b.id
      });
    }
  }

  // 2E. Entrance Steps & ADA Accessibility Ramps along east Broad St building entries
  for (const b of buildings) {
    const bFront = Number.isFinite(b.front) ? b.front : (b.z + (b.d ?? 0) * 0.5);
    if (b.school || b.background || !Number.isFinite(bFront) || bFront < -1.5 || bFront > 2.4) continue;
    const bound = broadCurbBounds(b.x);
    if (bFront + 1.15 > bound.eastCurbZ - 1.8) continue; // Keep >= 1.8m pedestrian sidewalk clear!
    if (b.w >= 14) {
      pushItem('neighborhood', 'ada-ramp', b.x - b.w * 0.18, SURFACE_ELEVATIONS.walk, bFront + 0.55, {
        yaw: 0,
        parentBuildingId: b.id
      });
    } else if (b.w >= 4.8 && (Math.abs(Math.round(b.x)) % 2 === 0)) {
      pushItem('neighborhood', 'entrance-steps', b.x + b.w * 0.22, SURFACE_ELEVATIONS.walk, bFront + 0.45, {
        yaw: 0,
        parentBuildingId: b.id
      });
    }
  }

  // 2F. Street Tree Pits, Broadleaf Street Trees, Urban Planters & Vegetation
  const nearBusStop = (tx, maxDist = 5.8) => busStopSpecs.some(bs => Math.abs(tx - bs.x) < maxDist);
  for (let x = -395; x <= 530; x += 26) {
    if (nearJunction(x, 6.0) || nearDriveway(x, 2.5) || nearBusStop(x, 5.8)) continue;
    const b = broadCurbBounds(x);
    const tz = b.eastCurbZ - 0.62;
    if (!nearReview38Fixture(x, tz, 3.5) && Math.abs(x) > 15) {
      pushItem('neighborhood', 'tree-grate', x, SURFACE_ELEVATIONS.walk + 0.006, tz, { yaw: 0 });
      pushItem('neighborhood', 'tree-broadleaf', x, SURFACE_ELEVATIONS.walk, tz, {
        yaw: rng() * Math.PI * 2,
        scale: 0.86 + rng() * 0.34,
        treeShade: rng()
      });
    }
    const wx = x + 13;
    if (wx <= 530 && !nearJunction(wx, 6.0) && !nearBusStop(wx, 5.8)) {
      const wb = broadCurbBounds(wx);
      const wtz = wb.westCurbZ + 0.62;
      pushItem('neighborhood', 'tree-grate', wx, SURFACE_ELEVATIONS.walk + 0.006, wtz, { yaw: 0 });
      pushItem('neighborhood', 'tree-broadleaf', wx, SURFACE_ELEVATIONS.walk, wtz, {
        yaw: rng() * Math.PI * 2,
        scale: 0.88 + rng() * 0.36,
        treeShade: rng()
      });
    }
  }
  // Planters at commercial storefronts & school plaza
  for (const px of [-24, -13, 13, 25, 118, 190]) {
    const b = broadCurbBounds(px);
    const pz = b.eastWalkInnerZ + 0.48;
    if (!nearJunction(px, 4.0) && !nearDriveway(px, 2.0) && !nearReview38Fixture(px, pz, 2.5)) {
      pushItem('neighborhood', 'planter-urban', px, SURFACE_ELEVATIONS.walk, pz, { yaw: 0 });
    }
  }

  // 2G. Realistic Parking Lot Markings & Wheel Stops (ArchWell, McDonald's, AutoZone)
  const wheelStopRows = [
    // ArchWell front stalls (x in 99..132, z around -11.5)
    ...Array.from({ length: 11 }, (_, i) => ({ x: 100.5 + i * 2.65, z: -11.6, yaw: 0 })),
    // ArchWell north stalls
    ...Array.from({ length: 10 }, (_, i) => ({ x: 95.6, z: -32.0 - i * 5.3, yaw: Math.PI * 0.5 })),
    // McDonald's side stalls
    ...Array.from({ length: 6 }, (_, i) => ({ x: 201.8, z: -32.0 - i * 4.2, yaw: Math.PI * 0.5 })),
    // AutoZone side stalls
    ...Array.from({ length: 5 }, (_, i) => ({ x: -405.8, z: -32.0 - i * 4.5, yaw: Math.PI * 0.5 }))
  ];
  for (const ws of wheelStopRows) {
    if (!overlapsAnyBuilding(ws.x, ws.z, 1.0, 0.25, buildings, schoolBounds)) {
      pushItem('neighborhood', 'wheel-stop', ws.x, SURFACE_ELEVATIONS.lot, ws.z, { yaw: ws.yaw });
    }
  }
  // ADA blue accessible stall stencils in ArchWell & McDonald's lots
  for (const [ax, az] of [[100.5, -9.2], [103.15, -9.2], [204.2, -31.8], [-403.5, -31.8]]) {
    pushItem('neighborhood', 'lot-ada-symbol', ax, SURFACE_ELEVATIONS.lot + 0.008, az, { yaw: 0 });
  }

  // -------------------------------------------------------------------------
  // 3. PARKED VEHICLES (Curb lanes & parking lots; 100% clear of active traffic)
  // -------------------------------------------------------------------------
  const VEHICLE_SPECS = [
    { assetId: 'parked-sedan', length: 4.45, width: 1.82, height: 1.44, styles: ['modern', 'classic'] },
    { assetId: 'parked-suv', length: 4.76, width: 1.94, height: 1.74, styles: ['crossover', 'boxy'] },
    { assetId: 'parked-pickup', length: 5.35, width: 1.98, height: 1.86, styles: ['crew', 'work'] },
    { assetId: 'parked-van', length: 5.45, width: 2.02, height: 2.40, styles: ['cargo', 'utility'] },
    { assetId: 'parked-truck', length: 6.35, width: 2.15, height: 2.82, styles: ['box', 'freight'] }
  ];

  const pickVehicle = (allowHeavy = true) => {
    const pool = allowHeavy ? VEHICLE_SPECS : VEHICLE_SPECS.slice(0, 3);
    const weights = allowHeavy ? [0.36, 0.28, 0.16, 0.12, 0.08] : [0.45, 0.35, 0.20];
    let r = rng(), acc = 0;
    for (let i = 0; i < pool.length; i++) {
      acc += weights[i];
      if (r <= acc) {
        const spec = pool[i];
        const pal = VEHICLE_PALETTE[Math.floor(rng() * VEHICLE_PALETTE.length)];
        const style = spec.styles[Math.floor(rng() * spec.styles.length)];
        return { spec, pal, style };
      }
    }
    return { spec: pool[0], pal: VEHICLE_PALETTE[0], style: 'modern' };
  };

  const placedVehicles = [];
  const canPlaceCurbVehicle = (x, z, len, wid) => {
    if (nearJunction(x, len * 0.5 + 6.5)) return false;
    if (nearDriveway(x, len * 0.5 + 1.8)) return false;
    if (overlapsTrafficLane(z, wid * 0.5, 0.95)) return false;
    // Keep bus stop loading zones open
    if (busStopSpecs.some(bs => Math.abs(x - bs.x) < 9.5)) return false;
    // Keep fire hydrants clear (±2.5m)
    if (items.some(it => it.assetId === 'fire-hydrant' && Math.abs(it.x - x) < len * 0.5 + 2.4 && Math.abs(it.z - z) < 3.5)) return false;
    // Keep Tech Freire front drop-off / canopy zone (-10..+10) open on east curb
    if (z < 12 && Math.abs(x) < 13.5) return false;
    // No vehicle overlap
    return !placedVehicles.some(v => Math.abs(v.x - x) < (v.length + len) * 0.5 + 1.4 && Math.abs(v.z - z) < 2.5);
  };

  // Curb parking along North Broad Street (east & west curb parking strips)
  for (let x = -392; x <= 512; x += 8.6) {
    if (rng() < 0.28) continue; // Natural empty parking gaps!
    const b = broadCurbBounds(x);
    const ez = b.eastCurbZ + 1.15; // ~7.11m, hugs east curb with extra clearance to lane z=10
    const { spec, pal, style } = pickVehicle(true);
    if (canPlaceCurbVehicle(x, ez, spec.length, spec.width)) {
      placedVehicles.push({ x, z: ez, length: spec.length, width: spec.width });
      pushItem('parked-vehicle', spec.assetId, x, SURFACE_ELEVATIONS.road, ez, {
        yaw: 0,
        colorHex: pal.hex,
        metalness: pal.metalness,
        roughness: pal.roughness,
        vehicleStyle: style,
        dimensions: [spec.length, spec.height, spec.width]
      });
    }
    const wx = x + 3.2;
    if (rng() < 0.72) {
      const wb = broadCurbBounds(wx);
      const wz = wb.westCurbZ - 1.15; // ~26.71m, hugs west curb with extra clearance to lane z=23
      const v2 = pickVehicle(true);
      if (canPlaceCurbVehicle(wx, wz, v2.spec.length, v2.spec.width)) {
        placedVehicles.push({ x: wx, z: wz, length: v2.spec.length, width: v2.spec.width });
        pushItem('parked-vehicle', v2.spec.assetId, wx, SURFACE_ELEVATIONS.road, wz, {
          yaw: Math.PI,
          colorHex: v2.pal.hex,
          metalness: v2.pal.metalness,
          roughness: v2.pal.roughness,
          vehicleStyle: v2.style,
          dimensions: [v2.spec.length, v2.spec.height, v2.spec.width]
        });
      }
    }
  }

  // Parking lot vehicles (ArchWell, McDonald's, AutoZone, 2219 Courtyard)
  const lotParkingSlots = [
    // ArchWell front row (facing north -Z into wheel stops)
    { x: 103.15, z: -8.9, yaw: Math.PI * 0.5, heavy: false },
    { x: 108.45, z: -8.9, yaw: Math.PI * 0.5, heavy: false },
    { x: 113.75, z: -8.9, yaw: Math.PI * 0.5, heavy: false },
    { x: 121.70, z: -8.9, yaw: Math.PI * 0.5, heavy: false },
    { x: 127.00, z: -8.9, yaw: Math.PI * 0.5, heavy: false },
    // ArchWell north parking stalls
    { x: 93.2, z: -34.5, yaw: 0, heavy: false },
    { x: 93.2, z: -42.5, yaw: 0, heavy: true },
    { x: 93.2, z: -53.0, yaw: 0, heavy: false },
    // McDonald's side & rear lots
    { x: 205.4, z: -34.0, yaw: Math.PI, heavy: false },
    { x: 205.4, z: -41.5, yaw: Math.PI, heavy: false },
    { x: 192.0, z: -45.2, yaw: 0, heavy: true },
    // AutoZone side & rear lots
    { x: -402.5, z: -34.5, yaw: 0, heavy: false },
    { x: -402.5, z: -42.5, yaw: 0, heavy: true },
    { x: -420.0, z: -44.8, yaw: Math.PI * 0.5, heavy: false }
  ];
  for (const slot of lotParkingSlots) {
    const { spec, pal, style } = pickVehicle(slot.heavy);
    if (!overlapsAnyBuilding(slot.x, slot.z, spec.length * 0.5, spec.width * 0.5, buildings, schoolBounds)) {
      pushItem('parked-vehicle', spec.assetId, slot.x, SURFACE_ELEVATIONS.lot, slot.z, {
        yaw: slot.yaw,
        colorHex: pal.hex,
        metalness: pal.metalness,
        roughness: pal.roughness,
        vehicleStyle: style,
        dimensions: [spec.length, spec.height, spec.width]
      });
    }
  }

  // Summarize asset inventory
  const byCategory = {};
  const byAsset = {};
  for (const item of items) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
    byAsset[item.assetId] = (byAsset[item.assetId] || 0) + 1;
  }

  return {
    schemaVersion: '1.0.0',
    sourceAnchors: {
      viewerToGameOffset: [VIEWER_TO_GAME_X, 0, VIEWER_TO_GAME_Z],
      nearStaticYOffset: NEAR_STATIC_Y_OFFSET,
      broadExtentsGameX: [GAME_BROAD_MIN_X, GAME_BROAD_MAX_X],
      junctionCount: GAME_JUNCTIONS.length,
      drivewayCount: GAME_DRIVEWAYS.length,
      review38ExcludedFixtures: REVIEW38_EXCLUSIONS.length
    },
    items,
    inventory: {
      totalPlacements: items.length,
      uniqueAssetTypes: Object.keys(byAsset).length,
      byCategory,
      byAsset
    }
  };
}

/**
 * Validates every environmental placement against buildings, active traffic
 * lanes, junctions, and surface elevations. Returns { ok, failures, checks }.
 */
export function validateEnvironmentalPlacements(manifest, { buildings = [], schoolBounds = null } = {}) {
  const failures = [];
  let checks = 0;
  for (const item of manifest.items) {
    checks++;
    if (![item.x, item.y, item.z, item.yaw].every(Number.isFinite)) {
      failures.push({ id: item.id, reason: 'non-finite coordinates' });
      continue;
    }
    // Rooftop units intentionally sit on top of their parent building
    const isRooftop = item.assetId.startsWith('rooftop-');
    if (!isRooftop && item.category !== 'surface-realism') {
      const halfW = item.category === 'parked-vehicle' ? (item.dimensions?.[0] ?? 4.5) * 0.45 : 0.35;
      const halfD = item.category === 'parked-vehicle' ? (item.dimensions?.[2] ?? 1.9) * 0.45 : 0.35;
      if (item.assetId !== 'ada-ramp' && item.assetId !== 'entrance-steps') {
        if (overlapsAnyBuilding(item.x, item.z, halfW, halfD, buildings, schoolBounds)) {
          failures.push({ id: item.id, assetId: item.assetId, reason: 'building-intersection', x: item.x, z: item.z });
        }
      }
    }
    if (item.category === 'parked-vehicle') {
      const halfD = (item.dimensions?.[2] ?? 1.9) * 0.5;
      if (item.z > 4 && item.z < 30 && overlapsTrafficLane(item.z, halfD, 0.85)) {
        failures.push({ id: item.id, reason: 'active-traffic-lane-obstruction', x: item.x, z: item.z });
      }
    }
    const maxElev = isRooftop ? 80 : 1.0;
    if (item.y < -0.50 || item.y > maxElev) {
      failures.push({ id: item.id, assetId: item.assetId, reason: 'elevation-out-of-range', y: item.y });
    }
  }
  return { ok: failures.length === 0, checks, failures };
}
