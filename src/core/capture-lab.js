// Dragon Defense 4.9: opt-in, on-device screen capture for reproducible visual QA.
// PNGs are composited *after* a completed WebGL frame; WebM recording uses the
// existing renderer canvas stream to avoid a second draw / re-render loop.
// Browser MediaRecorder/captureStream support varies. No uploads or network calls.
function downloadBlob(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);
}
function safeInfo(fn){try{return fn()}catch(e){return {error:String(e)}}}
export function createCaptureLab({canvas,getMetadata=()=>({}),onStatus=()=>{},maxVideoSeconds=25}={}){
 if(!canvas)throw new TypeError('CaptureLab requires the renderer canvas');
 let screenshotRequested=false,screenshotLabel='inspection',recording=null;
 const history=[];
 const status=(text)=>onStatus(text);
 function snapshot(){return safeInfo(getMetadata)}
 function requestScreenshot(label='inspection'){
  screenshotRequested=true;screenshotLabel=label;
  status('Screenshot queued for the next rendered frame.');
 }
 function afterRender(){
  if(recording?.media.state==='recording'){
   const session=recording;
   session.frames++;
   // Explicitly request a frame from the completed draw when supported.
   // Space requests at the normal 12 FPS capture rate; do not add a draw
   // or CPU readback. This also helps manually stepped WebGL contexts.
   const now=performance.now();
   if(now-session.lastFrameRequestAt>=1000/12){
    session.lastFrameRequestAt=now;
    try{session.stream.getVideoTracks?.().forEach(t=>t.requestFrame?.());}catch{}
   }
  }
  if(!screenshotRequested)return;
  screenshotRequested=false;
  // Drawing onto 2D canvas immediately after the WebGL render avoids the
  // preserveDrawingBuffer=false blank-frame problem on some GPU drivers.
  const cap=document.createElement('canvas'),scale=Math.min(1,1920/Math.max(1,canvas.width));
  cap.width=Math.round(canvas.width*scale);cap.height=Math.round(canvas.height*scale);
  const c=cap.getContext('2d');c.drawImage(canvas,0,0,cap.width,cap.height);
  const meta=snapshot(),lines=[`DRAGON DEFENSE ${meta.version||''} · VISUAL QA`,
   `WAVE ${meta.wave??'?'}  SCORE ${meta.score??'?'}  SCHOOL ${meta.schoolHealth??'?'}%`,
   `GRAPHICS ${meta.graphics||'?'}  DRAWS ${meta.drawCalls??'?'}  TRIANGLES ${meta.triangles??'?'}`,
   `CAPTURE ${new Date().toISOString()}`];
  const font=Math.max(13,Math.round(cap.width/105));c.font=`600 ${font}px system-ui,Arial`;
  const widest=Math.max(...lines.map(l=>c.measureText(l).width));const lineH=Math.ceil(font*1.45);
  c.fillStyle='rgba(7,18,30,.83)';c.fillRect(8,8,Math.min(cap.width-16,widest+28),lineH*lines.length+17);
  c.fillStyle='#eaf3f8';lines.forEach((l,i)=>c.fillText(l,19,18+lineH*(i+1)-font*.35));
  const filename=`dragon-defense-v${meta.version||'unknown'}-${screenshotLabel}-${Date.now()}.png`;
  cap.toBlob(blob=>{if(blob){downloadBlob(blob,filename);history.push({kind:'screenshot',file:filename,sizeBytes:blob.size,timestamp:Date.now(),metadata:meta});status(`PNG saved (${Math.round(blob.size/1024)} KB).`);}else status('PNG capture failed.');},'image/png');
 }
 function cleanup(session){
  if(session.closed)return;
  session.closed=true;
  clearTimeout(session.timer);clearTimeout(session.stopTimer);clearTimeout(session.watchdog);
  session.stream.getTracks().forEach(t=>{try{t.stop()}catch{}});
  if(recording===session)recording=null;
 }
 function fail(session,error){
  if(session.closed)return;
  cleanup(session);
  status('Video capture error: '+error);
 }
 function finishRecording(){
  const session=recording;
  if(!session||session.stopping||session.closed)return false;
  session.stopping=true;
  clearTimeout(session.timer);
  status('Finalizing video…');
  if(session.media.state==='recording'){
   session.stream.getVideoTracks?.().forEach(t=>t.requestFrame?.());
   try{session.media.requestData?.();}catch{}
   session.stopTimer=setTimeout(()=>{
    try{if(!session.closed&&session.media.state==='recording')session.media.stop();}
    catch(error){fail(session,error.message||String(error));}
   },30);
  }
  // A browser may fail to dispatch stop after its graphics/encoder context
  // is lost. Release the exact session, rather than invalidating a later one.
  session.watchdog=setTimeout(()=>fail(session,'recorder stop timed out'),12000);
  return true;
 }
 function startRecording(){
  // The MediaRecorder can be inactive while its final data/stop event is
  // still pending. Never permit a replacement until finalization is complete.
  if(recording)return false;
  if(typeof canvas.captureStream!=='function'||typeof window.MediaRecorder==='undefined'){
   status('This browser does not support WebM canvas recording. PNG still works.');return false;
  }
  let stream,session;
  try{
   stream=canvas.captureStream(12);
   const types=['video/webm;codecs=vp8','video/webm;codecs=vp9','video/webm'];
   const mime=types.find(t=>MediaRecorder.isTypeSupported(t));
   if(!mime){stream.getTracks().forEach(t=>t.stop());status('No supported WebM codec. Try Chrome/Edge on Windows.');return false;}
   const before=snapshot(),recordingName='dragon-defense-v'+(before.version||'unknown')+'-qa-'+Date.now();
   const media=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1500000});
   session={media,stream,chunks:[],frames:0,recordedAt:performance.now(),recordingName,before,stopping:false,closed:false,lastFrameRequestAt:-Infinity};
   recording=session;
   media.addEventListener('dataavailable',e=>{if(!session.closed&&e.data?.size)session.chunks.push(e.data)});
   media.addEventListener('error',e=>fail(session,e.error?.message||'recorder error'));
   media.addEventListener('stop',()=>{
    if(session.closed)return;
    try{
     const blob=new Blob(session.chunks,{type:media.mimeType||'video/webm'}),after=snapshot();
     const elapsedMs=Math.max(1,+(performance.now()-session.recordedAt).toFixed(1));
     const seconds=Math.round(elapsedMs/100)/10,actualFps=+(session.frames/(elapsedMs/1000)).toFixed(1);
     const metadata={kind:'video',file:recordingName+'.webm',format:media.mimeType,seconds,elapsedMs,actualFps,
      renderedFrames:session.frames,encodedBytes:blob.size,sizeBytes:blob.size,before,after,recordedAt:new Date(Date.now()-elapsedMs).toISOString(),
      note:'Canvas-only video; VP8 at 12 FPS when supported. Rendered frame count is not proof that the final rendered frame was encoded.'};
     if(blob.size&&session.frames>0){
      downloadBlob(blob,metadata.file);downloadBlob(new Blob([JSON.stringify(metadata,null,2)],{type:'application/json'}),recordingName+'.json');
      history.push(metadata);if(history.length>64)history.shift();status('Video saved: '+seconds+'s, '+(blob.size/1048576).toFixed(1)+' MB + JSON metadata.');
     }else status('No video frames captured. Recording failed.');
    }catch(error){status('Video capture error: '+(error.message||String(error)));}
    finally{cleanup(session);}
   });
   media.start(1000);session.timer=setTimeout(finishRecording,maxVideoSeconds*1000);
   status('Recording gameplay canvas at 12 FPS (up to '+maxVideoSeconds+'s). Recording may reduce FPS.');
   return true;
  }catch(e){
   if(session)cleanup(session);else stream?.getTracks().forEach(t=>t.stop());
   status('Video unavailable: '+(e.message||String(e)));return false;
  }
 }
 function retainEvidence(entry){if(entry){history.push(entry);if(history.length>64)history.shift();}return history.length;}
 return {requestScreenshot,afterRender,startRecording,stopRecording:finishRecording,retainEvidence,
  isRecording:()=>Boolean(recording),isFinalizing:()=>Boolean(recording?.stopping),supported:()=>typeof canvas.captureStream==='function'&&typeof window.MediaRecorder!=='undefined',
  history:()=>history.map(v=>({...v})),maxVideoSeconds};
}
