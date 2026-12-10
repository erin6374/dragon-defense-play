export function generateStreetAssets(dataset, omission){
 const offset=[255.88,-.34,22.06],held=new Map(omission.roads.omitted.map(x=>[x.id,x])),heldLots=new Set(omission.openSpaces.omitted.map(x=>x.id));
 const roads=[],sidewalks=[],routes=[],parking=[],roadHolds=[],lotHolds=[],ends=new Map(),grid=new Map(),cell=20;
 const bounds=p=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))];
 const cells=b=>{const out=[];for(let x=Math.floor(b[0]/cell);x<=Math.floor(b[2]/cell);x++)for(let z=Math.floor(b[1]/cell);z<=Math.floor(b[3]/cell);z++)out.push(x+","+z);return out};
 const reserve=(p)=>{const b=bounds(p);for(const k of cells(b)){if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b)}};
 const blocked=p=>{const b=bounds(p);return cells(b).some(k=>(grid.get(k)||[]).some(a=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1]))};
 const rect=(x,z,w,h)=>[[x-w/2,z-h/2],[x+w/2,z-h/2],[x+w/2,z+h/2],[x-w/2,z+h/2]];
 const ring=(x,z,w,h,yaw)=>rect(0,0,w,h).map(([a,b])=>[x+a*Math.cos(yaw)+b*Math.sin(yaw),z-a*Math.sin(yaw)+b*Math.cos(yaw)]);
 const inside=(p,r)=>{let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [x,z]=r[i],[a,b]=r[j];if((z>p[1])!==(b>p[1])&&p[0]<(a-x)*(p[1]-z)/(b-z)+x)v=!v}return v};
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const intersects=(a,b,c,d)=>Math.max(a[0],b[0])>=Math.min(c[0],d[0])&&Math.max(c[0],d[0])>=Math.min(a[0],b[0])&&Math.max(a[1],b[1])>=Math.min(c[1],d[1])&&Math.max(c[1],d[1])>=Math.min(a[1],b[1])&&cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0;
 const contained=(p,r)=>p.every(q=>inside(q,r))&&!p.some((a,i)=>r.some((c,j)=>intersects(a,p[(i+1)%p.length],c,r[(j+1)%r.length])));
 const addEnd=(x,z,ux,uz,w)=>{const k=Math.round(x/3)+","+Math.round(z/3);if(!ends.has(k))ends.set(k,[]);ends.get(k).push({x,z,ux,uz,w})};
 const trim=(x,z,ux,uz)=>{let m=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const e of ends.get((Math.round(x/3)+a)+","+(Math.round(z/3)+b))||[])if(Math.hypot(e.x-x,e.z-z)<=4&&Math.abs(e.ux*ux+e.uz*uz)<.72)m=Math.max(m,e.w/2+.4);return m};
 const tr=(id,x,y,z,w,h,len,yaw,material)=>({id,meshId:"unit-box",materialId:material,position:[x,y,z],scale:[w,h,len],yaw});
 for(const b of dataset.buildings)if(b.p?.length>=3)reserve(b.p);
 for(const r of dataset.railways){const len=Math.hypot(r.x1-r.x0,r.z1-r.z0);if(len>0)reserve(ring((r.x0+r.x1)/2,(r.z0+r.z1)/2,6,len+2,Math.atan2(r.x1-r.x0,r.z1-r.z0)))}
 for(const r of dataset.roads){const len=Math.hypot(r.x1-r.x0,r.z1-r.z0);if(len>=1){addEnd(r.x0,r.z0,(r.x1-r.x0)/len,(r.z1-r.z0)/len,r.w);addEnd(r.x1,r.z1,(r.x1-r.x0)/len,(r.z1-r.z0)/len,r.w)}}
 dataset.roads.forEach((r,i)=>{
 const id="road-"+i,len=Math.hypot(r.x1-r.x0,r.z1-r.z0),x=(r.x0+r.x1)/2,z=(r.z0+r.z1)/2,yaw=Math.atan2(r.x1-r.x0,r.z1-r.z0);
 if(len>0)reserve(ring(x,z,r.w+7.4,len+2,yaw));
 if(held.has(id)||len<.5){roadHolds.push({id,reason:held.get(id)?.reason||"short",endpoints:[[r.x0,r.z0],[r.x1,r.z1]]});return}
 const ux=(r.x1-r.x0)/len,uz=(r.z1-r.z0)/len;
 roads.push(tr(id,x,-.06,z,r.w,.36,len+.8,yaw,"expanded-asphalt"));
 routes.push({id,name:r.name,highway:r.hw,width:r.w,points:[[r.x0,r.z0],[r.x1,r.z1]],direction:"unknown",liveAdmissionRequired:true});
 if((x< -718||x>388||z< -112||z>6)&&r.w>=9&&len>=8){const t0=trim(r.x0,r.z0,ux,uz),t1=trim(r.x1,r.z1,ux,uz),l=len-t0-t1;if(l>=2.2){const shift=(t0-t1)/2,off=r.w/2+1.35;for(const side of [-1,1])sidewalks.push(tr(id+":walk:"+side,x+ux*shift+side*Math.cos(yaw)*off,-.04,z+uz*shift-side*Math.sin(yaw)*off,2.7,.36,l+.1,yaw,"expanded-concrete"))}}
 });
 // Preserve protected foreground and all omitted lots. No assumed driveway or elevation.
 reserve(rect((-718+388)/2,(-120+8.5)/2,1106,128.5));
 for(const lot of dataset.openSpaces.filter(x=>x.kind==="parking-lot")){
 if(heldLots.has(lot.id)||/garage/i.test(lot.name||"")){lotHolds.push({id:lot.id,reason:"omitted or garage"});continue}
 const [x0,z0,x1,z1]=bounds(lot.p);let n=0;
 // Sparse candidate rows leave 8m between stall rows and 3m perimeter. Actual driveways unknown.
 for(let z=Math.ceil((z0+4)/13)*13;z<=z1-4;z+=13)for(let x=Math.ceil((x0+3)/3.2)*3.2;x<=x1-3;x+=3.2){
 const clearance=rect(x,z,3.1,6.4);if(!contained(rect(x,z,8.1,11.4),lot.p)||blocked(clearance))continue;
 parking.push({id:lot.id+":slot:"+Math.round(x*100)+":"+Math.round(z*100),sourceId:lot.id,positionXZ:[x,z],yaw:0,footprint:rect(x,z,2.6,5.4),clearance,meshId:"unit-box",materialId:"parking-marking",status:"candidate",requires:["live owner/route clearance","driveway verification","measured terrain","lot admission"]});reserve(clearance);n++;
 }
 if(!n)lotHolds.push({id:lot.id,reason:"no conservative source-clear slot"});
 }
 return {schema:1,units:"metres",coordinateSpace:"viewer-local",rootOffset:offset,sourceRef:"960cdc174240706ecc1fdfd111d788839c5f500b",sourceBlob:"44485d26bc7510e0f26075312eee837de328aaab",roadAdmission:"historical R01 omission ledger; not live",roads,sidewalks,routes,parking,roadHolds,lotHolds,materials:{"expanded-asphalt":{color:0x45494d,roughness:.88,metalness:.04},"expanded-concrete":{color:0xb0ada1,roughness:.92,metalness:.02},"parking-marking":{color:0xffffff}},lod:{road:"shared unit box; preserve full source length",parking:"consumer vehicle LOD; no mesh duplication"},unity:{position:"apply rootOffset once; reflect z for left-handed import",yaw:"negate for reflected z",scale:"metres",parkingElevation:null}};
}
