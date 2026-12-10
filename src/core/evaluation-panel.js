import {strToU8,zipSync} from 'three/addons/libs/fflate.module.js';
import {damageStages,evaluationBaseline,evaluationScenarios,selectEvaluationScenarios} from './evaluation-scenarios.js';

const evidenceLimit=24*1024*1024;
const pauseForUi=()=>new Promise(resolve=>setTimeout(resolve,0));

export function installEvaluationPanel(panel,{qa,renderer,camera,telemetry,startupTrace}){
 panel.dataset.featureBenchmarks='';
 const section=document.createElement('section');
 const heading=document.createElement('h3');heading.textContent='Feature benchmarks';
 const full=document.createElement('button');full.type='button';full.textContent='Run Full Benchmark';
 const recent=document.createElement('button');recent.type='button';recent.textContent='Run New Features';
 const individual=document.createElement('button');individual.type='button';individual.textContent='Run selected scenario';
 const select=document.createElement('select');select.setAttribute('aria-label','Benchmark scenario');
 for(const {id,label} of evaluationScenarios.filter(item=>item.panel))select.add(new Option(label,id));
 const status=document.createElement('p');status.setAttribute('role','status');
 status.textContent='Runs a seeded scenario in this developer tab and downloads its local evidence.';
 section.append(heading,recent,full,select,individual,status);
 panel.append(section);
 const controls=[recent,full,individual,select];

 async function run(mode){
  const files={};let bytes=0;
  const results=[];
  const get=id=>document.getElementById(id);
  const step=frames=>qa.advanceSimulation(frames);
  function start(wave){
   window.__DD_BENCH_RESEED(20261201);
   const result=qa.start(wave);
   if(!result.ok)throw Error(result.error);
   qa.closeCinematic();
  }
  async function capture(name){
   const started=performance.now();
   qa.renderFrame(null,0);
   const cpuMs=performance.now()-started;
   const blob=await new Promise(resolve=>renderer.domElement.toBlob(resolve,'image/png'));
   if(!blob||!blob.size||bytes+blob.size>evidenceLimit)throw Error('Screenshot exceeded the evidence budget');
   const file=name+'.png';
   files[file]=new Uint8Array(await blob.arrayBuffer());bytes+=blob.size;
   return {file,cpuMs,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
  }
  const scenarios={
   async launch(){
    const data=telemetry().provenance.architecture;
    if(data.admittedExpandedRecords!==8517||data.a04ReplacementGroups!==1007)throw Error('Default architecture admission changed');
    return {data,startup:startupTrace(),frames:[await capture('launch')]};
   },
   async destruction(){
    start(1);
    get('start-sandbox-direct').click();
    const owner=get('dd-t01-owner');
    if(owner.options.length!==24)throw Error('Building inventory changed');
    owner.value='park13-1000688';owner.dispatchEvent(new Event('change',{bubbles:true}));
    get('dd-t01-focus').click();
    const frames=[await capture('building-intact')],stages=[];
    for(const damage of damageStages){
     get(damage===5?'dd-t01-small':'dd-t01-large').click();
     step(90);step(90);qa.stepFrame(1,0);
     const actual=Number(get('dd-t01-status').dataset.damage);
     if(actual!==damage)throw Error('Expected '+damage+'% damage, saw '+actual+'%');
     stages.push(actual);
     if([5,50,100].includes(damage))frames.push(await capture('building-damage-'+damage));
     await pauseForUi();
    }
    get('dd-t01-repair').click();frames.push(await capture('building-repaired'));
    if(get('dd-t01-status').dataset.damage!=='0')throw Error('Building did not return to 0% damage');
    get('dd-t01-street').click();get('dd-tb-exit').click();
    return {stages,frames};
   },
   async progression(){
    start(3);
    const samples=[];
    for(let i=0;i<24;i++){
     step(60);
     const {elapsed,wave}=qa.snap();
     samples.push({elapsed,wave,...qa.progressionGate()});
     await pauseForUi();
    }
    if(!samples.some(s=>s.gate==='entries'))throw Error('No Wave 3 entries observed');
    return {samples,frames:[await capture('wave-three')]};
   },
   async rescue(){
    start(7);
    const samples=[],frames=[];
    const project=position=>{
     const p=camera.position.clone().fromArray(position).project(camera);
     return {screen:p.toArray(),inFrustum:Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&Math.abs(p.z)<=1};
    };
    async function recordFlightFrame(name,position){
     const {dragon,camera:previousCamera}=qa.snap();
     const [x,y]=position;
     qa.move(x,y-4);
     qa.setCameraPan(x);
     try{frames.push({...await capture(name),aircraft:project(position)});}
     finally{
      qa.setCameraPan(previousCamera.scroll);
      qa.move(dragon.x,dragon.y);
     }
    }
    let initialPlayerView;
    let escaped=false;
    for(let i=0;i<90;i++){
     qa.clearMeteors();step(30);
     const s=qa.evacuationStats();
     const state=qa.snap();
     if(!state.active)throw Error('Escort scenario ended at '+state.elapsed.toFixed(1)+' seconds');
     if(s.phase==='escort'&&frames.length===0)await recordFlightFrame('escort-climb',s.chopperPos);
     if(s.departure.active||escaped){
      if(s.departure.active&&frames.length===1){
       initialPlayerView=project(s.chopperPos);
       await recordFlightFrame('escort-safe-sky',s.chopperPos);
      }
      if(s.departure.active&&samples.length===3)await recordFlightFrame('escort-departure',s.chopperPos);
      samples.push({simulatedSeconds:state.elapsed,position:s.chopperPos,...project(s.chopperPos),...s.departure});
      if(!s.departure.active&&escaped)break;
      escaped=true;
     }
     await pauseForUi();
    }
    if(!escaped||samples.length<5||samples.at(-1).visible)throw Error('No complete continuous departure observed');
    if(frames.length!==3||frames.some(frame=>!frame.aircraft.inFrustum)){
     throw Error('The climb and departure frames must show the aircraft in the player camera');
    }
    return {samples,frames,initialPlayerView,assistance:'Threats cleared. Paulo repositioned only while each normal player camera frame was captured.'};
   },
   async flight(){
    start(1);
    qa.move(-20,30);
    const frames=[await capture('paulo-start')];
    const before=qa.snap().dragon.x;
    const input={code:'KeyD',key:'d',bubbles:true};
    window.dispatchEvent(new KeyboardEvent('keydown',input));
    try{step(45);}finally{window.dispatchEvent(new KeyboardEvent('keyup',input));}
    const after=qa.snap().dragon.x;
    if(after<=before+2)throw Error('Paulo did not respond to scripted movement input');
    frames.push(await capture('paulo-flight'));
    return {before,after,frames};
   },
  };
  try{
   await qa.combinedReadiness();
   for(const {id,label} of selectEvaluationScenarios(mode,select.value,'panel')){
    status.textContent='Running '+label+'…';
    await pauseForUi();
    try{results.push({id,label,passed:true,...await scenarios[id]()});}
    catch(error){results.push({id,label,passed:false,error:String(error)});}
   }
   const report={schema:1,baseline:evaluationBaseline,mode,scope:'Seeded developer scenarios, fixed-step simulation and scripted UI input',
    passed:results.every(result=>result.passed),results,session:telemetry(),files:Object.fromEntries(
     Object.entries(files).map(([name,data])=>[name,{bytes:data.length}]))};
   const raw=strToU8(JSON.stringify(report,null,2));
   if(bytes+raw.length>evidenceLimit)throw Error('Report exceeded the evidence budget');
   files['report.json']=raw;
   const archive=zipSync(files,{level:0});
   const url=URL.createObjectURL(new Blob([archive],{type:'application/zip'}));
   const link=document.createElement('a');link.href=url;link.download='dragon-defense-feature-benchmark.zip';link.click();
   setTimeout(()=>URL.revokeObjectURL(url),10000);
   status.textContent=(report.passed?'Passed. ':'One or more scenarios failed. ')+'Evidence ZIP downloaded.';
  }catch(error){status.textContent=String(error);}
  finally{for(const control of controls)control.disabled=false;}
 }
 function schedule(mode){
  for(const control of controls)control.disabled=true;
  status.textContent='Preparing benchmark…';
  // Present the status and let the trusted click finish before the first GL draw.
  setTimeout(()=>void run(mode),150);
 }
 recent.addEventListener('click',()=>schedule('new'));
 full.addEventListener('click',()=>schedule('full'));
 individual.addEventListener('click',()=>schedule('individual'));
}
