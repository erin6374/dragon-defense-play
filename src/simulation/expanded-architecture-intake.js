import {AREA_TOLERANCE, intersectionArea} from '../../broad-street/park13-integration/park13-polygon-overlap.mjs';
import {VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z} from './viewer-parcels.js';

export const EXPANDED_SOURCE = '73de5046265a4992b567024ad7e9d44327969193';
export const EXPANDED_OFFSET = Object.freeze([VIEWER_TO_GAME_X, -.34, VIEWER_TO_GAME_Z]);
export const EXPANDED_GRADE = -.58;
export const EXPANDED_FOUNDATION = -.26;
const GRID_SIZE = 64;

export function binAliases(record) {
  const ids = [record.id, record.bin, record.sourceRow?.id, record.sourceRow?.bin];
  return [...new Set(ids.map(id => String(id ?? '').match(/^(?:(?:park13|li)-)*(\d+)$/)?.[1]).filter(Boolean))];
}

export function closedRing(points) {
  if (!Array.isArray(points) || points.length < 3 ||
      points.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) {
    throw new Error('Invalid expanded footprint');
  }
  const [a,b] = points[0], [x,z] = points.at(-1);
  return a === x && b === z ? points : [...points, points[0]];
}

export function rectangle(minX, minZ, maxX, maxZ) {
  return [[closedRing([[minX,minZ],[maxX,minZ],[maxX,maxZ],[minX,maxZ]])]];
}

export function toViewerFootprint(polys) {
  return polys.map(poly=>poly.map(ring=>closedRing(ring.map(([x,z])=>[x-VIEWER_TO_GAME_X,z-VIEWER_TO_GAME_Z]))));
}

export function footprintBox(polys) {
  const box = [Infinity,Infinity,-Infinity,-Infinity];
  for (const poly of polys) for (const ring of poly) for (const [x,z] of ring) {
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], z);
    box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], z);
  }
  return box;
}

export function protectedParcels(viewers, schoolRow, school, park13) {
  if(!schoolRow?.polys?.length||String(schoolRow.id)!==school.sourceId) {
    throw Error('Missing expanded architecture school reservation');
  }
  const protectedFootprints=viewers.map(v=>({id:v.id,kind:v.background?'district-owner':'mapped-owner',
    aliases:binAliases(v),polys:toViewerFootprint(v.polys)}));
  protectedFootprints.push({id:'school:'+school.sourceId,kind:'school',aliases:binAliases(schoolRow),
    polys:[...schoolRow.polys,...toViewerFootprint(rectangle(school.minX,school.minZ,school.maxX,school.maxZ))]});
  for(const r of park13?.records??[]) {
    protectedFootprints.push({id:r.id,kind:'park13-owner',aliases:binAliases(r),polys:r.polys});
  }
  for(const s of park13?.surfaces??[])for(const [i,r] of s.items.entries()) {
    protectedFootprints.push({id:'park13-'+s.kind+':'+(r.id??i),kind:'protected-route',polys:r.polys});
  }
  return protectedFootprints;
}

export function createTerrainSupport(surfaces) {
  const [ox,oy,oz]=EXPANDED_OFFSET;
  const boxes=surfaces
    .filter(s=>s.top>=oy+EXPANDED_FOUNDATION&&s.top<=EXPANDED_GRADE+.06)
    .map(s=>[s.minX-ox,s.minZ-oz,s.maxX-ox,s.maxZ-oz]);
  const union=boxes.flatMap(box=>rectangle(...box));
  return polys=>{
    if(!boxes.length)return false;
    const [x,z,X,Z]=footprintBox(polys);
    if(boxes.some(([a,b,A,B])=>x>=a&&z>=b&&X<=A&&Z<=B))return true;
    if(!boxes.some(([a,b,A,B])=>x<A&&z<B&&X>a&&Z>b))return false;
    const area=intersectionArea(polys,polys);
    return area>AREA_TOLERANCE&&area-intersectionArea(polys,union)<=AREA_TOLERANCE;
  };
}

export function createFootprintIndex() {
  const cells = new Map();
  function* keys(box) {
    for(let x=Math.floor(box[0]/GRID_SIZE);x<=Math.floor(box[2]/GRID_SIZE);x++) {
      for(let z=Math.floor(box[1]/GRID_SIZE);z<=Math.floor(box[3]/GRID_SIZE);z++) yield x+':'+z;
    }
  }
  return {
    add(entry) {
      const indexed = {...entry, box:footprintBox(entry.polys)};
      for(const key of keys(indexed.box)){
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(indexed);
      }
    },
    conflicts(polys) {
      const box=footprintBox(polys),seen=new Set(),hits=[];
      for(const key of keys(box))for(const entry of cells.get(key)??[]){
        if(seen.has(entry))continue;
        seen.add(entry);
        const [x,z,X,Z]=entry.box;
        if(x>=box[2]||z>=box[3]||X<=box[0]||Z<=box[1])continue;
        const area=intersectionArea(polys,entry.polys);
        if(area>AREA_TOLERANCE)hits.push({id:entry.id,kind:entry.kind,area:+area.toFixed(6)});
      }
      return hits.sort((a,b)=>b.area-a.area||a.id.localeCompare(b.id));
    },
  };
}

