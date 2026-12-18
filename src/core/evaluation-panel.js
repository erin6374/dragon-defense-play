import {strToU8,zipSync} from 'three/addons/libs/fflate.module.js';
import {evaluationBaseline,evaluationName,evaluationScenarios,evaluationSeed,selectEvaluationScenarios} from './evaluation-scenarios.js';
import {createEvidenceCanvas,startEvidenceVideo,videoBudget} from './evaluation-video.js';
import {createEvaluationDrills} from './evaluation-drills.js';
import {createBenchmarkWindow} from '../rendering/perf01/benchmark-window.js';

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const quantile=(values,p)=>values[Math.max(0,Math.ceil(p*values.length)-1)]??null;
const json=value=>strToU8(JSON.stringify(value,null,2)+'\n');
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const benchmarkMix={muted:false,musicMuted:false,sfxMuted:false};

function reviewPage(report){
 const chapters=report.results.map(chapter=>{
  const media=chapter.video?'<video controls preload="metadata" src="'+escape(chapter.video.file)+'"></video>':'';
  return '<section id="'+escape(chapter.id)+'"><h2>'+escape(chapter.label)+'</h2><p>'+
   (chapter.passed?'Passed':'Failed')+' · '+escape(chapter.error||chapter.setup)+' · '+escape(chapter.gameFrames)+' game frames</p>'+media+'</section>';
 }).join('');
 const links=report.results.map(chapter=>'<li><a href="#'+escape(chapter.id)+'">'+escape(chapter.label)+'</a></li>').join('');
 const startup=report.startupVideo?'<section><h2>Startup to menu</h2><video controls preload="metadata" src="'+escape(report.startupVideo.file)+'"></video></section>':'';
 return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Dragon Defense '+evaluationName+'</title>'+
  '<style>body{background:#101b2d;color:#ecf5ff;font:16px system-ui;max-width:1000px;margin:auto;padding:24px}a{color:#8dd5ff}video{width:100%;background:#040910}section{margin:24px 0 48px}</style>'+
  '<h1>Dragon Defense '+evaluationName+'</h1><p>'+escape(report.passed?'Passed':'Review required')+' · '+escape(report.mode)+
  ' · '+escape(report.session?.provenance.package.sourceCommit)+'</p><p><a href="chapter-index.json">Chapter timing</a> · <a href="report.json">Telemetry and assertions</a></p>'+startup+'<ol>'+links+'</ol>'+chapters;
}

