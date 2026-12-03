/**
 * Playable North Broad Street Corridor High-Fidelity Architecture (P13-D06-AG-CORRIDOR)
 *
 * Modular Milestone 2-6 builder providing:
 *   1. Verified West Broad & Temple commercial storefronts (Sunoco, Dunkin', Cure Pharmacy,
 *      Tribe Cafe, 7-Eleven, Temple Rainbow, K&L Donuts, Ultimate Grooming, Eli Chinese,
 *      LT International Beauty School, 2500-2534 N Broad strip, Tree House Books).
 *   2. Institutional corridor landmarks (Carnell Hall 1929 Wissahickon schist tower,
 *      2600 N Broad Bus Garage industrial bays, Rock Hall, Klein Law, Gittis Student Services).
 *   3. Visible 3D storefront interior depth boxes + upper-floor venetian blind/curtain backing
 *      planes behind reflective translucent glazing (strictly instanced, 0 new CanvasTextures).
 *   4. West Broad 2400-2458 vacant meadow parcels with sidewalk border curbs, fences, trees,
 *      parking-lot wheel stops & twin light poles avoiding C02/T04.4 overlaps.
 */

export const CORRIDOR_COMMERCIAL_SPECS = Object.freeze({
  'li-1052295': {
    name: "Dunkin'",
    fasciaHex: 0xd96228,
    accentStripeHex: 0xa82e6a,
    interiorHex: 0xf4cfa0,
    awningHex: 0xc24f20,
    wallHex: 0x8d5240,
    trimHex: 0xdcd3bf,
    note: "Corner 2-story Broad retail shopfront with Dunkin' orange/magenta fascia & warm lit dining interior"
  },
  'li-1050694': {
    name: 'Cure Discount Pharmacy',
    fasciaHex: 0x1e6b58,
    accentStripeHex: 0xd8d3c6,
    interiorHex: 0xdcf0eb,
    awningHex: 0x185446,
    wallHex: 0x8f5543,
    trimHex: 0xd8d0bc,
    note: 'Pharmacy teal-green fascia, bright interior aisles & masonry pilaster shopfront'
  },
  'li-1050692': {
    name: 'Tribe Cafe',
    fasciaHex: 0x8e3b2e,
    accentStripeHex: 0xd4a259,
    interiorHex: 0xf2c98d,
    awningHex: 0x732d22,
    wallHex: 0x9b5a44,
    trimHex: 0xd8ceb8,
    note: 'Warm brick cafe storefront with burgundy-bronze canopy & amber lit dining interior'
  },
  'li-1050689': {
    name: 'Tribe Cafe North Annex',
    fasciaHex: 0x8e3b2e,
    accentStripeHex: 0xc9b59c,
    interiorHex: 0xeac288,
    awningHex: 0x732d22,
    wallHex: 0x844c3d,
    trimHex: 0xd5cbb7
  },
  'li-1006772': {
    name: '7-Eleven',
    fasciaHex: 0xd8d4c8,
    accentStripeHex: 0x2e7d47,
    secondaryStripeHex: 0xe06324,
    interiorHex: 0xf0ebd6,
    awningHex: 0x25683a,
    wallHex: 0x925443,
    trimHex: 0xe0d8c6,
    note: 'Convenience corner storefront with green/orange tri-band fascia & bright retail interior'
  },
  'li-1071545': {
    name: 'Sunoco',
    fasciaHex: 0x1b3868,
    accentStripeHex: 0xe89b24,
    interiorHex: 0xeef2f6,
    awningHex: 0x1a3560,
    wallHex: 0xb9b4a8,
    trimHex: 0xe2ded4,
    note: 'North Broad corner Sunoco station with Food Mart glazing & steel-pier canopy over fuel islands'
  },
  'li-1002634': { name: 'Temple Rainbow', fasciaHex: 0x2c4866, accentStripeHex: 0xd8b24c, interiorHex: 0xf0d7ab, awningHex: 0x253b52, wallHex: 0x8d4c3c, trimHex: 0xdad0bc },
  'li-1002672': { name: 'Temple Rainbow Retail', fasciaHex: 0x2c4866, accentStripeHex: 0xd8b24c, interiorHex: 0xedd3a2, awningHex: 0x253b52, wallHex: 0x844738, trimHex: 0xd5cbb7 },
  'li-1002660': { name: 'Temple Rainbow Shop', fasciaHex: 0x2c4866, accentStripeHex: 0xd8b24c, interiorHex: 0xedd3a2, awningHex: 0x253b52, wallHex: 0x965643, trimHex: 0xdcd3be },
  'li-1000278': { name: 'K&L Fresh Donuts', fasciaHex: 0x6f3b2e, accentStripeHex: 0xe3b15c, interiorHex: 0xf4cfa0, awningHex: 0x5c2e24, wallHex: 0x995843, trimHex: 0xdfd5c0 },
  'li-1000277': { name: 'Hijaaz', fasciaHex: 0x2b3e37, accentStripeHex: 0xc9a35b, interiorHex: 0xe9cf9e, awningHex: 0x22322c, wallHex: 0x844b3c, trimHex: 0xd6ccb6 },
  'li-1508752': { name: 'Bright Minds', fasciaHex: 0x295978, accentStripeHex: 0xe5b84b, interiorHex: 0xebd9b7, awningHex: 0x224963, wallHex: 0xb59b78, trimHex: 0xe2d8c2 },
  'li-1007161': { name: "Captain Hook's", fasciaHex: 0x243b55, accentStripeHex: 0xd9483b, interiorHex: 0xf0d29c, awningHex: 0x1c2e42, wallHex: 0x8a4d3e, trimHex: 0xd8ceb8 },
  'li-1508955': { name: "Captain Hook's West", fasciaHex: 0x243b55, accentStripeHex: 0xd9483b, interiorHex: 0xf0d29c, awningHex: 0x1c2e42, wallHex: 0x824739, trimHex: 0xd4cab4 },
  'li-1525353': { name: 'Ultimate Grooming', fasciaHex: 0x262b31, accentStripeHex: 0xc99c4a, interiorHex: 0xedd3a2, awningHex: 0x23272c, wallHex: 0x7b4235, trimHex: 0xd6ccb6 },
  'li-1531016': { name: 'Ultimate Grooming II', fasciaHex: 0x262b31, accentStripeHex: 0xc99c4a, interiorHex: 0xeacfa0, awningHex: 0x23272c, wallHex: 0x8c4e3e, trimHex: 0xdcd2bc },
  'li-1525354': { name: 'Eli Chinese & American', fasciaHex: 0x7c2924, accentStripeHex: 0xe2b24c, interiorHex: 0xf2c98d, awningHex: 0x69211d, wallHex: 0x995944, trimHex: 0xdfd5c0 },
  'li-1502951': { name: 'Eli Commercial', fasciaHex: 0x7c2924, accentStripeHex: 0xe2b24c, interiorHex: 0xeec487, awningHex: 0x69211d, wallHex: 0x8c513f, trimHex: 0xd6ccb6 },
  'li-1074077': { name: 'LT International Beauty School', fasciaHex: 0x2b3640, accentStripeHex: 0xc8a35a, interiorHex: 0xf0e0c4, awningHex: 0x252e36, wallHex: 0x8d4c3c, trimHex: 0xd8d0bc },
  'li-1546951': { name: '2500 N Broad Retail', fasciaHex: 0x2f3b44, accentStripeHex: 0xc99b4a, interiorHex: 0xeed9b5, awningHex: 0x263139, wallHex: 0x945242, trimHex: 0xdad0bc },
  'li-1546934': { name: '2508-10 N Broad Retail', fasciaHex: 0x3b2f2d, accentStripeHex: 0xd4ccb8, interiorHex: 0xe8d0a8, awningHex: 0x322624, wallHex: 0x7b4135, trimHex: 0xd2c7b2 },
  'li-1546940': { name: '2512 N Broad Retail', fasciaHex: 0x264436, accentStripeHex: 0xd8ceb9, interiorHex: 0xeed6a8, awningHex: 0x1f362b, wallHex: 0xb09472, trimHex: 0xe2d8c2 },
  'li-1546936': { name: '2514-18 N Broad Retail', fasciaHex: 0x343a40, accentStripeHex: 0xc8a35a, interiorHex: 0xf0dcba, awningHex: 0x2a2f34, wallHex: 0x8b4c3d, trimHex: 0xd8ceb8 },
  'li-1546929': { name: '2520-22 N Broad Retail', fasciaHex: 0x4b2b27, accentStripeHex: 0xd4cab6, interiorHex: 0xedd3a2, awningHex: 0x3d221e, wallHex: 0x794d3f, trimHex: 0xd4cbb7 },
  'li-1073049': { name: '2532-34 N Broad Mixed', fasciaHex: 0x243b4a, accentStripeHex: 0xd1c6b0, interiorHex: 0xe8cfb0, awningHex: 0x1e313d, wallHex: 0x8e5342, trimHex: 0xd8d0bc },
  'li-1007658': { name: 'Tree House Books', fasciaHex: 0x2d5438, accentStripeHex: 0xd9a84e, interiorHex: 0xf4d8a8, awningHex: 0x24422c, wallHex: 0x915442, trimHex: 0xd8d0bc },
  'li-1550412': { name: 'Tree House Books Studio', fasciaHex: 0x2d5438, accentStripeHex: 0xd9a84e, interiorHex: 0xf0d29c, awningHex: 0x24422c, wallHex: 0x864c3d, trimHex: 0xd4cbb7 }
});

