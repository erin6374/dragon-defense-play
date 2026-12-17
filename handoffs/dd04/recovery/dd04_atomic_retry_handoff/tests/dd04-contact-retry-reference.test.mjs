import test from 'node:test';
import assert from 'node:assert/strict';
import {createBossContactInbox} from '../src/simulation/dd04-contact-retry-reference.js';
function fixture({capacity=24,others=0,hp=100,phase=0,second=false}={}){
  const scene={children:[],add(o){if(o.parent)throw Error('attached');this.children.push(o);o.parent=this;},remove(o){const i=this.children.indexOf(o);if(i<0)throw Error('absent');this.children.splice(i,1);o.parent=null;}};
  const boss=(id,hp,fracturePhase)=>({id,runId:'r1',wave:15,boss:true,layer:'foreground',position:{x:0,y:30,z:0},velocity:{x:0,y:-20,z:0},maxHp:100,hp,fracturePhase,mesh:{}});
  const root=boss('b1',hp,phase), otherBoss=second?boss('b2',100,0):null;
  const meteors=[root,...(second?[otherBoss]:[]),...Array.from({length:others},(_,i)=>({id:`other-${i}`,mesh:{}}))];
  for(const m of meteors)scene.add(m.mesh);
  const state={scene,meteors,capacity,score:100,admittedKeys:[],retirements:[]};
  const inbox=createBossContactInbox('r1');
  const contact=(id,damage,parentId='b1')=>({id,damage,parentId,runId:'r1',authoritative:true,kind:'intercept',position:{x:0,y:30,z:0}});
  const opts={createChild:spec=>({mesh:{position:{...spec.position}},vel:{...spec.velocity}}),scoreForTerminal:()=>250};
  const pump=(extra={})=>inbox.pump(state,{...opts,...extra});
  const submit=(c)=>inbox.submit(state,c).status;
  const free=()=>{const m=meteors.pop();scene.remove(m.mesh);return m;};
  return {scene,state,root,otherBoss,inbox,contact,opts,pump,submit,free};
}
test('capacity failure retains contact and blocks later contact on same parent; FIFO retry commits once',()=>{
  const f=fixture({capacity:6,others:1});
  assert.equal(f.submit(f.contact('big',80)),'queued');assert.equal(f.submit(f.contact('small',5)),'queued');
  let r=f.pump();assert.equal(r.results[0].status,'capacity');assert.equal(r.attempts,1);assert.equal(r.pending,2);assert.equal(f.root.hp,100);assert.equal(f.state.score,100);assert.equal(f.state.admittedKeys.length,0);
  f.free();r=f.pump();assert.deepEqual(r.results.map(x=>x.status),['committed','committed']);assert.equal(f.root.hp,15);assert.equal(f.root.fracturePhase,2);assert.equal(f.state.meteors.length,6);assert.equal(f.inbox.size,0);assert.equal(f.submit(f.contact('big',80)),'duplicate');
});
test('terminal credit: exact cap retires once; duplicate pending and committed contact both suppressed',()=>{
  const f=fixture({hp:20,phase:2,others:21});const c=f.contact('terminal',20);
  assert.equal(f.submit(c),'queued');assert.equal(f.submit(c),'duplicate');assert.equal(f.pump().results[0].status,'committed');assert.equal(f.state.meteors.length,24);assert.equal(f.state.score,350);assert.equal(f.state.retirements.length,1);assert.equal(f.submit(c),'duplicate');assert.equal(f.pump().attempts,0);assert.equal(f.state.score,350);
});
test('terminal capacity rejection, subsequent retry and reward',()=>{
  const f=fixture({hp:20,phase:2,others:22});assert.equal(f.submit(f.contact('terminal',99)),'queued');assert.equal(f.pump().results[0].status,'capacity');assert.equal(f.root.hp,20);assert.equal(f.state.retirements.length,0);assert.equal(f.state.score,100);f.free();assert.equal(f.pump().results[0].status,'committed');assert.equal(f.state.score,350);assert.equal(f.state.retirements.length,1);
});
test('attachment failure preserves exact pending input and score; successful retry commits same ID',()=>{
  const f=fixture();f.submit(f.contact('kill',100));const before=f.scene.children.slice();let n=0;
  assert.equal(f.pump({createChild:s=>{if(++n===4)throw Error('fault');return f.opts.createChild(s)}}).results[0].status,'scene-admission-failed');
  assert.equal(f.inbox.size,1);assert.equal(f.root.hp,100);assert.deepEqual(f.scene.children,before);assert.equal(f.state.score,100);assert.equal(f.state.admittedKeys.length,0);assert.equal(f.pump().results[0].event.eventId,'kill');assert.equal(f.state.score,350);
});
test('blocked parent does not block independent boss ordinary damage',()=>{
  const f=fixture({capacity:6,others:1,second:true});f.submit(f.contact('big',80));f.submit(f.contact('other-hit',10,'b2'));
  assert.deepEqual(f.pump().results.map(x=>x.status),['capacity','committed']);assert.equal(f.root.hp,100);assert.equal(f.otherBoss.hp,90);assert.equal(f.inbox.size,1);
});
test('retry uses current HP plus original damage, not absolute HP or mutable input pose',()=>{
  const f=fixture({capacity:6,others:1});const c=f.contact('big',80);f.submit(c);assert.equal(f.pump().results[0].status,'capacity');
  // External host changes may occur between ticks; a captured delta is applied to current HP.
  f.root.hp=90;c.damage=1;c.position.x=1000;f.free();const result=f.pump().results[0];assert.equal(result.status,'committed');assert.equal(f.root.hp,10);assert.equal(result.event.position.x,0);
});
test('new run rejects stale contact and drops old pending work',()=>{
  const f=fixture({capacity:6,others:1});const old=f.contact('big',80);f.submit(old);assert.equal(f.pump().results[0].status,'capacity');assert.equal(f.inbox.reset('r2'),1);assert.equal(f.inbox.size,0);assert.equal(f.submit(old),'stale');assert.throws(()=>f.inbox.reset('r2'));
});
test('natural retirement before retry produces stale result with no intercept reward',()=>{
  const f=fixture({capacity:6,others:1});f.submit(f.contact('big',80));assert.equal(f.pump().results[0].status,'capacity');f.scene.remove(f.root.mesh);f.state.meteors.shift();assert.equal(f.pump().results[0].status,'stale');assert.equal(f.state.score,100);assert.equal(f.state.retirements.length,0);assert.equal(f.inbox.size,0);
});
test('bounded inbox explicitly rejects overload and allows resubmission; pump bounded',()=>{
  const f=fixture();const inbox=createBossContactInbox('r1',{maxPending:2});assert.equal(inbox.submit(f.state,f.contact('one',1)).status,'queued');assert.equal(inbox.submit(f.state,f.contact('two',1)).status,'queued');assert.equal(inbox.submit(f.state,f.contact('three',1)).status,'backpressure');assert.equal(inbox.pump(f.state,{...f.opts,maxAttempts:1}).attempts,1);assert.equal(inbox.submit(f.state,f.contact('three',1)).status,'queued');assert.equal(inbox.pump(f.state,{...f.opts,maxAttempts:1}).pending,1);assert.equal(inbox.pump(f.state,f.opts).pending,0);assert.equal(f.root.hp,97);
});
test('invalid or non-authoritative input rejected before queueing',()=>{
  const f=fixture();assert.throws(()=>f.submit({...f.contact('x',1),authoritative:false}));assert.throws(()=>f.submit({...f.contact('x',1),damage:NaN}));assert.throws(()=>f.submit({...f.contact('x',1),kind:'laser'}));assert.equal(f.inbox.size,0);assert.equal(f.root.hp,100);
});
