// Selective building-only geometry from 73de5046265a4992b567024ad7e9d44327969193 (broad-street/expanded-neighborhood.mjs).
export function mergeColoredGeometries(T, geos) {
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

/** Normalize masonry tones away from harsh neon/pastel extremes into authentic weathered Philadelphia tones. */
function normalizeMasonryHex(T, hex, seed = 0) {
  const c = new T.Color(hex || 0x8d5748);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  const jitter = ((seed % 11) - 5) * 0.009;
  hsl.s = Math.min(0.46, hsl.s * 0.88);
  hsl.l = Math.max(0.20, Math.min(0.56, hsl.l + jitter));
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return c;
}

/** Build vertex-colored ExtrudeGeometry for a building polygon with subtle base AO, plinth & masonry coursing. */
export function buildColoredExtrusion(T, ring, height, wallHex, roofHex, baseY = 0, trimHex = null, seed = 0) {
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
  const wc = normalizeMasonryHex(T, wallHex, seed);
  const rc = new T.Color(roofHex);
  const tc = trimHex !== null ? new T.Color(trimHex) : wc;

  for (let i = 0; i < pos.count; i++) {
    const ny = nrm.getY(i);
    const py = pos.getY(i);
    if (ny > 0.65) {
      cols[i * 3] = rc.r;
      cols[i * 3 + 1] = rc.g;
      cols[i * 3 + 2] = rc.b;
    } else {
      // Subtle grounded plinth + masonry coursing modulation + directional shade
      const isPlinth = trimHex !== null && py < 1.05 && height >= 6.0;
      const ao = py < 1.1 ? 0.86 : py > height - 0.8 ? 1.05 : 1.0;
      const sideShade = Math.abs(nrm.getZ(i)) > 0.6 ? 0.94 : 1.0;
      const courseMod = 1.0 + 0.024 * Math.sin(py * 9.5) + 0.015 * Math.sin(py * 2.0);
      const mul = ao * sideShade * courseMod;
      const baseR = isPlinth ? wc.r * 0.62 + tc.r * 0.38 : wc.r;
      const baseG = isPlinth ? wc.g * 0.62 + tc.g * 0.38 : wc.g;
      const baseB = isPlinth ? wc.b * 0.62 + tc.b * 0.38 : wc.b;
      cols[i * 3] = Math.min(1, baseR * mul);
      cols[i * 3 + 1] = Math.min(1, baseG * mul);
      cols[i * 3 + 2] = Math.min(1, baseB * mul);
    }
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  // Drop unused uv to match uniform merged buffers cleanly
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}
