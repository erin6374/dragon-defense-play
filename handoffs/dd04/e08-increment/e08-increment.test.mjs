import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const g=readFileSync(process.argv[2]||new URL('./game.js',import.meta.url),'utf8');
const between=(a,b)=>{const i=g.indexOf(a),j=g.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return g.slice(i,j)};
const military=between('function removeMilitaryInterceptedMeteor(', 'function registerIntercept(');
function env(){
 return new Function(`
 const meteors=[],sessionStats={militaryInterceptions:0,militaryInterceptionsBySource:{tank:0,gunship:0,other:0}},effects=[];
 const emitImpact=()=>{},emitMeteorShrapnel=()=>{},flashAt=()=>{},checkBossFracture=()=>{};
 const fragmentMeteor=m=>effects.push(['split',m]),blast=(...a)=>effects.push(['blast',...a]);
 const remove=(a,i)=>a.splice(i,1);
 ${military}
 const make=(o={})=>{const m={hp:1,size:4,mesh:{position:{x:1,y:2,z:3}},...o};meteors.push(m);return m};
 return {make,meteors,sessionStats,effects,handle:handleMilitaryMeteorContact,fallback:removeMilitaryInterceptedMeteor};
 `)();
}
test('legacy military callback uses contact and splits, not direct deletion',()=>{
 const e=env(),m=e.make({hp:2});assert.equal(e.fallback(m,'gunship'),true);assert.equal(m.hp,1);
 assert.equal(e.sessionStats.militaryInterceptions,0);assert.equal(e.fallback(m,'gunship'),true);
 assert.equal(e.meteors.length,0);assert.equal(e.sessionStats.militaryInterceptionsBySource.gunship,1);
 assert.equal(e.effects[0][0],'split');assert.deepEqual(e.effects[1].slice(-2),[false,'gunship']);
 assert.equal(e.fallback(m,'gunship'),false);assert.equal(e.sessionStats.militaryInterceptions,1);
});
test('onContact forwards original arguments and credits terminal removal only once',()=>{
 const e=env();let received, calls=0;const m=e.make({onContact:c=>{received=c;if(++calls===2)e.meteors.splice(0,1);return true}});
 const input={projectile:{id:1},point:{x:3},velocity:{y:-4},isRocket:true,source:'tank'};
 assert.equal(e.handle(m,input),true);assert.deepEqual(received,input);assert.equal(e.sessionStats.militaryInterceptions,0);
 assert.equal(e.handle(m,input),true);assert.equal(e.sessionStats.militaryInterceptionsBySource.tank,1);
 assert.equal(e.handle(m,input),false);assert.equal(calls,2);
});
test('grounded and supply records never intercepted by military',()=>{
 const e=env();for(const o of [{grounded:true},{isPowerup:'green_breath'}])assert.equal(e.handle(e.make(o)),false);
 assert.equal(e.sessionStats.militaryInterceptions,0);
});
const lineage=between('let dd04LegacyRootSequence=0;', 'function addBarrageRock(');
test('deterministic ancestry persists across multiple splits and grandchildren',()=>{
 const setup=new Function(lineage+';return dd04LegacyIdentity;');
 for(let repeat=0;repeat<2;repeat++){
 const id=setup(),a=id({}),b=id({},a),c=id({},a),d=id({},b),e=id({},a);
 assert.deepEqual([a.id,b.id,c.id,d.id,e.id],['legacy-1','legacy-1/1','legacy-1/2','legacy-1/1/1','legacy-1/3']);
 assert.equal(d.parentId,b.id);assert.equal(d.rootId,a.id);assert.equal(id(a),a);
 }
});
test('existing numeric IDs shared with barrage children are preserved',()=>{
 const id=new Function(lineage+';return dd04LegacyIdentity;')(),a={id:7,rootId:4};const b=id({},a);
 assert.equal(a.id,7);assert.equal(b.parentId,7);assert.equal(b.rootId,4);
 assert.ok(g.includes('rootId:rootId??nextBarrageRockId'));
});
test('first damaging projectile contact retires intro root, not unrelated or indestructible targets',()=>{
 const hit=between('   const dealt=fireballMeteorDamage(m)*dmgMult;', '   if(motionQA)');
 const run=new Function('m','dmgMult','fireballMeteorDamage',hit+';return m.hp;');
 assert.equal(run({hp:2.5,firstContactSplit:true},.4,()=>2.5),0);
 assert.equal(run({hp:2.5},.4,()=>2.5),1.5);
 assert.equal(run({hp:2.5,firstContactSplit:true,indestructible:true},1,()=>0),2.5);
});
test('boss atmospheric child inherits descent; fragment update retains gravity and no arbitrary expiry',()=>{
 const line=g.split('\n').find(l=>l.includes('const vel=new THREE.Vector3(vx,parent?.boss'));
 assert.ok(line);const run=new Function('parent','vx','vy','vz','THREE',line+';return vel.y;');
 const THREE={Vector3:class{constructor(x,y,z){this.y=y}}};
 assert.equal(run({boss:true,vel:{y:-30}},0,-2,0,THREE),-19.5);
 assert.equal(run({},0,-2,0,THREE),-2);
 const update=between('  m.fragmentAge+=dt;m.ttl-=dt;', ' if(wave===E08_FINALE_WAVE&&orbitalTheater');
 assert.ok(update.includes('m.vel.y=Math.max(-42,m.vel.y-fragGravity*dt)'));
 assert.ok(!update.includes('remove(meteors'));
});
test('military AoE retirement branch never calls player interception/reward',()=>{
 const branch=between('  if(b.meteorSource){','  b.killCount=');
 assert.ok(branch.includes('fragmentMeteor(m)'));assert.ok(branch.includes('remove(meteors,i)'));
 assert.ok(!/registerIntercept|score\s*\+=/.test(branch));
});
