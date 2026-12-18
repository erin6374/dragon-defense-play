import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve(process.argv[2]||'.');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const hash=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const source=read('src/game.js');
const snippet=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);if(i<0||j<=i)throw new Error('source anchor changed: '+a);return source.slice(i,j)};
const atmosphere=new Function('E08_FINALE_WAVE',snippet('const DAY_PHASE_WAVES=','const ambience=')+';return {dayPhase,dayDarkness};')(17);
const gate=source.match(/worldStorm\.update\(dt,([^,]+),visualPreset\)/)?.[1];
if(!gate)throw new Error('worldStorm gate changed — inspect successor');
const storm=new Function('wave','stormEnabled','active','freeFlightMode','trainingMissions','performanceLab',`return ${gate}`);
const waves=Array.from({length:17},(_,i)=>({wave:i+1,phase:atmosphere.dayPhase(i+1),darkness:atmosphere.dayDarkness(i+1),stormEnabled:storm(i+1,true,true,false,null,{isEnabled:()=>true})}));
const wraps=waves.slice(1).filter((w,i)=>w.phase+1e-8<waves[i].phase);
const rescue=source.match(/rescueSlots:([^,]+,[^,]+,[^,]+)\)\)/)?.[0]; // exact nested expression below
const slots=source.match(/rescueSlots:(Math\.min\(\d+,Math\.max\(0,explosionLightPool\.lights\.length-1\)\))/)?.[1];
if(!slots)throw new Error('rescue slot telemetry anchor changed');
const lightSlots=new Function('explosionLightPool','return '+slots)({lights:Array(8).fill(0)});
const evacuation=read('src/simulation/evacuation-chapter.js');
const background=read('src/rendering/background-battle.js');
const cinematic=read('src/rendering/cinematic-environment.js');
const taiko=read('src/audio/taiko-engine.js');
const runner=read('qa/e08-native-acceptance.mjs');
const rows=[
 {id:'IMM-01',functional:'FAIL',evidence:{waves,backwardsPhaseTransitions:wraps.map(x=>x.wave),stormDisabledWaves:waves.filter(x=>!x.stormEnabled).map(x=>x.wave),legacyDisasterDenominator:cinematic.includes('(wave-1)/14')},rendered:'NOT_RUN',subjective:'NOT_RUN',native:'NOT_RUN'},
 {id:'IMM-02',functional:'NOT_RUN',evidence:{note:'HUD-off screenshots and blinded chapter recognition require an actual rendered campaign.'},rendered:'NOT_RUN',subjective:'NOT_RUN',native:'NOT_RUN'},
 {id:'IMM-03',functional:'PARTIAL',evidence:{note:'Use sibling e08-wingover-reversal test; camera visibility and obstacle occlusion still require actual normal-input capture.'},rendered:'NOT_RUN',subjective:'NOT_RUN',native:'NOT_RUN'},
 {id:'IMM-04',functional:'PARTIAL',evidence:{configuredCapacityAt8Lights:lightSlots,retiredViewGuard:evacuation.includes('if (retirementReason !== null && departureTime === null)')&&evacuation.includes('inPlayerView = false;\n      return false;'),bossTaikoWave17:taiko.includes('wave >= 17'),note:'These are source contracts, not observed simultaneous wash beams, departure or audio.'},rendered:'NOT_RUN',subjective:'NOT_RUN',native:'NOT_RUN'},
 {id:'IMM-05',functional:'PARTIAL',evidence:{backgroundNonAuthoritativeDeclaration:background.includes('nonAuthoritative: true'),backgroundOwnDisposal:background.includes('function dispose()'),note:'No live radar separation, scene contrast or peak-load isolation measurement.'},rendered:'NOT_RUN',subjective:'NOT_RUN',native:'NOT_RUN'},
 {id:'IMM-06',functional:'NOT_RUN',evidence:{existingRunnerSelectsOnlyLeadWave:runner.includes('const leadWave = sc.waves[0]'),note:'Existing runner reports renderer but this is not a hardware qualification. Need 30s sampled windows, 5 collapse/repair and reset buffer accounting on each tier.'},rendered:'NOT_RUN',subjective:'NOT_RUN',native:'NOT_RUN'}
];
rows[0].functional=wraps.length||waves.some(w=>!w.stormEnabled)||rows[0].evidence.legacyDisasterDenominator?'FAIL':'PARTIAL';
console.log(JSON.stringify({schema:'DD04-IMM-source-audit/v1',mode:'source-execution-and-static-contracts',sourceBlob:hash(source),node:process.version,rows},null,2));
if(rows.some(r=>r.functional==='FAIL'))process.exitCode=1;