/**
 * Emits high-detail storefront architectural bays (masonry bulkhead, recessed dark reveal,
 * backlit shop interior volume, reflective glass, vertical mullions, entrance transom door,
 * signage fascia & stripe accent, belt cornice, awning) on primary street fronts.
 */
export function emitCorridorStorefront(b, em, sec, { pushTr, isZoneA, bays, baySpacing, sashHex }) {
  const { dx, dz, len, mx, mz, yaw, nx, nz } = em;
  const spec = CORRIDOR_COMMERCIAL_SPECS[b.id] || null;
  const glW = Math.min(len * 0.88, Math.max(2.6, bays * baySpacing));
  const floorH = Math.min(4.6, b.h / Math.max(1, b.stories || 2));
  const sfH = Math.min(3.35, floorH * 0.74);
  const fasciaHex = spec?.fasciaHex ?? 0x272d34;
  const accentHex = spec?.accentStripeHex ?? 0xc8a35a;
  const interiorHex = spec?.interiorHex ?? (((b.seed || 0) % 2 === 0) ? 0xeed4a6 : 0xe4dcc6);
  const awnHex = spec?.awningHex ?? fasciaHex;

  // Ground-contact granite/brick bulkhead knee wall extending into slab (-0.12 -> 0.56)
  pushTr(sec.trimTransforms, mx + nx * 0.11, 0.22, mz + nz * 0.11, len * 0.92, 0.68, 0.24, yaw, 0x3b3f44);
  pushTr(sec.trimTransforms, mx + nx * 0.13, 0.58, mz + nz * 0.13, len * 0.93, 0.09, 0.28, yaw, b.tc);

  // Recessed warm illuminated shopfront interior core visible behind translucent glass!
  if (sec.shopInteriorTransforms) {
    pushTr(sec.shopInteriorTransforms, mx + nx * 0.045, 0.60 + sfH * 0.44, mz + nz * 0.045, glW * 0.95, sfH * 0.72, 0.06, yaw, interiorHex);
    // Counter / display shelf silhouette bar at lower third of shop interior
    pushTr(sec.trimTransforms, mx + nx * 0.072, 0.92, mz + nz * 0.072, glW * 0.84, 0.50, 0.04, yaw, 0x4a3b30);
  }

  // Translucent reflective glazing plane in front of lit interior core
  pushTr(sec.shopGlassTransforms || sec.winMatrices, mx + nx * 0.115, 0.60 + sfH * 0.44, mz + nz * 0.115, glW, sfH * 0.78, 0.05, yaw);

  // Storefront transom bar + dark metal mullions + flanking end masonry piers
  pushTr(sec.sashTransforms, mx + nx * 0.155, 0.60 + sfH * 0.69, mz + nz * 0.155, glW + 0.06, 0.08, 0.14, yaw, sashHex);
  const ux = dx / len, uz = dz / len;
  for (const sSide of [-1, 1]) {
    const pxP = mx + ux * (sSide * (len * 0.46)) + nx * 0.14;
    const pzP = mz + uz * (sSide * (len * 0.46)) + nz * 0.14;
    pushTr(sec.trimTransforms, pxP, floorH * 0.46, pzP, Math.max(0.32, (len - glW) * 0.44), floorH * 0.92, 0.26, yaw, b.c);
  }
  const mCols = Math.max(2, Math.min(6, bays + 1));
  for (let mc = 0; mc <= mCols; mc++) {
    const mt = (mc / mCols - 0.5) * glW;
    pushTr(sec.sashTransforms, mx + ux * mt + nx * 0.155, 0.60 + sfH * 0.44, mz + uz * mt + nz * 0.155, 0.07, sfH * 0.80, 0.14, yaw, sashHex);
  }

  // Belt cornice + commercial signboard fascia + brand/corridor stripe trim
  pushTr(sec.trimTransforms, mx + nx * 0.16, floorH * 0.93, mz + nz * 0.16, len * 0.96, 0.26, 0.34, yaw, b.tc);
  pushTr(sec.trimTransforms, mx + nx * 0.15, floorH * 0.82, mz + nz * 0.15, glW * 0.88, 0.38, 0.22, yaw, fasciaHex);
  pushTr(sec.trimTransforms, mx + nx * 0.175, floorH * 0.76, mz + nz * 0.175, glW * 0.86, 0.08, 0.20, yaw, accentHex);
  if (spec?.secondaryStripeHex) {
    pushTr(sec.trimTransforms, mx + nx * 0.178, floorH * 0.87, mz + nz * 0.178, glW * 0.86, 0.08, 0.20, yaw, spec.secondaryStripeHex);
  }

  // Recessed glazed double-door entrance + threshold step seated to pavement
  pushTr(sec.doorTransforms, mx + nx * 0.125, 1.15, mz + nz * 0.125, 1.38, 2.30, 0.20, yaw, b.ac);
  pushTr(sec.stoopTransforms, mx + nx * 0.26, 0.04, mz + nz * 0.26, 1.65, 0.16, 0.46, yaw, 0xbab4a6);
  if (isZoneA || spec || (b.seed % 2 === 0)) {
    pushTr(sec.awningTransforms, mx + nx * 0.60, floorH * 0.75, mz + nz * 0.60, glW * 0.90, 0.36, 1.10, yaw, awnHex);
  }
}

