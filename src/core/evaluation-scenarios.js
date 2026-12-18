export const evaluationBaseline='de9f1626ecd02a16e2c44c6d28a6b4a15639f79a';
export const evaluationSeed=20261201;
export const evaluationName='Evaluation08';
const v5='Evaluation05';
const v6='Evaluation06';
const v7='Evaluation07';
const feature=(id,label,owner,release,seconds,assertions,features,options={})=>({
 id,label,owner,release,seconds,assertions,features,camera:'Normal player camera',evidence:'Video, timings and assertions',
 changed:release!==v5,browser:false,panel:true,...options
});
export const evaluationScenarios=[
 feature('launch','Startup and architecture','DD03 / DD10',v6,2.5,['Packaged source and architecture admission','Playable menu'],['startup','version','controls','build-provenance','architecture-admission'],{browser:true}),
 feature('guardian-opening','Aerial Guardian · First Contact into coordinated rescue','DD03',v7,130,
  ['Redirect the opening core physically past the world ceiling','Resolve First Contact, choose a specialty, and earn and spend charge','Protect the first rescue and a synchronized formation of two through real passenger boarding and safe departure'],
  ['guardian-chapter','guardian-charge','stage-recovery','guardian-evacuation'],
  {setup:'Seeded Normal Aerial Guardian. Scripted flight positioning and normal projectile input; rescue defense uses staged Mega Fire. All objectives and passenger outcomes use production rules.'}),
 feature('tutorial','Flight Academy and controls','DD04',v5,6,['Academy responds to production movement'],['tutorial','movement-controls','training-hud']),
 feature('tutorial-frontload','Persistent campaign lessons before Wave 1','DD03',v6,26,
  ['All 11 hard cuts hold until Continue','Game clock, school, and Paulo stay fixed','Ordinary Wave 1 resumes only after the last Continue'],
  ['front-loaded-tutorial','persistent-instruction'],{camera:'Normal Paulo camera and fixed objective cuts'}),
 feature('onboarding','Campaign opening: first meteor, patrol and rescue','DD03',v6,38,
  ['World-ceiling meteor descends in a stationary objective shot and gameplay time stops','Ordinary fire intercepts the single lead meteor','Two staggered threats introduce radar, fragmentation and regional patrol','The same Chinook approaches and touches down in two actual game shots'],
  ['campaign-onboarding','hard-cut-camera','difficulty-ramp','school-defense','regional-patrol','rescue-instruction'],
  {browser:true,camera:'Normal Paulo camera and fixed objective cuts',setup:'Ordinary Normal campaign opening with real flight and projectile inputs. Transit is sampled at an accelerated simulation rate. The rescue sequence starts at the Wave 3 checkpoint.'}),
 feature('onboarding-later','Campaign instructions: supplies, shields and the finale','DD03',v6,31,
  ['Real supply, school, hostile aircraft, military vehicles and satellite objectives trigger the first-use instructions'],
  ['power-up-instruction','shield-instruction','military-instruction','finale-instruction'],
  {camera:'Normal Paulo camera and fixed objective cuts',setup:'Starts at the respective production campaign checkpoints. The shield chapter exercises the existing Call the Block control once neighborhood support is earned.'}),
 feature('flight','Paulo rig, ground and flight','DD41',v5,11,['Ground contact, gait and lift'],['rig','ground-contact','gait','flight','landing']),
 feature('storm-hud','Corridor radar, world storm and vertical combat','DD03',v6,19,
  ['Round forecast and actual regional entries','Measured constant world-space speed, localized cloud crossings and wetness','Side gauges and live radar','Actual above-cloud core interception and downward pursuit of its shard'],
  ['side-hud','regional-forecast','world-top-meteors','overcast','wet-roads','cloud-wakes','constant-velocity','above-cloud-interception','downward-pursuit'],
  {setup:'Wave 2 production scheduler and actual flight/fire inputs through the normal camera. Assisted initial Paulo altitude only for upper-sky combat; no staged meteor or forced interception.'}),
 feature('combat','Fire, gale, gas and meteor defense','DD04 / DD07',v5,14,['Fire released, gust and gas activated, meteors visible'],['attack','gust','gas','radar','meteor-trajectories','intercept','fragmentation']),
 feature('vitals','Injury, shield, regeneration and defeat','DD04 / DD41',v5,14,['Health drops and recovers','Earned shield and defeat'],['injury','health','shield','regeneration','defeat']),
 feature('destruction','Building collapse and owner repair','DD06 / DD03',v6,28,['All damage stages, adjacent-owner isolation, repair'],['building-damage','debris','owner-isolation','repair'],{browser:true,camera:'Ordinary sandbox inspection camera'}),
 feature('disaster','School impact, crater, fire, water and outages','DD06 / DD12',v6,15,['School damage, crater effect, fire, water and admitted outage arc'],['school-damage','crater','fire','water','impact-effects','electrical-outage']),
 feature('block-disaster','Foreground integrity and mirrored district impacts','DD03',v6,29,
  ['Actual wave meteors damage unique foreground buildings','Distant meteors land in proportion to foreground loss and leave persistent collapse and fires'],
  ['physical-block-integrity','mirrored-district-collapse'],{setup:'Ordinary Wave 8 meteor schedule. Assisted Paulo/camera position for wide views, with school defeat suppressed for observation.'}),
 feature('district','Mapped city and interiors','DD10 / DD03',v6,18,['Authored geography, day/night and geographically distributed player-camera stations'],['mapped-district','street-architecture','interiors','day-night'],{camera:'Player camera and staged corridor inspection stations'}),
 feature('camera','Adaptive camera modes and moving aim','DD03 / DD11',v6,15,['All four modes, aperture and outline restoration, moving interception and legacy parity'],['camera-modes','occlusion','aim-projection'],{setup:'Staged meteor and initial position. Production camera, movement and firing controls.'}),
 feature('street','Pedestrians, traffic and responders','DD08',v5,11,['Civilian traffic, pedestrians and service aircraft'],['pedestrians','civilian-traffic','emergency-traffic','military-traffic']),
 feature('progression','Wave 12 barrage and progression gate','DD07 / DD04',v6,24,['Live entries, overlapping wait intervals and evacuation gate'],['wave-twelve','barrage','gate-diagnostics'],{browser:true,setup:'Wave 12 normal; block defeat suppressed solely for lifecycle observation, actual damage, scheduler and evacuation gates unchanged.'}),
 feature('rescue','Chinook approach, boarding, climb and departure','DD08 / DD03',v6,72,['Same aircraft, continuous player view, earned safe escape and offscreen retirement'],['rescue-arrival','escort','climb','departure'],{setup:'Wave 9, Easy, staged Mega Fire Breath, scripted ordinary controls and live threats throughout'}),
 feature('rescue-fleet','Concurrent rescue fleets, red support and differentiated crashes','DD03',v6,55,['Live two/three-plus evacuation aircraft, distinct cleared landing sites, red support, constant escort velocity and two collision-derived crash outcomes'],['rescue-fleet','landing-clearance','fire-support','aircraft-impact'],{setup:'Easy W10/W11, Normal W12; block-defeat-only observation diagnostic; assisted player inspection position; two staged moving meteors use production swept contact, damage and crash paths.'}),
 feature('rescue-success','Wave 10: protect paired evacuations','DD03',v7,55,['Two simultaneous required evacuation actors, real passenger boarding, actual escort meteor interceptions, both successful visible departures and genuine progression release'],['successful-fleet','passenger-pickup','escort-interception','visible-departure'],{setup:'Wave 10 rescue checkpoint on Easy; scripted player positioning and staged Mega Fire, block-defeat-only diagnostic; actual projectile contact and boarding/escape, no forced aircraft outcomes.'}),
 feature('rescue-wide','Wave 12: four synchronized takeoffs across North Broad','DD03',v7,57,
  ['Four boarded transports lift together on four lanes','Player camera observes every climb and multiple departures','All four flights escape after real escort interceptions'],
  ['wide-evacuation-formation','synchronized-takeoff'],{setup:'Wave 12 wide formation checkpoint on Normal. Scripted player position and staged Mega Fire; block-defeat diagnostic for observation.'}),
 feature('rescue-failure','Downed transport and crew egress','DD08',v6,16,['Crash followed by wreck and running survivors'],['rescue-failure','wreck','crew-egress']),
 feature('campaign','Campaign wave transitions','DD04 / DD07',v5,80,['Wave 1 through 17 with actual transitions'],['all-wave-transitions','campaign-chapters'],{setup:'Threat and rescue completion, and shorter settlement timers, are staged. The production scheduler advances every transition.'}),
 feature('finale','Wave 17: Colossus and the orbital blockade','DD04 / DD07',v7,75,['Resolve the armada and clear 12 satellites, four warships and remaining airborne threats through the real victory gate'],['satellites','finale','accountability-ending'],{browser:true,camera:'Player camera with assisted positioning',setup:'Guardian Finale checkpoint with scripted positioning and staged Mega Fire Breath. Production projectile contacts determine all outcomes.'}),
 feature('audio','Gameplay audio cues','DD08',v5,9,['Audible music and combat effects','Independent music and effects mute controls'],['audio-cues']),
 feature('corridor','Matched high-load performance','DD13',v5,14,['Separate captured and capture-off performance evidence'],['startup-timing','high-load-performance','capture-overhead'],{browser:true})
];
export const damageStages=[5,20,35,50,65,80,95,100];
export function selectEvaluationScenarios(mode,feature,runner){
 if(!['new','full','individual'].includes(mode))throw new RangeError('Unknown benchmark mode');
 const selected=evaluationScenarios.filter(item=>item[runner]&&
  (mode==='full'||(mode==='new'?(item.changed||runner==='browser'&&item.id==='progression'):item.id===feature)));
 if(!selected.length)throw new RangeError('No matching benchmark scenario');
 return selected;
}
