// E06-RESCUE-05: fleet scheduling, independent lifecycle accounting and contact response.
// Rendering and flight remain the responsibility of the existing production actor.
const CONFIG = Object.freeze({3:[1,0],5:[2,0],7:[2,1],9:[3,1],11:[3,1],12:[4,2],13:[6,3]});
// Evaluation08 (17-wave narrative campaign): evacuation starts W9 (1/2/3/4 required),
// optional red escort support flights in W10-W16 cleanly separated from required evacuation gates.
export const E08_RESCUE_CONFIG = Object.freeze({
 9:[1,0],
 10:[2,1],
 11:[3,1],
 12:[4,2],
 13:[0,1],
 14:[0,1],
 15:[0,2],
 16:[0,2]
});
const SITES = [0,-104,104,-268,264,-428];
export function rescueFleetPlan(wave, difficulty='normal', options={}) {
 const table = options?.campaign === 'e08' ? E08_RESCUE_CONFIG : CONFIG;
 const counts=table[wave]; if(!counts) return [];
 const [required,support]=counts;
 const spacing=difficulty==='easy'?7:difficulty==='hard'?4:5;
 const direction=wave===9||wave===13?-1:1;
 const launch=(role,index)=>({id:`w${wave}-${role}-${index+1}`,role,index,
  requiredGate:role==='evacuation',
  landingX:(wave===7&&role==='evacuation'&&index===1?-48:SITES[index])+(role==='support'?32:0),delay:index*spacing+(role==='support'?4:0),
  threatInterval:difficulty==='easy'?8:difficulty==='hard'?4.5:6,
  direction:role==='evacuation'?direction:index%2?-1:1,
  departureZ:role==='evacuation'?(required>1?17+(index-(required-1)/2)*4.5:null):17+(index%2?-5.5:5.5)});
 return [...Array.from({length:required},(_,i)=>launch('evacuation',i)),
  ...Array.from({length:support},(_,i)=>launch('support',i+1))].sort((a,b)=>a.delay-b.delay);
}
export function rescueFleetPlanE08(wave, difficulty='normal') {
 return rescueFleetPlan(wave, difficulty, { campaign: 'e08' });
}

// Continuous relative swept-sphere contact. Both bodies may move in the same tick.
export function sweptAircraftContact(rockFrom,rockTo,airFrom,airTo,radius) {
 const p=rockFrom.map((v,i)=>v-airFrom[i]);
 const d=rockTo.map((v,i)=>v-rockFrom[i]-(airTo[i]-airFrom[i]));
 const a=d.reduce((s,v)=>s+v*v,0),b=p.reduce((s,v,i)=>s+v*d[i],0);
 const c=p.reduce((s,v)=>s+v*v,0)-radius*radius;
 if(c<=0)return 0;
 if(a<1e-12)return null;
 const discriminant=b*b-a*c;
 if(discriminant<0)return null;
 const t=(-b-Math.sqrt(discriminant))/a;
 return t>=0&&t<=1?t:null;
}

// Deterministic response from relative impact velocity, local contact position,
// meteor size and existing airframe damage. No random crash selection.
export function aircraftImpact({local,meteorVelocity,aircraftVelocity,size,damage=0,role='evacuation'}) {
 const relative=meteorVelocity.map((v,i)=>v-aircraftVelocity[i]);
 const speed=Math.hypot(...relative);
 const severity=Math.min(1.25,Math.max(0.05,(size/4)**1.35*(speed/38)**2*.48));
 const total=Math.min(2,damage+severity);
 const [x,y,z]=local;
 let mode=total>=1.25?'structural':y>1.1&&x<-1.6?(role==='support'?'tail-rotor':'aft-rotor'):
  y>1.1?'main-rotor':Math.abs(z)>1.2?'asymmetric-bank':'engine';
 const side=Math.sign(z||relative[2]||relative[0]||x)||1;
 const impulse=relative.map(v=>v*Math.min(.28,severity*.16));
 return {mode,severity,total,side,impulse,speed,local:[...local],fatal:total>=.76||mode==='main-rotor'||mode==='aft-rotor'||mode==='tail-rotor',
  yawRate:side*(mode==='tail-rotor'||mode==='aft-rotor'?2.4:mode==='asymmetric-bank'?.85:.28),
  lift:mode==='main-rotor'?.18:mode==='structural'?.08:mode==='engine'?.48:.66,
  bank:side*(mode==='asymmetric-bank'?.9:mode==='structural'?.75:.3)};
}

