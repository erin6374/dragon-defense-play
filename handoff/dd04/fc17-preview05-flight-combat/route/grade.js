window.grade=(frames,mode)=>{
 const check=(b,m)=>{if(!b)throw Error(m)};
 check(frames.length===129,'samples');
 check(frames.every(f=>f.active&&!f.paused&&f.focused&&f.visible&&f.padOnline===(mode==='pad')&&f.mega),'active');
 check(frames.every(f=>f.zoom===.9&&f.fov===56&&f.eye[2]===181&&Math.abs(f.ndc[0])<.4&&Math.abs(f.ndc[1])<.4),'camera');
 check(frames.filter(f=>f.phase==='burst').some(f=>f.dash),'burst');
 check(frames.every((f,i)=>!i||f.phase==='release'||(f.fire&&f.shots>frames[i-1].shots)),'fire continuity');
};
