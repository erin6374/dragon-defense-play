import * as THREE from 'three';

// Draw the live HUD over the game's own backbuffer. Capturing that buffer
// avoids synchronously copying a WebGL frame into an unrelated 2D canvas.
export const videoMimeTypes = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
export const videoBudget = 144 * 1024 * 1024;

const concise = node => node?.innerText.trim().replace(/\s+/g,' ') ?? '';
const elapsed = ms => (ms/1000).toFixed(1)+'s';

export function createEvidenceCanvas({software=false,renderer}={}) {
 const canvas=document.createElement('canvas');
 const screen=renderer?.domElement.getBoundingClientRect();
 const scale=screen?Math.min(1,(software?960:1280)/screen.width,(software?540:720)/screen.height):1;
 canvas.width=screen?Math.round(screen.width*scale):960;
 canvas.height=screen?Math.round(screen.height*scale):540;
 const ctx=canvas.getContext('2d',{alpha:Boolean(renderer),willReadFrequently:software});
 const {width,height}=canvas;
 let scene,camera,texture,geometry,material;
 if(renderer){
  scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);camera.position.z=1;
  texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
  geometry=new THREE.PlaneGeometry(2,2);
  material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  scene.add(new THREE.Mesh(geometry,material));
 }
 function paint({chapter,status,timestamp,signals=[]}){
  if(renderer)ctx.clearRect(0,0,width,height);
  else{ctx.fillStyle='#081323';ctx.fillRect(0,0,width,height);}
  const paintLines=(lines,x,y,w)=>{
   ctx.fillStyle='#081323ed';ctx.fillRect(x,y,w,10+17*lines.length);
   ctx.fillStyle='#e6f3ff';ctx.font='600 13px system-ui';
   lines.forEach((line,i)=>ctx.fillText(line,x+6,y+16+i*17,w-12));
  };
  const left=renderer?Math.max(104,width*.17):12;
  const right=width-left;
  paintLines([chapter+'  ·  '+elapsed(timestamp),[status,...signals].filter(Boolean).join('  ·  ')],
   left,6,right-left);
  if(renderer){
   const hud=[['Wave','wave'],['Score','score'],['Lives','lives'],['Paulo','dd-paulo-percent'],
    ['Shield','dd-shield-percent'],['School','hp'],['Block','blockhp']]
    .map(([label,id])=>label+' '+concise(document.getElementById(id)));
   paintLines(hud,6,6,left-12);
   const instruments=['#power-status','#wind-meter','#call-block']
    .map(selector=>concise(document.querySelector(selector))).filter(Boolean);
   if(instruments.length)paintLines(instruments,right+6,6,left-12);
  }
  const radar=document.getElementById('incoming-radar');
  if(screen&&radar?.width&&radar.getClientRects().length){
   const rect=radar.getBoundingClientRect();
   const x=(rect.left-screen.left)*scale,y=(rect.top-screen.top)*scale,w=rect.width*scale,h=rect.height*scale;
   ctx.fillStyle='#051824e8';ctx.fillRect(x,y,w,h);
   ctx.drawImage(radar,x,y,w,h);
  }
  const labels=['#dd-evac-notice','#toast','#dd-t01-status','#cinematic-chapter']
   .map(selector=>document.querySelector(selector)).filter(node=>node?.getClientRects().length&&getComputedStyle(node).visibility!=='hidden').map(concise);
  const alert=labels.find(Boolean);
  if(alert)paintLines([alert],left,54,right-left);
  const guardian=document.getElementById('guardian-controls');
  if(guardian&&!guardian.hidden){
   const lines=['guardian-objective','guardian-charge','guardian-benefit']
    .map(id=>concise(document.getElementById(id))).filter(Boolean);
   const controls=[...guardian.querySelectorAll('button')].map(concise).join('  ·  ');
   if(controls)lines.push(controls);
   paintLines(lines,left,alert?84:54,right-left);
  }
  const lesson=document.getElementById('campaign-lesson');
  if(lesson&&!lesson.hidden){
   const title=concise(document.getElementById('campaign-lesson-title'));
   const words=concise(document.getElementById('campaign-lesson-text')).split(' ');
   const box=Math.min(540,width-24),lines=[title];
   ctx.font='600 13px system-ui';
   let line='';
   for(const word of words){
    const next=line?line+' '+word:word;
    if(line&&ctx.measureText(next).width>box-18){lines.push(line);line=word;}
    else line=next;
   }
   lines.push(line);
   const bottom=screen&&radar&&['radar','patrol'].includes(lesson.dataset.lesson)
    ?(radar.getBoundingClientRect().top-screen.top)*scale-8:height-16;
   paintLines(lines,(width-box)/2,bottom-10-17*lines.length,box);
  }
  const overlay=document.querySelector('#overlay'),panel=document.querySelector('#panel');
  const chapterResult=document.getElementById('guardian-results');
  if(chapterResult&&!chapterResult.hidden){
   const lines=[concise(chapterResult.querySelector('h2')),concise(chapterResult.querySelector('p')),
    ...[...chapterResult.querySelectorAll('button')].map(concise)].filter(Boolean);
   const box=Math.min(500,width-24);
   paintLines(lines,(width-box)/2,(height-10-17*lines.length)/2,box);
  }
  if(overlay?.getClientRects().length&&panel?.getClientRects().length){
   const lines=[concise(panel.querySelector('h1')),concise(panel.querySelector('h2')),
    concise(panel.querySelector('#start-build')),...[...panel.querySelectorAll('button')].filter(button=>button.getClientRects().length).slice(0,5).map(concise)].filter(Boolean);
   const box=42+28*lines.length;
   ctx.fillStyle='#091726ee';ctx.fillRect(width*.19,(height-box)/2,width*.62,box);
   ctx.fillStyle='#f4dfa8';ctx.textAlign='center';
   for(const [i,line] of lines.entries())ctx.fillText(line,width/2,(height-box)/2+30+i*28,width*.59);
   ctx.textAlign='left';
  }
  if(renderer){
   texture.needsUpdate=true;
   const clear=renderer.autoClear,autoReset=renderer.info.autoReset;
   renderer.autoClear=false;renderer.info.autoReset=false;
   try{renderer.render(scene,camera);}finally{renderer.autoClear=clear;renderer.info.autoReset=autoReset;}
  }
 }
 return {canvas:renderer?.domElement??canvas,paint,dispose(){texture?.dispose();geometry?.dispose();material?.dispose();}};
}

