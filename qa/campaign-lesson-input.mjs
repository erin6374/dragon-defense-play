import assert from 'node:assert/strict';
import {CAMPAIGN_LESSONS} from '../src/core/campaign-onboarding.js';

export async function completeOpeningLessons(page){
 const read=()=>page.evaluate(()=>window.__DD_QA.campaignLesson());
 for(const [index,id] of CAMPAIGN_LESSONS.entries()){
  const before=await read();
  assert.equal(before.current?.id,id);
  assert.equal(before.current.persistent,true);
  assert.equal(before.elapsed,0);
  const next=CAMPAIGN_LESSONS[index+1]??null;
  await page.keyboard.press('Enter');
  await page.waitForFunction(next=>(window.__DD_QA.campaignLesson().current?.id??null)===next,next);
 }
 const after=await read();
 assert.equal(after.camera,'player');
 assert.deepEqual(after.history.map(lesson=>lesson.reason),CAMPAIGN_LESSONS.map(()=>'continued'));
 return after;
}
