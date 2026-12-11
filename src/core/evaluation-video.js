import * as THREE from 'three';

// Draw the live HUD over the game's own backbuffer. Capturing that buffer
// avoids synchronously copying a WebGL frame into an unrelated 2D canvas.
export const videoMimeTypes = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
export const videoBudget = 144 * 1024 * 1024;

const concise = node => node?.innerText.trim().replace(/\s+/g,' ') ?? '';
const elapsed = ms => (ms/1000).toFixed(1)+'s';

export function createEvidenceCanvas({software=false,renderer}={}) {
 const canvas=document.createElement('canvas');
 canvas.width=software?960:1280;
 canvas.height=software?540:720;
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
  ctx.fillStyle='#081323ed';
  ctx.fillRect(0,0,width,78);
  ctx.fillRect(0,height-70,width,70);
  ctx.fillStyle='#f7d98c';ctx.font='700 22px system-ui';
  ctx.fillText(chapter,18,26,width-135);
  ctx.textAlign='right';ctx.fillText(elapsed(timestamp),width-18,26);
  ctx.textAlign='left';ctx.fillStyle='#e6f3ff';ctx.font='600 21px system-ui';
  const hud=[['Wave','wave'],['Score','score'],['Lives','lives'],['School','hp'],['Block','blockhp']]
   .map(([label,id])=>label+' '+concise(document.getElementById(id))).join('   ·   ');
  ctx.fillText(hud,18,56,width-36);
  const radar=document.getElementById('incoming-radar');
  if(radar?.width&&radar.getClientRects().length){
   const w=Math.min(width*.56,600),h=w*radar.height/radar.width;
   ctx.drawImage(radar,(width-w)/2,80,w,h);
  }
  const labels=['#dd-evac-notice','#toast','#dd-t01-status','#power-status','#g07-objective','#cinematic-chapter']
   .map(selector=>document.querySelector(selector)).filter(node=>node?.getClientRects().length).map(concise);
  ctx.fillText(labels.find(Boolean)??'',18,height-43,width-36);
  ctx.fillStyle='#a7d8fc';
  ctx.fillText([status,...signals].filter(Boolean).join('   ·   '),18,height-15,width-36);
  const overlay=document.querySelector('#overlay'),panel=document.querySelector('#panel');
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
