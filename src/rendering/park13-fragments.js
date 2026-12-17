// Bounded, shared structural-fragment pool. Local coordinates relative to
// the Park13 layer root; fixed-step simulation, no per-piece scene objects.
import { integrateFragment } from '../simulation/structural-dynamics.js';

export function createPark13Fragments(T,capacity=256){
 const geometry=new T.BoxGeometry(1,1,1,2,2,2);
 const points=geometry.attributes.position;
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
  const chip=.075*Math.sin(19*x+31*y+47*z);
  points.setXYZ(i,x+chip,y-chip*.6,z+chip*.5);
 }
 geometry.computeVertexNormals();
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:1});
 const mesh=new T.InstancedMesh(geometry,material,capacity);
 mesh.name='Park13 pooled structural fragments';mesh.count=0;mesh.visible=false;
 // Pooled moving instances cannot safely use a stale static bound.
 mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const slots=Array.from({length:capacity},()=>({
  position:new T.Vector3(),velocity:new T.Vector3(),rotation:new T.Euler(),
  spin:new T.Vector3(),size:new T.Vector3(),age:0,life:0,color:0,colorDirty:false
 }));
 const dummy=new T.Object3D(),tint=new T.Color();
 let count=0,serial=0,spawned=0,evicted=0;
 function hash(n){n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return ((n^n>>>16)>>>0)/4294967296;}
 function sync(){
  for(let i=0;i<count;i++){
   const p=slots[i];dummy.position.copy(p.position);dummy.rotation.copy(p.rotation);
   dummy.scale.copy(p.size);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   if(p.colorDirty){
    mesh.setColorAt(i,tint.setHex(p.color));mesh.instanceColor.addUpdateRange(i*3,3);
    mesh.instanceColor.needsUpdate=true;p.colorDirty=false;
   }
  }
  mesh.count=count;mesh.visible=count>0;
  if(count){
   mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16);
   mesh.instanceMatrix.needsUpdate=true;
  }
 }
 function spawn(x,y,z,budget,color=0x95745c,ownerId=null){
  if(![x,y,z,budget].every(Number.isFinite)||budget<=0)return 0;
  const n=Math.min(24,Math.max(4,Math.ceil(budget*110)));
  for(let i=0;i<n;i++){
   const key=++serial,rand=j=>hash(key*19+j),angle=rand(1)*Math.PI*2;
   const beam=i===0&&budget>=.13,slab=i%5===0||beam;
   const speed=(beam?.48:1.4)+rand(2)*(beam?1.25:3);
   let p;if(count<capacity)p=slots[count++];else{
    // Replace the oldest normalized lifetime, retaining a hard memory bound.
    let oldest=0;for(let j=1;j<count;j++)if(slots[j].age/slots[j].life>slots[oldest].age/slots[oldest].life)oldest=j;
    p=slots[oldest];evicted++;
   }
   const span=beam?1.1+Math.min(1.1,budget*2):.18+rand(11)*.60;
   p.position.set(x+(rand(3)-.5)*.7,Math.max(.3,y)+(rand(4)-.5)*.3,z+(rand(5)-.5)*.7);
   p.velocity.set(Math.cos(angle)*speed,beam?-.45:rand(6)*2.7,Math.sin(angle)*speed);
   p.rotation.set((rand(7)-.5)*.55,rand(8)*6,(rand(9)-.5)*.5);
   const turn=(beam?.8:3.4)*rand(10);
   p.spin.set(turn,turn*.83,-turn*.61);
   p.size.set(span,span*(slab?.23:.63),span*(beam?.58:.89));
   Object.assign(p,{age:0,life:4.1+rand(12)*2.4,color,ownerId,colorDirty:true});
   spawned++;
  }
  sync();return n;
 }
 function update(dt){
  if(!count||!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(.1,dt);
  for(let i=count-1;i>=0;i--){
   const p=slots[i];p.age+=dt;
   const resting=integrateFragment(p,dt);
   if(p.age>=p.life||resting&&p.age>=1.4)remove(i);
  }
  sync();
 }
 function clear(){count=0;mesh.count=0;mesh.visible=false;serial=0;spawned=0;evicted=0;}
 function countOwner(id){let n=0;for(let i=0;i<count;i++)if(slots[i].ownerId===id)n++;return n;}
 function remove(i){
  const last=--count,p=slots[i];slots[i]=slots[last];slots[last]=p;
  if(i<last)slots[i].colorDirty=true;
 }
 function clearOwner(id){for(let i=count-1;i>=0;i--)if(slots[i].ownerId===id)remove(i);sync();}
 return {mesh,spawn,update,clear,countOwner,clearOwner,stats:()=>({active:count,capacity,spawned,evicted,drawObjects:count?1:0})};
}