function clipOpenRingHalfPlane(ring, ax, az, nx, nz) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
    const d0 = (p0[0] - ax) * nx + (p0[1] - az) * nz;
    const d1 = (p1[0] - ax) * nx + (p1[1] - az) * nz;
    if (d0 >= 0) out.push(p0);
    if ((d0 >= 0) !== (d1 >= 0)) {
      const t = d0 / (d0 - d1);
      out.push([p0[0] + t * (p1[0] - p0[0]), p0[1] + t * (p1[1] - p0[1])]);
    }
  }
  return out;
}

/**
 * Reconciles a non-owner building footprint that grazes only protected-route polygons
 * by clipping its perimeter cleanly outside the conflicting convex route boundary.
 */
export function reconcileRouteConflictPolygons(building, conflicts, routePolysById, reserve, clearance = 0.02) {
  if (!conflicts?.length || !conflicts.every(c => c.kind === 'protected-route')) return null;
  let ring = building.p.slice();
  const origArea = intersectionArea([[closedRing(ring)]], [[closedRing(ring)]]);
  for (const c of conflicts) {
    const targetPolys = routePolysById.get(c.id);
    if (!targetPolys?.length) return null;
    const tRing = targetPolys[0][0].slice(0, -1);
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < tRing.length; i++) {
      const [ax, az] = tRing[i], [bx, bz] = tRing[(i + 1) % tRing.length];
      const ex = bx - ax, ez = bz - az, el = Math.hypot(ex, ez);
      if (el < 1e-6) continue;
      for (const [nx, nz] of [[-ez / el, ex / el], [ez / el, -ex / el]]) {
        const cDist = (building.cx - ax) * nx + (building.cz - az) * nz;
        if (cDist <= 0) continue;
        const maxTarget = Math.max(...tRing.map(([px, pz]) => (px - ax) * nx + (pz - az) * nz));
        if (maxTarget > 1e-5) continue;
        if (cDist > bestScore) { bestScore = cDist; best = [ax + nx * clearance, az + nz * clearance, nx, nz]; }
      }
    }
    if (!best) return null;
    ring = clipOpenRingHalfPlane(ring, ...best);
    if (ring.length < 3) return null;
  }
  const clippedPolys = [[closedRing(ring)]];
  const clippedArea = intersectionArea(clippedPolys, clippedPolys);
  if (clippedArea < origArea * 0.8 || reserve.conflicts(clippedPolys).length > 0) return null;
  const [minX, minZ, maxX, maxZ] = footprintBox(clippedPolys);
  if (building.cx < minX - 0.01 || building.cx > maxX + 0.01 || building.cz < minZ - 0.01 || building.cz > maxZ + 0.01) return null;
  return {
    building: { ...building, p: ring },
    originalArea: +origArea.toFixed(3),
    reconciledArea: +clippedArea.toFixed(3),
    reconciledAgainst: conflicts.map(c => ({ id: c.id, kind: c.kind, overlapArea: c.area }))
  };
}

export function reconcileExpandedBuildings(buildings, protectedFootprints, legacyAliases) {
  const spatial=createFootprintIndex(),owners=new Map(),ids=new Set();
  for(const item of protectedFootprints){
    if(item.polys?.length)spatial.add(item);
    for(const alias of item.aliases??[]){
      if(!owners.has(alias))owners.set(alias,[]);
      owners.get(alias).push(item.id);
    }
  }
  const legacy=[],excluded=[],accepted=[];
  for(const building of buildings){
    if(!building.id||ids.has(building.id))throw new Error('Duplicate expanded source ID: '+building.id);
    ids.add(building.id);
    const aliases=binAliases(building),polys=[[closedRing(building.p)]];
    const priorAliases=aliases.filter(id=>legacyAliases.has(id));
    if(priorAliases.length)legacy.push({id:building.id,aliases:priorAliases});
    const matchedOwners=[...new Set(aliases.flatMap(id=>owners.get(id)??[]))].sort();
    const overlaps=spatial.conflicts(polys);
    if(matchedOwners.length||overlaps.length){
      excluded.push({id:building.id,matchedOwners,overlaps});
    }else{
      accepted.push(building);
      spatial.add({id:building.id,kind:'accepted-source-footprint',polys});
      for(const alias of aliases)owners.set(alias,[building.id]);
    }
  }
  return {legacy,excluded,accepted};
}
