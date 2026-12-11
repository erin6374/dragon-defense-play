export function buildInteriorReplacements(facades){
 const groups=[],materials={};for(const f of facades)for(let i=0;i<f.parts.length;i++){const p=f.parts[i];if(p.role!=="generic-interior-backing")continue;const [u,y,n]=p.center,[w,h,d]=p.size;if(w<.8||h<1.2||d<.04)continue;
 const id=f.id+":interior-panel:"+i;const parts=[];const add=(role,x,yy,z,ww,hh,dd,color,nightEmissive=0)=>{const key="interior-panel:"+color.toString(16)+":"+nightEmissive;materials[key]={color,roughness:.86,metalness:0,nightEmissive};parts.push({id:id+":"+parts.length,role,center:[x,yy,z],size:[ww,hh,dd],materialId:key,meshId:"unit-box",color,nightEmissive})};
 // Replace only existing shallow display backing volume; no invented floor plan or encroachment into the glazing gap.
 const base=.012,lo=y-h/2,hi=y+h/2,nn=n-d/2+base/2;add("back-wall",u,y,nn,w,h,base,p.color,0);
 const trim=.06,front=n+d/2-.012;add("lower-display-trim",u,lo+trim/2,front,w,trim,.024,0x756653);
 add("upper-display-trim",u,hi-trim/2,front,w,trim,.024,0x756653);
 const count=Math.max(1,Math.min(4,Math.floor(w/.65)));for(let k=0;k<count;k++){const x=u-w/2+(k+.5)*w/count;add("illuminated-display-panel",x,y,front,w/count*.72,h*.64,.024,0xd7c7a4,.42);add("display-panel-header",x,hi-.16,front,w/count*.72,.05,.024,0xffe4b8,.65)}
 groups.push({id,sourceId:f.id,sourceRing:f.sourceRing,sourceHeight:f.sourceHeight,edgeIndex:f.edgeIndex,frame:{origin:f.origin,tangent:f.tangent,outward:f.outward},priorPhase:"A01",priorPartIndex:i,priorPart:p,parts,activation:"exact active original backing range, active opening, no competing replacement, owner and clearance verified; generic display, not surveyed interior",lod:"near only; far retains original backing"});
 }return {schema:1,coordinateSpace:"facade-local-metres",rootOffset:[255.88,-.34,22.06],groups,materials};
}
