import {VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z} from './viewer-parcels.js';

export const VIEWER_TERRAIN = Object.freeze({
  center: Object.freeze([0,-.69,-19]),
  size: Object.freeze([2400,.24,235]),
});

export function distantTerrain(rearEdge) {
  const depth = rearEdge === undefined ? 1220 : rearEdge+1175;
  return {center:[0,-.63,rearEdge === undefined ? -565 : rearEdge-depth/2],size:[2800,.2,depth]};
}

export function terrainExtent({center:[x,y,z],size:[w,h,d]}) {
  return {minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,top:y+h/2};
}

export function rearStreetEndpoints(roads) {
  return roads.flatMap(([name,points])=>points
    .filter(([,z])=>z+VIEWER_TO_GAME_Z<=-90)
    .map(([x,z])=>({name,x:x+VIEWER_TO_GAME_X,z:z+VIEWER_TO_GAME_Z})));
}

export function rearTerrainEdge(endpoints, parcels) {
  return Math.min(...endpoints.map(({z})=>z),...parcels.map(b=>b.z-b.d/2));
}
