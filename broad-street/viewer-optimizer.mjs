/**
 * Broad Street Viewer Scene Draw-Call & Shader Prewarm Optimizer (Milestone 7)
 *
 * Non-destructively consolidates static meshes after Viewer geometry modules finish
 * mounting (preserving all source files, building IDs, contact audits, street toggles,
 * day/night switches, brick texture toggles, and cutaway roof/facade toggles):
 *   1. Batches Tech Freire's ~3,395 Revit FBX exterior meshes into ~13–18 shared-material meshes.
 *   2. Spatially batches legacy Viewer solid opaque meshes & tiny scene-level InstancedMeshes
 *      into 240m vertex-colored sector chunks.
 *   3. Groups identical-material static meshes (including street surfaces) per spatial cell.
 *   4. Prewarms WebGL shaders at startup to eliminate lazy first-view compile stalls.
 *
 * Opt-out via `?unbatched=1` query parameter for bit-exact baseline comparison.
 */

const MAX_VERTS_PER_BATCH = 160000;

function mergeBufferList(T, geos, includeUv, includeColor) {
  if (!geos.length) return null;
  let totalVerts = 0;
  for (const g of geos) totalVerts += g.attributes.position.count;
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = includeUv ? new Float32Array(totalVerts * 2) : null;
  const col = includeColor ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    pos.set(p.array, offset * 3);
    if (n) norm.set(n.array, offset * 3);
    if (uv && g.attributes.uv) uv.set(g.attributes.uv.array, offset * 2);
    if (col && g.attributes.color) col.set(g.attributes.color.array, offset * 3);
    offset += p.count;
    g.dispose();
  }

  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(norm, 3));
  if (uv) out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

function toNonIndexedTransformed(T, srcGeo, matrix, colorHex = null, keepUv = false) {
  let g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  // Normalize attributes strictly so merge never mismatches
  for (const key of Object.keys(g.attributes)) {
    if (key === 'position' || key === 'normal') continue;
    if (key === 'uv' && keepUv) continue;
    if (key === 'color' && colorHex === null) continue;
    g.deleteAttribute(key);
  }
  if (colorHex !== null) {
    const c = new T.Color(colorHex);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(arr, 3));
  }
  return g;
}

/**
 * Consolidates ~3,395 Tech Freire Revit FBX exterior meshes by exact material reference.
 */
export function optimizeSchoolFBXGroup(T, schoolGroup) {
  if (!schoolGroup) return { before: 0, after: 0 };
  schoolGroup.updateMatrixWorld(true);
  const invRoot = new T.Matrix4().copy(schoolGroup.matrixWorld).invert();
  const tmpM = new T.Matrix4();

  const buckets = new Map();
  const removeList = [];
  let before = 0;

  schoolGroup.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || Array.isArray(obj.material)) return;
    const mat = obj.material;
    if (!mat || !obj.geometry?.attributes?.position) return;
    before++;
    if (!buckets.has(mat.uuid)) {
      buckets.set(mat.uuid, { mat, items: [], hasUv: true });
    }
    const b = buckets.get(mat.uuid);
    if (!obj.geometry.attributes.uv) b.hasUv = false;
    b.items.push(obj);
    removeList.push(obj);
  });

  if (before <= buckets.size + 4) return { before, after: before };

  let after = 0;
  for (const bucket of buckets.values()) {
    let pending = [];
    let pendingVerts = 0;
    const flush = () => {
      if (!pending.length) return;
      const merged = mergeBufferList(T, pending, bucket.hasUv, false);
      if (merged) {
        const m = new T.Mesh(merged, bucket.mat);
        m.name = `fbx-batched-${bucket.mat.name || 'part'}-${after}`;
        m.castShadow = false;
        m.receiveShadow = false;
        schoolGroup.add(m);
        after++;
      }
      pending = [];
      pendingVerts = 0;
    };

    for (const obj of bucket.items) {
      tmpM.multiplyMatrices(invRoot, obj.matrixWorld);
      const g = toNonIndexedTransformed(T, obj.geometry, tmpM, null, bucket.hasUv);
      const vc = g.attributes.position.count;
      if (pendingVerts + vc > MAX_VERTS_PER_BATCH && pending.length > 0) flush();
      pending.push(g);
      pendingVerts += vc;
    }
    flush();
  }

  for (const obj of removeList) obj.parent?.remove(obj);
  return { before, after };
}

function isPlainOpaqueColorMaterial(T, mat) {
  if (!mat || !mat.isMeshStandardMaterial) return false;
  if (mat.map || mat.normalMap || mat.roughnessMap || mat.bumpMap || mat.alphaMap || mat.envMap) return false;
  if (mat.transparent || mat.opacity < 0.999) return false;
  if (mat.emissive && mat.emissive.getHex() !== 0) return false;
  if (mat.vertexColors) return false;
  if (mat.onBeforeCompile && mat.onBeforeCompile !== T.Material.prototype.onBeforeCompile) return false;
  if (mat.name && mat.name.startsWith('school:')) return false;
  return true;
}