/**
 * Emits recessed interior window backing (drawn venetian blinds / linen drapes / dark interior)
 * behind upper-story glazing so non-glowing windows read with layered 3D interior depth.
 */
export function emitWindowInteriorDepth(b, sec, { px, wy, pz, nx, nz, depthOff, winW, winH, yaw, lv, k, isLit, pushTr }) {
  if (isLit || !sec.blindBackingTransforms) return;
  const seed = (b.seed || 17) + lv * 13 + k * 29;
  if ((seed % 4) === 0) return; // Leave ~25% clean dark mirror glass for natural variety
  // Recessed venetian blind slats / upper drapery panel cleanly between glass (depthOff) and sash
  const isSideDrape = (seed % 3) === 0;
  if (isSideDrape) {
    const drapeTone = (seed % 5 === 0) ? 0x9b9484 : 0x7f878f;
    pushTr(
      sec.blindBackingTransforms,
      px + nx * (depthOff + 0.048),
      wy,
      pz + nz * (depthOff + 0.048),
      winW * 0.24,
      winH * 0.90,
      0.025,
      yaw,
      drapeTone
    );
  } else {
    const dropFrac = (seed % 2 === 0) ? 0.38 : 0.54;
    const blindH = winH * dropFrac;
    const blindTone = (seed % 5 === 0) ? 0xaba495 : 0xc4bdb0;
    pushTr(
      sec.blindBackingTransforms,
      px + nx * (depthOff + 0.048),
      wy + winH * 0.5 - blindH * 0.5 - 0.04,
      pz + nz * (depthOff + 0.048),
      winW * 0.88,
      blindH,
      0.025,
      yaw,
      blindTone
    );
  }
}

