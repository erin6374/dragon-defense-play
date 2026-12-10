// Consume only DD07 committed breakup events; no simulation writes.
export function presentAdmittedBreakup(event, effects, orbital) {
  if(event?.type !== 'meteor.breakup.admitted' || !event.runId || !event.parentId || !event.eventId || !Array.isArray(event.childIds)) return false;
  const p=event.position;
  if(!p || ![p.x,p.y,p.z].every(Number.isFinite)) return false;
  const power=Math.min(4,1+event.childIds.length*.35+(event.terminal?1:0));
  effects.onImpact(p.x,p.y,p.z,power,{kind:'molten',surfaceType:'air',surfaceY:p.y,eventId:JSON.stringify([event.runId,event.parentId,event.eventId])});
  return true;
}
// Host calls once per committed event. Existing orbital beam is optional and
// must be triggered only by the authoritative admitted satellite contact.
export function presentSatelliteBeam(event, orbital) {
  const p=event?.position;
  if(event?.type!=='meteor.breakup.admitted'||!event.satelliteId||!event.eventId||!p||![p.x,p.y,p.z].every(Number.isFinite)||typeof orbital?.blastLaserAt!=='function')return false;
  orbital.blastLaserAt(p.x,p.y,p.z);
  return true;
}
