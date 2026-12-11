const distance=(one,two)=>Math.hypot(...one.map((value,axis)=>value-two[axis]));

export function verifyRescueFrame(previous,current){
 if(!previous)return;
 if(previous.aircraftId!==current.aircraftId)throw Error('Foreground aircraft identity changed');
 const dt=current.elapsed-previous.elapsed;
 // Maximum forward climb plus a bounded gust on all three axes.
 if(!(dt>0)||distance(previous.chopperPos,current.chopperPos)>60*dt+.04)
  throw Error('Chinook position jumped between rendered frames');
 if(current.departure.visible===false&&previous.departure.visible===true&&!current.totalCrashed){
  if(!previous.departure.active||current.inFrustum||current.retirementReason!=='outside-player-view')
   throw Error('Chinook disappeared before a verified departure');
  if(distance(previous.view,current.view)>80*dt+.5)
   throw Error('Player camera jumped at aircraft retirement');
 }
}
