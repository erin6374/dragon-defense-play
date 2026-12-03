/**
 * High-Fidelity Neighborhood Landmark Reconstruction (Expansion III)
 *
 * Reconstructs 115+ signature North Philadelphia landmarks using surveyed L&I
 * footprints & heights, consolidating sub-components into material-batched meshes
 * and InstancedMeshes for authentic Art Deco, Classical Revival, Late Gothic Revival,
 * ecclesiastical, school, and Temple campus architecture:
 *   - Uptown Theater (2240-48 N Broad): stepped terracotta ziggurat tower, chevron/gold
 *     frieze, vertical fluted piers, illuminated UPTOWN blade & Broad St marquee, office sash
 *   - North Broad Street Station (2601 N Broad): Milford pink granite base, 6 Doric columns,
 *     dentil entablature, true triangular pediment + clock medallion, arched portals
 *   - Philadelphia Military Academy at Elverson (2118-60 N 13th): Late Gothic Revival
 *     buttressed brick/limestone bays, Tudor entry pavilion, castellated parapet, cupola,
 *     and open wrought-iron picket perimeter fence with brick piers & gates
 *   - 70+ Churches & Mosques: pitched slate gable roofs, rose windows, stone tracery lancets,
 *     stepped buttresses, street-verified steps (never on party walls), domes/spires
 *   - Temple Campus & Schools: Liacouras Center Broad St glass atrium, Shusterman Hall
 *     Gothic stone tower, Sullivan Hall, James S. White Hall, Duckrey, Stanton, Alliance
 */

import { emitSunocoCanopyProps } from './corridor-architecture-v4.mjs';

function makePrismaticGable(T, cx, baseY, cz, width, rise, depth, yaw, colorHex) {
  const s = new T.Shape();
  s.moveTo(-width * 0.5, 0);
  s.lineTo(width * 0.5, 0);
  s.lineTo(0, rise);
  s.closePath();
  const raw = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  raw.translate(0, 0, -depth * 0.5);
  if (yaw !== 0) raw.rotateY(yaw);
  raw.translate(cx, baseY, cz);
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (g !== raw) raw.dispose();
  if (g.attributes.uv) g.deleteAttribute('uv');
  const count = g.attributes.position.count;
  const cols = new Float32Array(count * 3);
  const c = new T.Color(colorHex);
  const nrm = g.attributes.normal;
  for (let i = 0; i < count; i++) {
    const shade = Math.abs(nrm.getY(i)) > 0.35 ? 0.94 : 1.02;
    cols[i * 3] = Math.min(1, c.r * shade);
    cols[i * 3 + 1] = Math.min(1, c.g * shade);
    cols[i * 3 + 2] = Math.min(1, c.b * shade);
  }
  g.setAttribute('color', new T.BufferAttribute(cols, 3));
  return g;
}

function makeLandmarkSignCanvas(T, w, h, drawFn) {
  if (typeof document === 'undefined' || !T?.CanvasTexture) return null;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx || typeof ctx.fillRect !== 'function') return null;
  drawFn(ctx, w, h);
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function isLandmarkCandidateV2(b) {
  const label = `${b.name || ''} ${b.address || ''}`.toUpperCase();
  if (b.kind === 'landmark-theater' || b.kind === 'landmark-station') return true;
  if (b.id === 'li-1067443' || b.id === 'li-1071545' || b.id === 'li-1005865' || b.id === 'li-1004814') return true;
  if (b.kind === 'church') return true;
  if (b.kind === 'school' && (b.area >= 300 || /STANTON|DUCKREY|ELVERSON|ALLIANCE|ACADEMY/.test(label))) return true;
  if (b.kind === 'institutional' && (b.area >= 380 || /SHUSTERMAN|SULLIVAN|WHITE HALL|LIACOURAS|MESSIAH|LIBRARY|PAVILION/.test(label))) return true;
  if (b.kind === 'garage' && b.area >= 1200) return true;
  if (b.kind === 'industrial' && b.area >= 1200) return true;
  return false;
}

