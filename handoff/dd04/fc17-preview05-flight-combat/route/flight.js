(()=>{
 const mode=new URLSearchParams(location.search).get('dd04');
 if(!['keyboard','pad'].includes(mode))return;
 const pad={connected:true,mapping:'standard',id:'DD04 simulated Xbox',index:0,axes:[0,0,0,0],
 buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const held=new Set(),frames=[],errors=[],sleep=t=>new Promise(r=>setTimeout(r,t));
 const send=data=>fetch('/dd04-result',{method:'POST',body:JSON.stringify(data)});
 addEventListener('error',e=>errors.push(String(e.message)));
 addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
 function control(x,y,fire){
  if(mode==='pad'){
   const length=Math.hypot(x,y)||1;
   pad.axes=[x/length,-y/length,fire?(x<0?-1:1):0,0];
   pad.buttons[7]={pressed:fire,value:+fire};return;
  }
  for(const [code,on] of Object.entries({KeyD:x>0,KeyA:x<0,KeyW:y>0,KeyS:y<0,Space:fire})){
   if(held.has(code)===on)continue;
   window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,key:code==='Space'?' ':code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));
   if(on)held.add(code);else held.delete(code);
  }
 }
 async function wait(test,name){
  const end=performance.now()+360000;
  while(!test()){if(performance.now()>end)throw Error('Timeout '+name);await sleep(100);}
 }
 async function run(){
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>mode==='pad'?[pad]:[]});
  await wait(()=>window.__DD_QA&&window.dd04Read,'QA');
  const a=window.__DD_QA.start(17,{seed:1704,guardian:true});
  if(!a.ok)throw Error(a.error);
  await wait(()=>dd04Read().ccGpuReady&&dd04Read().active,'City');
  await sleep(600);
  for(const name of ['mega_fire_breath','super_speed'])if(!window.__DD_QA.activatePowerup(name).ok)throw Error(name);
  for(const [phase,n,x,y,angle,burst=false] of [
   ['arm',1,0,0,0],['climb',48,0,1,0],['approach',13,1,1,45],['bank',14,-1,1,135],
   ['soar',6,0,0,90],['dive',23,-1,-1,-90],['burst',5,-1,-1,0,true],['pull',15,1,1,90],['release',4,0,0,0]
  ]){
   const fire=!['release','arm'].includes(phase);
   control(x,y,fire);
   const t=angle*Math.PI/180;
   if(mode==='pad'){
    pad.buttons[5]={pressed:burst,value:+burst};
    if(fire){pad.axes[2]=Math.cos(t);pad.axes[3]=-Math.sin(t)}
   }else{
    if(fire)window.dispatchEvent(new PointerEvent('pointermove',{clientX:innerWidth/2+180*Math.cos(t),clientY:innerHeight/2-180*Math.sin(t)}));
    if(burst||phase==='pull')window.dispatchEvent(new KeyboardEvent(burst?'keydown':'keyup',{code:'ShiftLeft',key:'Shift',bubbles:true}));
   }
   for(let i=1;i<=n;i++){
    window.skipDraw=i!==n||!['bank','dive','burst','pull'].includes(phase);
    window.renderFrame(null,.05);
    const f={phase,i,angle,...dd04Read()};frames.push(f);
    if(!window.skipDraw)await send({phase,i,png:captureAir()});
    if(i%12===0)await sleep(0);
   }
  }
 }
 addEventListener('load',async()=>{
  try{await run();if(location.search.includes("highProbe=1")){const h=highProbe();for(const phase of ["original","revised"]){await send({phase,i:0,png:h[phase]});await sleep(250)}frames.at(-1).probe=[h.intensity,h.height]}}catch(e){errors.push(String(e)+' '+e.stack)}
  const report={mode,frames,errors,seed:1704,userAgent:navigator.userAgent};
  try{window.grade(frames,mode)}catch(e){errors.push(String(e))}
  report.status=errors.length?'FAIL':'PASS';await send(report);
 });
})();
