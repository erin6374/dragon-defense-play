import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z } from '../simulation/viewer-parcels.js';

const MANIFEST = new URL('../../assets/models/t044/placements.json', import.meta.url);
const MAX_PROP_DISTANCE = 280;
const GAME_STREET_GRADE = -.34;
const PMA_GROUND = -.53;

function supportY(record, pavement) {
  // The horizontal coordinate conversion below has no Y component. Fit to
  // the rendered game surface separately, retaining the rear apron step.
  if (record.site === 'pma') {
    return record.surface === pavement.id ? PMA_GROUND + pavement.y - .1 : PMA_GROUND;
  }
  return record.position[1] + GAME_STREET_GRADE;
}

function parkingApron(pavement) {
  const shape = new T.Shape(pavement.ring.slice(0, -1).map(([x, z]) => new T.Vector2(x, -z)));
  const geometry = new T.ExtrudeGeometry(shape, { depth: .08, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color: 0x777976, roughness: .98 }));
  mesh.position.y = PMA_GROUND + pavement.y - .18;
  mesh.name = pavement.id;
  mesh.receiveShadow = true;
  return mesh;
}

// GLTFLoader resolves each GLB independently. Share identical texture state
// and materials across the pinned files before building the spatial batches.
function shareMaterials(parser, material, materials, textures) {
  for (const [slot, texture] of Object.entries(material)) {
    if (!texture?.isTexture) continue;
    const association = parser.associations.get(texture);
    const image = parser.json.textures[association?.textures]?.source;
    const uri = parser.json.images[image]?.uri;
    if (!uri) continue;
    texture.updateMatrix();
    const key = JSON.stringify([uri, texture.colorSpace, texture.channel, texture.wrapS, texture.wrapT,
      texture.magFilter, texture.minFilter, texture.anisotropy, texture.flipY, texture.matrix.elements]);
    if (textures.has(key)) material[slot] = textures.get(key);
    else textures.set(key, texture);
  }
  const { uuid, metadata, images, textures: serializedTextures, ...state } = material.toJSON();
  const key = JSON.stringify(state);
  if (!materials.has(key)) materials.set(key, material);
  return materials.get(key);
}

function buildSector(group, records, library, tier) {
  const matrix = new T.Matrix4();
  const transform = new T.Object3D();
  const batches = new Map();
  let input = 0;
  let triangles = 0;
  for (const record of records) {
    transform.position.fromArray(record.localPosition);
    transform.rotation.y = T.MathUtils.degToRad(record.yawDegrees);
    transform.updateMatrix();
    const model = library.get(record.asset)[tier];
    triangles += model.triangles;
    for (const part of model.parts) {
      input++;
      matrix.multiplyMatrices(transform.matrix, part.matrix);
      const geometry = part.geometry.clone().applyMatrix4(matrix);
      if (part.material.transparent) {
        group.add(new T.Mesh(geometry, part.material));
        continue;
      }
      const attributes = Object.entries(geometry.attributes).sort(([a], [b]) => a.localeCompare(b));
      const layout = attributes.map(([name, attr]) =>
        [name, attr.itemSize, attr.normalized, attr.array.constructor.name]);
      const key = JSON.stringify([part.material.id, !!geometry.index, layout]);
      if (!batches.has(key)) batches.set(key, { material: part.material, parts: [] });
      batches.get(key).parts.push(geometry);
    }
  }
  for (const { material, parts } of batches.values()) {
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    if (parts.length > 1) for (const part of parts) part.dispose();
    if (!geometry) throw new Error('Incompatible T04.4 mesh layout');
    group.add(new T.Mesh(geometry, material));
  }
  for (const mesh of group.children) {
    mesh.geometry.computeBoundingBox();
    mesh.receiveShadow = true;
  }
  return { input, draws: group.children.length, triangles };
}

function release(resources) {
  for (const item of resources) item.dispose();
  resources.clear();
}

