// Prebuild the five-site draw batches from the hash-checked GLB derivatives.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {gzipSync} from 'node:zlib';
import * as T from '../vendor/three/build/three.module.js';

// Resolve the same vendored Three.js URL as the browser import map.
registerHooks({resolve(specifier, context, nextResolve) {
  const vendored = new URL('../vendor/three/build/three.module.js', import.meta.url);
  return nextResolve(specifier === 'three' ? vendored.href : specifier, context);
}});
const {GLTFLoader} = await import('../vendor/three/examples/jsm/loaders/GLTFLoader.js');
const {mergeGeometries} = await import('../vendor/three/examples/jsm/utils/BufferGeometryUtils.js');

const assets = new URL('../assets/models/t044/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('placements.json', assets)));
const output = new URL('models/packed.glb', assets);
const compressedOutput = new URL('models/packed.glb.gz', assets);
const loader = new GLTFLoader().register(() => ({
  name: 'T044TextureMetadata',
  // Geometry parsing needs no pixel decode. Texture descriptors and the
  // original PNGs go straight into the packed glTF's shared resource table.
  loadTexture: () => Promise.resolve(new T.Texture()),
}));
const doc = {
  asset: {version: '2.0', generator: 'Dragon Defense T04.4 sector packer'},
  extensionsUsed: ['KHR_texture_transform'],
  scene: 0, scenes: [], nodes: [], meshes: [], materials: [], textures: [],
  samplers: [], images: [], accessors: [], bufferViews: [], buffers: [],
};
const parts = [];
let byteLength = 0;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const position = new T.Object3D();

function intern(list, value) {
  const encoded = JSON.stringify(value);
  const index = list.findIndex(entry => JSON.stringify(entry) === encoded);
  if (index !== -1) return index;
  return list.push(value) - 1;
}

function materialIndex(source, index) {
  const material = structuredClone(source.materials[index]);
  const pbr = material.pbrMetallicRoughness;
  for (const info of [pbr.baseColorTexture, pbr.metallicRoughnessTexture, material.normalTexture,
    material.occlusionTexture, material.emissiveTexture].filter(Boolean)) {
    const texture = source.textures[info.index];
    const image = intern(doc.images, source.images[texture.source]);
    const sampler = texture.sampler === undefined ? undefined : intern(doc.samplers, source.samplers[texture.sampler]);
    info.index = intern(doc.textures, {source: image, sampler});
  }
  return intern(doc.materials, material);
}

function appendAccessor(array, itemSize, componentType, target) {
  const data = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const padding = Buffer.alloc((4 - data.length % 4) % 4);
  const bufferView = doc.bufferViews.push({buffer: 0, byteOffset: byteLength, byteLength: data.length, target}) - 1;
  parts.push(data, padding);
  byteLength += data.length + padding.length;
  return doc.accessors.push({bufferView, componentType, count: array.length / itemSize,
    type: ['SCALAR', 'VEC2', 'VEC3'][itemSize - 1]}) - 1;
}

function primitive(geometry, material) {
  const attributes = {};
  for (const [name, semantic] of [['position', 'POSITION'], ['normal', 'NORMAL'], ['uv', 'TEXCOORD_0'],
    ['color', 'COLOR_0']]) {
    const attr = geometry.getAttribute(name);
    if (!attr) continue;
    assert.ok(attr.array instanceof Float32Array && !attr.normalized);
    attributes[semantic] = appendAccessor(attr.array, attr.itemSize, 5126, 34962);
  }
  geometry.computeBoundingBox();
  Object.assign(doc.accessors[attributes.POSITION], {
    min: geometry.boundingBox.min.toArray(), max: geometry.boundingBox.max.toArray(),
  });
  const result = {attributes, material};
  if (geometry.index) {
    const array = geometry.index.array;
    const component = array instanceof Uint32Array ? 5125 : array instanceof Uint16Array ? 5123 : 5121;
    result.indices = appendAccessor(array, 1, component, 34963);
  }
  return result;
}

// Far-tier solid colors share a matte PBR material. Shape, transparency,
// emissive lenses and textured surfaces keep their source appearance.
function farMaterial(geometry, index) {
  const {pbrMetallicRoughness: pbr, alphaMode, normalTexture, occlusionTexture,
    emissiveTexture, emissiveFactor, doubleSided} = doc.materials[index];
  if (alphaMode || pbr.baseColorTexture || pbr.metallicRoughnessTexture || normalTexture ||
      occlusionTexture || emissiveTexture || emissiveFactor) return index;
  const [r, g, b, a] = pbr.baseColorFactor ?? [1, 1, 1, 1];
  if (a !== 1) return index;
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  return intern(doc.materials, {name: 'T04.4 distant solid', doubleSided,
    pbrMetallicRoughness: {metallicFactor: 0, roughnessFactor: .82}});
}

const library = new Map();
const sourceAssets = {};
for (const [id, levels] of Object.entries(manifest.models)) {
  const entries = [];
  const stats = [];
  for (const level of levels) {
    const bytes = await readFile(new URL(level.file, assets));
    assert.equal(sha(bytes), level.sha256, level.file);
    const {scene, parser} = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const meshes = [];
    let triangles = 0;
    scene.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const association = parser.associations.get(mesh.material);
      const material = materialIndex(parser.json, association.materials);
      meshes.push({geometry: mesh.geometry, matrix: mesh.matrixWorld.clone(), material});
      triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
    });
    const bounds = new T.Box3().setFromObject(scene, true);
    assert.equal(triangles, level.triangles, level.file);
    for (const key of ['min', 'max']) bounds[key].toArray().forEach((v, i) =>
      assert.ok(Math.abs(v - level.sourceBounds[key][i]) < .001, level.file + ' bounds'));
    stats.push({file: level.file, triangles, min: bounds.min.toArray(), max: bounds.max.toArray()});
    entries.push(meshes);
  }
  library.set(id, entries);
  sourceAssets[id] = stats;
}

