import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z} from '../simulation/viewer-parcels.js';

const PACK = new URL('../../assets/models/t044/models/packed.glb', import.meta.url);
const COMPRESSED_PACK = new URL(PACK.href + '.gz');
const MAX_PROP_DISTANCE = 280;

async function loadPack(manager) {
  const loader = new GLTFLoader(manager);
  if (typeof DecompressionStream !== 'function') return loader.loadAsync(PACK.href);
  const response = await fetch(COMPRESSED_PACK);
  if (!response.ok) throw new Error('T04.4 sector pack HTTP ' + response.status);
  const wire = await response.arrayBuffer();
  // Some static servers decode an HTTP Content-Encoding before handing the
  // bytes to fetch. The gzip signature distinguishes that case.
  const magic = new Uint8Array(wire, 0, Math.min(wire.byteLength, 2));
  const packed = magic[0] === 0x1f && magic[1] === 0x8b
    ? await new Response(new Blob([wire]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : wire;
  return loader.parseAsync(packed, new URL('.', PACK).href);
}

function parkingApron({ring, top, id}) {
  const shape = new T.Shape(ring.slice(0, -1).map(([x, z]) => new T.Vector2(x, -z)));
  const geometry = new T.ExtrudeGeometry(shape, {depth: .08, bevelEnabled: false});
  geometry.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({color: 0x777976, roughness: .98}));
  mesh.position.y = top - .08;
  mesh.name = id;
  mesh.receiveShadow = true;
  return mesh;
}

function release(root) {
  if (!root) return;
  root.removeFromParent();
  const resources = new Set();
  root.traverse(object => {
    if (!object.isMesh) return;
    resources.add(object.geometry);
    resources.add(object.material);
    for (const property of Object.values(object.material)) if (property?.isTexture) resources.add(property);
  });
  for (const resource of resources) resource.dispose();
}

export function createT044Architecture(parent, enabled) {
  const offset = new T.Vector3(VIEWER_TO_GAME_X, 0, VIEWER_TO_GAME_Z);
  const frustum = new T.Frustum();
  const projection = new T.Matrix4();
  const cameraPosition = new T.Vector3();
  const sectors = [];
  const objects = [];
  let root, data, error;
  let state = enabled ? 'loading' : 'disabled';
  let loadMs = 0;

  async function load() {
    const start = performance.now();
    const manager = new T.LoadingManager();
    let failed;
    let scene;
    manager.onError = url => { failed ??= url; };
    try {
      ({scene} = await loadPack(manager));
      if (state === 'disposed') {
        release(scene);
        return;
      }
      if (failed) throw new Error('T04.4 asset request failed: ' + failed);
      const spec = scene.userData;
      if (spec.schema !== 1 || spec.coordinateSpace !== 'viewer' ||
          spec.records?.length !== 25 || spec.sectors?.length !== scene.children.length) {
        throw new Error('Invalid T04.4 sector pack');
      }
      for (const [i, {key, count, tiers}] of spec.sectors.entries()) {
        const group = scene.children[i];
        if (group.children.length !== tiers.length) throw new Error('Incomplete T04.4 sector: ' + key);
        const bounds = new T.Box3().setFromObject(group).translate(offset).expandByScalar(.15);
        const levels = tiers.map((tier, index) => {
          const level = group.children[index];
          let draws = 0;
          let triangles = 0;
          level.traverse(mesh => {
            if (!mesh.isMesh) return;
            mesh.receiveShadow = true;
            objects.push(mesh);
            draws++;
            triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
          });
          if (draws !== tier.draws || triangles !== tier.triangles) throw new Error('Invalid T04.4 LOD: ' + key);
          level.visible = false;
          return {group: level, ...tier};
        });
        sectors.push({key, bounds, count, lod: -1, levels});
      }
      const apron = parkingApron(spec.pavement);
      scene.add(apron);
      objects.push(apron);
      scene.name = 'T04.4 five-site architecture';
      scene.position.copy(offset);
      scene.traverse(object => {
        object.updateMatrix();
        object.matrixAutoUpdate = false;
      });
      // Commit only after all geometry and textures are available.
      parent.add(scene);
      root = scene;
      data = spec;
      state = 'ready';
    } catch (failure) {
      release(scene);
      throw failure;
    } finally {
      loadMs = performance.now() - start;
    }
  }

  const ready = enabled ? load().catch(failure => {
    if (state === 'disposed') return;
    state = 'fallback';
    error = String(failure);
    sectors.length = 0;
    objects.length = 0;
  }) : Promise.resolve();

  function update(camera) {
    if (state !== 'ready' || !parent.visible) return;
    camera.updateWorldMatrix(true, false);
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const [, near, far] = data.thresholds;
    for (const sector of sectors) {
      const distance = sector.bounds.distanceToPoint(cameraPosition);
      let lod = -1;
      if (distance < MAX_PROP_DISTANCE && frustum.intersectsBox(sector.bounds)) {
        lod = distance >= far * (sector.lod === 2 ? .95 : 1) ? 2
          : distance >= near * (sector.lod === 1 ? .95 : 1) ? 1 : 0;
      }
      if (lod === sector.lod) continue;
      if (sector.lod >= 0) sector.levels[sector.lod].group.visible = false;
      if (lod >= 0) sector.levels[lod].group.visible = true;
      sector.lod = lod;
    }
  }

  return {
    ready,
    update,
    // This is the input to DD-13's shared warmup, including hidden LODs.
    warmupObjects: () => objects.slice(),
    snapshot: () => ({
      state, error: error ?? null, loadMs, offset: offset.toArray(),
      records: data?.records ?? [], assets: data?.sourceAssets ?? {},
      sectors: sectors.map(({key, lod, count, levels}) => ({
        key, lod, count, tiers: levels.map(({input, draws, triangles}) => ({input, draws, triangles})),
      })),
    }),
    dispose() {
      release(root);
      root = data = null;
      objects.length = sectors.length = 0;
      state = 'disposed';
    },
  };
}
