// Canonical GP01 defeat clock: no forced result panel or retry bypass.
import assert from 'node:assert/strict';
export async function awaitDefeatResults(page) {
 const evidence=await page.evaluate(()=>{
  const q=window.__DD_QA,before=q.snap(),samples=[];
  const blockHealth=()=>q.stormState?.()?.patrol?.health??null;
  const beforeBlockHealth=blockHealth();
  for(let i=0;i<4&&q.snap().defeatAftermath.pending;i++){
   const prior=q.snap().defeatAftermath;
   q.advanceSimulation(Math.min(120,Math.max(1,Math.round((1-prior.progress)*330))));
   const after=q.snap();
   samples.push({blockHealth:blockHealth(),progress:after.defeatAftermath.progress,pending:after.defeatAftermath.pending,active:after.active,hp:after.hp,lives:after.dragon.lives,score:after.score,wave:after.wave});
  }
  return {before,after:q.snap(),beforeBlockHealth,afterBlockHealth:blockHealth(),samples,heading:document.querySelector('#panel h1')?.textContent};
 });
 const {before,after,beforeBlockHealth,afterBlockHealth,samples,heading}=evidence;
 assert.equal(before.active,false);
 assert.ok(before.defeatAftermath.reason==='block'?beforeBlockHealth===0:before.hp===0||before.dragon.lives===0,'actual defeat must precede results');
 assert.ok(before.defeatAftermath.reason,'canonical defeat snapshot absent');
 assert.equal(after.defeatAftermath.pending,false);
 assert.equal(after.defeatAftermath.progress,1);
 assert.match(heading,/GAME OVER/);
 const expected=[before.hp,before.dragon.lives,before.score,before.wave];
 for(const sample of samples){
  assert.equal(sample.active,false);
  assert.equal(sample.blockHealth,beforeBlockHealth,'block health freezes during aftermath');
  assert.deepEqual([sample.hp,sample.lives,sample.score,sample.wave],expected,'combat, score and campaign freeze during aftermath');
 }
 assert.deepEqual([after.hp,after.dragon.lives,after.score,after.wave],expected);
 assert.equal(afterBlockHealth,beforeBlockHealth,'block health remains frozen at results');
 await page.locator('#again').waitFor({state:'visible',timeout:30000});
 return evidence;
}