/**
 * Consolidates unbatched legacy Viewer static meshes & tiny scene-level InstancedMeshes
 * cleanly into spatial sector chunks without breaking toggles or custom shaders.
 */
export function optimizeStaticSubtree(T, root, {
  excludeNames = new Set(['expanded-neighborhood-root', 'tech-freire-original-FBX-2221-broad']),
  cellSize = 240,
  maxSmallInstCount = 24
} = {}) {
  if (!root) return { removedDraws: 0, addedDraws: 0 };
  root.updateMatrixWorld(true);
  const invRoot = new T.Matrix4().copy(root.matrixWorld).invert();
  const tmpM = new T.Matrix4();
  const instM = new T.Matrix4();
  const box = new T.Box3();
  const center = new T.Vector3();

  // Separate vertex-color buckets by surface finish (roughness/metalness/side) & spatial cell
  const colorBuckets = new Map();
  // Exact-material buckets (same material.uuid & cell) for textured or custom-shader static geometry
  const exactMatBuckets = new Map();
  const toRemove = [];
  let removedDraws = 0;

  const isExcludedBranch = (obj) => {
    let cur = obj;
    while (cur && cur !== root) {
      if (cur.name && excludeNames.has(cur.name)) return true;
      cur = cur.parent;
    }
    return false;
  };

  root.traverse((obj) => {
    if (!obj.isMesh || obj.isSkinnedMesh || obj.morphTargetInfluences?.length) return;
    if (isExcludedBranch(obj)) return;
    if (obj.name === 'Roof' || obj.name === 'viewer-selection-line') return;
    if (Array.isArray(obj.material) || !obj.material || !obj.geometry?.attributes?.position) return;

    const mat = obj.material;
    const isSmallSceneInst = obj.isInstancedMesh && obj.count <= maxSmallInstCount && obj.parent === root;
    if (obj.isInstancedMesh && !isSmallSceneInst) return;

    box.setFromObject(obj);
    if (box.isEmpty()) return;
    box.getCenter(center);
    if (!Number.isFinite(center.x) || !Number.isFinite(center.z)) return;
    const cx = Math.floor(center.x / cellSize);
    const cz = Math.floor(center.z / cellSize);

    if (isPlainOpaqueColorMaterial(T, mat)) {
      // Preserve exact roughness & metalness parity (no coarse quantization, per DD-13)
      const rKey = +(mat.roughness ?? 0.9).toFixed(3);
      const mKey = +(mat.metalness ?? 0.0).toFixed(3);
      const key = `${rKey}|${mKey}|${mat.side}|${cx},${cz}`;
      if (!colorBuckets.has(key)) {
        colorBuckets.set(key, {
          mat: new T.MeshStandardMaterial({
            vertexColors: true,
            roughness: rKey,
            metalness: mKey,
            side: mat.side
          }),
          items: []
        });
      }
      colorBuckets.get(key).items.push(obj);
      toRemove.push(obj);
      removedDraws++;
    } else if (!obj.isInstancedMesh && !mat.transparent && mat.color && !mat.vertexColors) {
      // Exact shared material static meshes (including ApplySurfaceFinish roads/sidewalks with identical shader/uniforms!)
      const hasUv = Boolean(obj.geometry.attributes.uv);
      const key = `${mat.uuid}|${hasUv ? 1 : 0}|${cx},${cz}`;
      if (!exactMatBuckets.has(key)) {
        exactMatBuckets.set(key, { mat, hasUv, items: [] });
      }
      exactMatBuckets.get(key).items.push(obj);
    }
  });

  // Only flush exactMatBuckets that actually save draw calls (items.length >= 2)
  for (const [key, b] of exactMatBuckets.entries()) {
    if (b.items.length < 2) exactMatBuckets.delete(key);
    else {
      for (const o of b.items) {
        toRemove.push(o);
        removedDraws++;
      }
    }
  }

  const batchGroup = new T.Group();
  batchGroup.name = `viewer-optimized-batches-${root.name || 'scene'}`;
  let addedDraws = 0;

  for (const [key, bucket] of colorBuckets.entries()) {
    let pending = [];
    let pendingVerts = 0;
    const flush = () => {
      if (!pending.length) return;
      const merged = mergeBufferList(T, pending, false, true);
      if (merged) {
        const m = new T.Mesh(merged, bucket.mat);
        m.name = `opt-vc-${key}-${addedDraws}`;
        batchGroup.add(m);
        addedDraws++;
      }
      pending = [];
      pendingVerts = 0;
    };

    for (const obj of bucket.items) {
      const hex = obj.material.color.getHex();
      if (obj.isInstancedMesh) {
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, instM);
          tmpM.multiplyMatrices(invRoot, obj.matrixWorld).multiply(instM);
          const g = toNonIndexedTransformed(T, obj.geometry, tmpM, hex, false);
          const vc = g.attributes.position.count;
          if (pendingVerts + vc > MAX_VERTS_PER_BATCH && pending.length > 0) flush();
          pending.push(g);
          pendingVerts += vc;
        }
      } else {
        tmpM.multiplyMatrices(invRoot, obj.matrixWorld);
        const g = toNonIndexedTransformed(T, obj.geometry, tmpM, hex, false);
        const vc = g.attributes.position.count;
        if (pendingVerts + vc > MAX_VERTS_PER_BATCH && pending.length > 0) flush();
        pending.push(g);
        pendingVerts += vc;
      }
    }
    flush();
  }

  for (const [key, bucket] of exactMatBuckets.entries()) {
    let pending = [];
    let pendingVerts = 0;
    const flush = () => {
      if (!pending.length) return;
      const merged = mergeBufferList(T, pending, bucket.hasUv, false);
      if (merged) {
        const m = new T.Mesh(merged, bucket.mat);
        m.name = `opt-mat-${key}-${addedDraws}`;
        batchGroup.add(m);
        addedDraws++;
      }
      pending = [];
      pendingVerts = 0;
    };

    for (const obj of bucket.items) {
      tmpM.multiplyMatrices(invRoot, obj.matrixWorld);
      const g = toNonIndexedTransformed(T, obj.geometry, tmpM, null, bucket.hasUv);
      const vc = g.attributes.position.count;
      if (pendingVerts + vc > MAX_VERTS_PER_BATCH && pending.length > 0) flush();
      pending.push(g);
      pendingVerts += vc;
    }
    flush();
  }

  for (const obj of toRemove) obj.parent?.remove(obj);
  if (batchGroup.children.length > 0) root.add(batchGroup);

  return { removedDraws, addedDraws };
}

