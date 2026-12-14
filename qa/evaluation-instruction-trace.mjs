import assert from 'node:assert/strict';

export function verifyInstructionTrace(row){
 const ids=row.id==='onboarding'
  ?['meteor','radar','fragments','patrol','rescue-arrival','rescue-landing']
  :['supply','shield','pursuer','military','finale'];
 const cuts=row.traces['objective-cuts'],returns=row.traces['player-camera-restored'];
 assert.ok(cuts?.length&&returns?.length,'Instruction footage has no live camera trace');

 // Separate each presentation by its own clock. Campaign checkpoints can
 // introduce the same mechanic again at a different gameplay time.
 const presentations=[];
 let previous=null;
 for(const frame of cuts){
  if(!previous||frame.id!==previous.id||frame.seconds<previous.seconds){
   presentations.push({id:frame.id,frames:[]});
  }
  presentations.at(-1).frames.push(frame);
  previous=frame;
 }

 for(const id of ids){
  const occurrences=presentations.filter(presentation=>presentation.id===id);
  assert.ok(occurrences.length,'Missing instruction for '+id);
  for(const {frames} of occurrences){
   const first=frames[0];
   assert.ok(frames.length>=5&&frames.at(-1).seconds>first.seconds,id+' must be recorded across multiple actual game frames');
   assert.ok(frames.every(frame=>frame.elapsed===first.elapsed&&frame.school===first.school),id+' advanced game time or damage');
  }
  const restored=returns.filter(frame=>frame.after===id&&frame.camera==='player');
  assert.equal(restored.length,occurrences.length,id+' did not return to the player camera after each cut');
 }
}
