/**
 * Philadelphia Rowhouse & Primary Corridor Reconstruction System (Milestones 2 & 4)
 *
 * Emits differentiated instanced architectural assemblies (porches, projecting box
 * bays, bracketed Italianate/mensard cornices, basement windows, iron stoop railings,
 * storefront awnings, gable ridges, rear extensions & end-of-row openings) grouped
 * per spatial sector so 2,000+ buildings gain authentic Philadelphia detail with
 * almost zero draw-call cost.
 */

import { isLandmarkCandidateV2 } from './neighborhood-landmarks-v2.mjs';

const AWNING_COLORS = [0x8b2e2e, 0x264b3b, 0x243b59, 0x6f4b2a, 0x3b3d42, 0x7a3822];
const PORCH_ROOF_COLORS = [0x4c4842, 0x58524b, 0x454a46, 0x5f4238];

export function populateBuildingTemplates(b, sec, helpers) {
  const { pushTr, ringSignedArea, pointInRing, isEdgeAbuttingNeighbor } = helpers;

  // Zone C renders batched vertex-colored footprints + tall tower spandrels
  if (b.zone === 'C') {
    if (b.h >= 24 && b.p.length >= 4) {
      const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
      for (let i = 0; i < b.p.length; i++) {
        const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
        const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
        if (len < 12) continue;
        const yaw = -Math.atan2(dz, dx);
        const nx = (dz / len) * areaSign, nz = (-dx / len) * areaSign;
        for (let lv = 2; lv < b.stories - 1; lv += 2) {
          const wy = (lv + 0.5) * (b.h / b.stories);
          pushTr(sec.winMatrices, (ax + bx) * 0.5 + nx * 0.12, wy, (az + bz) * 0.5 + nz * 0.12, len * 0.86, 1.35, 0.18, yaw);
        }
      }
    }
    return { refinedZoneA: false, templatedRowhouse: false };
  }

  // Classify architectural template parameters cleanly from building metadata
  const family = b.fm || 'italianate-brick-3s';
  const roofType = b.rf || 'flat-parapet';
  const flags = b.flags || 0;
  const hasRearEll = (flags & 1) !== 0;
  const hasPorch = (flags & 2) !== 0 || family === 'porch-front-2s';
  const hasBay = (flags & 4) !== 0 || family === 'bay-window-brownstone-3s';
  const isRow = b.kind === 'rowhouse';
  const isZoneA = b.zone === 'A';
  const isCorridorCom = b.kind === 'commercial' || b.kind === 'mixed-apartment' || family === 'corner-mixed-3s';

  // Skip Zone B plain non-frontage secondary garages/tiny sheds for tight draw density
  if (!isZoneA && b.kind === 'accessory') {
    return { refinedZoneA: false, templatedRowhouse: false };
  }

  const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
  const levels = Math.min(11, Math.max(1, b.stories || 2));
  const floorH = b.h / levels;

  let addedStreetDetail = false;
  for (let i = 0; i < b.p.length; i++) {
    const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 2.8) continue;

    const yaw = -Math.atan2(dz, dx);
    const nx = (dz / len) * areaSign, nz = (-dx / len) * areaSign;
    const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;

    // Identify primary street-facing edge vs party wall vs rear service edge
    const isNarrowRowFront = isRow && len <= Math.min(b.w, b.d) * 1.45 && len >= 3.2 && len <= 9.2;
    const isLongSide = isRow && len > Math.min(b.w, b.d) * 1.45;
    const isLikelyStreetFront = isNarrowRowFront || (!isRow && (len >= 5.0 || Math.abs(nz) > 0.65));

    // Parapet cornice / coping + Italianate brackets on primary street edges
    if (len >= 3.4 && (isZoneA || isLikelyStreetFront)) {
      const corniceH = roofType === 'bracketed-cornice' ? 0.44 : roofType === 'mansard-cornice' ? 0.62 : 0.32;
      const corniceDepth = roofType === 'bracketed-cornice' ? 0.42 : 0.26;
      pushTr(sec.trimTransforms, mx + nx * (corniceDepth * 0.45), b.h - corniceH * 0.35, mz + nz * (corniceDepth * 0.45), len + 0.14, corniceH, corniceDepth, yaw, b.tc);

      if (roofType === 'bracketed-cornice' && len >= 3.8 && (isZoneA || (b.seed % 2 === 0))) {
        const bracketCount = Math.min(6, Math.max(2, Math.floor(len / 1.5)));
        for (let br = 0; br < bracketCount; br++) {
          const bt = (br + 0.5) / bracketCount;
          pushTr(sec.trimTransforms, ax + dx * bt + nx * 0.16, b.h - 0.56, az + dz * bt + nz * 0.16, 0.16, 0.32, 0.26, yaw, b.tc);
        }
      }
      if (roofType === 'mansard-cornice' && isNarrowRowFront) {
        pushTr(sec.roofPitchTransforms, mx + nx * 0.06, b.h + 0.35, mz + nz * 0.06, len + 0.08, 0.85, 0.72, yaw, PORCH_ROOF_COLORS[b.seed % PORCH_ROOF_COLORS.length]);
      }
    }

    // End-of-row / party wall filter (allow modest gable belt trim on Zone A exposed corners)
    if (isLongSide) {
      if (isZoneA && hasRearEll && b.seed % 3 === 0) {
        // Expose 2-bay rear/alley masonry window cutouts cleanly without overlapping neighboring rowhouses
        pushTr(sec.winMatrices, mx + nx * 0.08, b.h * 0.62, mz + nz * 0.08, 1.05, 1.35, 0.12, yaw);
      }
      continue;
    }

    const isCorridorCom = b.kind === 'commercial' || b.kind === 'mixed-apartment' || family === 'corner-mixed-3s';
    const isMonumentLandmark = isLandmarkCandidateV2(b);

    // Determine Zone B sampling to avoid rendering hidden courtyard facades inside deep blocks
    const facesBroadOrPrimary = Math.abs(nz) > 0.55 || len > 8.5;
    if (!isZoneA && isRow && !facesBroadOrPrimary) continue;
    // Bespoke landmarks receive dedicated architectural geometry in neighborhood-landmarks-v2
    if (isMonumentLandmark) continue;
    // Skip party walls directly abutting an adjacent building footprint
    if (isEdgeAbuttingNeighbor?.(b, mx, mz)) continue;

    // -------------------------------------------------------------------
    // Bay spacing, Storefronts, Awnings & Floor Fenestration
    // -------------------------------------------------------------------
    const isTrinity = family === 'trinity-2s';
    const baySpacing = (b.kind === 'institutional' || b.kind === 'school' || b.kind === 'industrial') ? 3.3
      : isCorridorCom ? 2.85 : isTrinity ? 2.6 : 1.95;
    const bays = isRow
      ? Math.min(4, Math.max(isTrinity ? 1 : 2, Math.floor((len - 0.6) / baySpacing)))
      : Math.min(12, Math.max(1, Math.floor((len - 0.8) / baySpacing)));

    addedStreetDetail = true;

    // Optional projecting Philadelphia 2nd-story Oriel Box Bay on Bay-Window Rowhouses
    const buildBoxBay = isRow && hasBay && levels >= 2 && isNarrowRowFront;
    if (buildBoxBay) {
      const bayShift = ((b.seed % 2 === 0) ? 0.18 : -0.18) * len;
      const ux = dx / len, uz = dz / len;
      const bxCenter = mx + ux * bayShift, bzCenter = mz + uz * bayShift;
      const bayH = floorH * Math.max(1.0, levels - 1) - 0.35;
      const bayY = floorH + bayH * 0.5;
      const bayW = Math.min(2.35, len * 0.46);
      pushTr(sec.bayTransforms, bxCenter + nx * 0.36, bayY, bzCenter + nz * 0.36, bayW, bayH, 0.72, yaw, b.c);
      pushTr(sec.trimTransforms, bxCenter + nx * 0.42, floorH + bayH - 0.06, bzCenter + nz * 0.42, bayW + 0.14, 0.22, 0.80, yaw, b.tc);
    }

    for (let lv = 0; lv < levels; lv++) {
      const wy = (lv + 0.54) * floorH;
      if (lv === 0 && isCorridorCom) {
        // Commercial ground-floor storefront glass + bulkhead + belt cornice + fabric awning
        const glW = Math.min(len * 0.84, bays * baySpacing);
        pushTr(sec.winMatrices, mx + nx * 0.10, floorH * 0.47, mz + nz * 0.10, glW, floorH * 0.60, 0.16, yaw);
        pushTr(sec.trimTransforms, mx + nx * 0.14, floorH * 0.88, mz + nz * 0.14, len * 0.92, 0.24, 0.30, yaw, b.tc);
        pushTr(sec.doorTransforms, mx + nx * 0.12, 1.15, mz + nz * 0.12, 1.35, 2.30, 0.18, yaw, b.ac);
        if (isZoneA || b.seed % 2 === 0) {
          const awnCol = AWNING_COLORS[b.seed % AWNING_COLORS.length];
          pushTr(sec.awningTransforms, mx + nx * 0.68, floorH * 0.76, mz + nz * 0.68, glW * 0.92, 0.42, 1.25, yaw, awnCol);
        }
        continue;
      }

      for (let k = 0; k < bays; k++) {
        const t = (k + 0.5) / bays;
        const px = ax + dx * t, pz = az + dz * t;
        const winW = isRow ? Math.min(1.06, (len / bays) * 0.48) : Math.min(1.22, (len / bays) * 0.52);
        const winH = (b.kind === 'industrial') ? Math.min(2.35, floorH * 0.65) : Math.min(1.72, floorH * 0.52);
        const winDepthOff = (buildBoxBay && lv >= 1 && Math.abs(t - 0.5) < 0.32) ? 0.75 : 0.08;
        const isLit = ((b.seed + lv * 7 + k * 13) % 5) === 0;
        pushTr(isLit ? sec.litWinMatrices : sec.winMatrices, px + nx * winDepthOff, wy, pz + nz * winDepthOff, winW, winH, 0.14, yaw);

        if (isZoneA || (isRow && lv >= 1 && b.seed % 2 === 0)) {
          // Top lintel & projecting sill (stone / arched soldier brick)
          pushTr(sec.trimTransforms, px + nx * (winDepthOff + 0.03), wy + winH * 0.54, pz + nz * (winDepthOff + 0.03), winW * 1.16, 0.15, 0.18, yaw, b.tc);
          if (isZoneA) {
            pushTr(sec.trimTransforms, px + nx * (winDepthOff + 0.04), wy - winH * 0.52, pz + nz * (winDepthOff + 0.04), winW * 1.10, 0.10, 0.18, yaw, b.tc);
          }
        }
      }
    }

    // Covered Front Porch OR Raised Stoop + Wrought Iron Handrails + Basement Half-Window
    if (isRow && isNarrowRowFront) {
      const doorShift = (b.seed % 2 === 0 ? -0.27 : 0.27) * len;
      const ux = dx / len, uz = dz / len;
      const dxDoor = mx + ux * doorShift, dzDoor = mz + uz * doorShift;

      if (hasPorch && len >= 3.8) {
        // Philadelphia 2-story porch-front rowhouse (deck + shed roof + columns + steps)
        const porchD = 1.65;
        const porchW = len * 0.90;
        const roofCol = PORCH_ROOF_COLORS[b.seed % PORCH_ROOF_COLORS.length];
        pushTr(sec.stoopTransforms, mx + nx * (porchD * 0.5), 0.30, mz + nz * (porchD * 0.5), porchW, 0.60, porchD, yaw, 0xb5afa2);
        pushTr(sec.roofPitchTransforms, mx + nx * (porchD * 0.54), floorH + 0.16, mz + nz * (porchD * 0.54), porchW + 0.20, 0.24, porchD + 0.25, yaw, roofCol);
        for (const pSide of [-0.42, 0.42]) {
          pushTr(sec.trimTransforms, mx + ux * (porchW * pSide) + nx * (porchD - 0.16), floorH * 0.5 + 0.30, mz + uz * (porchW * pSide) + nz * (porchD - 0.16), 0.18, floorH - 0.45, 0.18, yaw, 0xd8d3c8);
        }
      } else if (len >= 3.3) {
        // Raised brick/brownstone stoop + pedestrian entry + iron handrails + basement sash
        pushTr(sec.doorTransforms, dxDoor + nx * 0.09, 1.25, dzDoor + nz * 0.09, 0.96, 2.25, 0.18, yaw, b.ac);
        pushTr(sec.stoopTransforms, dxDoor + nx * 0.58, 0.28, dzDoor + nz * 0.58, 1.38, 0.56, 0.98, yaw, 0xb8b2a5);
        if (isZoneA) {
          pushTr(sec.ironTransforms, dxDoor + ux * 0.64 + nx * 0.58, 0.85, dzDoor + uz * 0.64 + nz * 0.58, 0.08, 0.58, 0.96, yaw);
          pushTr(sec.ironTransforms, dxDoor - ux * 0.64 + nx * 0.58, 0.85, dzDoor - uz * 0.64 + nz * 0.58, 0.08, 0.58, 0.96, yaw);
          // Basement half-window opposite stoop
          pushTr(sec.winMatrices, mx - ux * doorShift + nx * 0.08, 0.38, mz - uz * doorShift + nz * 0.08, 0.92, 0.48, 0.14, yaw);
        }
      }
    }
  }

  // Rooftop mechanical units on larger Zone A / B commercial, school & apartment structures
  if (b.area >= 210 && b.h >= 6.0 && b.kind !== 'church' && b.kind !== 'landmark-theater') {
    if (pointInRing(b.cx, b.cz, b.p)) {
      pushTr(sec.roofUnitMatrices, b.cx, b.h + 0.52, b.cz, Math.min(3.4, b.w * 0.24), 1.04, Math.min(3.0, b.d * 0.22));
    }
    const rx2 = b.cx + b.w * 0.14, rz2 = b.cz - b.d * 0.14;
    if (b.area >= 680 && pointInRing(rx2, rz2, b.p)) {
      pushTr(sec.roofUnitMatrices, rx2, b.h + 0.85, rz2, Math.min(4.8, b.w * 0.20), 1.7, Math.min(4.4, b.d * 0.20));
    }
  }

  return {
    refinedZoneA: isZoneA && addedStreetDetail,
    templatedRowhouse: isRow && addedStreetDetail
  };
}