export function installEvaluationPanel(panel,host){
 const {qa,renderer,telemetry,startupTrace}=host;
 const {drills,release}=createEvaluationDrills(host);
 panel.dataset.featureBenchmarks='';
 const section=document.createElement('section');
 const heading=document.createElement('h3');heading.textContent='Feature benchmarks';
 const full=document.createElement('button');full.type='button';full.textContent='Run Full Benchmark';
 const recent=document.createElement('button');recent.type='button';recent.textContent='Run New Features';
 const individual=document.createElement('button');individual.type='button';individual.textContent='Run selected scenario';
 const select=document.createElement('select');select.setAttribute('aria-label','Benchmark scenario');
 for(const {id,label} of evaluationScenarios.filter(item=>item.panel))select.add(new Option(label,id));
 const status=document.createElement('p');status.setAttribute('role','status');
 status.textContent='Record gameplay and HUD, then download the video evidence ZIP. Keep this tab visible.';
 section.append(heading,recent,full,select,individual,status);
 panel.append(section);
 const lastDownload=document.createElement('a');lastDownload.textContent='Download last evidence ZIP';lastDownload.hidden=true;
 section.append(lastDownload);
 const controls=[recent,full,individual,select];
 const progress=document.createElement('output');
 progress.id='evaluation-progress';progress.hidden=true;
 progress.style.cssText='position:fixed;left:12px;bottom:48px;z-index:220;background:#081729;color:#edf7ff;padding:9px 12px;border:1px solid #91d3fb;border-radius:6px;font:600 14px system-ui;pointer-events:none';
 const stop=document.createElement('button');
 stop.type='button';stop.hidden=true;stop.textContent='Stop and export partial evidence';
 stop.style.cssText='position:fixed;right:12px;bottom:47px;z-index:220';
 document.body.append(progress,stop);
 let running=false;
 let stopped=false;
 stop.addEventListener('click',()=>{stopped=true;stop.disabled=true;});

 async function run(mode,feature){
  const files={};
  const results=[];
  const selected=selectEvaluationScenarios(mode,feature,'panel');
  const referenceCampaign=qa.useReferenceCampaign();
  const timedLessons=qa.useTimedCampaignLessons();
  const started=new Date().toISOString();
  const boot=window.__DD_EVAL_BOOT;
  const began=boot?.started??performance.now();
  let bytes=0,fatal=null,session=null,audio=null,audioState=null,startupVideo=null,output,previousMix=null;
  const setStatus=value=>{status.textContent=progress.textContent=value;};
  try{
   previousMix=host.takeAudioPreferences();
   await qa.combinedReadiness();
   await host.loadProvenance();
   host.setAudioPreferences(benchmarkMix);
   audio=host.recordAudio();
   await audio?.resume();
   if(boot?.finish){
    const clip=await boot.finish();
    if(clip.blob.size){
     const file='videos/boot.'+clip.extension;
     files[file]=new Uint8Array(await clip.blob.arrayBuffer());bytes+=files[file].length;
     startupVideo={file,bytes:clip.blob.size,mime:clip.mime,frames:clip.frames,durationMs:clip.durationMs,error:clip.error};
    }
   }
   const initial=telemetry(),software=initial.provenance.renderer.software===true;
   const fps=software?12:30;
   output=createEvidenceCanvas({software,renderer});
   panel.hidden=true;
   for(const scenario of selected){
    if(stopped){fatal='Run stopped by the player';break;}
    const chapterStart=performance.now();
    const {id,label}=scenario;
    const marks=[],traces={};
    const frameTimes=[];
    const row={id,label,release:scenario.release,features:scenario.features,owner:scenario.owner,
     expected:scenario.assertions,camera:scenario.camera,plannedSeconds:scenario.seconds,
     setup:scenario.setup??'Seeded setup and scripted gameplay commands',passed:false,gameFrames:0,marks,traces,
     startMs:Math.round(chapterStart-began)};
    results.push(row);
    let recorder,marker=label,lastFrame,capturedDrawCalls=0;
    let recordingStarted;
    let measuredFrames=0, renderedFrames=0, plans=0, lastFrameTiming=null;
    let pendingScreenshot;
    function mark(value){
     marker=value;marks.push({label:value,offsetMs:Math.round(performance.now()-chapterStart)});
     setStatus('Recording '+label+' — '+value);
    }
    function trace(name,value){(traces[name]??=[]).push(value);}
    function paint(caption){
     output.paint({chapter:label,status:caption,timestamp:performance.now()-began,
      signals:[marker]});
    }
    const maximum=performance.now()+Math.max(software?165000:60000,scenario.seconds*(software?fps*4200:4000)+45000);
    async function render(seconds,{dt=1/fps,before,after,until,capture=true,measure=false}={}){
     const count=Math.max(2,Math.ceil(seconds*fps));
     plans+=count;
     const timings=[],drawCalls=[];
     const source=initial.provenance.package.sourceCommit;
     const metrics=measure&&source?createBenchmarkWindow({allowFixedStep:true,recording:()=>Boolean(recorder)}):null;
     if(capture&&!recorder){
      // Chromium can withhold video chunks while waiting for a suspended audio track.
      const audioTrack=audio?.state()==='running'&&audio.track?.readyState==='live'?audio.track:null;
      recordingStarted=performance.now();
      recorder=startEvidenceVideo(output.canvas,{budget:videoBudget-bytes,fps,audioTrack,preferFrameWriter:true});
      row.audioTrack=Boolean(audioTrack);
     }
     metrics?.start({source,scenario:id,seed:evaluationSeed,capture:capture?'on':'off',optimization:'off',
      preset:initial.graphics,backend:initial.provenance.renderer.renderer,
      viewport:renderer.domElement.width+'x'+renderer.domElement.height,plannedFrames:count});
     let previous=performance.now();
     for(let index=0;index<count;index++){
      if(stopped)throw Error('Run stopped by the player');
      if(performance.now()>maximum)throw Error('Chapter exceeded its time budget after '+renderedFrames+' frames at '+marker);
      if(document.hidden)throw Error('The game tab was hidden while recording');
      if(renderer.getContext().isContextLost())throw Error('The game renderer lost its WebGL context');
      const timestamp=Math.round(performance.now()-chapterStart);
      before?.({index,timestamp});
      const start=performance.now();
      const stepCount=Math.max(0,Math.round(dt*60));
      if(stepCount>3)qa.advanceSimulation(stepCount-3);
      qa.renderFrame(null,Math.min(.05,dt));
      const submitted=performance.now();
      const sceneDrawCalls=renderer.info.render.calls;
      renderedFrames++;
      drawCalls.push(sceneDrawCalls);
      if(capture){
       paint(row.error??'Live game and HUD');
       if(await recorder.frame(true)){
        if(lastFrame!==undefined)frameTimes.push(submitted-lastFrame);
        lastFrame=submitted;
        capturedDrawCalls+=sceneDrawCalls;measuredFrames++;
       }
       if(id==='launch'&&!pendingScreenshot){
        pendingScreenshot=new Promise(resolve=>output.canvas.toBlob(resolve,'image/png'));
       }
      }
      timings.push(submitted-previous);
      const phase=host.timing();
      lastFrameTiming=phase;
      if(metrics&&phase)metrics.frame({...phase,frameMs:submitted-previous,
       captureMs:phase.captureMs+(capture?performance.now()-submitted:0),
       focused:document.hasFocus(),visible:!document.hidden,forced:true});
      previous=submitted;
      after?.({index,timestamp});
      if(until?.())break;
      // Software GL needs a complete compositor turn after submission. A
      // zero-delay series of slow frames can saturate its queue and encoder.
      await wait(software?80:Math.max(0,1000/fps-(performance.now()-start)));
     }
     const sorted=timings.slice(1).sort((a,b)=>a-b);
     return {frames:timings.length,frameMs:{p50:quantile(sorted,.5),p95:quantile(sorted,.95),p99:quantile(sorted,.99)},
      drawCalls:{mean:drawCalls.reduce((a,b)=>a+b,0)/drawCalls.length,max:Math.max(...drawCalls)},capture,workerWindow:metrics?.stop()??null};
    }
    host.beginAudioTrace();
    mark('Scene start');
    try{
     qa.useTimedCampaignLessons(false);
     host.setAudioPreferences(benchmarkMix);
     row.audioMix=host.audioPreferences();
     if(!drills[id])throw Error('No executable coverage for '+id);
     const data=await drills[id]({
      show:render,mark,trace,audio,recordingMs:()=>Math.round(performance.now()-recordingStarted),
      uncaptured:async(stage,seconds)=>{stage();return render(seconds,{capture:false,measure:true});}
     });
     row.data=data;
     row.passed=true;
    }catch(error){
     row.error=String(error);
    }finally{
     release();
     row.audioCues=host.endAudioTrace();
     if(recorder){
      try{
       if(!document.hidden){
        paint(row.passed?'Passed':row.error);
        await recorder.frame();
        await wait(110);
       }
      }catch(error){row.error??=String(error);row.passed=false;}
      try{
       const clip=await recorder.stop();
       row.gameFrames=clip.gameFrames;
       if(clip.blob.size){
        const file='videos/'+id+'.'+clip.extension;
        files[file]=new Uint8Array(await clip.blob.arrayBuffer());
        bytes+=files[file].length;
        row.video={file,mime:clip.mime,backend:clip.backend,durationMs:clip.durationMs,frames:clip.frames,
         width:output.canvas.width,height:output.canvas.height,bytes:clip.blob.size};
       }
       if(clip.error||!clip.blob.size||clip.gameFrames<2){
        row.passed=false;row.error??=clip.error||'No usable rendered video';
       }
      }catch(error){row.passed=false;row.error??=String(error);}
     }else{
      row.passed=false;row.error??='Recorder never received a game frame';
     }
     if(id==='launch'&&pendingScreenshot){
      const image=await pendingScreenshot;
      if(image)files['launch.png']=new Uint8Array(await image.arrayBuffer());
     }
     if(id==='audio'&&!row.audioTrack){
      row.passed=false;row.error??='No browser audio track was attached to the recorder';
     }
     row.endMs=Math.round(performance.now()-began);
     const timing=frameTimes.sort((a,b)=>a-b);
     row.performance={submittedFps:row.video?1000*row.gameFrames/row.video.durationMs:null,
      frameMs:{p50:quantile(timing,.5),p95:quantile(timing,.95),p99:quantile(timing,.99)},
      meanDrawCalls:measuredFrames?capturedDrawCalls/measuredFrames:null,
      renderedFrames,plannedFrames:plans,chapterBudgetMs:Math.round(maximum-chapterStart),lastFrameTiming};
     console.info(evaluationName+' '+id+' '+(row.passed?'PASS':row.error));
    }
    if(stopped||document.hidden||renderer.getContext().isContextLost()){
     fatal=row.error??'The recording was interrupted';break;
    }
   }
  }catch(error){fatal=String(error);}
  finally{
   release();
   qa.useReferenceCampaign(referenceCampaign);
   qa.useTimedCampaignLessons(timedLessons);
   output?.dispose();
   audioState=audio?.state()??'unavailable';
   try{audio?.stop();}catch(error){fatal??=String(error);}
   try{if(previousMix)host.setAudioPreferences(previousMix);}catch(error){fatal??=String(error);}
   try{session=telemetry();}catch(error){fatal??=String(error);}
   const missing=selected.filter(scenario=>!results.some(row=>row.id===scenario.id)).map(scenario=>scenario.id);
   const report={schema:2,evaluation:evaluationName,baseline:evaluationBaseline,mode,started,seed:evaluationSeed,session,
    scope:'Production renderer and live gameplay HUD. Chapters record continuously during simulated play; explicitly staged setups are assisted.',
    flags:Object.fromEntries(new URLSearchParams(location.search)),startup:startupTrace(),audioContext:audioState,
    passed:!fatal&&!missing.length&&!boot?.error&&!startupVideo?.error&&(!boot||Boolean(startupVideo))&&results.every(row=>row.passed),fatal,missing,results,
    startupVideo,startupRecordingError:boot?.error??startupVideo?.error??null,
    files:Object.fromEntries(Object.entries(files).map(([name,data])=>[name,{bytes:data.length}]))};
   files['report.json']=json(report);
   files['chapter-index.json']=json({startup:startupVideo,chapters:results.map(({id,label,startMs,endMs,video,marks,passed})=>({id,label,startMs,endMs,video,marks,passed}))});
   files['index.html']=strToU8(reviewPage(report));
   try{
    const archive=zipSync(files,{level:0});
    const url=URL.createObjectURL(new Blob([archive],{type:'application/zip'}));
    if(!lastDownload.hidden)URL.revokeObjectURL(lastDownload.href);
    lastDownload.href=url;lastDownload.download='dragon-defense-'+evaluationName.toLowerCase()+'-'+mode+'.zip';
    lastDownload.hidden=false;lastDownload.click();
    setStatus((report.passed?'Passed. ':'Review required. ')+'Evidence ZIP downloaded.');
   }catch(error){setStatus('Could not export evidence ZIP: '+String(error));}
   running=false;
   stop.hidden=true;
   for(const control of controls)control.disabled=false;
  }
 }
 function schedule(mode,feature=select.value){
  if(running)return;
  running=true;
  stopped=false;stop.disabled=false;stop.hidden=false;
  for(const control of controls)control.disabled=true;
  progress.hidden=false;progress.textContent='Preparing benchmark…';
  setTimeout(()=>void run(mode,feature),150);
 }
 function launch(mode){
  host.preserveAudioPreferences();
  const address=new URL(location.href);
  address.searchParams.set('eval06',mode);
  if(mode==='individual')address.searchParams.set('feature',select.value);
  else address.searchParams.delete('feature');
  // Results replace the initial menu. A new run needs the original controls,
  // a fresh startup clip, and a gameplay session with no prior drill state.
  if(address.href===location.href)location.reload();
  else location.assign(address.href);
 }
 recent.addEventListener('click',()=>launch('new'));
 full.addEventListener('click',()=>launch('full'));
 individual.addEventListener('click',()=>launch('individual'));
 const query=new URLSearchParams(location.search);
 if(['full','new','individual'].includes(query.get('eval06')))schedule(query.get('eval06'),query.get('feature')||select.value);
}
