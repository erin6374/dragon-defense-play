import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoundEngine} from '../src/audio/sound-engine.js';

const param=()=>({setValueAtTime(){},setTargetAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}});
class Node {
 constructor(){ for(const p of ['gain','pan','playbackRate','detune','frequency','Q','threshold','knee','ratio','attack','release'])this[p]=param();this.disconnected=false; }
 connect(){} disconnect(){this.disconnected=true;} start(){this.started=true;} stop(){this.stopped=true;}
}
class Context {
 static nodes=[]; static contexts=[]; static meterValues=[];
 constructor(){this.state='running';this.currentTime=0;this.sampleRate=16;this.destination=new Node();Context.contexts.push(this);}
 createGain(){return new Node();} createDynamicsCompressor(){return new Node();}
 createBiquadFilter(){return new Node();} createStereoPanner(){return new Node();}
 createBufferSource(){const node=new Node();Context.nodes.push(node);return node;}
 createBuffer(){return {getChannelData:()=>new Float32Array(16)};}
 createMediaStreamDestination(){const track={stops:0,stop(){this.stops++;}};return Object.assign(new Node(),{stream:{getAudioTracks:()=>[track],getTracks:()=>[track]}});}
 createAnalyser(){return Object.assign(new Node(),{getFloatTimeDomainData:values=>{values.fill(0);values.set(Context.meterValues);}});}
 decodeAudioData(){return Promise.resolve({duration:1});}
}
test('orbital drone and flame loops release on pause, retry and mute; repeat input cannot accumulate timers',async()=>{
 const originalFetch=globalThis.fetch,originalWindow=globalThis.window;
 globalThis.window={AudioContext:Context,addEventListener(){},removeEventListener(){}};
 globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
 const engine=createSoundEngine();
 try{
  engine.sound('fire');
  await new Promise(resolve=>setImmediate(resolve));
  engine.update(.016,10,368,false,{active:true,wave:1});
  assert.equal(engine.getMixStats().titanLoopsActive,0);
  engine.update(.016,180,368,true,{active:true,wave:17});
  assert.equal(engine.getMixStats().titanLoopsActive,2);
  engine.setFlameStreamAudio(true);assert.equal(engine.getMixStats().flameLoopActive,true);
  const flame=Context.nodes.at(-1);
  engine.setFlameStreamAudio(false);
  assert.equal(engine.getMixStats().flameLoopActive,false);
  for(let i=0;i<60;i++)engine.setFlameStreamAudio(false);
  assert.equal(Context.nodes.at(-1),flame);
  engine.setFlameStreamAudio(true);
  const next=Context.nodes.at(-1);assert.notEqual(next,flame);
  flame.onended();assert.equal(next.stopped,undefined);
  engine.update(.016,180,368,true,{active:false,wave:17});
  assert.deepEqual([engine.getMixStats().titanLoopsActive,engine.getMixStats().flameLoopActive,engine.getTaikoStats().running],[0,false,false]);
  assert.equal(next.stopped,true);assert.equal(next.disconnected,true);
  engine.update(.016,180,368,true,{active:true,wave:17});
  assert.equal(engine.getMixStats().titanLoopsActive,2);
  engine.setSfxMuted(true);assert.equal(engine.getMixStats().titanLoopsActive,0);
  engine.setSfxMuted(false);engine.update(.016,180,368,true,{active:true,wave:17});
  assert.equal(engine.getMixStats().titanLoopsActive,2);
  engine.releaseCampaignAudio();assert.equal(engine.getMixStats().titanLoopsActive,0);
  assert.equal(engine.getTaikoStats().running,false);
 }finally{engine.releaseCampaignAudio();globalThis.fetch=originalFetch;globalThis.window=originalWindow;}
});

test('recording captures the maximum observed post-limiter peak, flags clipped windows and releases meters independently',async()=>{
 const originalFetch=globalThis.fetch,originalWindow=globalThis.window;
 globalThis.window={AudioContext:Context,addEventListener(){},removeEventListener(){}};
 globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
 const engine=createSoundEngine();
 try{
  engine.init();await new Promise(resolve=>setImmediate(resolve));
  const one=engine.recordOutput(),two=engine.recordOutput(),ctx=Context.contexts.at(-1);
  assert.equal(engine.getMixStats().recordingMeters,2);
  Context.meterValues=[.1,-.73];ctx.currentTime=.1;engine.update(.016,10,368,false,{active:true,wave:1});
  Context.meterValues=[1.03,-.8];ctx.currentTime=.2;engine.update(.016,10,368,false,{active:true,wave:1});
  Context.meterValues=[0];ctx.currentTime=.3;engine.update(.016,10,368,false,{active:false,wave:1});
  const stats=one.meterStats();assert.ok(stats.peak>1.02&&stats.peak<1.04);
  assert.equal(stats.sampledWindows,3);assert.equal(stats.clippedWindows,1);assert.equal(one.peak(),stats.peak);
  assert.equal(one.stop(),true);assert.equal(one.stop(),false);assert.equal(one.track.stops,1);
  assert.equal(engine.getMixStats().recordingMeters,1);assert.equal(two.track.stops,0);
  Context.meterValues=[1.1];ctx.currentTime=.4;engine.update(.016,10,368,false,{active:true,wave:1});
  assert.equal(one.meterStats().sampledWindows,3);assert.equal(two.meterStats().sampledWindows,4);
  assert.equal(two.stop(),true);assert.equal(two.track.stops,1);assert.equal(engine.getMixStats().recordingMeters,0);
 }finally{engine.releaseCampaignAudio();globalThis.fetch=originalFetch;globalThis.window=originalWindow;}
});
