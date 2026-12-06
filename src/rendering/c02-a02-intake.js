// Selective A02 presentation adapter. Static identity only; never assigns a simulation owner.
import {ROWHOUSE_DETAILS,COMMERCIAL_DETAILS,REALM_CORRECTIONS,selectRealmPatches} from './authored-corridor-a02.mjs';
import {SIGN_MESHES} from './authored-corridor-signs-a02.mjs';
import {closedRing} from '../simulation/expanded-architecture-intake.js';
export const A02_SOURCE='4424e12a78db2bdddd1ca983449b5db05e798d52';
export {selectRealmPatches,REALM_CORRECTIONS};
const profiles=new Map([...ROWHOUSE_DETAILS,...COMMERCIAL_DETAILS].map(f=>[f.id,f]));
const signs=new Map(SIGN_MESHES.map(s=>[s.sourceBuildingId,s]));
export function matchA02(b){
 const f=profiles.get(b.id);if(!f||f.existingOwnerId!==null||f.sourceHeight!==b.h||JSON.stringify(closedRing(f.sourceRing))!==JSON.stringify(closedRing(b.p)))return null;
 const ring=closedRing(b.p),p=ring[f.edgeIndex],q=ring[f.edgeIndex+1];
 if(!p||!q||Math.hypot(p[0]-f.origin[0],p[1]-f.origin[1])>.001)return null;
 const len=Math.hypot(q[0]-p[0],q[1]-p[1]);
 if(len<.01||Math.abs((q[0]-p[0])/len-f.tangent[0])>.001||Math.abs((q[1]-p[1])/len-f.tangent[1])>.001)return null;
 return f;
}
export function matchingSign(f,fasciaMounted){
 const s=signs.get(f.id);
 return fasciaMounted&&s&&s.sourceEdgeIndex===f.edgeIndex&&s.sourceHeight===f.sourceHeight&&JSON.stringify(s.sourceRing)===JSON.stringify(f.sourceRing)?s:null;
}
export function signGeometry(T,s){
 const geo=new T.BufferGeometry(),pos=[],norm=[],colors=[],c=new T.Color(s.color);
 for(const i of s.indices){pos.push(...s.positions.slice(i*3,i*3+3));norm.push(...s.normal);colors.push(c.r,c.g,c.b);}
 for(const [name,data] of [['position',pos],['normal',norm],['color',colors]])geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
 geo.computeBoundingSphere();return geo;
}
export function a02Role(p){
 if(p.materialRole==='litGlass')return 'lit:'+(p.nightEmissive||.35);
 if(p.materialRole==='glass')return 'opaqueGlass';
 return p.materialRole||'masonry';
}
// Preserve stable contiguous vertex ranges without adding per-owner draw calls.
export function recordRanges(geos){
 let first=0;return geos.map(g=>{const count=g.attributes.position.count,r={group:g.userData.occlusionGroup??null,first,count};first+=count;return r;});
}
