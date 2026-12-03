/**
 * Philadelphia Rowhouse, Primary Corridor & Rear/Side Elevation System (Expansion III)
 *
 * Emits differentiated instanced architectural assemblies grouped per spatial sector:
 *   - Multi-pane double-hung window sash frames & meeting rails
 *   - Commercial/mixed-use storefronts (granite bulkheads, mullions, transoms, awnings, belt courses)
 *   - Grounded Philadelphia porches (piers, columns, balustrades, front steps, fascia)
 *   - Multi-stepped stoops with slender tubular wrought-iron handrails & newel posts
 *   - Mansard dormers, bracketed Italianate cornices, brick chimneys & rooftop hatches
 *   - Authentic rear/alley & exposed corner-flank elevations (skipping party walls cleanly)
 */
import { isLandmarkCandidateV2 } from './neighborhood-landmarks-v2.mjs';

const AWNING_COLORS = [0x8b2e2e, 0x264b3b, 0x243b59, 0x6f4b2a, 0x3b3d42, 0x7a3822];
const PORCH_ROOF_COLORS = [0x4c4842, 0x58524b, 0x454a46, 0x5f4238];
const LIT_ROOM_TONES = [0xffcf78, 0xffe4ad, 0xf2b55c, 0xcce2ff];

export function populateBuildingTemplates(b, sec, helpers) {
  const { pushTr, ringSignedArea, pointInRing, isEdgeAbuttingNeighbor } = helpers;

  // Zone C renders batched footprints + realistic high-rise/mid-rise facade articulation,
  // lit night windows, corner pilasters & rooftop penthouse mechanical bulkheads
  if (b.zone === 'C') {
    const levelsC = Math.max(1, b.stories || Math.round(b.h / 3.2));
    const floorHC = b.h / levelsC;
    if (b.h >= 12.5 && b.p.length >= 4) {
      const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
      for (let i = 0; i < b.p.length; i++) {
        const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
        const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
        if (len < 4.5) continue;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        if (isEdgeAbuttingNeighbor?.(b, mx, mz)) continue;
        const yaw = -Math.atan2(dz, dx);
        const nx = (dz / len) * areaSign, nz = (-dx / len) * areaSign;
        const ux = dx / len, uz = dz / len;

        // Top parapet cornice + mid-height belt band on tall slabs
        pushTr(sec.trimTransforms, mx + nx * 0.14, b.h - 0.22, mz + nz * 0.14, len + 0.14, 0.36, 0.28, yaw, b.tc || 0x8d887e);
        if (b.h >= 20) {
          pushTr(sec.trimTransforms, mx + nx * 0.12, b.h * 0.52, mz + nz * 0.12, len + 0.10, 0.24, 0.22, yaw, b.tc || 0x8d887e);
          // Corner masonry pilasters breaking flat box silhouettes
          for (const side of [-0.47, 0.47]) {
            pushTr(sec.trimTransforms, mx + ux * (len * side) + nx * 0.12, b.h * 0.5, mz + uz * (len * side) + nz * 0.12, 0.55, b.h * 0.96, 0.26, yaw, b.tc || 0x7a756c);
          }
        }

        // Individualized bay window grid + seeded night lit rooms (~24% lit)
        const stepM = b.h >= 20 ? 3.4 : 3.0;
        const cols = Math.min(10, Math.max(1, Math.floor((len - 1.2) / stepM)));
        const winW = Math.min(1.35, (len / cols) * 0.52);
        const winH = Math.min(1.65, floorHC * 0.52);
        const lvStep = b.h >= 26 ? 2 : 1;
        for (let lv = 1; lv < levelsC; lv += lvStep) {
          const wy = (lv + 0.54) * floorHC;
          if (wy > b.h - 0.8) continue;
          for (let c = 0; c < cols; c++) {
            const t = ((c + 0.5) / cols - 0.5) * (len - 1.0);
            const wx = mx + ux * t + nx * 0.09, wz = mz + uz * t + nz * 0.09;
            const isLit = ((b.seed + lv * 11 + c * 17 + i * 5) % 4) === 0;
            const litTone = isLit ? LIT_ROOM_TONES[(b.seed + lv + c) % LIT_ROOM_TONES.length] : undefined;
            pushTr(isLit ? sec.litWinMatrices : sec.winMatrices, wx, wy, wz, winW, winH, 0.14, yaw, litTone);
          }
        }
      }
    }
    // Rooftop stepped mechanical penthouse / bulkheads / HVAC to eliminate flat box skylines
    if (b.h >= 14 && b.area >= 220 && pointInRing(b.cx, b.cz, b.p)) {
      const phW = Math.min(6.2, b.w * 0.42), phD = Math.min(5.6, b.d * 0.42), phH = b.h >= 24 ? 3.2 : 1.7;
      pushTr(sec.roofUnitMatrices, b.cx, b.h + phH * 0.5, b.cz, phW, phH, phD, 0);
      if (b.h >= 22) {
        pushTr(sec.trimTransforms, b.cx, b.h + phH + 0.12, b.cz, phW + 0.24, 0.24, phD + 0.24, 0, b.tc || 0x76746e);
      }
    } else if (b.area >= 95 && b.h >= 6.0 && Math.abs(b.cx) < 820 && Math.abs(b.cz) < 520 && (b.seed % 3 !== 0) && pointInRing(b.cx, b.cz, b.p)) {
      const uh = 0.55 + (b.seed % 3) * 0.32;
      pushTr(sec.roofUnitMatrices, b.cx, b.h + uh * 0.5, b.cz, Math.min(2.6, b.w * 0.28), uh, Math.min(2.4, b.d * 0.28), 0);
    }
    return { refinedZoneA: false, templatedRowhouse: false };
  }

  const family = b.fm || 'italianate-brick-3s';
  const roofType = b.rf || 'flat-parapet';
  const flags = b.flags || 0;
  const hasRearEll = (flags & 1) !== 0;
  const hasPorch = (flags & 2) !== 0 || family === 'porch-front-2s';
  const hasBay = (flags & 4) !== 0 || family === 'bay-window-brownstone-3s';
  const isRow = b.kind === 'rowhouse';
  const isZoneA = b.zone === 'A';
  const isAccessory = b.kind === 'accessory';
  const sashHex = b.sash || 0xe4dfd2;

  if (!isZoneA && isAccessory) {
    return { refinedZoneA: false, templatedRowhouse: false };
  }

  // Bespoke landmarks receive dedicated architectural geometry in neighborhood-landmarks-v2
  if (isLandmarkCandidateV2(b)) {
    return { refinedZoneA: false, templatedRowhouse: false };
  }

  const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
  const levels = Math.min(11, Math.max(1, b.stories || 2));
  const floorH = b.h / levels;
  const isCorridorCom = b.kind === 'commercial' || b.kind === 'mixed-apartment' || family === 'corner-mixed-3s' || family === 'corridor-commercial';

  // Identify longest/front-facing street edge so front porches/storefronts only face streets, not rear alleys
  let bestFrontIdx = -1;
  let bestFrontScore = -Infinity;
  const edgeMeta = [];
  for (let i = 0; i < b.p.length; i++) {
    const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
    const abutting = isEdgeAbuttingNeighbor?.(b, mx, mz) || false;
    const yaw = -Math.atan2(dz, dx);
    const nx = len > 1e-4 ? (dz / len) * areaSign : 0;
    const nz = len > 1e-4 ? (-dx / len) * areaSign : 0;
    const isNarrowRowFront = isRow && len <= Math.min(b.w, b.d) * 1.45 && len >= 3.0 && len <= 9.6;
    const isLongSide = isRow && len > Math.min(b.w, b.d) * 1.45;
    // Broad-facing or major street-facing orientation score
    const streetAxisScore = (isRow ? (isNarrowRowFront ? 10 : 0) : 4) + (Math.abs(nz) * 3.0) + (len >= 4.0 ? 2 : 0) - (Math.abs(mz) < 35 ? -2 : 0);
    edgeMeta.push({ ax, az, bx, bz, dx, dz, len, mx, mz, abutting, yaw, nx, nz, isNarrowRowFront, isLongSide });
    if (!abutting && len >= 2.6 && !isLongSide && streetAxisScore > bestFrontScore) {
      bestFrontScore = streetAxisScore;
      bestFrontIdx = i;
    }
  }

  let addedStreetDetail = false;
  for (let i = 0; i < edgeMeta.length; i++) {
    const em = edgeMeta[i];
    const { ax, az, dx, dz, len, mx, mz, abutting, yaw, nx, nz, isNarrowRowFront, isLongSide } = em;
    if (len < 2.4 || abutting) continue;

    // Zone A accessory structures get crisp parapet coping + service door + clerestory sash
    if (isZoneA && isAccessory) {
      pushTr(sec.trimTransforms, mx + nx * 0.08, b.h - 0.14, mz + nz * 0.08, len + 0.08, 0.24, 0.24, yaw, b.tc);
      if (i === bestFrontIdx || len >= 3.2) {
        pushTr(sec.doorTransforms, mx + nx * 0.08, 1.05, mz + nz * 0.08, Math.min(1.1, len * 0.4), 2.0, 0.14, yaw, b.ac);
        addedStreetDetail = true;
      }
      continue;
    }

    const isPrimaryFront = i === bestFrontIdx || (!isRow && (Math.abs(nz) > 0.60 || len >= 7.5));
    const isLikelyStreetFront = isNarrowRowFront || (!isRow && (len >= 5.0 || Math.abs(nz) > 0.65));

    // Parapet cornice / coping + Italianate brackets
    if (len >= 3.0 && (isZoneA || isLikelyStreetFront)) {
      const corniceH = roofType === 'bracketed-cornice' ? 0.42 : roofType === 'mansard-cornice' ? 0.56 : 0.30;
      const corniceDepth = roofType === 'bracketed-cornice' ? 0.40 : 0.24;
      pushTr(sec.trimTransforms, mx + nx * (corniceDepth * 0.42), b.h - corniceH * 0.35, mz + nz * (corniceDepth * 0.42), len + 0.12, corniceH, corniceDepth, yaw, b.tc);

      if (roofType === 'bracketed-cornice' && isPrimaryFront && len >= 3.6 && (isZoneA || (b.seed % 2 === 0))) {
        const bracketCount = Math.min(6, Math.max(2, Math.floor(len / 1.5)));
        for (let br = 0; br < bracketCount; br++) {
          const bt = (br + 0.5) / bracketCount;
          pushTr(sec.trimTransforms, ax + dx * bt + nx * 0.15, b.h - 0.54, az + dz * bt + nz * 0.15, 0.15, 0.30, 0.24, yaw, b.tc);
        }
      }
      if (roofType === 'mansard-cornice' && isNarrowRowFront && isPrimaryFront) {
        pushTr(sec.roofPitchTransforms, mx + nx * 0.05, b.h + 0.34, mz + nz * 0.05, len + 0.06, 0.82, 0.68, yaw, PORCH_ROOF_COLORS[b.seed % PORCH_ROOF_COLORS.length]);
        // Mansard dormer window frame
        pushTr(sec.trimTransforms, mx + nx * 0.22, b.h + 0.34, mz + nz * 0.22, 1.05, 0.68, 0.36, yaw, b.tc);
        pushTr(sec.winMatrices, mx + nx * 0.32, b.h + 0.34, mz + nz * 0.32, 0.72, 0.48, 0.20, yaw);
      }
    }

    // Exposed long flank / alley-side elevations in Zone A + Broad/Park/16th visible corridor Zone B buildings
    // (eliminates blank tan/grey side walls facing Broad St in North/South oblique views)
    if (isLongSide) {
      const exposedNearCorridor = !isZoneA && Math.abs(b.cz) < 260 && b.cx > -920 && b.cx < 620 && len >= 6.5;
      if ((isZoneA || exposedNearCorridor) && len >= 6.5) {
        const rearBays = Math.min(5, Math.max(2, Math.floor((len - 1.5) / 3.8)));
        for (let lv = 0; lv < Math.min(levels, 5); lv++) {
          const wy = (lv + 0.54) * floorH;
          for (let k = 0; k < rearBays; k++) {
            const t = (k + 0.5) / rearBays;
            const px = ax + dx * t, pz = az + dz * t;
            const isLit = ((b.seed + lv * 7 + k * 13) % 4) === 0;
            const litTone = isLit ? LIT_ROOM_TONES[(b.seed + lv + k) % LIT_ROOM_TONES.length] : undefined;
            pushTr(isLit ? sec.litWinMatrices : sec.winMatrices, px + nx * 0.08, wy, pz + nz * 0.08, 0.92, 1.28, 0.12, yaw, litTone);
            pushTr(sec.trimTransforms, px + nx * 0.10, wy + 0.66, pz + nz * 0.10, 1.06, 0.12, 0.15, yaw, b.tc);
            if (isZoneA) {
              pushTr(sec.sashTransforms, px + nx * 0.10, wy, pz + nz * 0.10, 0.88, 0.06, 0.14, yaw, sashHex);
            }
          }
        }
        addedStreetDetail = true;
      }
      continue;
    }

    // Zone B courtyard sampling skip (keep visible North/South & Broad/13th/16th corridor faces detailed)
    const facesBroadOrPrimary = Math.abs(nz) > 0.45 || Math.abs(b.cz) < 260 || len > 7.2;
    if (!isZoneA && isRow && !facesBroadOrPrimary) continue;

    // -------------------------------------------------------------------
    // Bay spacing, Storefronts, Sash Windows & Rear Elevations
    // -------------------------------------------------------------------
    const isTrinity = family === 'trinity-2s';
    const isRearElevation = !isPrimaryFront && isRow && len < 9.5;
    const baySpacing = (b.kind === 'institutional' || b.kind === 'school' || b.kind === 'industrial') ? 3.2
      : isCorridorCom ? 2.75 : isTrinity ? 2.5 : 1.90;
    const bays = isRow
      ? Math.min(4, Math.max(isTrinity ? 1 : 2, Math.floor((len - 0.5) / baySpacing)))
      : Math.min(12, Math.max(1, Math.floor((len - 0.8) / baySpacing)));

    addedStreetDetail = true;

    // Optional projecting Philadelphia 2nd-story Oriel Box Bay (front street only!)
    const buildBoxBay = isRow && hasBay && levels >= 2 && isNarrowRowFront && isPrimaryFront;
    const bayT = (b.seed % 2 === 0) ? 0.67 : 0.33;
    const bayW = buildBoxBay ? Math.min(2.25, len * 0.44) : 0;
    if (buildBoxBay) {
      const bayShift = (bayT - 0.5) * len;
      const ux = dx / len, uz = dz / len;
      const bxCenter = mx + ux * bayShift, bzCenter = mz + uz * bayShift;
      const bayH = floorH * Math.max(1.0, levels - 1) - 0.35;
      const bayY = floorH + bayH * 0.5;
      pushTr(sec.bayTransforms, bxCenter + nx * 0.34, bayY, bzCenter + nz * 0.34, bayW, bayH, 0.68, yaw, b.c);
      pushTr(sec.trimTransforms, bxCenter + nx * 0.40, floorH + bayH - 0.06, bzCenter + nz * 0.40, bayW + 0.14, 0.22, 0.76, yaw, b.tc);
      pushTr(sec.trimTransforms, bxCenter + nx * 0.38, floorH + 0.06, bzCenter + nz * 0.38, bayW + 0.12, 0.18, 0.72, yaw, b.tc);
    }

    for (let lv = 0; lv < levels; lv++) {
      const wy = (lv + 0.54) * floorH;
      if (lv === 0 && isCorridorCom && isPrimaryFront) {
        // Commercial ground-floor storefront: masonry bulkhead + transom bar + mullions + recessed door + awning
        const glW = Math.min(len * 0.86, bays * baySpacing);
        const sfH = Math.min(3.3, floorH * 0.72);
        // Granite / masonry bulkhead knee wall
        pushTr(sec.trimTransforms, mx + nx * 0.10, 0.30, mz + nz * 0.10, len * 0.90, 0.60, 0.22, yaw, 0x3b3f44);
        // Plate-glass storefront band
        pushTr(sec.winMatrices, mx + nx * 0.10, 0.60 + sfH * 0.44, mz + nz * 0.10, glW, sfH * 0.78, 0.16, yaw);
        // Transom bar + vertical storefront mullions
        pushTr(sec.sashTransforms, mx + nx * 0.14, 0.60 + sfH * 0.68, mz + nz * 0.14, glW + 0.04, 0.08, 0.18, yaw, sashHex);
        const mCols = Math.max(2, Math.min(6, bays + 1));
        for (let mc = 0; mc <= mCols; mc++) {
          const mt = (mc / mCols - 0.5) * glW;
          const ux = dx / len, uz = dz / len;
          pushTr(sec.sashTransforms, mx + ux * mt + nx * 0.14, 0.60 + sfH * 0.44, mz + uz * mt + nz * 0.14, 0.07, sfH * 0.80, 0.18, yaw, sashHex);
        }
        // Belt cornice + dark bronze/slate commercial signboard fascia above storefront
        pushTr(sec.trimTransforms, mx + nx * 0.15, floorH * 0.92, mz + nz * 0.15, len * 0.94, 0.26, 0.32, yaw, b.tc);
        pushTr(sec.trimTransforms, mx + nx * 0.14, floorH * 0.81, mz + nz * 0.14, glW * 0.82, 0.34, 0.20, yaw, 0x2a2f36);
        // Commercial entrance door + threshold step
        pushTr(sec.doorTransforms, mx + nx * 0.12, 1.15, mz + nz * 0.12, 1.35, 2.30, 0.20, yaw, b.ac);
        if (isZoneA || b.seed % 2 === 0) {
          const awnCol = AWNING_COLORS[b.seed % AWNING_COLORS.length];
          pushTr(sec.awningTransforms, mx + nx * 0.62, floorH * 0.76, mz + nz * 0.62, glW * 0.90, 0.38, 1.15, yaw, awnCol);
        }
        continue;
      }

      if (lv === 0 && isRearElevation) {
        // Rear alley ground-floor service door + concrete step + single kitchen window
        const ux = dx / len, uz = dz / len;
        pushTr(sec.doorTransforms, mx - ux * (len * 0.22) + nx * 0.08, 1.08, mz - uz * (len * 0.22) + nz * 0.08, 0.92, 2.05, 0.14, yaw, b.ac);
        pushTr(sec.stoopTransforms, mx - ux * (len * 0.22) + nx * 0.36, 0.14, mz - uz * (len * 0.22) + nz * 0.36, 1.10, 0.28, 0.56, yaw, 0xb8b2a5);
        pushTr(sec.winMatrices, mx + ux * (len * 0.20) + nx * 0.08, wy, mz + uz * (len * 0.20) + nz * 0.08, 0.88, 1.15, 0.12, yaw);
        pushTr(sec.sashTransforms, mx + ux * (len * 0.20) + nx * 0.11, wy, mz + uz * (len * 0.20) + nz * 0.11, 0.86, 0.05, 0.13, yaw, sashHex);
        continue;
      }

      for (let k = 0; k < bays; k++) {
        const t = (k + 0.5) / bays;
        const px = ax + dx * t, pz = az + dz * t;
        const winW = isRow ? Math.min(0.98, (len / bays) * 0.46) : Math.min(1.18, (len / bays) * 0.50);
        const winH = (b.kind === 'industrial') ? Math.min(2.25, floorH * 0.62) : Math.min(1.68, floorH * 0.52);
        const inBay = buildBoxBay && lv >= 1 && Math.abs((t - bayT) * len) <= bayW * 0.45;
        const winDepthOff = inBay ? 0.69 : 0.08;
        const isLit = ((b.seed + lv * 7 + k * 13) % 4) === 0;
        const litTone = isLit ? LIT_ROOM_TONES[(b.seed + lv + k) % LIT_ROOM_TONES.length] : undefined;
        pushTr(isLit ? sec.litWinMatrices : sec.winMatrices, px + nx * winDepthOff, wy, pz + nz * winDepthOff, winW, winH, 0.12, yaw, litTone);

        if (isZoneA || (isRow && lv >= 1 && b.seed % 2 === 0)) {
          // Outer stone/brick lintel & projecting sill
          pushTr(sec.trimTransforms, px + nx * (winDepthOff + 0.03), wy + winH * 0.54, pz + nz * (winDepthOff + 0.03), winW * 1.16, 0.15, 0.18, yaw, b.tc);
          if (isZoneA) {
            pushTr(sec.trimTransforms, px + nx * (winDepthOff + 0.04), wy - winH * 0.53, pz + nz * (winDepthOff + 0.04), winW * 1.12, 0.11, 0.18, yaw, b.tc);
            // Double-hung horizontal meeting rail + vertical mullion sash frame!
            pushTr(sec.sashTransforms, px + nx * (winDepthOff + 0.04), wy, pz + nz * (winDepthOff + 0.04), winW * 0.96, 0.055, 0.14, yaw, sashHex);
            if (!isRow || winW >= 0.85) {
              pushTr(sec.sashTransforms, px + nx * (winDepthOff + 0.04), wy, pz + nz * (winDepthOff + 0.04), 0.05, winH * 0.96, 0.14, yaw, sashHex);
            }
          }
        }
      }
    }

    // Grounded Front Porch OR Multi-Stepped Stoop + Transom Door + Slender Wrought-Iron Handrails
    if (isRow && isNarrowRowFront && isPrimaryFront) {
      const doorShift = (b.seed % 2 === 0 ? -0.27 : 0.27) * len;
      const ux = dx / len, uz = dz / len;
      const dxDoor = mx + ux * doorShift, dzDoor = mz + uz * doorShift;

      if (hasPorch && len >= 3.8) {
        const porchD = 1.60;
        const porchW = len * 0.88;
        const roofCol = PORCH_ROOF_COLORS[b.seed % PORCH_ROOF_COLORS.length];
        const halfMasonryPorch = (b.seed % 3) === 0;
        // Masonry porch foundation deck + centered concrete front steps meeting sidewalk
        pushTr(sec.stoopTransforms, mx + nx * (porchD * 0.5), 0.30, mz + nz * (porchD * 0.5), porchW, 0.60, porchD, yaw, 0xb5afa2);
        pushTr(sec.stoopTransforms, mx + nx * (porchD + 0.32), 0.15, mz + nz * (porchD + 0.32), Math.min(1.5, porchW * 0.36), 0.30, 0.64, yaw, 0xc2bcb0);
        // Porch roof + fascia cornice
        pushTr(sec.roofPitchTransforms, mx + nx * (porchD * 0.54), floorH + 0.16, mz + nz * (porchD * 0.54), porchW + 0.18, 0.20, porchD + 0.22, yaw, roofCol);
        pushTr(sec.trimTransforms, mx + nx * (porchD * 0.54), floorH + 0.02, mz + nz * (porchD * 0.54), porchW + 0.22, 0.12, porchD + 0.26, yaw, 0xdcd6c8);
        // Brick/stone porch pier pedestals (with optional West/North Philly brick knee wall) + tapered columns
        if (halfMasonryPorch) {
          pushTr(sec.stoopTransforms, mx + nx * (porchD - 0.14), 0.82, mz + nz * (porchD - 0.14), porchW * 0.82, 0.48, 0.22, yaw, b.c);
          pushTr(sec.trimTransforms, mx + nx * (porchD - 0.14), 1.09, mz + nz * (porchD - 0.14), porchW * 0.85, 0.08, 0.28, yaw, b.tc);
        }
        for (const pSide of [-0.42, 0.42]) {
          const px = mx + ux * (porchW * pSide) + nx * (porchD - 0.16);
          const pz = mz + uz * (porchW * pSide) + nz * (porchD - 0.16);
          pushTr(sec.stoopTransforms, px, 0.88, pz, 0.32, 0.56, 0.32, yaw, b.c);
          pushTr(sec.trimTransforms, px, 1.16 + (floorH - 1.16) * 0.5, pz, 0.16, Math.max(0.8, floorH - 1.16), 0.16, yaw, 0xe4dfd2);
        }
        if (!halfMasonryPorch) {
          pushTr(sec.ironTransforms, mx + nx * (porchD - 0.16), 1.05, mz + nz * (porchD - 0.16), porchW * 0.84, 0.05, 0.05, yaw);
          pushTr(sec.ironTransforms, mx + nx * (porchD - 0.16), 0.72, mz + nz * (porchD - 0.16), porchW * 0.84, 0.04, 0.04, yaw);
        }
        pushTr(sec.doorTransforms, dxDoor + nx * 0.09, 1.45, dzDoor + nz * 0.09, 0.96, 2.20, 0.16, yaw, b.ac);
        pushTr(sec.winMatrices, dxDoor + nx * 0.10, 2.74, dzDoor + nz * 0.10, 0.92, 0.34, 0.14, yaw);
      } else if (len >= 3.2) {
        // Multi-stepped brownstone/limestone stoop + glazed transom door + tubular iron railings
        pushTr(sec.doorTransforms, dxDoor + nx * 0.09, 1.38, dzDoor + nz * 0.09, 0.96, 2.25, 0.18, yaw, b.ac);
        pushTr(sec.winMatrices, dxDoor + nx * 0.10, 2.70, dzDoor + nz * 0.10, 0.92, 0.34, 0.14, yaw);
        pushTr(sec.trimTransforms, dxDoor + nx * 0.11, 2.94, dzDoor + nz * 0.11, 1.12, 0.14, 0.18, yaw, b.tc);
        pushTr(sec.stoopTransforms, dxDoor + nx * 0.45, 0.26, dzDoor + nz * 0.45, 1.34, 0.52, 0.65, yaw, 0xb8b2a5);
        pushTr(sec.stoopTransforms, dxDoor + nx * 0.92, 0.13, dzDoor + nz * 0.92, 1.34, 0.26, 0.36, yaw, 0xc2bcb0);
        if (isZoneA) {
          for (const side of [-0.62, 0.62]) {
            pushTr(sec.ironTransforms, dxDoor + ux * side + nx * 0.62, 0.92, dzDoor + uz * side + nz * 0.62, 0.045, 0.045, 0.92, yaw);
            pushTr(sec.ironTransforms, dxDoor + ux * side + nx * 1.02, 0.58, dzDoor + uz * side + nz * 1.02, 0.045, 0.70, 0.045, yaw);
            pushTr(sec.ironTransforms, dxDoor + ux * side + nx * 0.25, 0.72, dzDoor + uz * side + nz * 0.25, 0.045, 0.50, 0.045, yaw);
          }
          pushTr(sec.winMatrices, mx - ux * doorShift + nx * 0.08, 0.38, mz - uz * doorShift + nz * 0.08, 0.90, 0.46, 0.14, yaw);
          pushTr(sec.sashTransforms, mx - ux * doorShift + nx * 0.11, 0.38, mz - uz * doorShift + nz * 0.11, 0.88, 0.045, 0.14, yaw, sashHex);
        }
      }
    }
  }

  // Brick chimney stacks on Zone A rowhouses + rooftop access hatches / mechanical units
  if (isZoneA && isRow && b.p.length >= 4 && pointInRing(b.cx, b.cz, b.p)) {
    const chX = b.cx + (b.seed % 2 === 0 ? 1 : -1) * Math.min(1.6, b.w * 0.22);
    const chZ = b.cz + (b.seed % 3 === 0 ? 1 : -1) * Math.min(1.6, b.d * 0.22);
    if (pointInRing(chX, chZ, b.p)) {
      pushTr(sec.trimTransforms, chX, b.h + 0.55, chZ, 0.56, 1.15, 0.56, 0, b.c);
      pushTr(sec.trimTransforms, chX, b.h + 1.16, chZ, 0.66, 0.10, 0.66, 0, b.tc);
    }
  }
  if (b.area >= 210 && b.h >= 6.0 && b.kind !== 'church' && b.kind !== 'landmark-theater') {
    if (pointInRing(b.cx, b.cz, b.p)) {
      pushTr(sec.roofUnitMatrices, b.cx, b.h + 0.52, b.cz, Math.min(3.4, b.w * 0.24), 1.04, Math.min(3.0, b.d * 0.22));
    }
    const rx2 = b.cx + b.w * 0.14, rz2 = b.cz - b.d * 0.14;
    if (b.area >= 680 && pointInRing(rx2, rz2, b.p)) {
      pushTr(sec.roofUnitMatrices, rx2, b.h + 0.85, rz2, Math.min(4.8, b.w * 0.20), 1.7, Math.min(4.4, b.d * 0.20));
    }
  }

  if (isZoneA && !addedStreetDetail && pointInRing(b.cx, b.cz, b.p)) {
    pushTr(sec.roofUnitMatrices, b.cx, b.h + 0.28, b.cz, Math.min(2.2, b.w * 0.32), 0.56, Math.min(2.0, b.d * 0.32));
    addedStreetDetail = true;
  }

  return {
    refinedZoneA: isZoneA && addedStreetDetail,
    templatedRowhouse: isRow && addedStreetDetail
  };
}
