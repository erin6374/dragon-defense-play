import {createRescueFleet,rescueFleetPlan} from './rescue-fleet.js';
import {createEvacuationChapter as createSingle} from './evacuation-chapter.js';

// Keep the legacy actor available for historical fixtures and explicit QA calls.
// Normal campaign uses a fleet of the same actors, not a second flight simulation.
export function createFleetEvacuationChapter(options) {
 const legacy=createSingle(options);
 let fleet=null, events=[], retained=[];
 const view=()=>fleet?.focus()??legacy;
 const retire=()=>{if(fleet){retained.push(fleet);fleet=null;}};
 function startFleet(wave){
  const plan=rescueFleetPlan(wave,options.difficulty?.()??'normal');
  if(!plan.length||fleet?.isActive())return false;
  retire();events=[];
  fleet=createRescueFleet({plan,resolveSite:options.resolveSite,onEvent:e=>{events.push(e);if(events.length>256)events.shift();},
   onComplete:result=>{
    options.message(`EVACUATION ENDED · ${result.escaped} SAFE · ${result.crashed} DOWN · ${result.aborted} DIVERTED`);
    if(wave===3)options.onComplete?.();
   },
   makeActor:(spec,cb)=>createSingle({...options,
    fleetSpec:spec, fleetRelocate:cb.relocate, onComplete:()=>{},
    onChopperAborted:cb.aborted,
    onChopperEscaped:(run,secondary,rescue)=>{cb.escaped();if(spec.role==='evacuation')options.onChopperEscaped?.(run,secondary,rescue);else options.onSupportEscaped?.(spec);},
    onChopperCrashed:(run,secondary)=>{cb.crashed();if(spec.role==='evacuation')options.onChopperCrashed?.(run,secondary);else options.onSupportCrashed?.(spec);},
    supportFire:spec.role==='support'?(pos,dt,meteors,ctx)=>options.supportFire?.(pos,dt,meteors,{...ctx,fleet:fleet?.snapshot?.()}):undefined,
    spawnEscortThreat:spec.role==='support'?undefined:options.spawnEscortThreat
   })});
  fleet.start();return true;
 }
 return {
  start:()=>{const wave=options.fleetWave?.();if(wave===3)return startFleet(wave);return legacy.start();},
  startSecondaryEscort:(run=1)=>{const wave=options.fleetWave?.();if([5,7,9,11,12,13].includes(wave))return startFleet(wave);return legacy.startSecondaryEscort(run);},
  update(dt,elapsed,meteors){legacy.update(dt,elapsed,meteors);fleet?.update(dt,elapsed,meteors);for(const f of retained)f.update(dt,elapsed,meteors);},
  observePlayerView(camera){legacy.observePlayerView(camera);fleet?.observePlayerView(camera);for(const f of retained)f.observePlayerView(camera);return view().inPlayerView();},
  getStats(){const s=view().getStats(),f=fleet?.snapshot();const extra=options.supportStats?.()??null;if(!f)return extra?{...s,supportStats:extra}:s;return {...s,active:fleet.isActive(),TOTAL_RUNS:f.required,totalEscaped:f.escaped,totalCrashed:f.crashed,fleet:f,events:events.slice(),...(extra?{supportStats:extra}:{})};},
  actorFor:id=>[fleet,...retained].filter(Boolean).map(f=>f.actorFor(id)).find(Boolean)??null,
  activeAircraft(){return [fleet,...retained].filter(Boolean).flatMap(f=>f.activeActors().map(({spec,actor})=>({...actor.getStats(),role:spec.role,id:spec.id})));},
  isActive:()=>legacy.isActive()||!!fleet?.isActive(),
  isSecondaryActive:()=>legacy.isSecondaryActive()||!!(fleet?.isActive()&&options.fleetWave?.()!==3),
  applyGust:(impulse,id)=>id?(fleet?.actorFor(id)??retained.map(f=>f.actorFor(id)).find(Boolean))?.applyGust(impulse):view().applyGust(impulse),
  presentApproach:dt=>view().presentApproach(dt),
  crashChopper:()=>view().crashChopper(),safeEscape:allow=>view().safeEscape(allow),
  inPlayerView:()=>view().inPlayerView(),
  reset(){legacy.reset();fleet?.reset();for(const f of retained)f.reset();fleet=null;retained=[];events=[];},
  get foregroundRoot(){return view().foregroundRoot;},get bgFleetGroup(){return legacy.bgFleetGroup;}
 };
}
