window.grade=({mode,frames})=>{
 const check=(v,s)=>{if(!v)throw Error(s)};
 const phase=name=>frames.filter(f=>f.phase===name),end=name=>phase(name).at(-1);
 check(frames.length===147,'missing samples');
 check(frames.every(f=>f.powered),'Power fixture expired');
 check(frames.every(f=>f.active&&!f.paused&&f.wave===17&&f.visible&&f.focused&&(!f.draw||f.calls>0)&&f.padOnline===(mode==='pad')),'inactive');
 check(frames.every(f=>f.zoom===.9&&f.fov===56&&f.eye[2]===181&&Math.abs(f.ndc[0])<.4&&Math.abs(f.ndc[1])<.4&&Math.abs(f.ndc[2])<1),'framing');
 check(frames.every((f,i)=>!i||Math.abs(f.elapsed-frames[i-1].elapsed-.05)<1e-5),'clock');
 check(frames.every(f=>f.fire===['glide','dive','pull'].includes(f.phase)),'fire continuity');
 check(end('climb').y>215&&end('dive').vy<-50&&end('pull').vy>15,'maneuvers');
 const band=phase('climb').find(f=>f.y>=260);
 return {samples:frames.length,climbY:end('climb').y,secondsTo260:band?band.i*.05:null,
  minVy:Math.min(...frames.map(f=>f.vy)),exitVy:end('pull').vy,shots:end('pull').shots,
  peakScreenY:Math.max(...frames.map(f=>Math.abs(f.ndc[1])))};
};
