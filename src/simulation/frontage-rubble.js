import {containsParcel} from './viewer-parcels.js';

// Optional projection of AG's existing owner pieces. No state, new meshes,
// timers, collision proxies or capacity changes. Coordinates are world-space.
export function fitFrontageRubble(owner,pieces,structuralVol){
 if(!owner.viewerParcel||!pieces.length||!Number.isFinite(structuralVol)||structuralVol<=0)return pieces;
 const volume=pieces.reduce((s,p)=>s+p.w*p.d*p.h,0);
 if(!(volume>0))return pieces;
 const scale=Math.max(1,Math.min(1.8,Math.cbrt(.48*structuralVol/volume)));
 const cells=new Map(),anchors=(owner.slabs??[]).filter(s=>s.floor===0).map(s=>s.original.position);
 return pieces.map((p,i)=>{
  let x=p.x,z=p.z;
  if(!containsParcel(owner,x,z)){
   if(!anchors.length)return p;
   ({x,z}=anchors[i%anchors.length]);
  }
  const w=p.w*scale,d=p.d*scale,h=p.h*scale;
  const key=Math.floor(x/2)+','+Math.floor(z/2);
  const base=Math.min(owner.h*.22,cells.get(key)??0);
  cells.set(key,base+h*.72);
  return {...p,x,z,w,d,h,y:base+h*.46,volume:w*d*h};
 });
}

// A side elevation has its thin axis along X, unlike street-facing panels.
// Rotate toward the lot as the lower edge makes contact, then allow sleep.
export function tipSidePanel(p,ground,extent,dt){
 if(p.type!=='wall'||p.size.y<=2*p.size.x||p.size.x>=p.size.z||p.size.y>2*p.size.z||
    p.position.y-extent(p)>ground+.04||Math.abs(p.rotation.z)>=1.49)return false;
 const direction=p.original.position.x<p.building.x?-1:1;
 p.rotation.z+=direction*Math.min(dt*2.25,Math.PI/2-direction*p.rotation.z);
 p.spin.z=0;p.position.y=ground+extent(p);
 return true;
}
