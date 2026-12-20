import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]||'.');
const load=p=>import(pathToFileURL(path.join(root,'src',p)));
const {encounterFragmentPlan}=await load('simulation/meteor-encounters.js');
const {meteorSplitPlan}=await load('simulation/fireball-balance.js');
const {proposeColossusBreakup}=await load('simulation/meteor-finale-contracts.js');
const src=fs.readFileSync(path.join(root,'src/game.js'),'utf8');
const extract=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const plan=new Function('encounterFragmentPlan','meteorSplitPlan','proposeColossusBreakup',
 'const wave=17,E08_FINALE_WAVE=17,tacticalTrialActive=false;'+extract('function dd04PlanContact(', 'function dd04CreateChild(')+';return dd04PlanContact;')(encounterFragmentPlan,meteorSplitPlan,proposeColossusBreakup);
const contact=(p,vy=-0.2,source='tank')=>({runId:'fixture',id:'impact',parent:p,source,position:{x:1,y:336,z:15},velocity:{x:3,y:vy,z:-2}});
const parent={id:42,rootId:42,size:4,hp:2,kind:'iron',vel:{x:3,y:-.2,z:-2}};
test('military terminal split at low or upward parent velocity gives physically descending children',()=>{
 for(const vy of [-.2,0,8,-32]){
  const p={...parent},c=contact(p,vy);
  const result=plan(p,c,0);assert.equal(result.children.length,2);
  for(const ch of result.children){assert.ok(ch.velocity.y<=-8,JSON.stringify(ch));assert.equal(ch.parentId,p.id);assert.equal(ch.rootId,42);}
  assert.notEqual(result.children[0].velocity.x,result.children[1].velocity.x);
  assert.deepEqual(result,plan(p,c,0));
 }
});
test('retained barrage contact uses sampled velocity, not live velocity at later admission',()=>{
 const p={...parent,encounterStage:'parent',fragmentDepth:1,encounterEasy:false,vel:{x:0,y:-6,z:0}};
 const c=contact(p,-24,'rocket_array');
 const first=plan(p,c,0);
 p.vel.y=-40;
 const later=plan(p,c,0);
 assert.deepEqual(first,later);
 assert.equal(first.children.length,2);
 assert.ok(first.children.every(ch=>ch.velocity.y===-32.4||Math.abs(ch.velocity.y+32.4)<1e-9));
});
test('all three boss thresholds retain eight deterministic descending children with real ancestry',()=>{
 const p={...parent,id:'boss',rootId:'boss',boss:true,fracturePhase:0,hp:100,maxHp:100};
 const c=contact(p,5,'gunship');
 const result=plan(p,c,0);assert.equal(result.phase,3);assert.equal(result.children.length,8);
 assert.equal(new Set(result.children.map(ch=>ch.id)).size,8);
 assert.ok(result.children.every(ch=>ch.velocity.y<=-8&&ch.rootId==='boss'&&ch.parentId==='boss'));
 assert.deepEqual(result,plan(p,c,0));
});
test('ground terminal contact still retires without artificial aerial child generation',()=>{
 const p={...parent,boss:true,maxHp:2};
 assert.deepEqual(plan(p,contact(p,-26,'ground'),0).children,[]);
});
test('ordinary fragment trajectory under actual host gravity reaches ground, without ttl removal',()=>{
 const start=src.indexOf('}else if(m.fragment){\n  m.fragmentAge+=dt;');
 assert.ok(start>=0);const body=src.slice(start+'}else if(m.fragment){'.length,src.indexOf('\n }\n if(wave===E08_FINALE_WAVE',start));
 const step=new Function('m','dt',body);
 const child=plan(parent,contact(parent,0),0).children[0];
 const m={vel:{...child.velocity},fragmentAge:0,ttl:22};
 const dt=1/120;let y=336,t=0;for(;y>.7&&t<40;t+=dt){step(m,dt);y+=m.vel.y*dt;}
 assert.ok(y<=.7);assert.ok(t<10, 'flight seconds '+t);
 console.log('336u fragment descent seconds (gravity only):',t.toFixed(3));
});
