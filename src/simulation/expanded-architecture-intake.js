import {AREA_TOLERANCE, intersectionArea} from '../../broad-street/park13-integration/park13-polygon-overlap.mjs';
import {VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z} from './viewer-parcels.js';

export const EXPANDED_SOURCE = '73de5046265a4992b567024ad7e9d44327969193';
export const EXPANDED_OFFSET = Object.freeze([VIEWER_TO_GAME_X, -.34, VIEWER_TO_GAME_Z]);
export const EXPANDED_GRADE = -.58;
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
