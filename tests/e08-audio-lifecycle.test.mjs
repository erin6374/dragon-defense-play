import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoundEngine} from '../src/audio/sound-engine.js';

const param=()=>({setValueAtTime(){},setTargetAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}});
class Node {
 constructor(){ for(const p of ['gain','pan','playbackRate','detune','frequency','Q','threshold','knee','ratio','attack','release'])this[p]=param();this.disconnected=false; }
 connect(){} disconnect(){this.disconnected=true;} start(){this.started=true;} stop(){this.stopped=true;}
}
class Context {
 static nodes=[];
 constructor(){this.state='running';this.currentTime=0;this.sampleRate=16;this.destination=new Node();}
 createGain(){return new Node();} createDynamicsCompressor(){return new Node();}
 createBiquadFilter(){return new Node();} createStereoPanner(){return new Node();}
 createBufferSource(){const node=new Node();Context.nodes.push(node);return node;}
 createBuffer(){return {getChannelData:()=>new Float32Array(16)};}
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
