import * as T from 'three';
import {
  EXPANDED_SOURCE, EXPANDED_OFFSET, EXPANDED_GRADE, EXPANDED_FOUNDATION,
  binAliases, closedRing, rectangle, footprintBox, createTerrainSupport, createFootprintIndex,
  protectedParcels, reconcileRouteConflictPolygons
} from '../simulation/expanded-architecture-intake.js';
import { buildColoredExtrusion, mergeColoredGeometries } from './expanded-architecture-shell.js';
import { createShowcaseAtmosphere } from './showcase-atmosphere.js';
import { matchFacade, partGeometry, cutFacadeWall, partFootprint, partBox, PUBLIC_REALM, realmGeometry, canPlaceRealm, A01_SOURCE } from './c02-authored-intake.js';
import { A02_SOURCE, matchA02, matchingSign, signGeometry, a02Role, selectRealmPatches, recordRanges } from './c02-a02-intake.js';
import { A03_SOURCE, matchA03Profile, selectA03Parts, overlapsBox } from './c02-a03-intake.js';
import {
  sectorFor, buildNeighborGrid, ringSignedArea, pointInRing, createTransformPusher,
  makeInstancedBatch, createSectorTemplateBucket, populateBuildingTemplates,
  buildNeighborhoodLandmarksV2, isLandmarkCandidateV2, buildExpandedEnvironmentLayers
} from './expanded-neighborhood-layers.js';
import { roads as districtRoads } from '../../broad-street/district.js';
import { streetPlan } from '../../broad-street/broad-street-surface-review35.mjs';
import { GROUND_ZONES } from '../../broad-street/block-ground-review37.mjs';
import { createMirroredNeighborhood } from './mirrored-neighborhood.js';
import { addFrontageDetails, oppositeBroadStreetParcels } from './opposite-frontage-destruction.js';

const DATASET_PACK = new URL('../../broad-street/expanded-neighborhood-data.json', import.meta.url);
const T044_PACK = new URL('../../assets/models/t044/placements.json', import.meta.url);
const yieldToFrame = () => new Promise(resolve => setTimeout(resolve, 0));

const PRESET_LOD = Object.freeze({
  mobile: Object.freeze({ maxDist: 1750, detailDist: 180, litDist: 750 }),
  balanced: Object.freeze({ maxDist: 1850, detailDist: 360, litDist: 1050 }),
  cinematic: Object.freeze({ maxDist: 2050, detailDist: 480, litDist: 1200 })
});

function buildProtectedRoutes(t044) {
  const routes = [];
  if (t044?.records) {
    for (const r of t044.records) {
      const model = t044.models?.[r.asset]?.[0];
      if (!model) continue;
      const { min, max } = model.sourceBounds;
      const angle = (r.yawDegrees || 0) * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle), [x, , z] = r.position;
      const coords = [[min[0], min[2]], [max[0], min[2]], [max[0], max[2]], [min[0], max[2]]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
      routes.push({ id: r.id, kind: 't044-prop', polys: [[closedRing(coords)]] });
    }
    if (t044.pavement?.ring) {
      routes.push({ id: t044.pavement.id, kind: 't044-apron', polys: [[closedRing(t044.pavement.ring)]] });
    }
  }
  for (const [i, [name, [[x, z], [X, Z]]]] of districtRoads.entries()) {
    const dx = X - x, dz = Z - z, d = Math.hypot(dx, dz);
    if (!d) continue;
    const width = name === 'WATTS' ? 3 : 4.5, a = -dz / d * width, b = dx / d * width;
    routes.push({ id: 'district-road:' + i, kind: 'protected-route', polys: [[closedRing([[x + a, z + b], [X + a, Z + b], [X - a, Z - b], [x - a, z - b]])]] });
  }
  const mainStreetKinds = new Set(['asphalt', 'sidewalk-west', 'sidewalk-east', 'corner-ramp', 'driveway-apron', 'driveway-crossing', 'driveway-ramp', 'junction-approach']);
  for (const [i, s] of streetPlan().entries()) {
    if (mainStreetKinds.has(s.kind)) routes.push({ id: 'review35:' + i, kind: 'protected-route', polys: rectangle(s.x0, s.z0, s.x1, s.z1) });
  }
  for (const [id, , x, z, X, Z] of GROUND_ZONES) {
    routes.push({ id: 'review37:' + id, kind: 'review37-lot', polys: rectangle(x, z, X, Z) });
  }
  return routes;
}

