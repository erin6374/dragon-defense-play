export function buildInspectionSuite(dataset,assets){
 const offset=assets.rootOffset,world=p=>[p[0]+offset[0],p[1]+offset[1],p[2]+offset[2]],scenarios=[],used=new Set();
 const landmarks=dataset.buildings.filter(b=>b.name&&Math.abs(b.cz)<220&&b.h>2).sort((a,b)=>a.cx-b.cx||a.id.localeCompare(b.id));
 const eligible=assets.routes.filter(r=>Math.hypot(r.points[1][0]-r.points[0][0],r.points[1][1]-r.points[0][1])>=8);
 function nearest(x,z,side){
 let best=null;for(const r of eligible){const [a,b]=r.points,dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(.15,Math.min(.85,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))),p=[a[0]+t*dx,a[1]+t*dz];if(side&&Math.sign(p[1])!==side)continue;const distance=Math.hypot(p[0]-x,p[1]-z);if(!best||distance<best.distance)best={r,p,t,distance};}return best;
 }
 function add(id,hit,target,kind){
 if(!hit||used.has(id))return;used.add(id);const [a,b]=hit.r.points,dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),t=hit.t;
 const samples=[Math.max(.05,t-12/len),t,Math.min(.95,t+12/len)].map((q,i)=>({timeSeconds:i*3,position:world([a[0]+q*dx,2.1,a[1]+q*dz]),lookAt:world(target)}));
 scenarios.push({id,kind,routeId:hit.r.id,routeDirection:"camera-only",side:hit.p[1]<0?"negative-z":"positive-z",sourceTargetId:target[3]||null,samples,passes:["day","night"],durationSeconds:6,requirements:["canonical geometry active","source target visible or occlusion reported","finite camera matrices","no fatal page errors"],requiresLiveRoute:true});
 }
 for(const side of [-1,1])for(let x=-1100;x<=850;x+=150){const hit=nearest(x,side*40,side);if(hit)add("corridor:"+side+":"+x,hit,[hit.p[0],4,side*15],"corridor");}
 for(const b of landmarks){const hit=nearest(b.cx,b.cz,Math.sign(b.cz));if(hit&&hit.distance<120)add("landmark:"+b.id,hit,[b.cx,Math.min(8,b.h*.45),b.cz,b.id],"landmark");}
 for(const p of assets.parking){if(used.has("lot:"+p.sourceId))continue;const [x,z]=p.positionXZ;const hit=nearest(x,z,Math.sign(z));if(hit&&hit.distance<150)add("lot:"+p.sourceId,hit,[x,1,z,p.sourceId],"parking");}
 return {schema:1,coordinateSpace:"game-world-metres",sourceOffset:offset,scenarioCount:scenarios.length,scenarios};
}
export function sampleInspection(s,t){const a=s.samples;const n=Math.max(0,Math.min(s.durationSeconds,t));const i=n<=3?0:1,u=(n-a[i].timeSeconds)/3;return {position:a[i].position.map((x,j)=>x+(a[i+1].position[j]-x)*u),lookAt:a[i].lookAt.slice()};}
