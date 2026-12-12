import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const movingPlants = new Set(['main crown','crown cluster','low rooted weed','low planting']);

function isStaticMesh(T, mesh, allowCraterMaterial) {
  const {geometry,material} = mesh;
  return mesh.isMesh && !mesh.isInstancedMesh && !mesh.isSkinnedMesh && mesh.children.length === 0 &&
    !mesh.morphTargetInfluences?.length && !movingPlants.has(mesh.name) && mesh.frustumCulled &&
    material && !Array.isArray(material) && material.visible && !material.transparent &&
    material.opacity === 1 && material.depthWrite && material.depthTest && !material.transmission &&
    !mesh.customDepthMaterial && !mesh.customDistanceMaterial && !material.displacementMap &&
    (material.onBeforeCompile === T.Material.prototype.onBeforeCompile ||
      (allowCraterMaterial && ['viewer-road-crater','viewer-road-crater-wet'].includes(material.customProgramCacheKey()))) &&
    mesh.onBeforeRender === T.Object3D.prototype.onBeforeRender &&
    mesh.onAfterRender === T.Object3D.prototype.onAfterRender &&
    mesh.onBeforeShadow === T.Object3D.prototype.onBeforeShadow &&
    mesh.onAfterShadow === T.Object3D.prototype.onAfterShadow &&
    geometry?.attributes.position && geometry.drawRange.start === 0 && geometry.drawRange.count === Infinity &&
    !Object.keys(geometry.morphAttributes).length &&
    Object.values(geometry.attributes).every(a=>!a.isInterleavedBufferAttribute);
}

function attributeKey(geometry) {
  return [Number(Boolean(geometry.index)), ...Object.entries(geometry.attributes)
    .sort(([a],[b])=>a.localeCompare(b))
    .map(([key,a])=>[key,a.itemSize,a.normalized,a.array.constructor.name,a.gpuType].join(':'))].join('|');
}

// Only call with an explicitly owned, static render subtree. Each root keeps
// independent toggles and the originals remain attached for inspection.
export function batchStaticCells(T, root, {
  cellSize = 48, minMeshes = 3, maxMeshes = 128, maxVertices = 65000, allowCraterMaterial = false
} = {}) {
  root.updateWorldMatrix(true,true);
  const invRoot = new T.Matrix4().copy(root.matrixWorld).invert();
  const center = new T.Vector3(), bounds = new T.Box3();
  const buckets = new Map(), replacements = [];
  let originals = 0, instanceBatches = 0, mergedBatches = 0;
  root.traverseVisible(mesh=>{
    if (!isStaticMesh(T,mesh,allowCraterMaterial)) return;
    const matrix = new T.Matrix4().multiplyMatrices(invRoot,mesh.matrixWorld);
    if (!(matrix.determinant() > 0) || !matrix.elements.every(Number.isFinite)) return;
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    bounds.copy(geometry.boundingBox).applyMatrix4(matrix);
    if (bounds.isEmpty() || bounds.max.x-bounds.min.x > cellSize || bounds.max.z-bounds.min.z > cellSize) return;
    bounds.getCenter(center);
    const cell = [Math.floor(center.x/cellSize),Math.floor(center.z/cellSize)].join(',');
    const key = [cell,mesh.material.id,mesh.layers.mask,mesh.renderOrder,mesh.castShadow,mesh.receiveShadow,attributeKey(geometry)].join('/');
    if (!buckets.has(key)) buckets.set(key,[]);
    buckets.get(key).push({mesh,matrix});
  });

  function mount(batch, items, ownsGeometry) {
    const first = items[0].mesh;
    batch.name = 'perf01-static-cell';
    batch.layers.mask = first.layers.mask;
    batch.renderOrder = first.renderOrder;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.matrixAutoUpdate = false;
    root.add(batch);
    for (const {mesh} of items) mesh.visible = false;
    originals += items.length;
    replacements.push({batch,items,ownsGeometry});
  }

  function merge(items) {
    if (items.length < minMeshes) return;
    const copies = items.map(({mesh,matrix})=>mesh.geometry.clone().applyMatrix4(matrix));
    let geometry;
    try { geometry = mergeGeometries(copies,false); }
    finally { for (const copy of copies) copy.dispose(); }
    if (!geometry) return;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    mount(new T.Mesh(geometry,items[0].mesh.material),items,true);
    mergedBatches++;
  }

  for (const items of buckets.values()) {
    if (items.length < minMeshes) continue;
    const shared = new Map();
    for (const item of items) {
      const geometry = item.mesh.geometry;
      if (!shared.has(geometry)) shared.set(geometry,[]);
      shared.get(geometry).push(item);
    }
    let chunk = [], vertices = 0;
    for (const [geometry,sameGeometry] of shared) {
      let offset = 0;
      while (sameGeometry.length-offset >= minMeshes) {
        const run = sameGeometry.slice(offset,offset+maxMeshes);
        const instanced = new T.InstancedMesh(geometry,run[0].mesh.material,run.length);
        run.forEach(({matrix},index)=>instanced.setMatrixAt(index,matrix));
        instanced.computeBoundingBox();
        instanced.computeBoundingSphere();
        mount(instanced,run,false);
        instanceBatches++;
        offset += run.length;
      }
      const count = geometry.attributes.position.count;
      if (count > maxVertices) continue;
      for (const item of sameGeometry.slice(offset)) {
        if (vertices+count > maxVertices || chunk.length === maxMeshes) {
          merge(chunk); chunk = []; vertices = 0;
        }
        chunk.push(item); vertices += count;
      }
    }
    merge(chunk);
  }

  return {
    batches:replacements.map(r=>r.batch),
    stats:{originals,instanceBatches,mergedBatches,savedDraws:originals-replacements.length},
    dispose() {
      for (const {batch,items,ownsGeometry} of replacements) {
        batch.removeFromParent();
        if (ownsGeometry) batch.geometry.dispose();
        else batch.dispose();
        for (const {mesh} of items) mesh.visible = true;
      }
      replacements.length = 0;
    }
  };
}