/**
 * Builds Sunoco (2634-44 N Broad St, li-1071545) navy/amber canopy fascia wrap + open forecourt pump islands.
 * GIS parcel spans x=[-1010.5,-988.1], z=[10.5,39.8] with extruded L-arm on north/west;
 * places open pump bay cleanly in the south forecourt [-996.5..-988.5, 13.5..27.0], strictly clear of Broad St (|z|<9.8).
 */
export function emitSunocoCanopyProps(b, { boxStoneTr, boxDarkTr, boxAluminumTr, boxGlowTr, pushTr }) {
  const wrapX = b.cx - 2.55;
  const wrapZ = b.cz - 5.3;
  // Crisp navy & gold Sunoco fascia stripe wrapping the extruded GIS canopy arm
  pushTr(boxDarkTr, wrapX, b.h - 0.35, wrapZ, 9.9, 0.72, 18.7, 0, 0x1b3868);
  pushTr(boxGlowTr, wrapX, b.h - 0.76, wrapZ, 10.0, 0.16, 18.8, 0, 0xe89b24);

  // Open walk-under forecourt canopy bay & 2 visible concrete pump islands beside Food Mart (strictly z >= 14.0)
  const canopyX = b.cx + 6.4;
  const canopyZ = b.cz - 4.8; // -992.95, 20.32 -> z extent [14.3, 26.3]
  const canopyW = 7.4, canopyD = 12.0;
  pushTr(boxDarkTr, canopyX, b.h - 0.35, canopyZ, canopyW, 0.72, canopyD, 0, 0x1b3868);
  pushTr(boxGlowTr, canopyX, b.h - 0.76, canopyZ, canopyW + 0.08, 0.16, canopyD + 0.08, 0, 0xe89b24);
  pushTr(boxStoneTr, canopyX, b.h - 0.90, canopyZ, canopyW - 0.25, 0.12, canopyD - 0.25, 0, 0xe6e8eb);
  for (const [ox, oz] of [[-1.9, -3.4], [1.9, -3.4], [-1.9, 3.4], [1.9, 3.4]]) {
    pushTr(boxAluminumTr, canopyX + ox, (b.h - 0.9) * 0.5, canopyZ + oz, 0.34, b.h - 0.9, 0.34, 0);
  }
  for (const iz of [-3.4, 3.4]) {
    pushTr(boxStoneTr, canopyX, 0.12, canopyZ + iz, 5.2, 0.24, 1.5, 0, 0xbab6aa);
    for (const px of [-1.2, 1.2]) {
      pushTr(boxDarkTr, canopyX + px, 1.15, canopyZ + iz, 0.62, 1.85, 0.88, 0, 0x263242);
      pushTr(boxGlowTr, canopyX + px, 1.48, canopyZ + iz, 0.65, 0.44, 0.68, 0, 0xe8c47a);
    }
  }
}

