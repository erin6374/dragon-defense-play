// D07 pilot: visual terminal rubble, not structural support or a new collision body.
// A01-reviewed owner IDs only. Bounded static batches: 72 pieces maximum, 2 draws.
const PILOTS=Object.freeze({'park13-1012856':24,'park13-1003184':48});
const CAPACITY=72;
function rng(id){let s=2166136261;for(const ch of id)s=Math.imul(s^ch.charCodeAt(0),16777619);return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
function inside(r,x,z){let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[c,d]=r[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes;}return yes;}
function edgeDistance(r,x,z){let min=Infinity;for(let i=0,j=r.length-1;i<r.length;j=i++){
 const [a,b]=r[j],[c,d]=r[i],u=c-a,v=d-b,l=u*u+v*v,t=l?Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/l)):0;
 min=Math.min(min,Math.hypot(x-a-u*t,z-b-v*t));
}return min;}
export function makeTerminalRubble(record){
 const count=PILOTS[record.id];if(!count)return [];
 const pts=record.polys.flat(2),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),loX=Math.min(...xs),hiX=Math.max(...xs),loZ=Math.min(...zs),hiZ=Math.max(...zs);
 const random=rng(record.id),large=count===48,pieces=[],colors=[0x8a6755,0xa58a73,0x777473,0xb1a18e,0x625b54,0x9a5943];
 // Conservative circumscribed horizontal footprint, including holes and yaw.
 for(let k=0;k<count;k++){
  for(let tries=0;tries<256;tries++){
   const w=(large?.8:.38)+random()*(large?2.4:1.05),d=w*(.55+random()*.6),h=(large?.35:.18)+random()*(large?1.05:.65);
   const x=loX+(hiX-loX)*random(),z=loZ+(hiZ-loZ)*random(),rad=Math.hypot(w,d)*.5+.025;
   if(!record.polys.some(([outer,...holes])=>inside(outer,x,z)&&!holes.some(r=>inside(r,x,z))&&[outer,...holes].every(r=>edgeDistance(r,x,z)>=rad)))continue;
   pieces.push({x,z,y:record.height*.025+h*.5,w,h,d,yaw:random()*Math.PI*2,color:colors[Math.floor(random()*colors.length)],kind:k%3===0?'angular':'slab'});break;
  }
 }
 return pieces;
}
export function createPark13Rubble(T){
 const root=new T.Group(),owners=new Map(),dummy=new T.Object3D(),tint=new T.Color();
 root.name='Park13 terminal rubble pilot';
 const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:1});
 const meshes={slab:new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,CAPACITY),angular:new T.InstancedMesh(new T.TetrahedronGeometry(.65),mat,CAPACITY)};
 for(const [kind,m] of Object.entries(meshes)){m.name='Park13 persistent '+kind;m.count=0;m.visible=false;m.frustumCulled=false;root.add(m);}
 function sync(){
  const counts={slab:0,angular:0};
  for(const id of [...owners.keys()].sort())for(const p of owners.get(id)){
   const m=meshes[p.kind],i=counts[p.kind]++;dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,tint.setHex(p.color));
  }
  for(const [kind,m] of Object.entries(meshes)){m.count=counts[kind];m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
 }
 function set(record,terminal){
  if(!PILOTS[record.id])return;
  if(terminal){if(owners.has(record.id))return;owners.set(record.id,makeTerminalRubble(record));}
  else if(!owners.delete(record.id))return;
  sync();
 }
 function clear(){owners.clear();sync();}
 return {root,set,clear,describe:id=>{const p=owners.get(id)??[];return {count:p.length,signature:JSON.stringify(p),kinds:[...new Set(p.map(x=>x.kind))]};},stats:()=>({owners:owners.size,pieces:meshes.slab.count+meshes.angular.count,capacity:CAPACITY,allocatedInstances:CAPACITY*2,drawObjects:Object.values(meshes).filter(m=>m.visible).length,triangles:12*meshes.slab.count+4*meshes.angular.count,collisionBodies:0})};
}
