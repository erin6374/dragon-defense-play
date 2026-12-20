// Dependency-free rigid opaque vertex-color batcher (receives T = THREE).
// Avoids 'three/addons/*' imports so Node ESM tests with three-vendor-hook work seamlessly.
const rigidMatCache = new WeakMap();
// Vehicle retirement must not dispose this renderer-wide shared material.
export const isRigidBatchMaterial = (T,material) => rigidMatCache.get(T) === material;

export function mergePlainGeometries(T, geometries) {
  if (!geometries.length) return null;
  let totalVerts = 0;
  let hasColor = false;
  for (const g of geometries) {
    const pos = g.attributes?.position;
    if (!pos) return null;
    totalVerts += pos.count;
    if (g.attributes.color) hasColor = true;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = hasColor ? new Float32Array(totalVerts * 3) : null;
  let offset = 0;
  for (const g of geometries) {
    const pos = g.attributes.position;
    const count = pos.count;
    const norm = g.attributes.normal;
    for (let i = 0; i < count; i++) {
      const dst = (offset + i) * 3;
      positions[dst] = pos.getX(i);
      positions[dst + 1] = pos.getY(i);
      positions[dst + 2] = pos.getZ(i);
      if (norm) {
        normals[dst] = norm.getX(i);
        normals[dst + 1] = norm.getY(i);
        normals[dst + 2] = norm.getZ(i);
      }
      if (colors) {
        const c = g.attributes.color;
        if (c) {
          colors[dst] = c.getX(i);
          colors[dst + 1] = c.getY(i);
          colors[dst + 2] = c.getZ(i);
        } else {
          colors[dst] = 1; colors[dst + 1] = 1; colors[dst + 2] = 1;
        }
      }
    }
    offset += count;
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(positions, 3));
  out.setAttribute('normal', new T.BufferAttribute(normals, 3));
  if (colors) out.setAttribute('color', new T.BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  return out;
}

export function batchRigidOpaqueVehicle(T, root, { exclude = [], batchName = 'batched-rigid-vehicle-opaque', skipEmissive = true } = {}) {
  const excluded = new Set(exclude.filter(Boolean));
  const headlightMat = root.userData?.headlightMaterial || null;
  const opaqueParts = [];
  root.updateMatrixWorld(true);
  const children = [...root.children];
  for (const mesh of children) {
    if (!mesh.isMesh || excluded.has(mesh) || !mesh.visible || !mesh.geometry || !mesh.material || Array.isArray(mesh.material)) continue;
    if (mesh.material.transparent || (skipEmissive && (mesh.material === headlightMat || (mesh.material.emissive && mesh.material.emissive.getHex() !== 0)))) continue;
    let g;
    try {
      mesh.updateMatrix();
      g = mesh.geometry.clone();
      g.applyMatrix4(mesh.matrix);
      if (g.index) {
        const exp = g.toNonIndexed();
        g.dispose();
        g = exp;
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      const n = g.attributes.position.count;
      const col = mesh.material.color || { r: 0.5, g: 0.5, b: 0.5 };
      const srcColor = g.attributes.color;
      const colors = new Float32Array(n * 3);
      if (srcColor && srcColor.itemSize === 3) {
        for (let i = 0; i < n; i++) {
          colors[i * 3] = srcColor.getX(i) * col.r;
          colors[i * 3 + 1] = srcColor.getY(i) * col.g;
          colors[i * 3 + 2] = srcColor.getZ(i) * col.b;
        }
      } else {
        for (let i = 0; i < n; i++) {
          colors[i * 3] = col.r;
          colors[i * 3 + 1] = col.g;
          colors[i * 3 + 2] = col.b;
        }
      }
      g.setAttribute('color', new T.BufferAttribute(colors, 3));
      opaqueParts.push({ mesh, geometry: g });
    } catch (_) {
      if (g) g.dispose();
    }
  }
  let mergedMesh = null;
  if (opaqueParts.length > 1) {
    const merged = mergePlainGeometries(T, opaqueParts.map(p => p.geometry));
    for (const p of opaqueParts) p.geometry.dispose();
    if (merged) {
      let mat = rigidMatCache.get(T);
      if (!mat) {
        mat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.22, roughness: 0.54, envMapIntensity: 0.42 });
        rigidMatCache.set(T, mat);
      }
      const baked = new T.Mesh(merged, mat);
      baked.name = batchName;
      baked.castShadow = false;
      baked.receiveShadow = false;
      root.add(baked);
      for (const p of opaqueParts) root.remove(p.mesh);
      mergedMesh = baked;
    }
  } else {
    for (const p of opaqueParts) p.geometry.dispose();
  }
  return { mergedMesh, mergedCount: mergedMesh ? opaqueParts.length : 0 };
}