/**
 * Generates Milestone 6 West Broad vacant meadow parcels (2356-2458 N Broad gap),
 * sidewalk border curbs, fences, and parking-lot twin lights / concrete wheel stops
 * without intruding into preserved Broad road, C02 parcels, or DD-10 T04.4 sites.
 */
export function buildCorridorStreetscapeExtras(T, root, dataset, { buildGroundPatch, pushTr, makeBatch, mergeColoredGeometries, patchMat, unitBox }) {
  // Vacant meadow blocks bridging 2356 N Broad (York St) to 2500 N Broad (Cumberland St),
  // avoiding Service Alley (z >= 36.2), W York (x ~ -526) and W Cumberland (x ~ -694).
  const westBroadVacantParcels = [
    {
      id: 'corridor-vac-2400-broad',
      ring: [[-533.0, 9.8], [-582.0, 9.8], [-582.0, 35.0], [-533.0, 35.0]],
      color: 0x4e5c42
    },
    {
      id: 'corridor-vac-2420-broad',
      ring: [[-585.0, 9.8], [-634.0, 9.8], [-634.0, 35.0], [-585.0, 35.0]],
      color: 0x47563c
    },
    {
      id: 'corridor-vac-2440-broad',
      ring: [[-637.0, 9.8], [-686.5, 9.8], [-686.5, 35.0], [-637.0, 35.0]],
      color: 0x526045
    }
  ];

  const greenGeos = [];
  const curbTr = [];
  const fenceTr = [];
  const wheelStopTr = [];
  const lightPoleTr = [];
  const luminaireTr = [];

  for (const vp of westBroadVacantParcels) {
    const pad = buildGroundPatch(T, vp.ring, vp.color, 0.114, 0.36);
    if (pad) greenGeos.push(pad);
    const minX = Math.min(...vp.ring.map((p) => p[0])), maxX = Math.max(...vp.ring.map((p) => p[0]));
    const minZ = Math.min(...vp.ring.map((p) => p[1])), maxZ = Math.max(...vp.ring.map((p) => p[1]));
    const lenX = maxX - minX, midX = (minX + maxX) * 0.5;
    // Continuous concrete curb perimeter + wrought-iron/steel Broad frontage fence
    pushTr(curbTr, midX, 0.14, minZ, lenX, 0.14, 0.24, 0, 0xb5b1a5);
    pushTr(curbTr, midX, 0.14, maxZ, lenX, 0.14, 0.24, 0, 0xb5b1a5);
    pushTr(curbTr, minX, 0.14, (minZ + maxZ) * 0.5, 0.24, 0.14, maxZ - minZ, 0, 0xb5b1a5);
    pushTr(curbTr, maxX, 0.14, (minZ + maxZ) * 0.5, 0.24, 0.14, maxZ - minZ, 0, 0xb5b1a5);
    pushTr(fenceTr, midX, 0.96, minZ + 0.12, lenX, 0.06, 0.05, 0);
    pushTr(fenceTr, midX, 0.52, minZ + 0.12, lenX, 0.05, 0.05, 0);
    const posts = Math.max(4, Math.round(lenX / 3.2) + 1);
    for (let k = 0; k < posts; k++) {
      const px = minX + (k / (posts - 1)) * lenX;
      pushTr(fenceTr, px, 0.58, minZ + 0.12, 0.09, 1.04, 0.09, 0);
    }
  }

  // Add concrete wheel stops + twin parking light poles inside West Broad / corridor openSpaces
  for (const op of dataset.openSpaces) {
    if (op.kind !== 'parking-lot' || Math.abs(op.cz) > 210 || op.cx < -940 || op.cx > 620) continue;
    // Skip any coordinate in the preserved East Broad C02 parking zones (ArchWell/McDonald/AutoZone z < -5)
    if (op.cz < 0 && op.cx > -700 && op.cx < -40) continue;
    const minX = Math.min(...op.p.map((p) => p[0])), maxX = Math.max(...op.p.map((p) => p[0]));
    const minZ = Math.min(...op.p.map((p) => p[1])), maxZ = Math.max(...op.p.map((p) => p[1]));
    const spanX = maxX - minX, spanZ = maxZ - minZ;
    if (spanX >= 10 && spanZ >= 10) {
      const cols = Math.min(8, Math.floor((spanX - 3) / 3.1));
      for (let s = 0; s < cols; s++) {
        pushTr(wheelStopTr, minX + 2.8 + s * 3.1, 0.19, minZ + 5.2, 1.75, 0.14, 0.22, 0, 0xc4c0b4);
      }
      if (op.area >= 320) {
        pushTr(lightPoleTr, op.cx, 3.1, op.cz, 0.18, 6.2, 0.18, 0);
        pushTr(luminaireTr, op.cx, 6.2, op.cz, 1.35, 0.16, 0.34, 0);
      }
    }
  }

  const group = new T.Group();
  group.name = 'expanded-corridor-streetscape-v4';
  const openPadMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02 });
  const curbMat = new T.MeshStandardMaterial({ color: 0xb5b1a5, roughness: 0.90, metalness: 0.02 });
  const fenceMat = new T.MeshStandardMaterial({ color: 0x353b42, roughness: 0.62, metalness: 0.45 });
  const lumMat = new T.MeshStandardMaterial({ color: 0xdfe4e8, emissive: 0xffe4a8, emissiveIntensity: 0.25, roughness: 0.35 });
  if (patchMat) {
    patchMat(openPadMat, 'ground', false);
    patchMat(curbMat, 'masonry', false);
    patchMat(fenceMat, 'masonry', false);
    patchMat(lumMat, 'litGlass', false);
  }
  const mergedGreen = mergeColoredGeometries(T, greenGeos);
  if (mergedGreen) group.add(new T.Mesh(mergedGreen, openPadMat));
  const b1 = makeBatch(T, 'corridor-vac-curbs', unitBox, curbMat, curbTr, true);
  const b2 = makeBatch(T, 'corridor-vac-fences', unitBox, fenceMat, fenceTr, false);
  const b3 = makeBatch(T, 'corridor-lot-wheelstops', unitBox, curbMat, wheelStopTr, true);
  const b4 = makeBatch(T, 'corridor-lot-poles', unitBox, fenceMat, lightPoleTr, false);
  const b5 = makeBatch(T, 'corridor-lot-luminaires', unitBox, lumMat, luminaireTr, false);
  for (const b of [b1, b2, b3, b4, b5]) if (b) group.add(b);
  root.add(group);

  return {
    setNight(isNight) {
      const d = typeof isNight === 'number' ? Math.max(0, Math.min(1, isNight)) : isNight ? 1 : 0;
      lumMat.emissiveIntensity = 0.25 + d * 2.1;
    },
    dispose() {
      openPadMat.dispose();
      curbMat.dispose();
      fenceMat.dispose();
      lumMat.dispose();
    }
  };
}
