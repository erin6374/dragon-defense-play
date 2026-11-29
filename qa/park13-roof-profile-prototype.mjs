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
