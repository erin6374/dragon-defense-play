import {strToU8,zipSync} from 'three/addons/libs/fflate.module.js';
import {createEvidenceCanvas,startEvidenceVideo} from './evaluation-video.js';
import {evaluationName,evaluationScenarios} from './evaluation-scenarios.js';

const mode=new URLSearchParams(location.search).get('eval06');
if(['full','new','individual'].includes(mode)) {
 const started=performance.now();
 try{
  const output=createEvidenceCanvas({software:true});
  const recorder=startEvidenceVideo(output.canvas,{budget:8*1024*1024,fps:15});
  let lastError=null;
  const paint=()=>{
   try {
    const ready=window.__DD_COMBINED_READY===true;
    output.paint({chapter:'Startup · Dragon Defense',timestamp:performance.now()-started,
     status:ready?'Playable menu ready':'Loading the production game',
     signals:[window.__DD_BOOT_OK?'Game module initialized':'Initializing modules and assets']});
    recorder.frame();
   }catch(error){lastError=String(error);}
  };
  paint();
  const timer=setInterval(paint,80);
  let complete=null;
  function finish(){
   if(complete)return complete;
   clearInterval(timer);clearTimeout(watchdog);paint();
   complete=recorder.stop().then(result=>({...result,error:result.error??lastError}));
   return complete;
  }
  const watchdog=setTimeout(async()=>{
   const clip=await finish();
   const fatal='The benchmark runner did not start within the startup budget';
   const files={};
   const file='videos/boot.'+clip.extension;
   if(clip.blob.size)files[file]=new Uint8Array(await clip.blob.arrayBuffer());
   const startupVideo=clip.blob.size?{file,bytes:clip.blob.size,mime:clip.mime,frames:clip.frames,durationMs:clip.durationMs}:null;
   const report={schema:2,evaluation:evaluationName,mode,passed:false,fatal,results:[],missing:evaluationScenarios.map(scenario=>scenario.id),
    startupVideo,files:Object.fromEntries(Object.entries(files).map(([name,data])=>[name,{bytes:data.length}]))};
   files['report.json']=strToU8(JSON.stringify(report,null,2)+'\n');
   files['chapter-index.json']=strToU8(JSON.stringify({startup:startupVideo,chapters:[]}));
   const url=URL.createObjectURL(new Blob([zipSync(files,{level:0})],{type:'application/zip'}));
   const link=document.createElement('a');link.href=url;link.download='dragon-defense-'+evaluationName.toLowerCase()+'-startup-failure.zip';link.click();
   setTimeout(()=>URL.revokeObjectURL(url),15000);
  },180000);
  window.__DD_EVAL_BOOT={started,finish};
 }catch(error){window.__DD_EVAL_BOOT={started,error:String(error)};}
}