function classifyGeography(buildings, parcels, protectedRoutes) {
  const { viewers, schoolRow, school, park13 } = parcels;
  const protectedList = protectedParcels(viewers, schoolRow, school, park13);
  const owners = new Map();
  const reserve = createFootprintIndex();
  const routeIndex = createFootprintIndex();
  const routePolysById = new Map();

  for (const item of protectedList) {
    if (item.polys?.length) {
      reserve.add(item);
      if (item.kind === 'protected-route') routePolysById.set(item.id, item.polys);
    }
    for (const alias of item.aliases ?? []) {
      if (!owners.has(alias)) owners.set(alias, []);
      owners.get(alias).push(item.id);
    }
  }
  for (const r of protectedRoutes) {
    reserve.add(r);
    routeIndex.add(r);
    if (r.kind === 'protected-route' && r.polys?.length) routePolysById.set(r.id, r.polys);
  }
  for (const s of park13?.surfaces ?? []) {
    for (const [i, r] of s.items.entries()) {
      const entry = { id: `park13-${s.kind}:${r.id ?? i}`, kind: s.kind === 'road' ? 'park13-road' : 'protected-route', polys: r.polys };
      routeIndex.add(entry);
    }
  }

  const shells = new Map();
  const excluded = [];
  const admitted = [];
  const reconciled = [];
  const [, , oz] = EXPANDED_OFFSET;

  for (const b of buildings) {
    const { id, cx, cz, h, p } = b;
    const polys = [[closedRing(p)]];
    const [x, z, X, Z] = footprintBox(polys);
    if (![cx, cz, h].every(Number.isFinite) || h <= 0 || cx < x - 0.01 || cx > X + 0.01 || cz < z - 0.01 || cz > Z + 0.01) {
      throw Error('Invalid expanded building placement: ' + id);
    }
    const aliases = binAliases(b);
    const matchedOwners = [...new Set(aliases.flatMap(a => owners.get(a) ?? []))].sort();
    const conflicts = reserve.conflicts(polys);
    let candidate = b;
    if (matchedOwners.length || conflicts.length) {
      const rec = matchedOwners.length ? null : reconcileRouteConflictPolygons(b, conflicts, routePolysById, reserve);
      if (!rec) {
        excluded.push({ id, matchedOwners, conflicts });
        continue;
      }
      candidate = rec.building;
      reconciled.push({ id, originalArea: rec.originalArea, reconciledArea: rec.reconciledArea, reconciledAgainst: rec.reconciledAgainst });
    }
    admitted.push(candidate);
    const nearWest = candidate.p.some(([, pz]) => pz + oz > 34 && pz + oz < 115);
    const key = sectorFor(cx, cz, nearWest);
    if (!shells.has(key)) {
      const [colPart, rowWithFlag] = key.split('__');
      const [rowPart] = rowWithFlag.split(':');
      const sx = Number(colPart.slice(1, 2)), sz = Number(rowPart.slice(1, 2));
      shells.set(key, createSectorTemplateBucket(key, sx, sx, sz, sz, nearWest));
    }
    shells.get(key).buildings.push(candidate);
  }
  return { shells, excluded, admitted, reconciled, reserve, routeIndex };
}

export async function loadExpandedArchitectureSource(fetcher=fetch) {
  const [datasetResponse, placementResponse] = await Promise.all([fetcher(DATASET_PACK), fetcher(T044_PACK)]);
  if (!datasetResponse.ok) throw Error('Expanded dataset HTTP ' + datasetResponse.status);
  if (!placementResponse.ok) throw Error('T04.4 placements HTTP ' + placementResponse.status);
  const [dataset, t044] = await Promise.all([datasetResponse.json(), placementResponse.json()]);
  if (!Array.isArray(dataset.buildings) || dataset.buildings.length !== 8681 ||
      !Array.isArray(dataset.roads) || !Array.isArray(dataset.openSpaces)) throw Error('Expanded showcase dataset contract mismatch');
  return {dataset, t044};
}

export function planPlayableFrontage(source, parcels, { minX, maxX }) {
  const selected = classifyGeography(source.dataset.buildings, parcels, buildProtectedRoutes(source.t044));
  const eligible = oppositeBroadStreetParcels(selected.admitted, {
    minX, maxX, existingOwners:[...parcels.viewers, parcels.school, ...(parcels.park13?.records ?? [])]
  });
  const held = [];
  const occupied = createFootprintIndex();
  const owners = eligible.filter(owner => {
    const conflicts = occupied.conflicts(owner.polys);
    if (conflicts.length) {
      held.push({id:owner.id,reason:'frontage-overlap',conflicts});
      return false;
    }
    occupied.add({id:owner.id,kind:'frontage',polys:owner.polys});
    return true;
  });
  return { selected, owners, held };
}