export function buildNeighborhoodLandmarksV2(T, landmarkGroup, buildings, ctx) {
  const { pointInRing, ringSignedArea, pushTr, makeBatch, mergeColoredGeometries, mats, isEdgeAbuttingNeighbor } = ctx;

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const octDrumGeo = new T.CylinderGeometry(1, 1, 1, 8);
  const spireConeGeo = new T.ConeGeometry(1, 1, 8);
  const colGeo = new T.CylinderGeometry(0.40, 0.48, 1, 12);
  const domeGeo = new T.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);

  const boxStoneTr = [];
  const boxDarkTr = [];
  const boxBrickTr = [];
  const boxAluminumTr = [];
  const boxGlassTr = [];
  const boxLitGlassTr = [];
  const boxStainedTr = [];
  const boxGlowTr = [];
  const boxIronTr = [];
  const boxTerracottaTr = [];
  const colStoneTr = [];
  const drumStoneTr = [];
  const spireDarkTr = [];
  const domeTr = [];
  const gableGeos = [];
  const signMeshes = [];

  let reconstructedCount = 0;
  const reconstructedIds = [];
  const landmarkSignMats = [];

  const addWindowGridOnEdges = (b, {
    levels,
    bayStep = 3.2,
    winW = 1.35,
    winH = 1.85,
    mullions = true,
    sillColor = 0xd4cab6,
    frameColor = 0x3b444c,
    buttressColor = null,
    beltLevel = null,
    skipEdgeFn = null
  }) => {
    const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
    const floorH = b.h / Math.max(1, levels);
    for (let i = 0; i < b.p.length; i++) {
      const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      if (len < 2.4) continue;
      const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
      if (isEdgeAbuttingNeighbor?.(b, mx, mz)) continue;
      if (skipEdgeFn?.(ax, az, bx, bz, len)) continue;

      const yaw = -Math.atan2(dz, dx);
      const nx = (dz / len) * areaSign, nz = (-dx / len) * areaSign;
      const bays = Math.min(18, Math.max(1, Math.floor((len - 1.0) / bayStep)));

      // Cornice coping along upper parapet
      pushTr(boxStoneTr, mx + nx * 0.14, b.h - 0.22, mz + nz * 0.14, len + 0.12, 0.42, 0.36, yaw, sillColor);
      if (beltLevel !== null) {
        pushTr(boxStoneTr, mx + nx * 0.12, beltLevel, mz + nz * 0.12, len + 0.08, 0.32, 0.28, yaw, sillColor);
      }
      if (buttressColor && len >= 7.0) {
        for (let k = 0; k <= bays; k++) {
          const t = k / bays;
          pushTr(boxBrickTr, ax + dx * t + nx * 0.16, b.h * 0.5, az + dz * t + nz * 0.16, 0.48, b.h * 0.96, 0.36, yaw, buttressColor);
        }
      }

      for (let lv = 0; lv < levels; lv++) {
        const wy = (lv + 0.54) * floorH;
        for (let k = 0; k < bays; k++) {
          const t = (k + 0.5) / bays;
          const px = ax + dx * t, pz = az + dz * t;
          const wActual = Math.min(winW, (len / bays) * 0.58);
          const hActual = Math.min(winH, floorH * 0.58);
          const isLit = ((b.seed + lv * 7 + k * 11) % 5) === 0;
          pushTr(isLit ? boxLitGlassTr : boxGlassTr, px + nx * 0.08, wy, pz + nz * 0.08, wActual, hActual, 0.14, yaw, 0x2d3f4a);
          pushTr(boxStoneTr, px + nx * 0.12, wy + hActual * 0.54, pz + nz * 0.12, wActual * 1.14, 0.18, 0.22, yaw, sillColor);
          pushTr(boxStoneTr, px + nx * 0.12, wy - hActual * 0.53, pz + nz * 0.12, wActual * 1.10, 0.13, 0.20, yaw, sillColor);
          if (mullions) {
            pushTr(boxDarkTr, px + nx * 0.14, wy, pz + nz * 0.14, 0.08, hActual, 0.12, yaw, frameColor);
            pushTr(boxDarkTr, px + nx * 0.14, wy + 0.08, pz + nz * 0.14, wActual, 0.08, 0.12, yaw, frameColor);
          }
        }
      }
    }
  };

  for (const b of buildings) {
    if (!isLandmarkCandidateV2(b)) continue;
    reconstructedCount++;
    reconstructedIds.push(b.id);
    const label = `${b.name || ''} ${b.address || ''}`.toUpperCase();

    // -----------------------------------------------------------------
    // 1. UPTOWN THEATER (2240-48 N BROAD ST, li-1000272)
    //    Main 4-story office & auditorium roof sits at 23.6m; stepped Art Deco
    //    terracotta ziggurat tower peaks INSIDE surveyed height b.h (32.07m)
    // -----------------------------------------------------------------
    if (b.kind === 'landmark-theater' && /UPTOWN/.test(label)) {
      const px = -295.52, pz = 8.46; // Exact Broad St chamfered prow vertex
      const officeH = Math.min(b.h, 23.6);
      const uptownB = { ...b, h: officeH };
      // Window grid ONLY on the 4-story Broad/Dauphin front pavilion (never blank rear auditorium walls)
      addWindowGridOnEdges(uptownB, {
        levels: 4,
        bayStep: 3.1,
        winW: 1.48,
        winH: 1.95,
        mullions: true,
        sillColor: 0xe3d6bd,
        frameColor: 0x3b444c,
        beltLevel: 4.9,
        skipEdgeFn: (ax, az, bx, bz) => Math.max(az, bz) > 25.5
      });

      // Broad St & Dauphin St fluted vertical Art Deco pilasters & green/gold chevron spandrels
      const broadPiers = [
        [-306.5, 10.1, 0.28], [-301.0, 9.6, 0.28], [-295.52, 8.5, 0],
        [-290.0, 9.5, -0.20], [-284.5, 10.6, -0.20]
      ];
      for (const [x, z, yaw] of broadPiers) {
        pushTr(boxTerracottaTr, x, officeH * 0.51, z, 0.92, officeH * 0.97, 0.65, yaw, 0xdfd1b4);
        pushTr(boxTerracottaTr, x, officeH - 0.95, z, 1.08, 1.35, 0.78, yaw, 0x3e6b5c); // Art Deco green glazed cap
        pushTr(boxTerracottaTr, x, officeH - 1.85, z, 1.02, 0.34, 0.74, yaw, 0xc7923a); // Gold chevron band
      }
      // Broad St & corner polychrome chevron frieze under main cornice
      pushTr(boxTerracottaTr, -295.5, officeH - 1.15, 9.8, 22.0, 1.05, 0.60, 0, 0x3e6b5c);
      pushTr(boxTerracottaTr, -295.5, officeH - 1.85, 9.8, 22.0, 0.32, 0.62, 0, 0xc7923a);
      pushTr(boxTerracottaTr, -295.5, officeH - 0.45, 9.8, 22.4, 0.40, 0.66, 0, 0xe8dcc2);

      // Front Art Deco Corner Massing (0..23.6m cream terracotta block framing Broad St prow)
      pushTr(boxTerracottaTr, px, officeH * 0.50, pz + 6.2, 23.0, officeH, 11.0, 0, 0xd8c8a9);
      // Stepped Art Deco ziggurat corner tower anchored ON TOP of 23.6m office roof -> peak = b.h (32.07m)!
      const tier1H = Math.max(2.2, (b.h - officeH) * 0.54);
      const tier2H = Math.max(1.4, (b.h - officeH) * 0.30);
      const tier3H = Math.max(0.9, b.h - officeH - tier1H - tier2H);
      pushTr(boxTerracottaTr, px, officeH + tier1H * 0.5, pz + 4.8, 7.6, tier1H, 6.2, 0, 0xdfd1b4);
      pushTr(boxTerracottaTr, px, officeH + tier1H + tier2H * 0.5, pz + 4.8, 5.0, tier2H, 4.4, 0, 0xe8dcc2);
      pushTr(boxTerracottaTr, px, officeH + tier1H + tier2H + tier3H * 0.5, pz + 4.8, 2.8, tier3H, 2.8, 0, 0xc7923a);
      // Fluted bronze tower fins
      for (const sx of [-2.4, -1.2, 1.2, 2.4]) {
        pushTr(boxDarkTr, px + sx, officeH + tier1H * 0.52, pz + 1.85, 0.30, tier1H * 0.96, 0.45, 0, 0x3c3631);
      }

      // Iconic vertical UPTOWN blade sign attached via structural struts to corner tower
      pushTr(boxDarkTr, px, 16.5, pz + 0.1, 0.56, 13.8, 1.5, 0, 0x2a2f35); // Vertical spine
      pushTr(boxDarkTr, px, 21.8, pz + 1.0, 0.34, 0.34, 1.9, 0, 0x2a2f35); // Upper strut
      pushTr(boxDarkTr, px, 11.2, pz + 1.0, 0.34, 0.34, 1.9, 0, 0x2a2f35); // Lower strut
      pushTr(boxGlowTr, px, 16.5, pz - 0.68, 0.62, 13.2, 0.24, 0, 0xe5a23a); // Glowing Broad-facing crest
      const bladeTex = makeLandmarkSignCanvas(T, 256, 1024, (c, w, h) => {
        c.fillStyle = '#8d2022';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = '#f2c14e';
        c.lineWidth = 14;
        c.strokeRect(10, 10, w - 20, h - 20);
        c.fillStyle = '#fff5da';
        c.font = 'bold 124px Georgia, serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const letters = ['U', 'P', 'T', 'O', 'W', 'N'];
        letters.forEach((ch, idx) => c.fillText(ch, w * 0.5, 130 + idx * 150));
      });
      if (bladeTex) {
        const bladeMat = new T.MeshStandardMaterial({
          map: bladeTex,
          emissiveMap: bladeTex,
          emissive: 0xffd27a,
          emissiveIntensity: 0.25,
          roughness: 0.38
        });
        landmarkSignMats.push(bladeMat);
        for (const [sx, sz, yaw] of [[-0.30, -0.1, -Math.PI * 0.36], [0.30, -0.1, Math.PI * 0.36]]) {
          const m = new T.Mesh(new T.PlaneGeometry(1.65, 12.8), bladeMat);
          m.position.set(px + sx, 16.5, pz + sz);
          m.rotation.y = yaw;
          m.name = 'uptown-vertical-blade';
          signMeshes.push(m);
        }
      }

      // Broad Street Entrance Marquee
      pushTr(boxDarkTr, px, 4.95, pz - 1.35, 13.4, 1.45, 3.3, 0, 0x2c2827);
      pushTr(boxTerracottaTr, px, 5.75, pz - 1.35, 13.8, 0.26, 3.55, 0, 0xc7923a);
      pushTr(boxGlowTr, px, 4.35, pz - 1.35, 12.6, 0.16, 2.8, 0, 0xf2c97d);
      const marqTex = makeLandmarkSignCanvas(T, 1024, 192, (c, w, h) => {
        c.fillStyle = '#f6eed9';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = '#9b2622';
        c.lineWidth = 12;
        c.strokeRect(8, 8, w - 16, h - 16);
        c.fillStyle = '#1b1d20';
        c.font = 'bold 82px Arial, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('UPTOWN THEATER', w * 0.5, h * 0.5);
      });
      if (marqTex) {
        const marqMat = new T.MeshStandardMaterial({
          map: marqTex,
          emissiveMap: marqTex,
          emissive: 0xffe4a8,
          emissiveIntensity: 0.30,
          roughness: 0.35
        });
        landmarkSignMats.push(marqMat);
        const mFront = new T.Mesh(new T.PlaneGeometry(12.8, 1.25), marqMat);
        mFront.position.set(px, 4.95, pz - 3.03);
        mFront.rotation.y = Math.PI;
        mFront.name = 'uptown-marquee-front';
        signMeshes.push(mFront);
      }
      // Recessed ticket lobby & bronze entrance
      pushTr(boxDarkTr, px, 2.1, pz + 0.25, 8.6, 4.2, 0.6, 0, 0x262425);
      pushTr(boxGlassTr, px, 1.9, pz + 0.05, 6.8, 3.4, 0.25, 0, 0x354d58);
      pushTr(boxTerracottaTr, px, 2.2, pz - 0.12, 1.4, 3.8, 0.45, 0, 0xc7923a);
      // Auditorium fly-loft stagehouse volume on rear roof peaking INSIDE b.h (<= 27.6m)
      pushTr(boxBrickTr, b.cx, officeH + 1.8, b.cz + 14.5, Math.min(20.0, b.w * 0.62), 3.6, Math.min(16.0, b.d * 0.28), 0, 0x7c5a46);
      pushTr(boxDarkTr, b.cx, officeH + 3.75, b.cz + 14.5, Math.min(20.4, b.w * 0.63), 0.30, Math.min(16.4, b.d * 0.29), 0, 0x45494e);
      for (const pxCar of [-307.5, -301.5, -295.5, -289.5]) {
        pushTr(boxBrickTr, pxCar, officeH * 0.50, 65.82, 0.72, officeH * 0.96, 0.38, 0, 0x9b7960);
      }
      for (const dxExit of [-304.5, -292.5]) {
        pushTr(boxDarkTr, dxExit, 1.35, 65.86, 1.65, 2.65, 0.24, 0, 0x2f353a);
        pushTr(boxStoneTr, dxExit, 2.75, 65.88, 1.85, 0.20, 0.30, 0, 0xd8ceb8);
      }
      continue;
    }

    // -----------------------------------------------------------------
    // 2. NORTH BROAD STREET STATION (2601 N BROAD ST, li-1067440)
    //    Classical Revival waiting room (15.2m) + triangular pediment + train concourse (<= 23.99m)
    // -----------------------------------------------------------------
    if (b.kind === 'landmark-station') {
      const southZ = Math.max(...b.p.map((pt) => pt[1])); // Facing Broad St (+Z)
      const hallH = Math.min(b.h, 15.2);
      const frontSpan = Math.min(28.0, b.w * 0.72);
      // Milford pink granite base plinth + broad Broad St entrance stairs
      pushTr(boxStoneTr, b.cx, 1.0, southZ + 0.85, frontSpan + 6.0, 2.0, 4.4, 0, 0xb89f96);
      for (let st = 0; st < 4; st++) {
        pushTr(boxStoneTr, b.cx, 0.22 + st * 0.22, southZ + 2.8 - st * 0.45, frontSpan * 0.78, 0.24, 0.65, 0, 0xc4b0a7);
      }
      // Tall classical arched station bays (single-story monumental proportions inside 15.2m hall)
      addWindowGridOnEdges({ ...b, h: hallH }, {
        levels: 1,
        bayStep: 4.8,
        winW: 2.25,
        winH: 7.2,
        mullions: true,
        sillColor: 0xd8d0bc,
        frameColor: 0x3b4448,
        beltLevel: 2.2,
        skipEdgeFn: (ax, az, bx, bz) => Math.min(az, bz) > southZ - 2.0 && Math.abs(az - bz) < 1.5
      });

      // 6 monumental 30-ft Doric columns + square plinths & capitals
      const colCount = 6;
      for (let c = 0; c < colCount; c++) {
        const cx = b.cx - frontSpan * 0.43 + (c / (colCount - 1)) * (frontSpan * 0.86);
        pushTr(boxStoneTr, cx, 2.2, southZ + 1.85, 1.35, 0.45, 1.35, 0, 0xd8d0bc);
        pushTr(colStoneTr, cx, 7.2, southZ + 1.85, 1.02, 9.6, 1.02, 0, 0xdfd8c5);
        pushTr(boxStoneTr, cx, 12.15, southZ + 1.85, 1.32, 0.40, 1.32, 0, 0xe4decb);
      }
      // Architrave + Triglyph Frieze + Dentil Cornice
      pushTr(boxStoneTr, b.cx, 12.85, southZ + 1.25, frontSpan + 1.0, 1.15, 2.8, 0, 0xd8d0bc);
      pushTr(boxStoneTr, b.cx, 13.75, southZ + 1.35, frontSpan + 1.8, 0.65, 3.2, 0, 0xe5dfd0);
      // True triangular Classical Pediment
      gableGeos.push(makePrismaticGable(T, b.cx, 14.05, southZ + 1.35, frontSpan + 1.2, 4.1, 2.6, 0, 0xdad2be));
      // Sculpted clock medallion centered in pediment
      pushTr(drumStoneTr, b.cx, 15.6, southZ + 2.7, 1.25, 0.35, 1.25, Math.PI * 0.5, 0xf2ead6);
      // 3 grand arched concourse portals behind colonnade
      for (const dx of [-5.4, 0, 5.4]) {
        pushTr(boxDarkTr, b.cx + dx, 5.8, southZ + 0.15, 3.4, 7.6, 0.45, 0, 0x2b3237);
        pushTr(boxGlassTr, b.cx + dx, 5.9, southZ + 0.25, 2.8, 6.8, 0.25, 0, 0x3b5360);
        pushTr(boxGlowTr, b.cx + dx, 7.8, southZ + 0.30, 2.4, 2.2, 0.12, 0, 0xf2d18a);
      }
      // Stepped upper concourse headhouse & skylight clerestory peaking inside b.h (<= 22.8m)
      pushTr(boxStoneTr, b.cx, hallH + 2.6, b.cz - 3.0, Math.min(b.w * 0.72, 34.0), 5.2, Math.min(b.d * 0.56, 20.0), 0, 0xd1c7b2);
      pushTr(boxDarkTr, b.cx, hallH + 6.1, b.cz - 3.0, Math.min(b.w * 0.52, 22.0), 1.8, Math.min(b.d * 0.40, 14.0), 0, 0x4e585f);
      pushTr(boxGlassTr, b.cx, hallH + 6.3, b.cz - 3.0, Math.min(b.w * 0.46, 19.0), 1.1, Math.min(b.d * 0.34, 12.0), 0, 0x5c7f91);
      continue;
    }

    // -----------------------------------------------------------------
    // 2B. E.A. WRIGHT BANK NOTE COMPANY BUILDING (2527-37 N BROAD ST, li-1067443)
    //     1913 Philadelphia Register: 6-story red brick + concrete frame (24.8m),
    //     rusticated terracotta base, industrial sash bays, & tan "WRIGHT" smokestack (<= 36.17m)
    // -----------------------------------------------------------------
    if (b.id === 'li-1067443') {
      const loftH = Math.min(b.h, 24.8);
      addWindowGridOnEdges({ ...b, h: loftH }, {
        levels: 6,
        bayStep: 3.6,
        winW: 2.05,
        winH: 2.25,
        mullions: true,
        sillColor: 0xd4ccb8,
        frameColor: 0x353b40,
        buttressColor: 0xc8bfa9,
        beltLevel: 3.6
      });
      // Elevated elevator/tank house + circular tan-brick "WRIGHT" chimney inside b.h (<= 35.8m)
      pushTr(boxBrickTr, b.cx - 4.0, loftH + 1.8, b.cz + 4.0, 9.5, 3.6, 8.5, 0, 0x8f483a);
      pushTr(boxStoneTr, b.cx - 4.0, loftH + 3.7, b.cz + 4.0, 9.9, 0.28, 8.9, 0, 0xd4ccb8);
      const stackH = Math.max(4.0, Math.min(10.8, b.h - loftH - 0.3));
      pushTr(colStoneTr, b.cx + 12.0, loftH + stackH * 0.5, b.cz - 6.0, 2.35, stackH, 2.35, 0, 0xb99d77);
      pushTr(drumStoneTr, b.cx + 12.0, loftH + stackH - 0.35, b.cz - 6.0, 1.35, 0.45, 1.35, 0, 0x6f4337);
      continue;
    }

    // -----------------------------------------------------------------
    // 3. PHILADELPHIA MILITARY ACADEMY AT ELVERSON (2118-60 N 13TH ST, li-1002344)
    //    Late Gothic Revival (Irwin T. Catharine, 1929-30): limestone plinth,
    //    buttressed brick bays, Tudor entry pavilion, castellated parapet, cupola,
    //    and OPEN wrought-iron picket perimeter fence with brick piers & gates
    // -----------------------------------------------------------------
    if (/MILITARY ACADEMY|ELVERSON/.test(label)) {
      const minX = Math.min(...b.p.map((pt) => pt[0])), maxX = Math.max(...b.p.map((pt) => pt[0]));
      const minZ = Math.min(...b.p.map((pt) => pt[1])), maxZ = Math.max(...b.p.map((pt) => pt[1]));

      // Multi-pane Late Gothic Revival window banks, stone lintels/sills & vertical brick buttresses
      addWindowGridOnEdges(b, {
        levels: 4,
        bayStep: 3.4,
        winW: 1.75,
        winH: 2.35,
        mullions: true,
        sillColor: 0xd4cab6,
        frameColor: 0x31383c,
        buttressColor: 0x864739,
        beltLevel: 2.1
      });

      // Castellated Gothic parapet merlons ONLY along actual exterior polygon wall edges (never floating over courtyard)
      const pmaAreaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
      for (let i = 0; i < b.p.length; i++) {
        const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
        const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
        if (len < 6.0) continue;
        const yaw = -Math.atan2(dz, dx);
        const nx = (dz / len) * pmaAreaSign, nz = (-dx / len) * pmaAreaSign;
        const merlons = Math.max(2, Math.floor(len / 3.8));
        for (let m = 0; m < merlons; m++) {
          const t = (m + 0.5) / merlons;
          pushTr(boxStoneTr, ax + dx * t + nx * 0.08, b.h + 0.24, az + dz * t + nz * 0.08, 1.35, 0.48, 0.42, yaw, 0xd4cab6);
        }
      }
      // Projecting Central Tudor Gothic Entrance Pavilion on N 13th St front (minX)
      const westFacePt = b.p.find((pt) => pt[0] <= minX + 1.5);
      const portalZ = westFacePt ? Math.max(minZ + 12, Math.min(maxZ - 12, b.cz)) : b.cz;
      const portalX = minX;
      if (pointInRing(portalX + 2.0, portalZ, b.p)) {
        pushTr(boxBrickTr, portalX - 0.45, b.h * 0.515, portalZ, 1.4, b.h * 1.03, 8.6, 0, 0x8f4e3e);
        pushTr(boxStoneTr, portalX - 0.85, 3.2, portalZ, 1.2, 6.2, 4.8, 0, 0xd4cab6);
        pushTr(boxDarkTr, portalX - 1.15, 2.2, portalZ, 0.65, 4.0, 2.8, 0, 0x2d241f);
        pushTr(boxStoneTr, portalX - 1.15, 0.35, portalZ, 2.4, 0.70, 5.6, 0, 0xc4b9a4);
      }

      // Low recessed mechanical/stair bulkheads inside castellated parapet (NRHP #88002231: Elverson has NO cupola/spire!)
      pushTr(boxBrickTr, b.cx - 12.0, b.h - 0.14, b.cz - 4.0, 5.2, 0.80, 4.4, 0, 0x8a4a3b);
      pushTr(boxStoneTr, b.cx - 12.0, b.h + 0.32, b.cz - 4.0, 5.5, 0.14, 4.7, 0, 0xd1c7b2);
      pushTr(boxStoneTr, b.cx, b.h - 1.15, minZ + 0.12, b.w * 0.88, 0.34, 0.28, 0, 0xd4cab6);
      pushTr(boxStoneTr, b.cx, b.h - 1.15, maxZ - 0.12, b.w * 0.88, 0.34, 0.28, 0, 0xd4cab6);

      // Reconciled Open Wrought-Iron Picket Perimeter Fence following surveyed parcel perimeter margins
      // Defers South Courtyard segment (x in [-140, -116] along maxZ) cleanly to DD-10 T04.4 PMA placements
      const fencePad = 1.05;
      const fx0 = minX - fencePad, fx1 = maxX + fencePad, fz0 = minZ - fencePad, fz1 = maxZ + fencePad;
      const drawFenceSegment = (x0, z0, x1, z1, hasGate = false) => {
        const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
        if (len < 3.0) return;
        const yaw = -Math.atan2(dz, dx);
        const piers = Math.max(2, Math.round(len / 6.0));
        pushTr(boxStoneTr, (x0 + x1) * 0.5, 0.14, (z0 + z1) * 0.5, len, 0.28, 0.24, yaw, 0xc6bba7);
        for (let p = 0; p <= piers; p++) {
          const t = p / piers;
          const px = x0 + dx * t, pz = z0 + dz * t;
          pushTr(boxBrickTr, px, 1.15, pz, 0.56, 2.30, 0.56, yaw, 0x8f4e3e);
          pushTr(boxStoneTr, px, 2.40, pz, 0.68, 0.22, 0.68, yaw, 0xd4cab6);
        }
        for (const ry of [0.38, 1.92]) {
          pushTr(boxIronTr, (x0 + x1) * 0.5, ry, (z0 + z1) * 0.5, len, 0.06, 0.06, yaw);
        }
        const count = Math.floor(len / 0.32);
        for (let k = 1; k < count; k++) {
          const t = k / count;
          if (hasGate && Math.abs(t - 0.5) < 0.04) continue;
          const px = x0 + dx * t, pz = z0 + dz * t;
          const hPicket = (hasGate && Math.abs(t - 0.5) < 0.08) ? 2.15 : 1.80;
          pushTr(boxIronTr, px, 0.28 + hPicket * 0.5, pz, 0.045, hPicket, 0.045, yaw);
        }
      };
      drawFenceSegment(fx0, fz0, fx1, fz0, false); // North Dauphin frontage setback
      drawFenceSegment(fx0, fz1, -140.5, fz1, false); // South Susquehanna west courtyard edge
      drawFenceSegment(-115.5, fz1, fx1, fz1, false); // South Susquehanna east court edge (leaves -140..-116 for T04.4 piers/gate!)
      drawFenceSegment(fx0, fz0, fx0, fz1, true); // West N 13th St entrance setback
      drawFenceSegment(fx1, fz0, fx1, fz1, false); // East Clarissa/Warnock setback

      // Campus flagpole on stone plinth
      pushTr(boxStoneTr, minX - fencePad - 0.9, 0.35, b.cz + 6.0, 1.1, 0.70, 1.1, 0, 0xd4cab6);
      pushTr(boxAluminumTr, minX - fencePad - 0.9, 7.2, b.cz + 6.0, 0.14, 14.0, 0.14, 0);
      continue;
    }

    // -----------------------------------------------------------------
    // 4. NEIGHBORHOOD CHURCHES, SYNAGOGUES & MOSQUES (70 buildings)
    //    Property-verified silhouettes: separates synagogues/Hillel, mosques,
    //    admin offices, narrow storefront rowhouse churches, confirmed spireless
    //    Gothic (Church of the Advocate), mid-century modern (Bright Hope),
    //    and verified corner-tower sanctuaries cleanly without generic cones.
    // -----------------------------------------------------------------
    if (b.kind === 'church') {
      const isMosque = /MASJID/.test(label);
      const isJewishFacility = /HILLEL|SYNAGOGUE|CHABAD/.test(label);
      const isAdminOffice = /ADMINISTRATION/.test(label);
      const isRowStorefront = b.area < 210 || Math.min(b.w, b.d) < 9.5;
      const isModernistSanctuary = /BRIGHT HOPE/.test(label);
      const isSpirelessSanctuary = /ADVOCATE|EVANGELISTIC UNITED|MOORE'S MEMORIAL|ZOE BIBLE|CALVARY|IGLESIA/.test(label);
      const hasVerifiedCornerTower = !isJewishFacility && !isMosque && !isAdminOffice && !isRowStorefront && !isSpirelessSanctuary && !isModernistSanctuary
        && b.area >= 420 && Math.min(b.w, b.d) >= 16.0 && b.h >= 12.5
        && /NEW PSALMIST|TRIUNE|EMMANUEL|BETHEL PRESBYTERIAN|ROME EMMANUEL|MORRIS CHAPEL|EPIPHANY|BIBLE WAY|HIGHWAY TEMPLE/.test(label);

      // Admin office / Temple Rosen Hillel center: institutional brick/limestone + multi-pane windows (never Christian spires/lancets)
      if (isAdminOffice || isJewishFacility) {
        addWindowGridOnEdges(b, {
          levels: Math.min(4, Math.max(2, b.stories || 3)),
          bayStep: 3.1,
          winW: isJewishFacility && b.area >= 240 ? 1.85 : 1.15,
          winH: isJewishFacility && b.area >= 240 ? 2.10 : 1.55,
          mullions: true,
          sillColor: b.tc || 0xd4cab6,
          frameColor: 0x383e45,
          beltLevel: b.h >= 11 ? 3.4 : null
        });
        continue;
      }

      // Narrow rowhouse/storefront churches: clean cornice coping, stone portal surround & muted clerestory/parlor windows (ZERO spires/towers)
      if (isRowStorefront) {
        addWindowGridOnEdges(b, {
          levels: Math.min(3, Math.max(2, b.stories || 2)),
          bayStep: 2.6,
          winW: 1.05,
          winH: 1.55,
          mullions: true,
          sillColor: b.tc || 0xd4cab6,
          frameColor: 0x3b4046,
          beltLevel: 2.9
        });
        continue;
      }

      if (isModernistSanctuary) {
        // 1964 Bright Hope Baptist Church mid-century sanctuary: limestone piers, clean flat roofline, modern corner beacon fin
        addWindowGridOnEdges(b, {
          levels: 2,
          bayStep: 4.4,
          winW: 1.65,
          winH: 3.4,
          mullions: true,
          sillColor: 0xd8d2c4,
          frameColor: 0x333940,
          buttressColor: 0xc9c2b2,
          beltLevel: 1.4
        });
        if (pointInRing(b.cx - b.w * 0.30, b.cz - b.d * 0.25, b.p)) {
          const mx = b.cx - b.w * 0.30, mz = b.cz - b.d * 0.25;
          pushTr(boxStoneTr, mx, b.h + 2.1, mz, 2.2, 4.2, 1.4, 0, 0xd8d2c4);
          pushTr(boxGlowTr, mx, b.h + 4.3, mz, 0.14, 1.25, 0.14, 0, 0xe8d49b);
          pushTr(boxGlowTr, mx, b.h + 4.5, mz, 0.70, 0.14, 0.14, 0, 0xe8d49b);
        }
        continue;
      }

      const isTall = b.h >= 10.5;
      if (isMosque && isTall && pointInRing(b.cx, b.cz, b.p)) {
        const tw = Math.min(4.4, Math.max(3.0, Math.min(b.w, b.d) * 0.24));
        pushTr(drumStoneTr, b.cx, b.h + 0.55, b.cz, tw * 0.44, 1.1, tw * 0.44, 0, 0xd6cdb8);
        pushTr(domeTr, b.cx, b.h + 1.05, b.cz, tw * 0.50, tw * 0.46, tw * 0.50, 0, 0x3b6e5c);
      } else if (hasVerifiedCornerTower) {
        let sx = b.cx, sz = b.cz;
        const candidates = [
          [b.cx - b.w * 0.22, b.cz + b.d * 0.22],
          [b.cx + b.w * 0.22, b.cz + b.d * 0.22],
          [b.cx - b.w * 0.16, b.cz - b.d * 0.16],
          [b.cx, b.cz]
        ];
        for (const [cx0, cz0] of candidates) {
          if (pointInRing(cx0, cz0, b.p)) { sx = cx0; sz = cz0; break; }
        }
        if (pointInRing(sx, sz, b.p)) {
          const tw = Math.min(4.2, Math.max(2.6, Math.min(b.w, b.d) * 0.20));
          const towerH = Math.min(6.4, b.h * 0.34);
          pushTr(boxStoneTr, sx, b.h + towerH * 0.5 - 0.3, sz, tw, towerH, tw, 0, b.tc);
          pushTr(boxDarkTr, sx, b.h + towerH * 0.62, sz, tw + 0.12, towerH * 0.34, tw * 0.42, 0, 0x2b3036);
          pushTr(boxDarkTr, sx, b.h + towerH * 0.62, sz, tw * 0.42, towerH * 0.34, tw + 0.12, 0, 0x2b3036);
          pushTr(spireDarkTr, sx, b.h + towerH + 2.4, sz, tw * 0.54, 4.9, tw * 0.54, 0, 0x383e46);
        }
      }

      const areaSign = ringSignedArea(b.p) >= 0 ? 1 : -1;
      let primaryFront = null;
      let longestNave = null;

      for (let i = 0; i < b.p.length; i++) {
        const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length];
        const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
        if (len < 5.0) continue;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        if (isEdgeAbuttingNeighbor?.(b, mx, mz)) continue;

        const yaw = -Math.atan2(dz, dx);
        const nx = (dz / len) * areaSign, nz = (-dx / len) * areaSign;

        pushTr(boxStoneTr, mx + nx * 0.12, b.h - 0.22, mz + nz * 0.12, len + 0.10, 0.40, 0.34, yaw, b.tc);
        const lancets = Math.min(6, Math.max(2, Math.floor(len / 3.5)));
        for (let k = 0; k < lancets; k++) {
          const t = (k + 0.5) / lancets;
          const px = ax + dx * t, pz = az + dz * t;
          const lH = Math.min(b.h * 0.46, 4.6);
          const lY = Math.min(b.h * 0.54, 6.5);
          // Stone Gothic window frame + authentic deep leaded stained glass + central stone tracery mullion + arched stone hood mold
          const glassTone = (k % 3 === 0) ? 0x3b4e68 : ((k % 3 === 1) ? 0x4b3f58 : 0x374c45);
          pushTr(boxStoneTr, px + nx * 0.08, lY, pz + nz * 0.08, 1.38, lH + 0.32, 0.22, yaw, b.tc);
          pushTr(boxStainedTr, px + nx * 0.15, lY, pz + nz * 0.15, 1.04, lH, 0.14, yaw, glassTone);
          pushTr(boxStoneTr, px + nx * 0.19, lY, pz + nz * 0.19, 0.10, lH, 0.12, yaw, b.tc);
          pushTr(boxStoneTr, px + nx * 0.16, lY + lH * 0.54, pz + nz * 0.16, 1.54, 0.20, 0.28, yaw, b.tc);
        }
        if (len >= 9.0) {
          for (let k = 0; k <= lancets; k++) {
            const t = k / lancets;
            const bxP = ax + dx * t + nx * 0.22, bzP = az + dz * t + nz * 0.22;
            pushTr(boxStoneTr, bxP, b.h * 0.45, bzP, 0.46, b.h * 0.88, 0.44, yaw, b.tc);
            // Sloped stone buttress weathering cap
            pushTr(boxStoneTr, bxP, b.h * 0.90, bzP, 0.56, 0.22, 0.54, yaw, b.tc);
          }
        }
        if (!longestNave || len > longestNave.len) {
          longestNave = { len, yaw };
        }
        const broadBias = Math.abs(nz) * 4.0 - Math.abs(mz) * 0.01;
        if (len < Math.max(b.w, b.d) * 0.82 && (!primaryFront || broadBias > primaryFront.score)) {
          primaryFront = { mx, mz, nx, nz, len, yaw, score: broadBias };
        }
      }

      if (isTall && !isMosque && longestNave && b.area >= 220) {
        const spanW = Math.min(b.w, b.d) * 0.86;
        const spanD = Math.min(Math.max(b.w, b.d) * 0.84, longestNave.len * 0.86);
        gableGeos.push(makePrismaticGable(T, b.cx, b.h - 0.05, b.cz, spanW, Math.min(4.2, spanW * 0.24), spanD, longestNave.yaw + Math.PI * 0.5, 0x42474f));
      }

      if (primaryFront) {
        const { mx, mz, nx, nz, len, yaw } = primaryFront;
        const stepW = Math.min(5.0, len * 0.44);
        pushTr(boxStoneTr, mx + nx * 0.75, 0.42, mz + nz * 0.75, stepW, 0.84, 1.50, yaw, b.tc);
        pushTr(boxDarkTr, mx + nx * 0.14, 1.95, mz + nz * 0.14, Math.min(2.6, stepW * 0.62), 3.1, 0.26, yaw, 0x4d2a24);
        // Carved stone Gothic portal surround & hood molding
        pushTr(boxStoneTr, mx + nx * 0.22, 3.65, mz + nz * 0.22, Math.min(3.3, stepW * 0.74), 0.34, 0.42, yaw, b.tc);
        pushTr(boxIronTr, mx + nx * 0.75, 1.02, mz + nz * 0.75, stepW + 0.15, 0.48, 0.10, yaw);
        if (isTall && !isMosque && b.h >= 11) {
          pushTr(drumStoneTr, mx + nx * 0.16, b.h * 0.72, mz + nz * 0.16, 1.28, 0.24, 1.28, yaw, b.tc);
          pushTr(boxStainedTr, mx + nx * 0.22, b.h * 0.72, mz + nz * 0.22, 1.68, 1.68, 0.14, yaw, 0x3b4f69);
        }
      }
      continue;
    }

    // -----------------------------------------------------------------
    // 5. TEMPLE UNIVERSITY & SCHOOLS (Liacouras, Shusterman, Sullivan,
    //    James S. White Hall, Duckrey, Stanton, Alliance, New Library)
    // -----------------------------------------------------------------
    if (/LIACOURAS CENTER/.test(label)) {
      const broadZ = Math.min(...b.p.map((pt) => pt[1])); // minZ = Broad Street side!
      // Stepped arena bowl drum + domed roof
      pushTr(drumStoneTr, b.cx, b.h + 1.8, b.cz, 36.0, 3.6, 36.0, 0, 0x676b70);
      pushTr(domeTr, b.cx, b.h + 3.4, b.cz, 34.0, 5.5, 34.0, 0, 0x4b5259);
      // Broad Street vaulted glass pre-function lobby curtain wall + mullions + crimson Temple canopy
      pushTr(boxGlassTr, b.cx, 5.2, broadZ - 0.15, 52.0, 9.4, 0.45, 0, 0x416070);
      for (let k = -5; k <= 5; k++) {
        pushTr(boxAluminumTr, b.cx + k * 4.8, 5.2, broadZ - 0.35, 0.34, 9.6, 0.42, 0);
      }
      pushTr(boxGlowTr, b.cx, 4.6, broadZ - 1.15, 42.0, 1.5, 2.1, 0, 0x9e1b34);
      continue;
    }

    if (/SHUSTERMAN/.test(label)) {
      // Historic 1890 Gothic Revival rough stone masonry + stone bell tower + arched stained windows
      addWindowGridOnEdges(b, {
        levels: 3,
        bayStep: 3.8,
        winW: 1.5,
        winH: 2.5,
        mullions: true,
        sillColor: 0xc8bfa9,
        frameColor: 0x3b4045,
        buttressColor: 0x8e867a,
        beltLevel: 1.8
      });
      pushTr(boxStoneTr, b.cx - 3.5, b.h + 3.6, b.cz + 5.5, 4.2, 7.2, 4.2, 0, 0xbab09c);
      pushTr(spireDarkTr, b.cx - 3.5, b.h + 9.2, b.cz + 5.5, 2.4, 4.5, 2.4, 0, 0x3e454c);
      continue;
    }

    if (/SULLIVAN|SERC|ENGINEERING BUILDING/.test(label)) {
      const isModern = /SERC|ENGINEERING/.test(label);
      addWindowGridOnEdges(b, {
        levels: Math.min(7, Math.max(3, b.stories || 5)),
        bayStep: isModern ? 3.8 : 3.4,
        winW: isModern ? 2.6 : 1.55,
        winH: isModern ? 2.4 : 2.1,
        mullions: true,
        sillColor: isModern ? 0xbec5ca : 0xd4cbb7,
        frameColor: 0x454f57,
        buttressColor: isModern ? null : 0x8c4e3e,
        beltLevel: 2.2
      });
      pushTr(isModern ? boxAluminumTr : boxBrickTr, b.cx, b.h + 0.9, b.cz, Math.min(b.w * 0.44, 18), 1.8, Math.min(b.d * 0.44, 16), 0, isModern ? undefined : 0x8a4b3d);
      if (!isModern) {
        pushTr(boxStoneTr, b.cx, b.h + 1.88, b.cz, Math.min(b.w * 0.44, 18) + 0.35, 0.24, Math.min(b.d * 0.44, 16) + 0.35, 0, 0xd4cbb7);
      }
      continue;
    }

    if (b.id === 'li-1071545' || /SUNOCO/.test(label)) {
      // Sunoco (2634-44 N Broad St): brick Food Mart + navy/amber canopy fascia wrap + open forecourt pump islands
      addWindowGridOnEdges(b, {
        levels: 1,
        bayStep: 3.4,
        winW: 2.1,
        winH: 2.35,
        mullions: true,
        sillColor: 0xd0d4d8,
        frameColor: 0x1b3868
      });
      emitSunocoCanopyProps(b, { boxStoneTr, boxDarkTr, boxAluminumTr, boxGlowTr, pushTr });
      continue;
    }

    if (b.id === 'li-1005865' || /CARNELL HALL/.test(label)) {
      // Carnell Hall (1801-35 N Broad, 1929 William Harold Lee): 12-story Wissahickon schist & limestone Collegiate Gothic tower <= 66.49m
      addWindowGridOnEdges(b, {
        levels: 12,
        bayStep: 3.4,
        winW: 1.65,
        winH: 2.35,
        mullions: true,
        sillColor: 0xd4ccb8,
        frameColor: 0x2f373f,
        buttressColor: 0x7d7870,
        beltLevel: 7.4
      });
      const broadZ = Math.max(...b.p.map((pt) => pt[1])); // maxZ = Broad Street side (east parcel at z < 0)
      pushTr(boxStoneTr, b.cx, 3.7, broadZ + 0.18, b.w * 0.84, 7.4, 0.42, 0, 0xcfc6b2);
      pushTr(boxStoneTr, b.cx, b.h * 0.84, b.cz, b.w + 0.35, 0.44, b.d + 0.35, 0, 0xd4ccb8);
      // Recessed Collegiate Gothic parapet & pinnacle crown strictly <= b.h (66.49m)
      pushTr(boxStoneTr, b.cx, b.h - 1.15, b.cz, b.w * 0.56, 2.30, b.d * 0.56, 0, 0xbab19f);
      pushTr(boxDarkTr, b.cx, b.h - 0.18, b.cz, b.w * 0.58, 0.36, b.d * 0.58, 0, 0x454950);
      continue;
    }

    if (b.id === 'li-1071658' || /BUS GARAGE/.test(label)) {
      // 2600 N Broad St Bus Garage (2600-20 N Broad, late 1950s depot): rhythmic concrete piers & recessed roll-up bus bays
      addWindowGridOnEdges(b, {
        levels: 2,
        bayStep: 6.2,
        winW: 3.6,
        winH: 2.0,
        mullions: true,
        sillColor: 0xc2bcb0,
        frameColor: 0x384148,
        buttressColor: 0x9b9588,
        beltLevel: 5.6
      });
      const eastBroadEdgeZ = Math.min(...b.p.map((pt) => pt[1]));
      pushTr(boxStoneTr, b.cx, 6.2, eastBroadEdgeZ - 0.16, b.w * 0.92, 0.45, 0.40, 0, 0xc7c0b2);
      for (let bx = -24; bx <= 24; bx += 12) {
        pushTr(boxDarkTr, b.cx + bx, 2.5, eastBroadEdgeZ - 0.14, 5.4, 4.9, 0.32, 0, 0x2e343a);
        pushTr(boxAluminumTr, b.cx + bx, 4.95, eastBroadEdgeZ - 0.22, 5.6, 0.24, 0.36, 0);
      }
      continue;
    }

    if (/WHITE HALL|ROCK HALL|KLEIN LAW|TEMPLE STUDENT/.test(label)) {
      // Temple North Broad Campus Buildings (White Hall, Rock Hall, Klein Law, Student Services)
      const isWhiteHall = /WHITE HALL/.test(label);
      const levels = isWhiteHall ? 5 : Math.min(9, Math.max(4, b.stories || 5));
      addWindowGridOnEdges(b, {
        levels,
        bayStep: isWhiteHall ? 3.3 : 3.5,
        winW: 1.65,
        winH: 2.05,
        mullions: true,
        sillColor: 0xd3cab6,
        frameColor: 0x3b444b,
        beltLevel: 3.6
      });
      const isWestSide = b.cz >= 0;
      const broadZ = isWestSide ? Math.min(...b.p.map((pt) => pt[1])) : Math.max(...b.p.map((pt) => pt[1]));
      const broadDir = isWestSide ? -1 : 1;
      pushTr(boxStoneTr, b.cx, 1.8, broadZ + broadDir * 0.15, b.w * 0.58, 3.6, 0.38, 0, 0xc9c0ac);
      pushTr(boxGlassTr, b.cx, 1.9, broadZ + broadDir * 0.28, Math.min(14.0, b.w * 0.42), 3.1, 0.24, 0, 0x3b5360);
      pushTr(boxAluminumTr, b.cx, 3.65, broadZ + broadDir * 0.95, Math.min(14.8, b.w * 0.45), 0.32, 1.9, 0);
      continue;
    }

    // Schools (Duckrey, Stanton, Edison, KIPP, Alliance, Academy), Garages, Industrial, Civic & Institutional
    if (b.kind === 'school' || b.kind === 'industrial' || b.kind === 'garage' || /DUCKREY|STANTON|ALLIANCE|MESSIAH|NEW LIBRARY|PAVILION/.test(label)) {
      addWindowGridOnEdges(b, {
        levels: Math.min(6, Math.max(2, b.stories || 3)),
        bayStep: b.kind === 'industrial' ? 3.8 : 3.5,
        winW: b.kind === 'industrial' ? 2.15 : 1.85,
        winH: b.kind === 'garage' ? 1.35 : 2.15,
        mullions: true,
        sillColor: 0xd2c9b6,
        frameColor: 0x3b444b,
        buttressColor: b.kind === 'school' ? 0x8d5242 : null,
        beltLevel: 2.0
      });
    }

    const roofBoxW = Math.min(b.w * 0.38, 12.0), roofBoxD = Math.min(b.d * 0.38, 10.0);
    pushTr(boxBrickTr, b.cx, b.h + 1.1, b.cz, roofBoxW, 2.2, roofBoxD, 0, b.c);
    pushTr(boxStoneTr, b.cx, b.h + 2.3, b.cz, roofBoxW + 0.3, 0.28, roofBoxD + 0.3, 0, b.tc);
    if (b.kind === 'school' || /POLICE|GARAGE/.test(label)) {
      const southZ = Math.max(...b.p.map((pt) => pt[1]));
      pushTr(boxStoneTr, b.cx, b.h * 0.56, southZ + 0.14, Math.min(b.w * 0.88, 36.0), 0.42, 0.28, 0, b.tc);
      pushTr(boxAluminumTr, b.cx, 3.8, southZ + 0.95, Math.min(8.0, b.w * 0.32), 0.36, 1.85, 0);
    }
  }

  const stoneMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.04 });
  const darkMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.24 });
  const brickMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.03 });
  const terracottaMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, metalness: 0.08 });
  const aluMat = new T.MeshStandardMaterial({ color: 0x9aa3aa, roughness: 0.42, metalness: 0.58 });
  const glassMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.17, metalness: 0.10 });
  const litGlassMat = new T.MeshStandardMaterial({ color: 0x2d3f4a, emissive: 0xffe09a, emissiveIntensity: 0.0, roughness: 0.22, metalness: 0.15 });
  const stainedMat = new T.MeshStandardMaterial({ color: 0x3b4d63, emissive: 0x4b5f80, emissiveIntensity: 0.04, roughness: 0.32, metalness: 0.12 });
  const ironMat = new T.MeshStandardMaterial({ color: 0x22262a, roughness: 0.55, metalness: 0.55 });
  const gableMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.04 });

  const patchFn = ctx.onPatchMaterial;
  if (patchFn) {
    const cf = !!ctx.corridorFade;
    patchFn(stoneMat, 'masonry', cf);
    patchFn(darkMat, 'masonry', cf);
    patchFn(brickMat, 'masonry', cf);
    patchFn(terracottaMat, 'masonry', cf);
    patchFn(aluMat, 'masonry', cf);
    patchFn(glassMat, 'glass', cf);
    patchFn(litGlassMat, 'litGlass', cf);
    patchFn(stainedMat, 'litGlass', cf);
    patchFn(ironMat, 'masonry', cf);
    patchFn(gableMat, 'masonry', cf);
    if (mats?.marqueeGlowMat && !mats.marqueeGlowMat._exp3Patched && !cf) {
      mats.marqueeGlowMat._exp3Patched = true;
      patchFn(mats.marqueeGlowMat, 'litGlass', false);
    }
    for (const sm of landmarkSignMats) {
      patchFn(sm, 'litGlass', cf);
    }
  }

  const batches = [
    makeBatch(T, 'landmarks-stone', unitBox, stoneMat, boxStoneTr, true),
    makeBatch(T, 'landmarks-dark-trim', unitBox, darkMat, boxDarkTr, true),
    makeBatch(T, 'landmarks-brick', unitBox, brickMat, boxBrickTr, true),
    makeBatch(T, 'landmarks-terracotta', unitBox, terracottaMat, boxTerracottaTr, true),
    makeBatch(T, 'landmarks-aluminum', unitBox, aluMat, boxAluminumTr, false),
    makeBatch(T, 'landmarks-glass', unitBox, glassMat, boxGlassTr, true),
    makeBatch(T, 'landmarks-glass-lit', unitBox, litGlassMat, boxLitGlassTr, false),
    makeBatch(T, 'landmarks-stained-glass', unitBox, stainedMat, boxStainedTr, true),
    makeBatch(T, 'landmarks-marquee-glow', unitBox, mats.marqueeGlowMat, boxGlowTr, true),
    makeBatch(T, 'landmarks-iron-fences', unitBox, ironMat, boxIronTr, false),
    makeBatch(T, 'landmarks-columns', colGeo, stoneMat, colStoneTr, true),
    makeBatch(T, 'landmarks-drums', octDrumGeo, stoneMat, drumStoneTr, true),
    makeBatch(T, 'landmarks-spires', spireConeGeo, darkMat, spireDarkTr, true),
    makeBatch(T, 'landmarks-domes', domeGeo, darkMat, domeTr, true)
  ].filter(Boolean);

  const mergedGables = mergeColoredGeometries(T, gableGeos);
  if (mergedGables) {
    const gableMesh = new T.Mesh(mergedGables, gableMat);
    gableMesh.name = 'landmarks-pediments-and-gables';
    batches.push(gableMesh);
  }
  for (const m of batches) landmarkGroup.add(m);
  for (const sm of signMeshes) landmarkGroup.add(sm);

  return {
    reconstructedCount,
    reconstructedIds,
    batchDrawCalls: batches.length + signMeshes.length,
    setNight(isNight) {
      const d = typeof isNight === 'number' ? Math.max(0, Math.min(1, isNight)) : isNight ? 1 : 0;
      const glow = d > 0.18 ? (d - 0.18) / 0.82 : 0;
      stainedMat.emissiveIntensity = 0.08 + glow * 1.15;
      litGlassMat.emissiveIntensity = glow * 1.50;
      for (const sm of landmarkSignMats) sm.emissiveIntensity = 0.25 + d * 1.35;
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
      terracottaMat.dispose();
      aluMat.dispose();
      glassMat.dispose();
      litGlassMat.dispose();
      stainedMat.dispose();
      ironMat.dispose();
      gableMat.dispose();
      for (const sm of landmarkSignMats) {
        sm.map?.dispose();
        sm.dispose();
      }
    }
  };
}