// Factory is injected to reuse existing production actor and effect systems.
export function createRescueFleet({makeActor,plan,onComplete=()=>{},onEvent=()=>{},resolveSite=spec=>spec}) {
 let clock=0,completed=false,started=false; const records=plan.map(spec=>({spec,state:'queued',actor:null,outcome:null}));
 let peak=0,departurePeak=0,release=null;
 const transports=records.filter(r=>r.spec.role==='evacuation');
 const emit=(event,r,more={})=>onEvent({event,clock,id:r.spec.id,role:r.spec.role,...more});
 function settle(r,outcome) {
  if(r.outcome)return false; r.outcome=outcome; emit(outcome,r);return true;
 }
 function launch(r) {
  const resolved=resolveSite(r.spec,records.filter(other=>other.state==='live').map(other=>other.spec));
  if(!resolved)return false;
  r.spec=resolved;
  r.actor=makeActor(r.spec,{escaped:()=>settle(r,'escaped'),crashed:()=>settle(r,'crashed'),aborted:()=>settle(r,'aborted'),
   relocate:()=>{
    const next=resolveSite(r.spec,records.filter(other=>other!==r&&other.state==='live').map(other=>other.spec));
    if(!next)return null;
    Object.assign(r.spec,next);emit('landing-reroute',r,{landingX:r.spec.landingX,landingZ:r.spec.landingZ});return r.spec;
   }});
  r.state='live';r.actor.start();emit('ingress',r);return true;
 }
 function stats(r){return r.actor?.getStats()??null;}
 function releaseFormation(elapsed){
  if(release){
   for(const r of records){
    if(r.spec.role==='support'&&r.state==='live'&&!r.outcome&&stats(r)?.phase==='ready'){
     r.actor.releaseTakeoff?.(elapsed);
    }
   }
   return;
  }
  if(!transports.every(r=>r.outcome||['ready','crashing'].includes(stats(r)?.phase)))return;
  const ready=transports.filter(r=>!r.outcome&&stats(r)?.phase==='ready');
  if(!ready.length){
   // No surviving transport needs a formation: support still proceeds.
   for(const r of records)if(r.spec.role==='support'&&r.state==='live'&&!r.outcome&&stats(r)?.phase==='ready')r.actor.releaseTakeoff?.(elapsed);
   return;
  }
  const dir=ready[0].spec.direction<0?-1:1;
  const ordered=[...ready].sort((a,b)=>(stats(b).landingPoint[0]-stats(a).landingPoint[0])*dir);
  const anchorX=stats(ordered[0]).landingPoint[0];
  const rate=ordered.length>=5?0.044:0.068;
  const spacingX=16;
  const convoys=new Map(ordered.map((r,rank)=>[r.spec.id,{anchorX,slotOffsetX:-rank*dir*spacingX,rate}]));
  const ids=ready.filter(r=>r.actor.releaseTakeoff(elapsed,convoys.get(r.spec.id)??null)).map(r=>r.spec.id);
  if(!ids.length)return;
  for(const r of records){
   if(r.spec.role==='support'&&r.state==='live'&&!r.outcome&&stats(r)?.phase==='ready'){
    r.actor.releaseTakeoff?.(elapsed);
   }
  }
  const sites=ready.map(r=>stats(r).landingPoint[0]);
  release={clock,ids,direction:ready[0].spec.direction,span:Math.max(...sites)-Math.min(...sites),anchorX,convoySpacingX:20};
  onEvent({event:'formation-takeoff',...release});
 }
 function checkComplete(){
  if(!started||completed)return;
  const required=records.filter(r=>r.spec.role==='evacuation');
  if(required.length&&required.every(r=>r.state==='retired'&&r.outcome)) {
   completed=true;onComplete({escaped:required.filter(r=>r.outcome==='escaped').length,crashed:required.filter(r=>r.outcome==='crashed').length,aborted:required.filter(r=>r.outcome==='aborted').length});
  }
 }
 function start(){if(started)return;started=true;for(const r of records)if(r.spec.delay===0)launch(r);}
 function update(dt,elapsed,meteors){
  if(!started)return;clock+=dt;
  for(const r of records){
   if(r.state==='queued'&&clock>=r.spec.delay&&!launch(r)&&clock-r.spec.delay>=22){
    settle(r,'aborted');r.state='retired';emit('retired',r,{outcome:r.outcome});
   }
   if(r.state!=='live')continue;
   r.actor.update(dt,elapsed,meteors);
   const s=stats(r);
   // Retirement requires a genuine outcome AND completion of visible departure/crash lifecycle.
   if(r.outcome&&!s.active&&!s.departure?.active){r.state='retired';emit('retired',r,{outcome:r.outcome});}
  }
  releaseFormation(elapsed);
  const live=records.filter(r=>r.state==='live');peak=Math.max(peak,live.filter(r=>r.spec.role==='evacuation').length);
  departurePeak=Math.max(departurePeak,live.filter(r=>stats(r)?.departure?.active).length);
  checkComplete();
 }
 function observePlayerView(camera){for(const r of records)if(r.state==='live')r.actor.observePlayerView(camera);}
 function reset(){for(const r of records){r.actor?.reset();r.actor?.dispose?.();r.actor=null;r.state='queued';r.outcome=null;}clock=0;completed=false;started=false;peak=0;departurePeak=0;release=null;}
 function snapshot(){return {clock,started,completed,peak,departurePeak,release,aircraft:records.map(r=>({...r.spec,state:r.state,outcome:r.outcome,flight:stats(r)})),
  required:records.filter(r=>r.spec.role==='evacuation').length,
  escaped:records.filter(r=>r.spec.role==='evacuation'&&r.outcome==='escaped').length,
  crashed:records.filter(r=>r.spec.role==='evacuation'&&r.outcome==='crashed').length,
  aborted:transports.filter(r=>r.outcome==='aborted').length,
  supportEscaped:records.filter(r=>r.spec.role==='support'&&r.outcome==='escaped').length,
  supportCrashed:records.filter(r=>r.spec.role==='support'&&r.outcome==='crashed').length};}
 function requiredProgress(){
  let escaped=0,retired=0;
  for(const r of transports){if(r.outcome==='escaped')escaped++;if(r.state==='retired'&&r.outcome)retired++;}
  return {required:transports.length,escaped,retired,completed,started};
 }
 return {start,update,observePlayerView,reset,snapshot,requiredProgress,isActive:()=>started&&(transports.length?!completed:records.some(r=>r.state!=='retired')),
  actorFor:id=>records.find(r=>r.spec.id===id)?.actor??null,
  activeActors:()=>records.filter(r=>r.state==='live').map(r=>({spec:r.spec,actor:r.actor})),
  focus:()=>records.find(r=>r.state==='live'&&r.spec.role==='evacuation')?.actor??records.find(r=>r.actor&&r.spec.role==='evacuation')?.actor??null};
}
