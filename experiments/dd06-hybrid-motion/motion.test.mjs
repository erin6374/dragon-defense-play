import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMotionBackend} from './motion.mjs';
const legacyFactory=()=>({kind:'existing-backend'});
const box=(id,y=3)=>({id,position:{x:0,y,z:0},halfExtents:{x:.5,y:.5,z:.5}});
async function world(capacity=8){
  const selected=await createMotionBackend({enabled:true,legacyFactory,capacity});
  assert.equal(selected.mode,'rapier',selected.reason);
  return selected.backend;
}
test('default never imports new engine',async()=>{
  const v=await createMotionBackend({legacyFactory,load:()=>{throw Error('must not load');}});
  assert.equal(v.mode,'legacy');assert.equal(v.backend.kind,'existing-backend');
});
test('engine startup failure keeps legacy backend usable',async()=>{
  const v=await createMotionBackend({enabled:true,legacyFactory,load:async()=>{throw Error('offline');}});
  assert.equal(v.mode,'legacy');assert.match(v.reason,/offline/);
});
test('actual Rapier gravity and floor contact',async()=>{
  const w=await world();try {
    w.add(box('one'));w.advance(1/60);assert.ok(w.snapshot('one').position.y<3);
    for(let i=0;i<240;i++)w.advance(1/60);
    const p=w.snapshot('one').position;assert.ok(p.y>.45&&p.y<.55,JSON.stringify(p));
  }finally{w.dispose();}
});
test('actual Rapier two-body stacking',async()=>{
  const w=await world();try{
    w.add(box('low',.51));w.add(box('high',2));
    for(let i=0;i<360;i++)w.advance(1/60);
    const lo=w.snapshot('low').position,hi=w.snapshot('high').position;
    assert.ok(lo.y>.45&&lo.y<.6);assert.ok(hi.y>1.42&&hi.y<1.62,JSON.stringify(hi));
  }finally{w.dispose();}
});
test('bounded population, removal, reset and disposal',async()=>{
  const w=await world(1);
  assert.equal(w.add(box('a')),true);
  assert.equal(w.add(box('b')),false);
  assert.throws(()=>w.add(box('a')),/duplicate/);
  assert.equal(w.advance(10),5);
  assert.equal(w.remove('a'),true);assert.equal(w.remove('a'),false);
  assert.equal(w.snapshot('a'),null);assert.equal(w.add(box('b')),true);
  w.dispose();w.dispose();assert.equal(w.size,0);assert.throws(()=>w.advance(0),/disposed/);
});
test('invalid input rejected before scene mutation and snapshots detached',async()=>{
  const w=await world();try{
    assert.throws(()=>w.add({...box('bad'),position:{x:NaN,y:0,z:0}}),/invalid/);
    assert.equal(w.size,0);
    const spec=box('a');w.add(spec);const result=w.snapshot('a');result.position.y=-100;
    assert.equal(spec.position.y,3);assert.equal(w.snapshot('a').position.y,3);
    assert.throws(()=>w.advance(-1),/elapsed/);
  }finally{w.dispose();}
});
