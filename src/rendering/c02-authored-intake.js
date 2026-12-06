// A01 selective geometry intake. No collision, damage or transform ownership.
import {FACADES,PUBLIC_REALM,boxMesh,METADATA} from './authored-corridor-geometry.mjs';
import {closedRing,rectangle,footprintBox,EXPANDED_OFFSET,EXPANDED_GRADE} from '../simulation/expanded-architecture-intake.js';
export const A01_SOURCE='4b9e6a36d3efb7ab2e1d2ac28a2d63165ec00963';
export {PUBLIC_REALM};
const profiles=new Map(FACADES.map(f=>[f.id,f]));
export function matchFacade(b){
 const f=profiles.get(b.id);
 if(!f||b.h!==f.sourceHeight||JSON.stringify(closedRing(b.p))!==JSON.stringify(closedRing(f.sourceRing)))return null;
 const ring=closedRing(b.p),p=ring[f.edgeIndex],q=ring[f.edgeIndex+1];
 if(!p||!q||Math.hypot(p[0]-f.origin[0],p[1]-f.origin[1])>.001)return null;
 if(Math.abs(Math.hypot(q[0]-p[0],q[1]-p[1])-f.replaceWallSpan.u[1])>.005)return null;
 if(f.replaceWallSpan.y[0]!==0||!(f.replaceWallSpan.y[1]>0&&f.replaceWallSpan.y[1]<b.h))return null;
 return f;
}
export function partGeometry(T,part,frame=null){
 const raw=boxMesh(part,frame),geo=new T.BufferGeometry(),pos=[];
 for(const i of raw.indices)pos.push(...raw.positions.slice(i*3,i*3+3));
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
 const c=new T.Color(part.color),colors=[];
 for(let i=0;i<pos.length;i+=3)colors.push(c.r,c.g,c.b);
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeBoundingSphere();return geo;
}
// Clip just the two original wall triangles against the retained foundation and upper wall.
export function cutFacadeWall(T,geometry,f){
 const p=geometry.attributes.position,n=geometry.attributes.normal,c=geometry.attributes.color;
 const ring=closedRing(f.sourceRing),a=ring[f.edgeIndex],b=ring[f.edgeIndex+1];
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
 const onEdge=v=>Math.abs((v[0]-a[0])*uz-(v[2]-a[1])*ux)<.002&&
  (v[0]-a[0])*ux+(v[2]-a[1])*uz>=-.002&&(v[0]-a[0])*ux+(v[2]-a[1])*uz<=len+.002;
 const read=i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),c.getX(i),c.getY(i),c.getZ(i)];
 const pos=[],norm=[],col=[];let hits=0;
 function emit(poly){for(let j=1;j+1<poly.length;j++)for(const v of [poly[0],poly[j],poly[j+1]]){pos.push(...v.slice(0,3));norm.push(...v.slice(3,6));col.push(...v.slice(6,9));}}
 function clip(poly,y,upper){const out=[];for(let i=0;i<poly.length;i++){
  const v=poly[i],u=poly[(i+1)%poly.length],inside=x=>upper?x[1]>=y:x[1]<=y;
  if(inside(v))out.push(v);
  if(inside(v)!==inside(u)){const t=(y-v[1])/(u[1]-v[1]);out.push(v.map((x,k)=>x+(u[k]-x)*t));}
 }return out;}
 for(let i=0;i<p.count;i+=3){
  const tri=[read(i),read(i+1),read(i+2)];
  if(tri.every(v=>Math.abs(v[4])<.01&&onEdge(v))){hits++;emit(clip(tri,f.replaceWallSpan.y[0],false));emit(clip(tri,f.replaceWallSpan.y[1],true));}
  else emit(tri);
 }
 if(hits!==2)return null;
 const geo=new T.BufferGeometry();
 for(const [key,arr] of [['position',pos],['normal',norm],['color',col]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,3));
 geo.computeBoundingSphere();return geo;
}
export function partBox(part,frame=null){
 const {positions}=boxMesh(part,frame),xs=[],ys=[],zs=[];
 for(let i=0;i<positions.length;i+=3){xs.push(positions[i]);ys.push(positions[i+1]);zs.push(positions[i+2]);}
 return {minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
}
export function partFootprint(part,frame=null){const b=partBox(part,frame);return rectangle(b.minX,b.minZ,b.maxX,b.maxZ);}
export function realmGeometry(T,site){
 const shape=new T.Shape(),ring=closedRing(site.ground.ring);shape.moveTo(ring[0][0],-ring[0][1]);
 for(const [x,z] of ring.slice(1))shape.lineTo(x,-z);shape.closePath();
 const geo=new T.ShapeGeometry(shape).toNonIndexed();geo.rotateX(-Math.PI/2);geo.translate(0,site.ground.top,0);
 const color=new T.Color(site.ground.color),cols=[];for(let i=0;i<geo.attributes.position.count;i++)cols.push(color.r,color.g,color.b);
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeBoundingSphere();return geo;
}
export function canPlaceRealm(site,index,hasSupport){
 const polys=[[closedRing(site.ground.ring)]];
 if(!hasSupport(polys))return 'terrain';
 if(index.conflicts(polys).length)return 'existing footprint or route';
 if(Math.abs(site.ground.top+EXPANDED_OFFSET[1]-EXPANDED_GRADE-.015)>.002)return 'grade';
 return null;
}
