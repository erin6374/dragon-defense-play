// Shared by the browser driver and offline replay. Fail closed on missing samples.
globalThis.grade=({mode,frames,errors})=>{
 const check=(ok,label)=>{if(!ok)throw Error(label);};
 check(errors.length===0,'page errors: '+errors.join(' | '));
 check(['keyboard','pad'].includes(mode),'input mode');
 const lengths={arm:1,accelerate:10,glide:9,dive:24,pullout:12,reverse:13,release:2,soar:10,coast:4,dip:9,lift:2,redive:4,recover:10};
 const by={};let n=0,peakStep=0,peakX=0,peakY=0,scaleMin=Infinity,scaleMax=0;
 for(const [phase,count] of Object.entries(lengths)){
  by[phase]=[];
  for(let i=1;i<=count;i++){
   const prev=frames[n-1],f=frames[n++],at=phase+' '+i+' ';
   check(f?.phase===phase&&f.i===i,at+'missing or out of order');
   by[phase].push(f);
   if(f.viewport[0]===800&&f.viewport[1]===450&&f.toast.height>0&&phase==='glide')check(f.toast.top<175,at+'center HUD');
   check(f.calls>0&&[f.body,f.head,f.tail].every(a=>a?.length===3&&a.every(Number.isFinite)),at+'render or pose');
   check(f.active&&!f.paused&&f.wave===17&&f.ccGpuReady&&f.focused,at+'inactive game');
   check(f.angles?.length===18&&f.ndc.length===3&&f.eye.length===3&&
    [f.elapsed,f.x,f.y,f.z,f.vx,f.vy,f.floor,f.scale,...f.eye,...f.angles,...f.ndc].every(Number.isFinite),at+'invalid sample');
   check(f.padOnline===(mode==='pad')&&f.fire===['accelerate','glide','dive','pullout','reverse'].includes(phase),at+'input');
   check(f.y>=f.floor-1e-6&&Math.abs(f.floor-15.346666666666668)<1e-5,at+'flight floor');
   check(f.visible&&f.zoom===.9&&f.fov===56&&f.eye[2]===181&&Math.abs(f.ndc[2])<1,at+'camera/rig');
   peakX=Math.max(peakX,Math.abs(f.ndc[0]));peakY=Math.max(peakY,Math.abs(f.ndc[1]));
   // Scaled unit height divided by camera-space depth for the fixed city pitch.
   const size=f.scale/(166*(f.eye[2]-f.z)+23*(f.eye[1]-f.y));
   scaleMin=Math.min(scaleMin,size);scaleMax=Math.max(scaleMax,size);
   if(prev){
    check(Math.abs(f.elapsed-prev.elapsed-.05)<.0001,at+'simulation cadence');
    peakStep=Math.max(peakStep,...f.angles.map((a,j)=>Math.abs(a-prev.angles[j])));
   }
  }
 }
 check(n===frames.length,'extra frames');
 check(by.soar.every(f=>f.vx<0&&f.stick[0]===0)&&by.soar.at(-1).vy>10,'unintentional bank');
 check(by.dip.at(-1).vy<0&&by.recover.at(-1).vy>0,'repeated pullout');
 const last=a=>a[a.length-1],{accelerate:a,glide:g,dive:d,pullout:p,reverse:r}=by;
 const retention=last(g).vx/last(a).vx,minVy=Math.min(...d.map(f=>f.vy));
 check(a[0].vx>0&&a[3].vx>18&&last(a).vx>=30&&a.every((f,j)=>!j||f.vx>=a[j-1].vx-.01),'acceleration');
 check(retention>.75&&retention<1&&g.every(f=>f.vx>0),'glide retention');
 check(minVy<-45&&last(d).y<g[8].y-35&&last(d).vx>last(g).vx,'dive');
 check(last(p).vy>36&&last(p).vy<=38.001,'committed climb authority');
 check(last(p).vy>0&&last(p).y>last(d).y&&last(p).vx>last(g).vx,'pullout');
 check(last(r).vx<0,'reversal');
 if(mode==='pad')check(a[3].aim?.[0]>.9&&last(r).aim?.[0]<-.9&&last(g).stick.every(v=>v===0),'dual stick');
 check(peakX<.4&&peakY<.4&&scaleMax/scaleMin<1.02,'framing');
 for(const part of ['body','head','tail']){
  const movement=frames.slice(1).map((f,i)=>Math.max(...f[part].map((a,j)=>Math.abs(a-frames[i][part][j]))));
  check(Math.max(...movement)>.001&&Math.max(...movement)<.85,part+' continuity');
 }
 check(peakStep<=.6001,'joint jump');
 const span=j=>{const v=frames.map(f=>f.angles[j]);return Math.max(...v)-Math.min(...v);};
 const wings=[0,9].map(k=>Math.max(...Array.from({length:9},(_,j)=>span(k+j))));
 check(Math.min(...wings)>.15,'frozen wing');
 return {samples:n,vx200ms:a[3].vx,glideRetention:retention,minVy,pulloutVy:last(p).vy,
  reverseSeconds:r.find(f=>f.vx<0).i*.05,peakX,peakY,apparentScaleRatio:scaleMax/scaleMin,peakStep,wings};
};