export function createExpandedArchitecture(parent, {
  enabled, legacyReservations, activeParcels, groundMeshes, clearanceMeshes = () => [],
  awaitPrewarm = false, showcaseAtmos = false, authoredDetails = false, authoredA02 = false,
  adaptiveCamera = false, authoredA03 = false, authoredR02 = false, craterPatchFn = null, onActivatePlaceholders = null,
  source = null, frontagePlan = null, onFrontageReady = null, onFrontageRelease = null
}) {
  const root = new T.Group();
  root.name = 'DD-10 expanded architecture';
  root.position.fromArray(EXPANDED_OFFSET);
  const mirrored = createMirroredNeighborhood(T);
  root.updateMatrix();
  root.matrixAutoUpdate = false;

  const frustum = new T.Frustum(), projection = new T.Matrix4(), eye = new T.Vector3();
  const shellBatches = [], detailBatches = [], litBatches = [], outlineBatches = [], westRoofs = [], objects = [], ids = [], materials = [];
  const atmosphere = enabled && showcaseAtmos ? createShowcaseAtmosphere(T) : null;
  const authored = new Map(), authoredBatches = [], nightMaterials = [], realmIds = [], held = [], partCounts = { facade: 0, realm: 0, projectingHeld: 0 };
  const a02 = { enabled: authoredDetails && authoredA02, source: A02_SOURCE, detailIds: [], signIds: [], realmPatches: [], held: [], parts: 0, signTriangles: 0, realmParts: 0, area: 0 };
  const a03 = { enabled: authoredDetails && authoredA02 && authoredA03, source: A03_SOURCE, newIds: [], enhancedIds: [], held: [], parts: 0, batches: 0 };

  let state = enabled ? 'loading' : 'disabled', error = null, excluded = [], reconciled = [], counts = null, triangles = 0, loadMs = 0;
  let envLayers = null, landmarksMain = null, landmarksCorridor = null;
  let r02 = null, r02Error = null;
  let rowhousesTemplatedCount = 0, landmarksCount = 0;
  const frontageModels = new Map(), frontageDetails = [], frontageGeometries = new Set();
  const frontageIds = new Set(frontagePlan?.owners.map(owner=>owner.id));

  function release() {
    root.removeFromParent();
    r02?.dispose();
    onActivatePlaceholders?.(false);
    atmosphere?.dispose();
    envLayers?.disposeGeos();
    landmarksMain?.dispose();
    landmarksCorridor?.dispose();
    onFrontageRelease?.();
    for (const detail of frontageDetails) detail.dispose();
    for (const geometry of frontageGeometries) geometry.dispose();
    frontageModels.clear();frontageDetails.length=0;frontageGeometries.clear();
    for (const obj of objects) obj.geometry?.dispose?.();
    for (const mat of materials) mat.dispose();
    objects.length = materials.length = shellBatches.length = detailBatches.length = litBatches.length = outlineBatches.length = westRoofs.length = ids.length = 0;
    a02.detailIds.length = a02.signIds.length = a02.realmPatches.length = a02.held.length = 0; a02.parts = a02.signTriangles = a02.realmParts = a02.area = 0;
    a03.newIds.length = a03.enhancedIds.length = a03.held.length = 0; a03.parts = a03.batches = 0;
    root.clear(); authored.clear(); authoredBatches.length = nightMaterials.length = realmIds.length = held.length = 0;
    envLayers = landmarksMain = landmarksCorridor = null;
  }

  async function load() {
    const start = performance.now();
    const {dataset, t044} = await (source ?? loadExpandedArchitectureSource());
    if (state === 'disposed') return;

    const parcels = activeParcels();
    const selected = frontagePlan?.selected ?? classifyGeography(dataset.buildings, parcels, buildProtectedRoutes(t044));
    excluded = selected.excluded;
    reconciled = selected.reconciled;
    const admittedSet = new Set(selected.admitted.map(b => b.id));
    counts = {
      source: dataset.buildings.length,
      excluded: excluded.length,
      reconciledRoutes: reconciled.length,
      admitted: selected.admitted.length,
      zones: dataset.counts?.zones ?? {},
      roads: dataset.roads.length,
      railways: dataset.railways?.length ?? 0,
      openSpaces: dataset.openSpaces.length
    };

    const { isEdgeAbuttingNeighbor, propClearOfBuildings } = buildNeighborGrid(dataset.buildings);
    const terrain = groundMeshes().map(mesh => {
      const { min, max } = new T.Box3().setFromObject(mesh);
      return { minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z, top: max.y };
    });
    // Terrain support for A01/A02/A03 ground realm checks encompasses both legacy slabs and restored terrain strips
    const supportSurfaces = [
      ...terrain,
      { minX: -1320 + EXPANDED_OFFSET[0], maxX: 1040 + EXPANDED_OFFSET[0], minZ: -850 + EXPANDED_OFFSET[2], maxZ: 850 + EXPANDED_OFFSET[2], top: EXPANDED_GRADE }
    ];
    const support = createTerrainSupport(supportSurfaces);

    // Core shared PBR material bank (minimal draw-call & shader count)
    const vertexWallMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
    const dayGlassMat = new T.MeshStandardMaterial({ color: 0x3b4d58, roughness: 0.17, metalness: 0.10 });
    const litGlassMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe4a8, emissiveIntensity: 0.0, roughness: 0.22, metalness: 0.12 });
    const trimMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.04 });
    const roofUnitMat = new T.MeshStandardMaterial({ color: 0x7d8280, roughness: 0.72, metalness: 0.22 });
    const ironRailingMat = new T.MeshStandardMaterial({ color: 0x22262b, roughness: 0.52, metalness: 0.55 });
    const awningMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 });
    const marqueeGlowMat = new T.MeshStandardMaterial({ color: 0xd9433e, emissive: 0xffaa44, emissiveIntensity: 0.25, roughness: 0.4 });

    const baseBank = [vertexWallMat, dayGlassMat, litGlassMat, trimMat, roofUnitMat, ironRailingMat, awningMat, marqueeGlowMat];
    materials.push(...baseBank);

    let corridorBank = null;
    if (atmosphere) {
      corridorBank = {
        vertexWallMat: atmosphere.patch(vertexWallMat.clone(), 'masonry', true),
        dayGlassMat: atmosphere.patch(dayGlassMat.clone(), 'glass', true),
        litGlassMat: atmosphere.patch(litGlassMat.clone(), 'litGlass', true),
        trimMat: atmosphere.patch(trimMat.clone(), 'masonry', true),
        roofUnitMat: atmosphere.patch(roofUnitMat.clone(), 'masonry', true),
        ironRailingMat: atmosphere.patch(ironRailingMat.clone(), 'masonry', true),
        awningMat: atmosphere.patch(awningMat.clone(), 'masonry', true),
        marqueeGlowMat: atmosphere.patch(marqueeGlowMat.clone(), 'litGlass', true)
      };
      materials.push(...Object.values(corridorBank));
      atmosphere.patch(vertexWallMat, 'masonry', false);
      atmosphere.patch(dayGlassMat, 'glass', false);
      atmosphere.patch(litGlassMat, 'litGlass', false);
      atmosphere.patch(trimMat, 'masonry', false);
      atmosphere.patch(roofUnitMat, 'masonry', false);
      atmosphere.patch(ironRailingMat, 'masonry', false);
      atmosphere.patch(awningMat, 'masonry', false);
    }
    for (const mat of [...baseBank, ...Object.values(corridorBank ?? {})]) mirrored.patch(mat);

    const placement = selected.reserve;
    const solidBoxes = [];
    for (const sector of selected.shells.values()) {
      for (const b of sector.buildings) placement.add({ id: b.id, kind: 'mounted-shell', polys: [[closedRing(b.p)]] });
    }
    if (authoredDetails) {
      for (const mesh of clearanceMeshes()) {
        const box = new T.Box3().setFromObject(mesh);
        if (box.isEmpty()) continue;
        const [ox, oy, oz] = EXPANDED_OFFSET, min = box.min, max = box.max;
        if (max.x - min.x < 0.001 || max.z - min.z < 0.001) continue;
        solidBoxes.push({ minX: min.x - ox, maxX: max.x - ox, minY: min.y - oy, maxY: max.y - oy, minZ: min.z - oz, maxZ: max.z - oz });
        placement.add({ id: 'existing-public-realm:' + solidBoxes.length, kind: 'public-realm', polys: rectangle(min.x - ox, min.z - oz, max.x - ox, max.z - oz) });
      }
    }

    if (authoredR02 && authoredDetails && authoredA02 && authoredA03) {
      try { const {createR02Host} = await import('./r02-a04-host.mjs'); r02 = createR02Host({T}); }
      catch (e) { r02Error = String(e); }
      if (state === 'disposed') { r02?.dispose(); return; }
    }
    const roleMats = new Map();
    function roleMaterial(role, west) {
      const key = role + ':' + Number(west);
      if (roleMats.has(key)) return roleMats.get(key);
      const [kind, value] = role.split(':'), glow = Number(value) || 0;
      const mat = new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: kind === 'glass' || kind === 'opaqueGlass' ? 0.18 : kind === 'metal' ? 0.35 : 0.76,
        metalness: kind === 'metal' ? 0.45 : 0,
        ...(kind === 'glass' ? { transparent: true, opacity: glow, depthWrite: false, side: T.DoubleSide } : {}),
        ...(kind === 'lit' || kind === 'signLettering' ? { emissive: kind === 'signLettering' ? 0xffe2b4 : 0xffbf78, emissiveIntensity: 0 } : {})
      });
      if (kind === 'lit' || kind === 'signLettering') nightMaterials.push({ mat, glow: kind === 'signLettering' ? 0.12 : glow });
      atmosphere?.patch(mat, kind === 'glass' || kind === 'opaqueGlass' ? 'glass' : kind === 'lit' ? 'litGlass' : kind === 'masonry' ? 'masonry' : kind === 'ground' ? 'ground' : kind === 'foliage' ? 'foliage' : kind === 'asphalt' ? 'asphalt' : 'concrete', west);
      materials.push(mat); roleMats.set(key, mat); return mat;
    }
    const roleOf = p => p.material === 'glass' ? 'glass:' + (p.opacity ?? 0.35) : p.nightEmissive > 0 ? 'lit:' + p.nightEmissive : p.role.includes('glazing') ? 'glass:0.9' : 'masonry';
    const addRole = (groups, role, geo, group = null) => { geo.userData.occlusionGroup = group; if (!groups.has(role)) groups.set(role, []); groups.get(role).push(geo); };
    const stageBatch = (batches, key, sector, mesh) => {
      mesh.name = key;
      mesh.visible = false;
      const bounds = new T.Box3().setFromObject(mesh).translate(root.position).expandByScalar(0.05);
      objects.push(mesh);
      const triCount = mesh.isInstancedMesh
        ? (mesh.geometry.index ? mesh.geometry.index.count / 3 : mesh.geometry.attributes.position.count / 3) * mesh.count
        : (mesh.geometry.index ? mesh.geometry.index.count / 3 : mesh.geometry.attributes.position.count / 3);
      triangles += triCount;
      root.add(mesh);
      batches.push({ mesh, bounds, nearWest: sector.nearWest });
    };
    const stageRoles = (groups, key, sector, frontageModel=null) => {
      for (const [role, geos] of groups) {
        const ranges = recordRanges(geos);
        const merged = mergeColoredGeometries(T, geos);
        r02?.merged(geos);
        merged.userData.visualGroupRanges = ranges;
        const materialRole = r02 ? role.split('|r02|')[0] : role;
        const mesh = new T.Mesh(merged, roleMaterial(materialRole, sector.nearWest));
        if (frontageModel) {
          mesh.name = `${key}:${role}`;
          mesh.userData.parcelGlazing = /^(?:opaqueGlass|glass|lit)(?::|$)/.test(materialRole);
          frontageModel.add(mesh);
          frontageGeometries.add(merged);
          triangles += (merged.index?.count ?? merged.attributes.position.count) / 3;
        } else stageBatch(authoredBatches, `${key}:${role}`, sector, mesh);
      }
    };
    const clearPart = (part, f, b) => {
      const box = partBox(part, f), hits = placement.conflicts(partFootprint(part, f)).filter(x => x.id !== b.id && x.kind !== 'public-realm' && !(x.kind === 'mounted-shell' && x.area < 0.05));
      return !hits.length && !solidBoxes.some(q => q.minX < box.maxX && q.maxX > box.minX && q.minY < box.maxY && q.maxY > box.minY && q.minZ < box.maxZ && q.maxZ > box.minZ);
    };

    // R02 only processes parts that already passed the authoritative host admission gates.
    // A rejected replacement retains the exact original geometry and material.
    const stagePrior = (groups, role, part, frame, phase, sector, clear, realmAdmitted=false, terrainTopWorld=null) => {
      const geo = partGeometry(T, part, realmAdmitted ? null : frame);
      const ticket = r02?.prepare({phase,frame,part,priorGeo:geo,nearWest:!!sector.nearWest,clear,realmAdmitted,terrainTopWorld,
        protectedOwner:frame.existingOwnerId != null});
      if (!ticket || !r02.commit(ticket,groups,geo)) addRole(groups,role,geo,realmAdmitted ? null : frame.id);
    };
    // Only an actual existing ground mesh can witness the stricter DD10 datum.
    // Do not substitute the synthetic restored-support envelope for measured geometry.
    const measuredRealmTerrain = site => {
      const expected = site.ground.top + EXPANDED_OFFSET[1] - .015;
      const polys = [[closedRing(site.ground.ring)]];
      const candidates = terrain.filter(s => Number.isFinite(s.top) && Math.abs(s.top-expected)<=.002);
      for (const top of new Set(candidates.map(s=>s.top))) {
        if (createTerrainSupport(candidates.filter(s=>Math.abs(s.top-top)<=.0001))(polys)) return top;
      }
      return null;
    };
    const realmClear = part => {
      const polys=partFootprint(part),box=partBox(part);
      return support(polys) && !placement.conflicts(polys).length &&
        !solidBoxes.some(q=>q.minX<box.maxX&&q.maxX>box.minX&&q.minY<box.maxY&&q.maxY>box.minY&&q.minZ<box.maxZ&&q.maxZ>box.minZ);
    };
    const unitBox = new T.BoxGeometry(1, 1, 1);
    const disposableGeos = [unitBox];
    const pushTr = createTransformPusher(T);
    const roofShades = [0x32353b, 0x3d4047, 0x46423d, 0x2b2e34, 0x51413a, 0x42474a];
    const outlineMaterial = adaptiveCamera && atmosphere ? atmosphere.createOutlineMaterial() : null;
    if (outlineMaterial) materials.push(outlineMaterial);

    const mainLandmarkBuildings = [], corridorLandmarkBuildings = [];
    let sliceStart = performance.now();
    for (const [key, sector] of selected.shells) {
      if (performance.now() - sliceStart >= 12) {
        await yieldToFrame();
        sliceStart = performance.now();
      }
      if (state === 'disposed') { unitBox.dispose(); return; }
      const groups = new Map();
      const wallGeos = [];
      const mBank = sector.nearWest && corridorBank
        ? corridorBank
        : { vertexWallMat, dayGlassMat, litGlassMat, trimMat, roofUnitMat, ironRailingMat, awningMat };

      for (const b of sector.buildings) {
        if (adaptiveCamera && sector.nearWest) {
          const [ox, , oz] = EXPANDED_OFFSET, [minX, minZ, maxX, maxZ] = footprintBox([[closedRing(b.p)]]);
          westRoofs.push({ id: b.id, minX: minX + ox, maxX: maxX + ox, minZ: minZ + oz, maxZ: maxZ + oz, topY: EXPANDED_GRADE + b.h, owner: null });
        }
        const roofHex = b.roofColor ?? (b.kind === 'church' ? 0x3e424a : roofShades[(b.seed ?? 0) % roofShades.length]);
        const shell = buildColoredExtrusion(T, b.p, b.h - EXPANDED_FOUNDATION, b.c, roofHex, EXPANDED_FOUNDATION, b.tc ?? null, b.seed ?? 0);
        const frontageModel = frontageIds.has(b.id) ? new T.Group() : null;
        const frontageRoles = frontageModel ? new Map() : groups;
        let finalShell = shell;
        let isAuthored = false;

        if (authoredDetails) {
          const f = matchFacade(b);
          if (f) {
            const cut = cutFacadeWall(T, shell, f);
            if (!cut) { held.push({ id: b.id, reason: 'exact wall cut failed' }); }
            else {
              let fasciaMounted = false;
              for (const part of f.parts) {
                if (part.requiresClearance && !clearPart(part, f, b)) { partCounts.projectingHeld++; continue; }
                stagePrior(frontageRoles, roleOf(part), part, f, 'A01', sector, p=>clearPart(p,f,b));
                partCounts.facade++;
                if (part.role === 'sign-fascia') fasciaMounted = true;
              }
              if (a02.enabled) {
                const sign = matchingSign(f, fasciaMounted);
                if (sign) { addRole(frontageRoles, 'signLettering', signGeometry(T, sign), b.id); a02.signIds.push(sign.id); a02.signTriangles += sign.indices.length / 3; }
              }
              shell.dispose(); finalShell = cut; authored.set(b.id, f); isAuthored = true;
            }
          } else if (a02.enabled) {
            const profile = matchA02(b);
            if (profile) {
              const parts = profile.parts.filter(p => !p.requiresClearance || clearPart(p, profile, b));
              if (parts.length !== profile.parts.length) a02.held.push({ id: b.id, reason: 'facade clearance', heldParts: profile.parts.length - parts.length });
              else if (parts.length) {
                for (const part of parts) stagePrior(frontageRoles, a02Role(part), part, profile, 'A02', sector, p=>clearPart(p,profile,b));
                a02.parts += parts.length; a02.detailIds.push(b.id); authored.set(b.id, profile); isAuthored = true;
              }
            }
          }
        }
        if (frontageModel) {
          frontageModel.position.fromArray(EXPANDED_OFFSET);
          frontageModel.add(new T.Mesh(finalShell,mBank.vertexWallMat));
          frontageGeometries.add(finalShell);
          triangles += (finalShell.index?.count ?? finalShell.attributes.position.count) / 3;
          stageRoles(frontageRoles, 'authored-frontage:'+b.id, sector, frontageModel);
          if (!isAuthored) {
            const detail = addFrontageDetails(frontageModel,b,{...mBank,marqueeGlowMat:mBank.marqueeGlowMat??marqueeGlowMat},{
              unitBox,pushTr,ringSignedArea,pointInRing,isEdgeAbuttingNeighbor,
              onPatchMaterial:atmosphere?(mat,role,corridor)=>atmosphere.patch(mat,role,corridor):null
            });
            frontageDetails.push(detail);
            for (const mesh of detail.batches) {
              triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3 * (mesh.isInstancedMesh?mesh.count:1);
            }
            if (detail.templatedRowhouse) rowhousesTemplatedCount++;
            landmarksCount += detail.reconstructedCount??0;
          }
          frontageModels.set(b.id,frontageModel);
        } else {
          wallGeos.push(finalShell);
          mirrored.register(b.cx+EXPANDED_OFFSET[0],b.cz+EXPANDED_OFFSET[2],b.h);
          if (!isAuthored) {
            const res = populateBuildingTemplates(b, sector, {pushTr,ringSignedArea,pointInRing,isEdgeAbuttingNeighbor});
            if (res.templatedRowhouse) rowhousesTemplatedCount++;
            if (sector.nearWest) corridorLandmarkBuildings.push(b);
            else mainLandmarkBuildings.push(b);
          }
        }
        ids.push(b.id);
      }

      const mergedShellGeo = mergeColoredGeometries(T, wallGeos);
      if (mergedShellGeo) {
        stageBatch(shellBatches, `expanded-shell:${key}`, sector, new T.Mesh(mergedShellGeo, mBank.vertexWallMat));
        if (outlineMaterial && sector.nearWest) {
          const outlineMesh = new T.LineSegments(new T.EdgesGeometry(mergedShellGeo, 26), outlineMaterial);
          outlineMesh.name = `expanded-outline:${key}`;
          outlineMesh.visible = false;
          outlineMesh.renderOrder = 2;
          objects.push(outlineMesh);
          root.add(outlineMesh);
          outlineBatches.push({ mesh: outlineMesh, bounds: shellBatches.at(-1).bounds, nearWest: true });
        }
      }
      stageRoles(groups, `authored-frontage:${key}`, sector);

      // Emit batched Philadelphia rowhouse/Zone C architectural templates & lit night windows
      const instSpecs = [
        ['windows', mBank.dayGlassMat, sector.winMatrices, false, detailBatches],
        ['windows-lit', mBank.litGlassMat, sector.litWinMatrices, true, litBatches],
        ['trim-lintels', mBank.trimMat, sector.trimTransforms, true, detailBatches],
        ['window-sashes', mBank.trimMat, sector.sashTransforms, true, detailBatches],
        ['doors', mBank.trimMat, sector.doorTransforms, true, detailBatches],
        ['stoops', mBank.trimMat, sector.stoopTransforms, true, detailBatches],
        ['oriel-bays', mBank.trimMat, sector.bayTransforms, true, detailBatches],
        ['awnings', mBank.awningMat, sector.awningTransforms, true, detailBatches],
        ['iron-railings', mBank.ironRailingMat, sector.ironTransforms, false, detailBatches],
        ['roof-mansards', mBank.trimMat, sector.roofPitchTransforms, true, detailBatches],
        ['roof-equipment', mBank.roofUnitMat, sector.roofUnitMatrices, false, detailBatches]
      ];
      for (const [batchName, mat, list, useColor, target] of instSpecs) {
        const im = makeInstancedBatch(T, `expanded-${batchName}:${key}`, unitBox, mat, list, useColor);
        if (im) stageBatch(target, `expanded-${batchName}:${key}`, sector, im);
      }
    }
    for (const g of disposableGeos) g.dispose();

    westRoofs.sort((a, b) => a.minX - b.minX);
    if (authoredDetails) {
      for (const site of PUBLIC_REALM) {
        const reason = canPlaceRealm(site, placement, support);
        if (reason) { held.push({ id: site.id, reason }); continue; }
        const polys = [[closedRing(site.ground.ring)]];
        const groups = new Map(), sector = { nearWest: site.ground.ring.some(([, z]) => z + EXPANDED_OFFSET[2] > 34 && z + EXPANDED_OFFSET[2] < 115) };
        addRole(groups, site.kind === 'parking-lot' ? 'asphalt' : 'ground', realmGeometry(T, site));
        const terrainTopWorld = r02 ? measuredRealmTerrain(site) : null;
        for (const part of site.parts) { stagePrior(groups, part.role === 'low-shrub' ? 'foliage' : 'concrete', part, site, 'A01-realm', sector, realmClear, true, terrainTopWorld); partCounts.realm++; }
        stageRoles(groups, 'authored-realm:' + site.id, sector); realmIds.push(site.id);
        placement.add({ id: site.id, kind: 'authored-realm', polys });
      }
    }
    if (a02.enabled) {
      const recovery = selectRealmPatches(placement, support), sectors = new Map();
      a02.held.push(...recovery.held);
      for (const site of recovery.accepted) {
        const reason = Math.abs(site.ground.top + EXPANDED_OFFSET[1] - EXPANDED_GRADE - 0.015) > 0.002 ? 'grade' : null;
        if (reason) { a02.held.push({ id: site.id, reason }); continue; }
        const ring = site.ground.ring, [minX, minZ, maxX, maxZ] = footprintBox([[closedRing(ring)]]);
        const nearWest = ring.some(([, z]) => z + EXPANDED_OFFSET[2] > 34 && z + EXPANDED_OFFSET[2] < 115);
        const key = sectorFor((minX + maxX) * 0.5, (minZ + maxZ) * 0.5, nearWest);
        if (!sectors.has(key)) sectors.set(key, { nearWest, groups: new Map() });
        const { groups } = sectors.get(key);
        addRole(groups, 'asphalt', realmGeometry(T, site), site.id);
        for (const part of site.parts) { addRole(groups, a02Role(part), partGeometry(T, part), site.id); a02.realmParts++; }
        a02.realmPatches.push({ id: site.id, sourceId: site.sourceId }); a02.area += (maxX - minX) * (maxZ - minZ);
        placement.add({ id: site.id, kind: 'authored-realm', polys: [[closedRing(ring)]] });
      }
      for (const [key, sector] of sectors) stageRoles(sector.groups, 'authored-realm-a02:' + key, sector);
    }
    if (a03.enabled) {
      const addedBoxes = [], roofById = new Map(westRoofs.map(r => [r.id, r]));
      for (const [key, sector] of selected.shells) {
        const groups = new Map();
        for (const b of sector.buildings) {
          const prior = authored.get(b.id), match = matchA03Profile(b, prior, a02.detailIds.includes(b.id));
          if (!match) continue;
          const { profile: f, enhancement } = match;
          const priorBoxes = prior ? prior.parts.map(p => partBox(p, prior)) : [];
          const chosen = selectA03Parts(match, {
            priorBoxes, support, clear: (part, frame) => {
              if (!clearPart(part, frame, b)) return false;
              const hits = placement.conflicts(partFootprint(part, frame)).filter(x => x.id !== b.id);
              const box = partBox(part, frame);
              if (hits.some(x => x.kind !== 'public-realm' && (x.kind !== 'authored-realm' || box.minY < 0.8))) return false;
              return !addedBoxes.some(q => q.id !== b.id && overlapsBox(box, q.box));
            }
          });
          a03.held.push(...chosen.held);
          if (!chosen.accepted.length) continue;
          const frontageModel=frontageModels.get(b.id);
          const frontageRoles=frontageModel?new Map():groups;
          for (const part of chosen.accepted) {
            stagePrior(frontageRoles, a02Role(part), part, f, 'A03', sector, p=>clearPart(p,f,b));
            const box = partBox(part, f); addedBoxes.push({ id: b.id, box });
            const roof = roofById.get(b.id); if (roof) roof.topY = Math.max(roof.topY, box.maxY + EXPANDED_OFFSET[1]);
            a03.parts++;
          }
          if (frontageModel) stageRoles(frontageRoles,'authored-a03:'+b.id,sector,frontageModel);
          if (enhancement) a03.enhancedIds.push(b.id);
          else { a03.newIds.push(b.id); authored.set(b.id, f); }
        }
        const before = authoredBatches.length;
        stageRoles(groups, 'authored-a03:' + key, sector); a03.batches += authoredBatches.length - before;
        if (groups.size) { await yieldToFrame(); if (state === 'disposed') return; }
      }
    }

    // Reconstructed Signature Neighborhood Landmarks (Uptown Theater, North Broad Station, Churches, Temple Campus)
    const landmarkGroupMain = new T.Group(); landmarkGroupMain.name = 'expanded-landmarks-main';
    const landmarkGroupCorridor = new T.Group(); landmarkGroupCorridor.name = 'expanded-landmarks-corridor';
    root.add(landmarkGroupMain, landmarkGroupCorridor);
    landmarksMain = buildNeighborhoodLandmarksV2(T, landmarkGroupMain, mainLandmarkBuildings, {
      pointInRing, ringSignedArea, pushTr, makeBatch: makeInstancedBatch, mergeColoredGeometries, isEdgeAbuttingNeighbor,
      mats: { marqueeGlowMat }, onPatchMaterial: atmosphere ? (m, role, cf) => atmosphere.patch(m, role, cf) : null, corridorFade: false
    });
    landmarksCorridor = corridorLandmarkBuildings.length
      ? buildNeighborhoodLandmarksV2(T, landmarkGroupCorridor, corridorLandmarkBuildings, {
          pointInRing, ringSignedArea, pushTr, makeBatch: makeInstancedBatch, mergeColoredGeometries, isEdgeAbuttingNeighbor,
          mats: { marqueeGlowMat: corridorBank?.marqueeGlowMat || marqueeGlowMat },
          onPatchMaterial: atmosphere ? (m, role, cf) => atmosphere.patch(m, role, cf) : null, corridorFade: true
        })
      : null;
    landmarksCount += (landmarksMain?.reconstructedCount ?? 0) + (landmarksCorridor?.reconstructedCount ?? 0);
    for (const lg of [landmarkGroupMain, landmarkGroupCorridor]) {
      lg.traverse(m => { if (m.isMesh) objects.push(m); });
    }

    // Continuous Urban Terrain, Roads, SEPTA/Reading Railways, Open Spaces & Clustered Vegetation
    envLayers = buildExpandedEnvironmentLayers(T, root, dataset, {
      placement, atmosphere, craterPatchFn, propClearOfBuildings,
      materials, objects, pushTr, protectedRouteIndex: selected.routeIndex
    });

    loadMs = performance.now() - start;
    if (!ids.length) throw Error('No admissible expanded geometry');
    state = 'staged';
    if (!awaitPrewarm) activate();
  }

  const ready = enabled ? load().catch(reason => {
    if (state === 'disposed') return;
    error = String(reason); state = 'fallback'; release();
  }) : Promise.resolve();

  function activate() {
    if (state !== 'staged') return;
    if (frontageModels.size) {
      const owners = onFrontageReady(frontageModels);
      const byId = new Map(owners.map(owner=>[owner.id,owner]));
      for (const roof of westRoofs) roof.owner = byId.get(roof.id)??null;
    }
    parent.add(root);
    onActivatePlaceholders?.(true);
    state = 'ready';
  }

  function queryWestRoofTop(minX, maxX, minZ = 32, maxZ = 120, eyeZ = 114, clearance = 4) {
    let maxTopY = 0, buildingId = null, count = 0, maxRequiredEyeY = 0;
    const zStreet = 28;
    for (let i = 0; i < westRoofs.length; i++) {
      const r = westRoofs[i];
      if (r.minX > maxX) break;
      if (r.owner?.damage>=1 || r.maxX < minX || r.maxZ < minZ || r.minZ > maxZ) continue;
      count++;
      if (r.topY > maxTopY) { maxTopY = r.topY; buildingId = r.id; }
      const bz = Math.max(zStreet + 6, Math.min(eyeZ - 6, (r.minZ + r.maxZ) * 0.5));
      const req = (r.topY + clearance) * (eyeZ - zStreet) / (bz - zStreet);
      if (req > maxRequiredEyeY) maxRequiredEyeY = req;
    }
    return { maxTopY, buildingId, count, maxRequiredEyeY };
  }

  function update(camera, visible, visualState) {
    if (state !== 'ready') return;
    root.visible = visible;
    if (!visible) return;
    camera.updateWorldMatrix(true, false);
    eye.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    atmosphere?.update(camera, visualState);

    const darkness = visualState?.darkness ?? 0;
    const brownout = visualState?.brownout ?? 1;
    const nightLevel = darkness * brownout;
    for (const { mat, glow } of nightMaterials) mat.emissiveIntensity = glow * darkness;
    const litMat = materials.find(m => m.emissive && m.emissive.getHex() === 0xffe4a8 && !m.userData?.exp3CorridorFade);
    const activeGlow = nightLevel > 0.18 ? Math.max(0, (nightLevel - 0.18) / 0.82) : 0;
    for (const mat of materials) {
      if (mat.emissive?.getHex?.() === 0xffe4a8) mat.emissiveIntensity = activeGlow * 1.60;
      else if (mat.emissive?.getHex?.() === 0xffaa44) mat.emissiveIntensity = 0.25 + nightLevel * 1.45;
    }
    landmarksMain?.setNight(nightLevel);
    landmarksCorridor?.setNight(nightLevel);
    for (const detail of frontageDetails) detail.setNight?.(nightLevel);
    envLayers?.setNight(darkness);

    const tier = PRESET_LOD[visualState?.visualPreset] || PRESET_LOD.balanced;
    const allowProtectSideView = visualState?.allowProtectSideView ?? !atmosphere;
    const protectSideView = allowProtectSideView && eye.y < 58 && eye.z >= 75;
    for (const [batches, limit] of [[shellBatches, tier.maxDist], [authoredBatches, tier.maxDist], [detailBatches, tier.detailDist], [litBatches, tier.litDist]]) {
      for (const { mesh, bounds, nearWest } of batches) {
        mesh.visible = !(protectSideView && nearWest) && bounds.distanceToPoint(eye) < limit && frustum.intersectsBox(bounds);
      }
    }
    const showOutlines = Boolean(atmosphere && visualState?.apertureEnabled !== false && visualState?.outlinesVisible !== false && (visualState?.apertureWeight ?? 1) > 0.005 && (visualState?.minAlpha ?? 0.15) < 0.98 && !visualState?.forceWestCorridor && eye.y < 92 && eye.z >= 18);
    for (const { mesh, bounds } of outlineBatches) {
      mesh.visible = showOutlines && bounds.distanceToPoint(eye) < tier.maxDist && frustum.intersectsBox(bounds);
    }
  }

  return {
    ready,
    isReady: () => state === 'ready',
    activate,
    update,
    queryWestRoofTop,
    mirrored,
    warmupObjects: () => [...objects,...frontageModels.values()].filter(Boolean).filter(o => o.isObject3D),
    atmosphereStats: () => atmosphere ? { ...atmosphere.snapshot(), outlineBatches: outlineBatches.length, visibleOutlines: outlineBatches.filter(o => o.mesh.visible).length, westRoofs: westRoofs.length } : null,
    authoredStats: () => ({
      enabled: authoredDetails,
      source: A01_SOURCE,
      facadeIds: [...authored.keys()].filter(id => !a02.detailIds.includes(id) && !a03.newIds.includes(id)),
      a03: { ...a03, newIds: a03.newIds.slice(), enhancedIds: a03.enhancedIds.slice(), held: a03.held.slice() },
      realmIds: realmIds.slice(),
      a02: { ...a02, detailIds: a02.detailIds.slice(), signIds: a02.signIds.slice(), realmPatches: a02.realmPatches.slice(), held: a02.held.slice() },
      held: held.slice(),
      partCounts: { ...partCounts },
      batches: authoredBatches.length,
      r02: r02 ? r02.stats() : { enabled: false, requested: authoredR02, error: r02Error }
    }),
    dispose() { state = 'disposed'; release(); mirrored.dispose(); },
    snapshot: () => ({
      state,
      error,
      loadMs,
      counts,
      offset: EXPANDED_OFFSET,
      terrain: EXPANDED_GRADE,
      renderedIds: ids.slice(),
      runtimeExclusions: excluded.length,
      routeReconciled: reconciled.slice(),
      crosswalk: { source: counts?.source ?? 0, admitted: ids.length, excluded: excluded.length, reconciledRoutes: reconciled.length },
      environment: envLayers?.counts ?? null,
      rowhousesTemplatedCount,
      landmarksCount,
      triangles: Math.round(triangles),
      sectors: shellBatches.length,
      detailBatches: detailBatches.length,
      visibleSectors: shellBatches.filter(s => s.mesh.visible).length,
      detailedSectors: detailBatches.filter(s => s.mesh.visible).length,
      playableFrontage: {owners:[...frontageModels.keys()],held:frontagePlan?.held??[]},
      autoAssignDamageOwner: Boolean(frontageModels.size)
    })
  };
}