/**
 * Pre-uploads all scene textures (including south-district CanvasTextures) via
 * `renderer.initTexture()`, compiles GPU shader programs across north, south, and
 * corridor frustums, and runs 1x1 offscreen render passes to eliminate lazy cold-frame stalls.
 */
export function prewarmViewerShaders(T, renderer, scene) {
  if (!renderer?.compile) return 0;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  // 1. Eagerly upload every Texture across all scene materials (prevents 19-texture south stall)
  const texSeen = new Set();
  const visRestore = [];
  const texSlots = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'alphaMap', 'aoMap', 'envMap'];
  scene.traverse((obj) => {
    if (obj.visible === false && (obj.name === 'details' || obj.name?.startsWith('env-sector-') || obj.name === 'expanded-west-broad-parked-vehicles')) {
      visRestore.push(obj);
      obj.visible = true;
    }
    const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    for (const mat of mats) {
      if (!mat) continue;
      for (const slot of texSlots) {
        const tex = mat[slot];
        if (tex && !texSeen.has(tex)) {
          texSeen.add(tex);
          try {
            renderer.initTexture?.(tex);
          } catch {}
        }
      }
    }
  });

  // 2. Compile & upload buffers across south, north, and street-corridor frustums on the default framebuffer
  // (using a 1x1 scissor so exact sRGB/MSAA output shader variants & VBOs upload without disturbing the viewport)
  const camPoses = [
    [[-440, 120, 40], [80, 5, -25]],
    [[120, 95, -35], [-680, 5, 10]],
    [[-372, 11, -6], [-308, 8, 16]],
    [[122, 15, -10], [76, 9, 24]]
  ];
  const warmCam = new T.PerspectiveCamera(65, 16 / 9, 0.5, 2500);
  const prevTarget = renderer.getRenderTarget?.() ?? null;
  const prevScissorTest = renderer.getScissorTest?.() ?? false;
  try {
    renderer.setRenderTarget?.(null);
    renderer.setScissorTest?.(true);
    renderer.setScissor?.(0, 0, 1, 1);
    for (const [pos, target] of camPoses) {
      warmCam.position.set(pos[0], pos[1], pos[2]);
      warmCam.lookAt(target[0], target[1], target[2]);
      renderer.compile(scene, warmCam);
      renderer.render?.(scene, warmCam);
    }
  } finally {
    renderer.setScissorTest?.(prevScissorTest);
    renderer.setRenderTarget?.(prevTarget);
    for (const obj of visRestore) obj.visible = false;
  }
  return typeof performance !== 'undefined' ? +(performance.now() - t0).toFixed(2) : 0;
}