export function startEvidenceVideo(canvas,{budget,fps=30,audioTrack,preferFrameWriter=false}){
 if(typeof MediaRecorder==='undefined')throw Error('Video recording is unavailable in this browser');
 const type=videoMimeTypes.find(mime=>MediaRecorder.isTypeSupported(mime));
 if(!type)throw Error('No supported WebM or MP4 encoder');
 let stream,writer;
 if(preferFrameWriter&&typeof MediaStreamTrackGenerator==='function'&&typeof VideoFrame==='function'){
  const video=new MediaStreamTrackGenerator({kind:'video'});
  writer=video.writable.getWriter();
  stream=new MediaStream([video]);
 }else{
  if(!canvas.captureStream)throw Error('Canvas recording is unavailable in this browser');
  stream=canvas.captureStream(0);
 }
 if(audioTrack?.readyState==='live')stream.addTrack(audioTrack.clone());
 const [track]=stream.getVideoTracks();
 if(!writer&&!track?.requestFrame){stream.getTracks().forEach(item=>item.stop());throw Error('Manual canvas video frames are unavailable');}
 function release(){
  writer?.releaseLock();
  stream.getTracks().forEach(item=>item.stop());
 }
 let recorder;
 try{recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:1050000});}
 catch(error){release();throw error;}
 const chunks=[];
 let bytes=0,frames=0,gameFrames=0,error=null;
 const began=performance.now();
 let finish;
 const stopped=new Promise(resolve=>{finish=resolve;});
 recorder.addEventListener('dataavailable',event=>{
  if(!event.data.size)return;
  if(bytes+event.data.size>budget){
   error='Video evidence size limit reached';
   if(recorder.state!=='inactive')recorder.stop();
   return;
  }
  chunks.push(event.data);
  bytes+=event.data.size;
 });
 recorder.addEventListener('error',event=>{error=event.error?.message||'Video recorder error';});
 recorder.addEventListener('stop',()=>finish(),{once:true});
 try{recorder.start(500);}catch(cause){release();throw cause;}
 let lastFrame=-Infinity;
 return {
  frame(game=false){
   if(error)throw Error(error);
   if(recorder.state!=='recording')throw Error('Video recorder stopped early');
   const now=performance.now();
   if(now-lastFrame<1000/fps-2)return false;
   lastFrame=now;
   const counted=()=>{frames++;if(game)gameFrames++;return true;};
   if(!writer){track.requestFrame();return counted();}
   const videoFrame=new VideoFrame(canvas,{timestamp:Math.round(now*1000)});
   return writer.write(videoFrame).then(counted).finally(()=>videoFrame.close());
  },
  async stop(){
   if(recorder.state!=='inactive'){recorder.requestData();recorder.stop();}
   let timer;
   await Promise.race([stopped,new Promise(resolve=>{timer=setTimeout(()=>{error??='Video finalization timed out';resolve();},15000);})]);
   clearTimeout(timer);release();
   const mime=recorder.mimeType||type;
   return {blob:new Blob(chunks,{type:mime}),mime,extension:mime.startsWith('video/mp4')?'mp4':'webm',
    frames,gameFrames,durationMs:Math.round(performance.now()-began),error,backend:writer?'video-frame-writer':'canvas-capture-stream'};
  }
 };
}