export function createT044Architecture(parent, enabled) {
  const root = new T.Group();
  root.name = 'T04.4 five-site architecture';
  root.position.set(VIEWER_TO_GAME_X, 0, VIEWER_TO_GAME_Z);
  // Attach only after the complete candidate has loaded. Existing site
  // surfaces and unrelated street vehicles always remain available.
  const sectors = [];
  const assets = {};
  const records = [];
  const placements = new Map();
  const frustum = new T.Frustum();
  const projection = new T.Matrix4();
  const cameraPosition = new T.Vector3();
  const manager = new T.LoadingManager();
  const failed = new Set();
  const sourceResources = new Set();
  const materials = new Map();
  const textures = new Map();
  let state = enabled ? 'loading' : 'disabled';
  let error = null;
  let thresholds = [];
  let disposed = false;
  manager.onError = url => failed.add(url);

  async function load() {
    const loader = new GLTFLoader(manager);
    const response = await fetch(MANIFEST);
    if (!response.ok) throw new Error('T04.4 placement manifest unavailable');
    const manifest = await response.json();
    if (manifest.coordinateSpace !== 'viewer') throw new Error('Unexpected T04.4 coordinate frame');
    thresholds = Object.values(manifest.models)[0].map(level => level.distance);
    const library = new Map();
    // Browser connection limits handle request scheduling. Wait for every
    // request to settle so a failed transaction can release all partial loads.
    const results = await Promise.allSettled(Object.entries(manifest.models).flatMap(([id, levels]) =>
      levels.map(async (level, tier) => {
        const { scene, parser } = await loader.loadAsync(new URL(level.file, MANIFEST).href);
        scene.updateMatrixWorld(true);
        const parts = [];
        let triangles = 0;
        scene.traverseVisible(mesh => {
          if (!mesh.isMesh) return;
          const { geometry, material } = mesh;
          sourceResources.add(geometry);
          sourceResources.add(material);
          for (const texture of Object.values(material)) if (texture?.isTexture) sourceResources.add(texture);
          const shared = shareMaterials(parser, material, materials, textures);
          parts.push({ geometry, material: shared, matrix: mesh.matrixWorld.clone() });
          triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3;
        });
        if (triangles !== level.triangles) throw new Error('T04.4 triangle inventory mismatch for ' + level.file);
        const box = new T.Box3().setFromObject(scene, true);
        const levelsForAsset = library.get(id) ?? [];
        levelsForAsset[tier] = { parts, triangles };
        library.set(id, levelsForAsset);
        (assets[id] ??= [])[tier] = { file: level.file, triangles, min: box.min.toArray(), max: box.max.toArray() };
      })));
    const failure = results.find(result => result.status === 'rejected');
    if (failure || failed.size) throw failure?.reason ?? new Error('T04.4 asset request failed: ' + [...failed][0]);
    if (disposed) return;
    for (const record of manifest.records) {
      const [x, , z] = record.position;
      const localPosition = [x, supportY(record, manifest.pavement), z];
      const placement = { ...record, localPosition };
      records.push(placement);
      const key = record.site + ':' + Math.floor(x / 40) + ':' + Math.floor(z / 40);
      if (!placements.has(key)) placements.set(key, []);
      placements.get(key).push(placement);
    }
    root.add(parkingApron(manifest.pavement));
    for (const [key, items] of placements) {
      const sector = new T.Group();
      sector.name = key;
      root.add(sector);
      const tiers = thresholds.map((_, tier) => {
        const group = new T.Group();
        group.name = key + ':LOD' + tier;
        group.visible = false;
        sector.add(group);
        return { group, ...buildSector(group, items, library, tier) };
      });
      const bounds = new T.Box3().setFromObject(sector).translate(root.position).expandByScalar(.15);
      sectors.push({ key, bounds, tiers, lod: -1, count: items.length });
    }
    root.traverse(mesh => {
      if (!mesh.isMesh) return;
      sourceResources.delete(mesh.material);
      for (const value of Object.values(mesh.material)) if (value?.isTexture) sourceResources.delete(value);
    });
    parent.add(root);
    state = 'ready';
  }

  const ready = enabled ? load().catch(reason => {
    if (disposed) return;
    error = String(reason);
    state = 'fallback';
    disposeBatches();
  }).finally(() => release(sourceResources)) : Promise.resolve();

  function update(camera) {
    if (state !== 'ready') return;
    camera.updateWorldMatrix(true, false);
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const sector of sectors) {
      const distance = sector.bounds.distanceToPoint(cameraPosition);
      let lod = -1;
      if (distance < MAX_PROP_DISTANCE && frustum.intersectsBox(sector.bounds)) {
        lod = thresholds.findLastIndex((threshold, tier) =>
          distance >= threshold * (sector.lod === tier ? .95 : 1));
      }
      if (lod === sector.lod) continue;
      if (sector.lod >= 0) sector.tiers[sector.lod].group.visible = false;
      if (lod >= 0) sector.tiers[lod].group.visible = true;
      sector.lod = lod;
    }
  }

  function disposeBatches() {
    root.removeFromParent();
    root.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      sourceResources.add(mesh.material);
      for (const value of Object.values(mesh.material)) if (value?.isTexture) sourceResources.add(value);
    });
    root.clear();
    sectors.length = 0;
    if (state === 'disposed') release(sourceResources);
  }

  return {
    ready,
    update,
    // PERF01 can warm these exact variants through its shared renderer path.
    warmupObjects() {
      const objects = [];
      root.traverse(object => { if (object.isMesh) objects.push(object); });
      return objects;
    },
    snapshot: () => ({
      state, error, offset: root.position.toArray(), records, assets,
      sectors: sectors.map(({ key, lod, count, tiers }) => ({
        key, lod, count, tiers: tiers.map(({ input, draws, triangles }) => ({ input, draws, triangles })),
      })),
    }),
    dispose() {
      disposed = true;
      state = 'disposed';
      disposeBatches();
    },
  };
}
