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
  const end=performance.now()+300000;
  while(!test()){if(performance.now()>end)throw Error('Timeout '+name);await sleep(100);}
 }
 async function run(){
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>mode==='pad'?[pad]:[]});
  await wait(()=>window.__DD_QA&&window.dd04Read,'QA');
  const a=window.__DD_QA.start(17,{seed:1704,guardian:true});
  const toast=document.getElementById('toast');
  await send({width:innerWidth,height:innerHeight,top:getComputedStyle(toast).top,match:matchMedia('(max-height:600px)').matches,sheet:[...document.styleSheets].slice(-5).map(x=>[x.href?.slice(-35),x.cssRules.length]),style:toast.style.cssText});
  for(const sheet of document.styleSheets)for(const rule of sheet.cssRules)if(rule.cssText.includes('214px'))await send({rule:rule.cssText.slice(0,300)});
  if(!a.ok)throw Error(a.error);
  await wait(()=>window.__AGFC03?.map?.isLoaded?.()&&window.__AGFC03.isActive()&&dd04Read().ccGpuReady,'Center City');
  await sleep(750);
  if(!window.__DD_QA.activatePowerup("mega_fire_breath").ok)throw Error("Mega fixture failed");
  if(!window.__DD_QA.activatePowerup("super_speed").ok)throw Error("Super Speed fixture failed");
  for(const [phase,count,x,y,fire] of [
   ['arm',1,0,0,false],['climb',100,0,1,false],['glide',10,1,0,true],
   ['dive',20,1,-1,true],['pull',12,1,1,true],['release',4,0,0,false]
  ]){
   control(x,y,fire);

   for(let i=1;i<=count;i++){
    window.dd04SkipDraw=i!==count;
    window.renderFrame(null,.05);
    const f={phase,i,draw:!window.dd04SkipDraw,...dd04Read()};frames.push(f);
    if(i%10===0||i===count)await send({mode,phase,i,top:f.toast.top,vx:f.vx,vy:f.vy,y:f.y,fire:f.fire,visible:f.visible,ndc:f.ndc,elapsed:f.elapsed,errors});
    if(i===count){document.title='SHOT '+phase;await sleep(450);if(window.dd04Capture)await window.dd04Capture(phase);}
    else if(i%10===0)await sleep(0);
   }
  }
 }
 addEventListener('load',async()=>{
  try{await run();}catch(e){errors.push(String(e)+' '+e.stack);}
  finally{control(0,0,false);delete navigator.getGamepads;}
  const report={mode,seed:1704,userAgent:navigator.userAgent,utc:new Date().toISOString(),frames,errors};
  try{report.metrics=window.grade(report);}catch(e){errors.push(String(e));}
  report.status=errors.length?'FAIL':'PASS';
  window.__DD04Flight=report;await send(report);document.title=report.status+' '+mode;
 });
})();
