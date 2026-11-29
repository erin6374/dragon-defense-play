// Provisional aerial-informed pitched roof SURFACE prototype.
// Not imported by the game. Caller must provide reviewed axis/eave drop,
// close the gables/walls, and verify collision/destruction before integration.
// No source polygons, heights, or per-building identities are modified.
const EPS=1e-9;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function clip(triangle,axis,ridge,side){
 const out=[];
 for(let i=0;i<triangle.length;i++){
  const a=triangle[i],b=triangle[(i+1)%triangle.length],da=side*(a[axis]-ridge),db=side*(b[axis]-ridge);
  if(da>=0)out.push(a);
  if((da<0&&db>0)||(da>0&&db<0)){
   const t=da/(da-db);
   const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];p[axis]=ridge;out.push(p);
  }
 }
 return out;
}
export function provisionalRoofSurface(T,poly,height,{ridgeAxis='x',eaveDrop}={}){
 if(!Array.isArray(poly)||!poly.length||!Number.isFinite(height)||!Number.isFinite(eaveDrop)||eaveDrop<=0||eaveDrop>=height||!['x','z'].includes(ridgeAxis))throw Error('Invalid roof profile');
 const rings=poly.map(r=>{
  const p=r.map(([x,z])=>new T.Vector2(x,z));
  if(p[0]?.equals(p.at(-1)))p.pop();
  if(p.length<3||p.some(v=>!Number.isFinite(v.x)||!Number.isFinite(v.y)))throw Error('Invalid source ring');
  return p;
 });
 const axis=ridgeAxis==='x'?1:0,outer=rings[0];
 const coords=outer.map(p=>axis===0?p.x:p.y),lo=Math.min(...coords),hi=Math.max(...coords),ridge=(lo+hi)/2;
 if(hi-lo<EPS)throw Error('Degenerate roof span');
 const faces=T.ShapeUtils.triangulateShape(outer,rings.slice(1));
 const vertices=rings.flat().map(p=>[p.x,p.y]),positions=[];
 const roofY=p=>height-eaveDrop*Math.min(1,Math.abs(p[axis]-ridge)/((hi-lo)/2));
 let projectedArea=0;
 for(const face of faces){
  const tri=face.map(i=>vertices[i]);
  for(const side of [-1,1]){
   const p=clip(tri,axis,ridge,side);
   for(let j=1;j<p.length-1;j++){
    const a=p[0],b=p[j],c=p[j+1],signed=cross(a,b,c);
    if(Math.abs(signed)<EPS)continue;
    projectedArea+=Math.abs(signed)/2;
    for(const v of signed>0?[a,c,b]:[a,b,c])positions.push(v[0],roofY(v),v[1]);
   }
  }
 }
 if(!positions.length)throw Error('Empty roof surface');
 return {positions,projectedArea,ridge,ridgeAxis,eave:height-eaveDrop,height};
}

// Close the surface using its actual triangulation boundary, including
// ridge intersections and courtyards. The bottom repeats the roof's XY
// triangulation so matching edge splits cannot leave T-junctions.
// Keys weld floating-point equivalents; returned coordinates are unchanged.
const roofKey=p=>p.map(v=>Math.round(v*1e7)).join(',');
export function provisionalRoofSolid(T,poly,height,options){
 const roof=provisionalRoofSurface(T,poly,height,options);
 const edges=new Map(),wallPositions=[],basePositions=[];
 const base=p=>[p[0],0,p[2]];
 for(let i=0;i<roof.positions.length;i+=9){
  const t=[roof.positions.slice(i,i+3),roof.positions.slice(i+3,i+6),roof.positions.slice(i+6,i+9)];
  basePositions.push(...base(t[0]),...base(t[2]),...base(t[1]));
  for(let j=0;j<3;j++){
   const a=t[j],b=t[(j+1)%3],ka=roofKey(a),kb=roofKey(b);
   if(ka===kb)throw Error('Degenerate welded roof edge');
   const key=ka<kb?ka+'|'+kb:kb+'|'+ka;
   const prior=edges.get(key);
   if(!prior)edges.set(key,{a,b,ka,kb,count:1});
   else{
    if(prior.count!==1||prior.ka!==kb||prior.kb!==ka)throw Error('Nonmanifold roof triangulation');
    prior.count++;
   }
  }
 }
 for(const {a,b,count} of edges.values())if(count===1){
  const a0=base(a),b0=base(b);
  wallPositions.push(...b,...a,...a0,...b,...a0,...b0);
 }
 return {...roof,wallPositions,basePositions,solidPositions:[...roof.positions,...wallPositions,...basePositions]};
}
export function inspectRoofSolid(positions){
 const edges=new Map();let volume=0,degenerate=0;
 for(let i=0;i<positions.length;i+=9){
  const a=positions.slice(i,i+3),b=positions.slice(i+3,i+6),c=positions.slice(i+6,i+9);
  const u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(Math.hypot(...n)<1e-10)degenerate++;
  volume+=(a[0]*n[0]+a[1]*n[1]+a[2]*n[2])/6;
  const keys=[a,b,c].map(roofKey);
  for(let j=0;j<3;j++){
   const k=keys[j],l=keys[(j+1)%3],key=k<l?k+'|'+l:l+'|'+k;
   const entry=edges.get(key)??{count:0,balance:0};
   entry.count++;entry.balance+=k<l?1:-1;edges.set(key,entry);
  }
 }
 return {triangles:positions.length/9,volume,degenerate,openEdges:[...edges.values()].filter(e=>e.count!==2||e.balance!==0).length};
}
