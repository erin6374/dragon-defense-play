/**
 * High-Fidelity Neighborhood Landmark Reconstruction (Milestone 3)
 *
 * Reconstructs >= 35 signature North Philadelphia landmarks using surveyed L&I
 * footprints & heights, consolidating sub-components into material-batched meshes
 * and InstancedMeshes so detailed spires, colonnades, marquees, fences, curtain-wall
 * louvers, and simplified auditorium/nave volumes render in minimal draw calls.
 */

export function buildNeighborhoodLandmarksV2(T, landmarkGroup, buildings, ctx) {
  const { pointInRing, ringSignedArea, pushTr, makeBatch, mergeColoredGeometries, mats } = ctx;

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const octDrumGeo = new T.CylinderGeometry(1, 1, 1, 8);
  const spireConeGeo = new T.ConeGeometry(1, 1, 8);
  const colGeo = new T.CylinderGeometry(0.42, 0.48, 1, 10);
  const domeGeo = new T.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);

  const boxStoneTr = [];
  const boxDarkTr = [];
  const boxBrickTr = [];
  const boxAluminumTr = [];
  const boxStainedTr = [];
  const boxGlowTr = [];
  const boxIronTr = [];
  const colStoneTr = [];
  const drumStoneTr = [];
  const spireDarkTr = [];
  const domeTr = [];

  let reconstructedCount = 0;
  const reconstructedIds = [];

  const isLandmarkCandidate = (b) => {
    if (b.kind === 'landmark-theater' || b.kind === 'landmark-station') return true;
    if (b.kind === 'church' && b.h >= 7.0) return true;
    if (b.kind === 'school' && b.area >= 350) return true;
    if (b.kind === 'institutional' && b.area >= 450) return true;
    if (b.kind === 'garage' && b.area >= 1200) return true;
    if (b.kind === 'industrial' && b.area >= 1200) return true;
    return false;
  };

  for (const b of buildings) {
    if (!isLandmarkCandidate(b)) continue;
    reconstructedCount++;
    reconstructedIds.push(b.id);
    const label = `${b.name} ${b.address}`.toUpperCase();

    // -----------------------------------------------------------------
    // 1. UPTOWN THEATER (2240-48 N BROAD ST) — Art Deco Tower + Marquee + Simplified Auditorium
    // -----------------------------------------------------------------
    if (b.kind === 'landmark-theater' && /UPTOWN/.test(label)) {
      const frontEdgeZ = Math.min(...b.p.map(pt => pt[1]));
      const frontCenterX = b.p.filter(pt => pt[1] < frontEdgeZ + 6).reduce((s, pt, _, a) => s + pt[0] / a.length, 0) || b.cx;
      // Stepped Art Deco limestone upper tower & fluted bronze fins anchored inside roof
      pushTr(boxStoneTr, frontCenterX, b.h + 3.4, frontEdgeZ + 5.2, 4.2, 7.6, 5.2, 0, 0xd9cbb1);
      pushTr(boxStoneTr, frontCenterX, b.h + 7.9, frontEdgeZ + 5.2, 2.5, 2.2, 3.0, 0, 0xe2d6be);
      pushTr(boxDarkTr, frontCenterX - 3.6, b.h * 0.62, frontEdgeZ + 1.2, 0.45, b.h * 0.72, 0.75, 0, 0x3b444c);
      pushTr(boxDarkTr, frontCenterX + 3.6, b.h * 0.62, frontEdgeZ + 1.2, 0.45, b.h * 0.72, 0.75, 0, 0x3b444c);
      // Glowing vertical U-P-T-O-W-N blade + stepped trapezoidal Broad St marquee + bronze trim
      pushTr(boxGlowTr, frontCenterX, Math.min(b.h - 2.0, 22.0), frontEdgeZ + 0.55, 0.78, 12.8, 1.65, 0, 0xd9433e);
      pushTr(boxGlowTr, frontCenterX, 4.45, frontEdgeZ - 0.85, 11.8, 1.50, 3.3, 0, 0xf28d35);
      pushTr(boxDarkTr, frontCenterX, 5.30, frontEdgeZ - 0.85, 12.1, 0.28, 3.55, 0, 0x332b29);
      pushTr(boxIronTr, frontCenterX, 2.0, frontEdgeZ + 0.3, 6.4, 3.8, 0.45, 0);
      // Simplified interior auditorium crown ridge (fly-loft stagehouse volume above roof)
      pushTr(boxDarkTr, b.cx, b.h + 1.4, b.cz + 11.0, Math.min(18.0, b.w * 0.58), 2.8, Math.min(14.0, b.d * 0.25), 0, 0x45494e);
      continue;
    }

    // -----------------------------------------------------------------
    // 2. NORTH BROAD STREET STATION & MAJOR TRANSIT STATIONS
    // -----------------------------------------------------------------
    if (b.kind === 'landmark-station') {
      const southZ = Math.max(...b.p.map(pt => pt[1]));
      const frontSpan = Math.min(26.0, b.w * 0.78);
      // Classical limestone pedimented portico + 6 Doric columns
      pushTr(boxStoneTr, b.cx, 11.4, southZ + 0.6, frontSpan, 2.1, 3.2, 0, 0xd4ccb8);
      pushTr(boxStoneTr, b.cx, 12.8, southZ + 0.6, frontSpan * 0.68, 1.1, 2.8, 0, 0xded7c4);
      const colCount = 6;
      for (let c = 0; c < colCount; c++) {
        const cx = b.cx - frontSpan * 0.42 + (c / (colCount - 1)) * (frontSpan * 0.84);
        pushTr(colStoneTr, cx, 5.2, southZ + 1.4, 1.0, 10.4, 1.0, 0, 0xd9d2c0);
      }
      // Simplified vaulted concourse roof skylight & arched entrance clerestories
      pushTr(boxDarkTr, b.cx, b.h + 0.9, b.cz, Math.min(b.w * 0.52, 18.0), 1.8, Math.min(b.d * 0.55, 16.0), 0, 0x4a5258);
      pushTr(boxGlowTr, b.cx, 6.2, southZ + 0.2, frontSpan * 0.62, 3.6, 0.25, 0, 0xf2d18a);
      continue;
    }

    // -----------------------------------------------------------------
    // 3. PHILADELPHIA MILITARY ACADEMY AT ELVERSON (Military School + Fences + Gates)
    // -----------------------------------------------------------------
    if (/MILITARY ACADEMY|ELVERSON/.test(label)) {
      const minX = Math.min(...b.p.map(pt => pt[0])), maxX = Math.max(...b.p.map(pt => pt[0]));
      const minZ = Math.min(...b.p.map(pt => pt[1])), maxZ = Math.max(...b.p.map(pt => pt[1]));
      // Collegiate cupola lantern & pedimented Broad/13th entrance portico
      pushTr(boxStoneTr, b.cx, b.h + 1.4, b.cz, 5.4, 2.8, 5.4, 0, 0xd1c7b2);
      pushTr(drumStoneTr, b.cx, b.h + 4.0, b.cz, 1.9, 2.6, 1.9, 0, 0xdcd3bf);
      pushTr(spireDarkTr, b.cx, b.h + 6.4, b.cz, 2.1, 2.8, 2.1, 0, 0x3b4944);
      // Courtyard limestone belt band
      pushTr(boxStoneTr, b.cx, b.h * 0.52, maxZ + 0.2, b.w * 0.35, 0.55, 0.35, 0, 0xcbc0aa);
      // Ornamental wrought-iron perimeter fence & brick gate piers enclosing grounds!
      const fencePad = 4.5;
      const fx0 = minX - fencePad, fx1 = maxX + fencePad, fz0 = minZ - fencePad, fz1 = maxZ + fencePad;
      const fw = fx1 - fx0, fd = fz1 - fz0;
      pushTr(boxIronTr, (fx0 + fx1) * 0.5, 1.05, fz0, fw, 2.1, 0.16, 0);
      pushTr(boxIronTr, (fx0 + fx1) * 0.5, 1.05, fz1, fw, 2.1, 0.16, 0);
      pushTr(boxIronTr, fx0, 1.05, (fz0 + fz1) * 0.5, 0.16, 2.1, fd, 0);
      pushTr(boxIronTr, fx1, 1.05, (fz0 + fz1) * 0.5, 0.16, 2.1, fd, 0);
      for (const gx of [fx0, (fx0 + fx1) * 0.5 - 3.0, (fx0 + fx1) * 0.5 + 3.0, fx1]) {
        for (const gz of [fz0, fz1]) {
          pushTr(boxBrickTr, gx, 1.25, gz, 0.72, 2.5, 0.72, 0, 0x8f4e3e);
          pushTr(boxStoneTr, gx, 2.6, gz, 0.86, 0.24, 0.86, 0, 0xd4cab6);
        }
      }
      // Campus flagpole
      pushTr(boxAluminumTr, b.cx, 7.0, maxZ + 2.8, 0.14, 14.0, 0.14, 0);
      continue;
    }

    // -----------------------------------------------------------------
    // 4. NEIGHBORHOOD CHURCHES & MOSQUE (Spires, Bell Towers, Domes, Stained Glass)
    // -----------------------------------------------------------------
    if (b.kind === 'church') {
      const isMosque = /MASJID/.test(label);
      // Select corner or centered tower inside footprint polygon
      let sx = b.cx - b.w * 0.18, sz = b.cz + b.d * 0.18;
      if (!pointInRing(sx, sz, b.p)) { sx = b.cx; sz = b.cz; }
      if (pointInRing(sx, sz, b.p)) {
        const tw = Math.min(4.2, Math.max(2.4, Math.min(b.w, b.d) * 0.24));
        const towerH = Math.min(9.0, b.h * 0.48);
        pushTr(boxStoneTr, sx, b.h + towerH * 0.5 - 0.3, sz, tw, towerH, tw, 0, b.tc);
        if (isMosque) {
          pushTr(drumStoneTr, sx, b.h + towerH + 0.4, sz, tw * 0.44, 1.3, tw * 0.44, 0, 0xd6cdb8);
          pushTr(domeTr, sx, b.h + towerH + 1.0, sz, tw * 0.48, tw * 0.46, tw * 0.48, 0, 0x456b5b);
        } else {
          pushTr(spireDarkTr, sx, b.h + towerH + 3.2, sz, tw * 0.58, 6.8, tw * 0.58, 0, 0x3b4048);
          pushTr(boxGlowTr, sx, b.h + towerH + 7.2, sz, 0.14, 1.35, 0.14, 0, 0xd9c282);
          pushTr(boxGlowTr, sx, b.h + towerH + 7.45, sz, 0.72, 0.14, 0.14, 0, 0xd9c282);
        }
      }
      // Gothic / arched stained glass lancets along primary street-facing edge
      const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
      for (let i = 0; i < b.p.length; i++) {
        const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
        const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
        if (len < 6.0) continue;
        const yaw = -Math.atan2(dz, dx);
        const nx = (dz / len) * areaSign, nz = (-dx / len) * areaSign;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const lancets = Math.min(5, Math.max(2, Math.floor(len / 3.4)));
        for (let k = 0; k < lancets; k++) {
          const t = (k + 0.5) / lancets;
          pushTr(boxStainedTr, ax + dx * t + nx * 0.11, Math.min(b.h * 0.58, 6.8), az + dz * t + nz * 0.11, 1.15, Math.min(b.h * 0.44, 4.4), 0.18, yaw, 0x5c7aa6);
        }
        // Pitched nave crest ridge along longer axis
        if (len >= Math.max(b.w, b.d) * 0.68) {
          pushTr(boxDarkTr, b.cx, b.h + 1.2, b.cz, len * 0.72, 2.4, Math.min(b.w, b.d) * 0.45, yaw, 0x454952);
        }
        // Entrance stone steps on narrow gable front
        if (len < Math.max(b.w, b.d) * 0.72) {
          pushTr(boxStoneTr, mx + nx * 0.85, 0.45, mz + nz * 0.85, Math.min(5.2, len * 0.46), 0.90, 1.65, yaw, b.tc);
          pushTr(boxIronTr, mx + nx * 0.85, 1.1, mz + nz * 0.85, Math.min(5.4, len * 0.48), 0.55, 0.14, yaw);
        }
      }
      continue;
    }

    // -----------------------------------------------------------------
    // 5. THE LIACOURAS CENTER, TEMPLE ENGINEERING / SERC, GARAGES, SCHOOLS
    // -----------------------------------------------------------------
    if (/LIACOURAS CENTER/.test(label)) {
      // Cylindrical stepped arena bowl drum + Broad St canopy + glowing marquee
      pushTr(drumStoneTr, b.cx, b.h + 1.8, b.cz, 36.0, 3.6, 36.0, 0, 0x676b70);
      pushTr(domeTr, b.cx, b.h + 3.4, b.cz, 34.0, 5.5, 34.0, 0, 0x4b5259);
      const westEdgeZ = Math.max(...b.p.map(pt => pt[1]));
      pushTr(boxGlowTr, b.cx, 5.8, westEdgeZ + 0.5, 38.0, 1.8, 2.2, 0, 0xa52236);
      continue;
    }

    if (/SERC|ENGINEERING BUILDING|SHUSTERMAN/.test(label)) {
      // High-tech glazed research towers with aluminum mullions & louvered penthouse screen
      pushTr(boxAluminumTr, b.cx, b.h + 1.8, b.cz, Math.min(b.w * 0.55, 24), 3.6, Math.min(b.d * 0.55, 20), 0);
      const cols = Math.max(3, Math.floor(b.w / 10));
      for (let k = 0; k < cols; k++) {
        const px = b.cx - b.w * 0.36 + (k / Math.max(1, cols - 1)) * (b.w * 0.72);
        pushTr(boxAluminumTr, px, b.h * 0.52, b.cz + b.d * 0.48, 0.38, b.h * 0.92, 0.38, 0);
        pushTr(boxAluminumTr, px, b.h * 0.52, b.cz - b.d * 0.48, 0.38, b.h * 0.92, 0.38, 0);
      }
      continue;
    }

    // Schools (Duckrey, Stanton, Edison, KIPP, Academy), Garages, Civic & Large Institutional
    const roofBoxW = Math.min(b.w * 0.38, 12.0), roofBoxD = Math.min(b.d * 0.38, 10.0);
    pushTr(boxBrickTr, b.cx, b.h + 1.1, b.cz, roofBoxW, 2.2, roofBoxD, 0, b.c);
    pushTr(boxStoneTr, b.cx, b.h + 2.3, b.cz, roofBoxW + 0.3, 0.28, roofBoxD + 0.3, 0, b.tc);
    if (b.kind === 'school' || /POLICE|GARAGE/.test(label)) {
      // Institutional stone belt course & entrance canopy
      const southZ = Math.max(...b.p.map(pt => pt[1]));
      pushTr(boxStoneTr, b.cx, b.h * 0.56, southZ + 0.14, Math.min(b.w * 0.88, 36.0), 0.42, 0.28, 0, b.tc);
      pushTr(boxAluminumTr, b.cx, 3.8, southZ + 0.95, Math.min(8.0, b.w * 0.32), 0.36, 1.85, 0);
      if (b.kind === 'school') {
        // Schoolyard ornamental iron perimeter segments on front setback
        pushTr(boxIronTr, b.cx, 0.95, southZ + 3.2, Math.min(b.w * 0.86, 44.0), 1.9, 0.14, 0);
      }
    }
  }

  // Consolidated landmark material bank (minimal draw calls across all 40+ landmarks!)
  const stoneMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.04 });
  const darkMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.22 });
  const brickMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.03 });
  const aluMat = new T.MeshStandardMaterial({ color: 0x9aa3aa, roughness: 0.42, metalness: 0.58 });
  const stainedMat = new T.MeshStandardMaterial({ color: 0x5c7aa6, emissive: 0x6f8ec9, emissiveIntensity: 0.08, roughness: 0.28, metalness: 0.15 });
  const ironMat = new T.MeshStandardMaterial({ color: 0x22262a, roughness: 0.55, metalness: 0.55 });

  const batches = [
    makeBatch(T, 'landmarks-stone', unitBox, stoneMat, boxStoneTr, true),
    makeBatch(T, 'landmarks-dark-trim', unitBox, darkMat, boxDarkTr, true),
    makeBatch(T, 'landmarks-brick', unitBox, brickMat, boxBrickTr, true),
    makeBatch(T, 'landmarks-aluminum', unitBox, aluMat, boxAluminumTr, false),
    makeBatch(T, 'landmarks-stained-glass', unitBox, stainedMat, boxStainedTr, true),
    makeBatch(T, 'landmarks-marquee-glow', unitBox, mats.marqueeGlowMat, boxGlowTr, true),
    makeBatch(T, 'landmarks-iron-fences', unitBox, ironMat, boxIronTr, false),
    makeBatch(T, 'landmarks-columns', colGeo, stoneMat, colStoneTr, true),
    makeBatch(T, 'landmarks-drums', octDrumGeo, stoneMat, drumStoneTr, true),
    makeBatch(T, 'landmarks-spires', spireConeGeo, darkMat, spireDarkTr, true),
    makeBatch(T, 'landmarks-domes', domeGeo, darkMat, domeTr, true)
  ].filter(Boolean);

  for (const m of batches) landmarkGroup.add(m);

  return {
    reconstructedCount,
    reconstructedIds,
    batchDrawCalls: batches.length,
    setNight(isNight) {
      stainedMat.emissiveIntensity = isNight ? 0.85 : 0.08;
    },
    dispose() {
      unitBox.dispose();
      octDrumGeo.dispose();
      spireConeGeo.dispose();
      colGeo.dispose();
      domeGeo.dispose();
      stoneMat.dispose();
      darkMat.dispose();
      brickMat.dispose();
      aluMat.dispose();
      stainedMat.dispose();
      ironMat.dispose();
    }
  };
}
