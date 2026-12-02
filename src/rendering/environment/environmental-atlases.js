/**
 * Consolidated Procedural CanvasTexture Atlases & Material Bank
 *
 * Generates compact, deterministic shared textures (zero external fetches)
 * for Philadelphia street signage, regulatory parking signs, SEPTA transit
 * displays, cast-iron grates, chain-link fencing, foliage, and pavement pools.
 */

function makeCanvas(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

/**
 * 512x512 atlas for street signs, regulatory parking signs, SEPTA stops, and road decals.
 * 4x4 grid of 128x128 tiles (UV row 0 = top in canvas, v = 1 - row/4).
 */
export function createSignageAtlas(THREE) {
  const size = 512;
  const canvas = makeCanvas(size, size);
  if (!canvas) {
    const tex = new THREE.DataTexture(new Uint8Array([220, 220, 220, 255]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const drawBlade = (col, row, text, bg = '#084b2a', fg = '#f7f7f0') => {
    const x = col * 128, y = row * 128;
    ctx.fillStyle = bg;
    ctx.fillRect(x + 2, y + 36, 124, 56);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 5, y + 39, 118, 50);
    ctx.fillStyle = fg;
    ctx.font = 'bold 14px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 64, y + 64, 110);
  };

  // Row 0: Municipal green street-name signs
  drawBlade(0, 0, 'N BROAD ST');
  drawBlade(1, 0, 'W DAUPHIN ST');
  drawBlade(2, 0, 'W SUSQUEHANNA');
  drawBlade(3, 0, 'W DIAMOND ST');

  // Row 1: More cross-street blades & SEPTA Route 4 blade
  drawBlade(0, 1, 'W YORK ST');
  drawBlade(1, 1, 'W CUMBERLAND');
  drawBlade(2, 1, 'W NORRIS ST');
  drawBlade(3, 1, 'SEPTA BUS 4', '#163c6e', '#fff6d8');

  // Row 2: Regulatory parking signs (white plates with red/green/blue rules)
  const drawRegSign = (col, row, header, line1, line2, accent) => {
    const x = col * 128, y = row * 128;
    ctx.fillStyle = '#f2f1eb';
    ctx.fillRect(x + 18, y + 10, 92, 108);
    ctx.strokeStyle = '#25292e';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 20, y + 12, 88, 104);
    ctx.fillStyle = accent;
    ctx.fillRect(x + 22, y + 14, 84, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(header, x + 64, y + 26, 78);
    ctx.fillStyle = '#1b2025';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(line1, x + 64, y + 62, 78);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(line2, x + 64, y + 88, 78);
  };
  drawRegSign(0, 2, '2 HR PARKING', '8AM - 6PM', 'MON - SAT', '#146b3a');
  drawRegSign(1, 2, 'NO STOPPING', 'ANYTIME', 'TOW ZONE', '#b82520');
  drawRegSign(2, 2, 'LOADING ZONE', 'COMMERCIAL', '30 MIN LIMIT', '#1c4f8a');
  drawRegSign(3, 2, 'PPA KIOSK', 'PAY HERE', 'ZONE 420', '#184068');

  // Row 3: Pavement markings (ADA blue symbol, straight arrow, left arrow, tactile dots)
  // (0,3): ADA accessible parking stencil
  {
    const x = 0, y = 3 * 128;
    ctx.fillStyle = '#1d5da8';
    ctx.fillRect(x + 8, y + 8, 112, 112);
    ctx.strokeStyle = '#e8eef5';
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 12, y + 12, 104, 104);
    ctx.beginPath();
    ctx.arc(x + 64, y + 40, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 60, y + 78, 22, 0.3, Math.PI * 1.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 60, y + 52);
    ctx.lineTo(x + 60, y + 76);
    ctx.lineTo(x + 84, y + 76);
    ctx.lineTo(x + 92, y + 96);
    ctx.stroke();
  }
  // (1,3): Straight road arrow
  {
    const x = 128, y = 3 * 128;
    ctx.fillStyle = 'rgba(225,222,208,0.88)';
    ctx.fillRect(x + 54, y + 48, 20, 68);
    ctx.beginPath();
    ctx.moveTo(x + 64, y + 12);
    ctx.lineTo(x + 96, y + 54);
    ctx.lineTo(x + 32, y + 54);
    ctx.closePath();
    ctx.fill();
  }
  // (2,3): Left turn arrow
  {
    const x = 256, y = 3 * 128;
    ctx.fillStyle = 'rgba(225,222,208,0.88)';
    ctx.fillRect(x + 68, y + 56, 20, 60);
    ctx.fillRect(x + 42, y + 46, 46, 18);
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 55);
    ctx.lineTo(x + 50, y + 26);
    ctx.lineTo(x + 50, y + 84);
    ctx.closePath();
    ctx.fill();
  }
  // (3,3): Yellow ADA tactile warning pad
  {
    const x = 384, y = 3 * 128;
    ctx.fillStyle = '#d4a62a';
    ctx.fillRect(x, y, 128, 128);
    ctx.fillStyle = '#9a7314';
    for (let dy = 10; dy < 124; dy += 16) {
      for (let dx = 10; dx < 124; dx += 16) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 256x256 texture for chain-link diamond fence mesh with crisp alpha cutouts.
 */
export function createChainLinkTexture(THREE) {
  const size = 128;
  const canvas = makeCanvas(size, size);
  if (!canvas) {
    const tex = new THREE.DataTexture(new Uint8Array([165, 172, 178, 220]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#9da5ad';
  ctx.lineWidth = 3.2;
  const step = 16;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 128x128 radial warm streetlight ground-pool texture.
 */
export function createStreetLightPoolTexture(THREE) {
  const size = 64;
  const canvas = makeCanvas(size, size);
  if (!canvas) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 232, 175, 140]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255, 240, 198, 0.52)');
  grad.addColorStop(0.42, 'rgba(255, 214, 148, 0.24)');
  grad.addColorStop(0.75, 'rgba(255, 196, 122, 0.08)');
  grad.addColorStop(1, 'rgba(255, 196, 122, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Maps tile (col, row) of a 4x4 atlas onto a BoxGeometry or PlaneGeometry UV attribute.
 */
export function remapGeometryToAtlasTile(geometry, col, row, gridCols = 4, gridRows = 4) {
  const uv = geometry.attributes.uv;
  if (!uv) return geometry;
  const u0 = col / gridCols + 0.004;
  const u1 = (col + 1) / gridCols - 0.004;
  const v1 = 1 - row / gridRows - 0.004;
  const v0 = 1 - (row + 1) / gridRows + 0.004;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
  }
  uv.needsUpdate = true;
  return geometry;
}

/**
 * Shared material bank for all static environmental assets.
 * Consolidates materials so instanced batches share minimal WebGL programs.
 */
export function createEnvironmentalMaterialBank(THREE, scene) {
  const signageTex = createSignageAtlas(THREE);
  const chainLinkTex = createChainLinkTexture(THREE);
  const lightPoolTex = createStreetLightPoolTexture(THREE);

  const envMap = scene?.environment || null;

  const mats = {
    darkIron: new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.56, metalness: 0.65 }),
    galvanized: new THREE.MeshStandardMaterial({ color: 0x8b949b, roughness: 0.44, metalness: 0.72 }),
    bronzeMetal: new THREE.MeshStandardMaterial({ color: 0x3b3831, roughness: 0.52, metalness: 0.58 }),
    signalYellow: new THREE.MeshStandardMaterial({ color: 0xc9942a, roughness: 0.46, metalness: 0.25 }),
    hydrantRed: new THREE.MeshStandardMaterial({ color: 0xa82e24, roughness: 0.45, metalness: 0.28 }),
    safetyYellow: new THREE.MeshStandardMaterial({ color: 0xd9a828, roughness: 0.50, metalness: 0.16 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xa4a197, roughness: 0.94, metalness: 0.02 }),
    asphaltPatch: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.03 }),
    dumpsterGreen: new THREE.MeshStandardMaterial({ color: 0x264b36, roughness: 0.68, metalness: 0.26 }),
    bigBellyBlue: new THREE.MeshStandardMaterial({ color: 0x1e4c7a, roughness: 0.52, metalness: 0.30 }),
    hvacBeige: new THREE.MeshStandardMaterial({ color: 0x9fa3a6, roughness: 0.60, metalness: 0.45 }),
    woodBark: new THREE.MeshStandardMaterial({ color: 0x5c4b3b, roughness: 0.95, metalness: 0.0 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 }),
    shelterGlass: new THREE.MeshPhysicalMaterial({
      color: 0x628c9c,
      roughness: 0.10,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMap,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide
    }),
    signAtlas: new THREE.MeshStandardMaterial({
      map: signageTex,
      roughness: 0.55,
      metalness: 0.08,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide
    }),
    decalAtlas: new THREE.MeshStandardMaterial({
      map: signageTex,
      roughness: 0.85,
      metalness: 0.02,
      transparent: true,
      alphaTest: 0.1,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    }),
    chainLink: new THREE.MeshStandardMaterial({
      map: chainLinkTex,
      roughness: 0.52,
      metalness: 0.65,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide
    }),
    bannerBlue: new THREE.MeshStandardMaterial({ color: 0x19365c, roughness: 0.72, metalness: 0.08 }),
    redPaint: new THREE.MeshStandardMaterial({ color: 0xa42824, roughness: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    // Emissive / Day-Night Responsive Materials
    streetLuminaire: new THREE.MeshStandardMaterial({
      color: 0xd8d3be,
      emissive: 0xffd28a,
      emissiveIntensity: 0.15,
      roughness: 0.30
    }),
    signalRed: new THREE.MeshBasicMaterial({ color: 0x2a1414 }),
    signalAmber: new THREE.MeshBasicMaterial({ color: 0x3a2e10 }),
    signalGreen: new THREE.MeshBasicMaterial({ color: 0x22ed62 }),
    shelterGlow: new THREE.MeshStandardMaterial({
      color: 0xe6dec8,
      emissive: 0xffe4ad,
      emissiveIntensity: 0.12,
      roughness: 0.35
    }),
    streetPoolDecal: new THREE.MeshBasicMaterial({
      map: lightPoolTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      side: THREE.DoubleSide
    })
  };

  return {
    mats,
    textures: { signageTex, chainLinkTex, lightPoolTex },
    dispose() {
      signageTex.dispose();
      chainLinkTex.dispose();
      lightPoolTex.dispose();
      for (const m of Object.values(mats)) m.dispose();
    }
  };
}
