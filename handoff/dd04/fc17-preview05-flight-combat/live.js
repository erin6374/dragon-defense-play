// Explicit opt-in, local-only timing and game action observer. No forced simulation.
if(new URLSearchParams(location.search).get('dd04live')==='1'){
 let rows=null,last=0,start=0;
 const save=()=>{
  const file=new Blob([JSON.stringify({version:GAME_VERSION,mode:'manual-unverified',rows})],{type:'application/json'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(file);link.download='DD04-manual-'+Date.now()+'.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  rows=null;
 };
 const sample=now=>{
  if(!rows)return;
  if(now-last>=49&&rows.length<12000){
   last=now;
   const pad=Array.from(readGamepads()||[]).find(p=>p?.connected&&p.mapping==='standard');
   const live=active&&!paused&&document.hasFocus();
   rows.push({ms:Math.round(now-start),wave,active,paused,focused:document.hasFocus(),online:padOnline,
    axes:live&&pad?Array.from(pad.axes).slice(0,4):null,rt:live?pad?.buttons[7]?.value:null,
    stick:[gamepad.stick.x,gamepad.stick.y],aim:padHeading&&[padHeading.x,padHeading.y],
    fire:input.isDown(ACTIONS.FIRE),shots:sessionStats.shots,mega:elapsed<megaFireBreathUntil,
    burst:flightBurst.direction,position:dragon.position.toArray(),vx:dragonVelX,vy:dragonVelY,
    state:aerobatics.pose().state,zoom:camera.zoom,fov:camera.fov,eye:camera.position.toArray()});
  }
  if(rows.length<12000)handle=requestAnimationFrame(sample);
 };
 let handle;
 addEventListener('keydown',e=>{
  if(e.code!=='F8'||e.repeat)return;
  e.preventDefault();
  if(rows){cancelAnimationFrame(handle);save();return}
  rows=[];last=start=performance.now();handle=requestAnimationFrame(sample);
 });
}
