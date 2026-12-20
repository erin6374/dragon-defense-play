import {createRescueFleet,rescueFleetPlan} from './rescue-fleet.js';
import {createEvacuationChapter as createSingle} from './evacuation-chapter.js';

// Keep the legacy actor available for historical fixtures and explicit QA calls.
// Normal campaign uses a fleet of the same actors, not a second flight simulation.
export function createFleetEvacuationChapter(options) {
 const legacy=createSingle(options);
 let fleet=null, fleetWave=null, events=[], retained=[];
 const view=()=>fleet?.focus()??legacy;
 const retire=()=>{if(fleet){retained.push(fleet);fleet=null;}};
 function campaignMode(){return options.campaign?.()??'e07';}
 function isEvacuationWave(wave){return campaignMode()==='e08'?wave>=9&&wave<=12:wave===3;}
 function isSecondaryWave(wave){return campaignMode()==='e08'?wave>=13&&wave<=16:[5,7,9,11,12,13].includes(wave);}
 function startFleet(wave){
  const plan=rescueFleetPlan(wave,options.difficulty?.()??'normal',{campaign:campaignMode()});
  if(!plan.length||(fleet&&fleetWave===wave)||(fleet?.isActive()&&fleet.requiredProgress().required>0))return false;
  retire();events=[];fleetWave=wave;
  fleet=createRescueFleet({plan,resolveSite:options.resolveSite,onEvent:e=>{events.push(e);if(events.length>256)events.shift();},
   onComplete:result=>{
    const headline=result.escaped===plan.filter(s=>s.requiredGate).length?'EVACUATION COMPLETE':result.escaped?'PARTIAL EVACUATION':'AIRLIFT CONCLUDED';
    options.message(`${headline} · ${result.escaped} SAFE · ${result.crashed} DOWN · ${result.aborted} DIVERTED`);
    if(isEvacuationWave(wave))options.onComplete?.();
   },
   makeActor:(spec,cb)=>createSingle({...options,
    fleetSpec:spec, fleetRelocate:cb.relocate, onComplete:()=>{},
    onChopperAborted:cb.aborted,
    onChopperEscaped:(run,secondary,rescue)=>{cb.escaped();if(spec.role==='evacuation')options.onChopperEscaped?.(run,secondary,rescue);else options.onSupportEscaped?.(spec);},
    onChopperCrashed:(run,secondary)=>{cb.crashed();if(spec.role==='evacuation')options.onChopperCrashed?.(run,secondary);else options.onSupportCrashed?.(spec);},
    supportFire:spec.role==='support'?(pos,dt,meteors,ctx)=>options.supportFire?.(pos,dt,meteors,{...ctx,fleet:fleet?.snapshot?.()}):undefined,
    spawnEscortThreat:campaignMode()==='e08'||spec.role==='support'?undefined:options.spawnEscortThreat
   })});
  fleet.start();return true;
 }
 return {
  start:()=>{const wave=options.fleetWave?.();if(campaignMode()==='e08'){return isEvacuationWave(wave)?startFleet(wave):false;}if(wave===3)return startFleet(wave);return legacy.start();},
  startSecondaryEscort:(run=1)=>{const wave=options.fleetWave?.();if(campaignMode()==='e08'){return isSecondaryWave(wave)?startFleet(wave):false;}if([5,7,9,11,12,13].includes(wave))return startFleet(wave);return legacy.startSecondaryEscort(run);},
  update(dt,elapsed,meteors){legacy.update(dt,elapsed,meteors);fleet?.update(dt,elapsed,meteors);for(const f of retained)f.update(dt,elapsed,meteors);},
  observePlayerView(camera){legacy.observePlayerView(camera);fleet?.observePlayerView(camera);for(const f of retained)f.observePlayerView(camera);return view().inPlayerView();},
  getStats(){const s=view().getStats(),f=fleet?.snapshot();const extra=options.supportStats?.()??null;if(!f)return extra?{...s,supportStats:extra}:s;return {...s,active:fleet.isActive()&&f.required>0,optionalSupportActive:f.aircraft.some(a=>a.role==='support'&&a.state!=='retired'),TOTAL_RUNS:f.required,totalEscaped:f.escaped,totalCrashed:f.crashed,fleet:f,events:events.slice(),...(extra?{supportStats:extra}:{})};},
  requiredProgress:()=>fleet?.requiredProgress()??null,
  actorFor:id=>[fleet,...retained].filter(Boolean).map(f=>f.actorFor(id)).find(Boolean)??null,
  activeAircraft(){return [fleet,...retained].filter(Boolean).flatMap(f=>f.activeActors().map(({spec,actor})=>({...actor.getStats(),role:spec.role,id:spec.id})));},
  isActive:()=>legacy.isActive()||!!(fleet?.isActive()&&fleet.snapshot().required>0),
  isSecondaryActive:()=>legacy.isSecondaryActive()||!!(fleet?.snapshot().aircraft.some(a=>a.role==='support'&&a.state!=='retired')&&!isEvacuationWave(options.fleetWave?.())),
  applyGust:(impulse,id)=>id?(fleet?.actorFor(id)??retained.map(f=>f.actorFor(id)).find(Boolean))?.applyGust(impulse):view().applyGust(impulse),
  presentApproach:dt=>view().presentApproach(dt),
  crashChopper:()=>view().crashChopper(),safeEscape:allow=>view().safeEscape(allow),
  inPlayerView:()=>view().inPlayerView(),
  reset(){legacy.reset();fleet?.reset();for(const f of retained)f.reset();fleet=null;fleetWave=null;retained=[];events=[];},
  get foregroundRoot(){return view().foregroundRoot;},get bgFleetGroup(){return legacy.bgFleetGroup;}
 };
}
