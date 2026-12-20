import test from 'node:test';
import assert from 'node:assert/strict';
import {createCaptureLab} from '../src/core/capture-lab.js';

test('manual recorder blocks overlapping sessions through final data, releases exact streams and rejects late duplicate events',async()=>{
 const old={window:globalThis.window,MediaRecorder:globalThis.MediaRecorder,document:globalThis.document,setTimeout:globalThis.setTimeout};
 const timers=new Map();let seq=0;
 const streams=[],media=[];
 class Recorder {
  static isTypeSupported(){return true;}
  constructor(stream,opts){this.stream=stream;this.mimeType=opts.mimeType;this.state='inactive';this.listeners={};media.push(this)}
  addEventListener(name,cb){this.listeners[name]=cb}
  start(){this.state='recording'}
  requestData(){this.flushes=(this.flushes||0)+1}
  stop(){this.state='inactive'}
  emit(name,event={}){this.listeners[name]?.(event)}
 }
 globalThis.window={MediaRecorder:Recorder};globalThis.MediaRecorder=Recorder;
 const surfaces=[];
 globalThis.document={body:{append(){}},createElement:tag=>{if(tag!=='canvas')return {click(){},remove(){}};const surface={copies:0,getContext:()=>({drawImage:()=>surface.copies++}),captureStream:()=>canvas.captureStream()};surfaces.push(surface);return surface;}};
 const oldClear=globalThis.clearTimeout;
 globalThis.setTimeout=(cb,ms)=>{const id=++seq;timers.set(id,{cb,ms});return id};
 globalThis.clearTimeout=id=>timers.delete(id);
 const canvas={width:1920,height:1080,captureStream(){const track={stops:0,requests:0,stop(){this.stops++},requestFrame(){this.requests++}};
  const stream={track,getTracks:()=>[track],getVideoTracks:()=>[track]};streams.push(stream);return stream;}};
 const lab=createCaptureLab({canvas,getMetadata:()=>({version:'test'})});
 try{
  assert.equal(lab.startRecording(),true);lab.afterRender();
  assert.equal(lab.stopRecording(),true);assert.equal(lab.stopRecording(),false);
  assert.equal(lab.isFinalizing(),true);assert.equal(media[0].flushes,1);
  assert.equal(surfaces[0].copies,1);assert.equal(surfaces[0].width,1280);
  const delayed=[...timers.values()].find(t=>t.ms===150);delayed.cb();
  assert.equal(media[0].state,'inactive');assert.equal(lab.startRecording(),false);
  media[0].emit('dataavailable',{data:new Blob(['video'])});media[0].emit('stop');
  assert.equal(lab.history().length,1);assert.equal(lab.history()[0].copiedFrames,1);assert.equal(streams[0].track.stops,1);assert.equal(surfaces[0].width,0);
  assert.equal(lab.startRecording(),true);lab.afterRender();
  media[0].emit('stop');media[0].emit('dataavailable',{data:new Blob(['late'])});
  assert.equal(lab.isRecording(),true);assert.equal(streams[1].track.stops,0);
  media[1].emit('error',{error:{message:'lost encoder'}});
  assert.equal(lab.isRecording(),false);assert.equal(streams[1].track.stops,1);
  assert.equal(lab.startRecording(),true);lab.stopRecording();
  // Use the last watchdog (download URL revocation has the same delay).
  [...timers.values()].filter(t=>t.ms===12000).at(-1).cb();
  assert.equal(lab.isRecording(),false);assert.equal(streams[2].track.stops,1);
 }finally{Object.assign(globalThis,old);globalThis.clearTimeout=oldClear}
});