const placements = new Map();
const pavement = manifest.pavement;
const pmaGrade = -.53;
const records = manifest.records.map(record => {
  const [x, y, z] = record.position;
  const height = record.site === 'pma'
    ? pmaGrade + (record.surface === pavement.id ? pavement.y - .1 : 0)
    : y - .34;
  const placement = {...record, localPosition: [x, height, z]};
  const cell = record.site + ':' + Math.floor(x / 40) + ':' + Math.floor(z / 40);
  if (!placements.has(cell)) placements.set(cell, []);
  placements.get(cell).push(placement);
  return placement;
});

const thresholds = Object.values(manifest.models)[0].map(level => level.distance);
const sectors = [];
const sectorNodes = [];
for (const [key, sector] of placements) {
  const children = [];
  const tiers = [];
  for (const tier of thresholds.keys()) {
    const batches = new Map();
    const primitives = [];
    let input = 0;
    let triangles = 0;
    for (const {localPosition, yawDegrees, asset} of sector) {
      position.position.fromArray(localPosition);
      position.rotation.y = T.MathUtils.degToRad(yawDegrees);
      position.updateMatrix();
      for (const mesh of library.get(asset)[tier]) {
        const transform = new T.Matrix4().multiplyMatrices(position.matrix, mesh.matrix);
        const geometry = mesh.geometry.clone().applyMatrix4(transform);
        input++;
        triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3;
        const material = tier === 2 ? farMaterial(geometry, mesh.material) : mesh.material;
        if (doc.materials[material].alphaMode === 'BLEND') {
          primitives.push(primitive(geometry, material));
          continue;
        }
        const layout = JSON.stringify([material, !!geometry.index, Object.keys(geometry.attributes).sort()]);
        if (!batches.has(layout)) batches.set(layout, {material, geometry: []});
        batches.get(layout).geometry.push(geometry);
      }
    }
    for (const batch of batches.values()) {
      const geometry = batch.geometry.length === 1 ? batch.geometry[0] : mergeGeometries(batch.geometry);
      assert.ok(geometry, key + ' compatible batch layout');
      primitives.push(primitive(geometry, batch.material));
    }
    const mesh = doc.meshes.push({primitives}) - 1;
    children.push(doc.nodes.push({name: key + ':LOD' + tier, mesh}) - 1);
    tiers.push({input, draws: primitives.length, triangles});
  }
  sectorNodes.push(doc.nodes.push({name: key, children}) - 1);
  sectors.push({key, count: sector.length, tiers});
}

doc.scenes.push({nodes: sectorNodes, extras: {
  schema: 1, coordinateSpace: manifest.coordinateSpace, thresholds, records, sourceAssets, sectors,
  pavement: {...pavement, top: pmaGrade + pavement.y - .1},
}});
doc.buffers.push({byteLength});

const metadata = Buffer.from(JSON.stringify(doc));
const jsonPadding = Buffer.alloc((4 - metadata.length % 4) % 4, 0x20);
const jsonLength = metadata.length + jsonPadding.length;
const header = Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + jsonLength + byteLength, 8);
header.writeUInt32LE(jsonLength, 12);
header.write('JSON', 16);
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(byteLength);
binHeader.write('BIN\0', 4);
const packed = Buffer.concat([header, metadata, jsonPadding, binHeader, ...parts]);
const compressed = gzipSync(packed, {level: 9});
if (process.argv.includes('--verify')) {
  assert.ok(packed.equals(await readFile(output)), 'Packed T04.4 GLB differs');
  assert.ok(compressed.equals(await readFile(compressedOutput)), 'Compressed T04.4 GLB differs');
} else {
  await writeFile(output, packed);
  await writeFile(compressedOutput, compressed);
}
console.log(JSON.stringify({bytes: packed.length, sha256: sha(packed),
  gzipBytes: compressed.length, gzipSha256: sha(compressed), sectors: sectors.length,
  draws: thresholds.map((_, tier) => sectors.reduce((sum, sector) => sum + sector.tiers[tier].draws, 0))}));
