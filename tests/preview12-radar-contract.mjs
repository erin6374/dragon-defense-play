// Focused radar source contract, mocked canvas, not browser QA.
import {readFileSync} from 'node:fs';
import {forecastImpact} from '../src/simulation/meteor-geometry-helpers.js';
import {traceMeteorCollision} from '../src/simulation/meteor-collision.js';
import {containsParcel} from '../src/simulation/viewer-parcels.js';
import {meteorWorldTop,pendingStorm} from '../src/simulation/meteor-storm-plan.js';
function runRadarTests(warningSource,gameSource){
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 const {selectMeteorWarning}=new Function(warningSource.replaceAll('export ','')+'\nreturn {selectMeteorWarning};')();
 const start=gameSource.indexOf('const radarPowerColors='),end=gameSource.indexOf('let bossSpawned',start);
 check(start>=0&&end>start,'radar region absent');
 const school={x:0,z:-29,w:27,d:58.8,school:true};
 const meteor=(x=0,y=60,extra={})=>({mesh:{position:{x,y,z:-10}},target:{x:0,y:20,z:-10},vel:{x:0,y:-10,z:0},size:3,burning:true,...extra});
 const calls=[],ctx=new Proxy({},{get(t,k){return k in t?t[k]:(...args)=>calls.push([k,...args]);},set(t,k,v){t[k]=v;calls.push([k,v]);return true;}});
 const api=new Function('radarCtx','calls','selectMeteorWarning','school','forecastImpact','traceMeteorCollision','containsParcel','meteorWorldTop','pendingStorm',`
 let radarTick=0,freeFlightMode=false,training=false,rallyLoop=false,rallyRecoveryChoice=false,between=0,wave=1,waveStats=[];
 const active=true,paused=false,tacticalTrialActive=false,chapterSettlement={active:false};
 const meteorAlert={},meteorAlertTitle={},meteorAlertTiming={},meteorEncounter={clock:0,barrages:[]},isChapterEnd=()=>false;
 const radarCanvas={width:720,height:112};
 const evacuationChapter={getStats:()=>({}),activeAircraft:()=>[]};
 let incoming=null;const meteorBarrageWarning=()=>incoming;
 const setHudText=(node,text)=>{node.textContent=text;};
 const trainingMissions={isActive:()=>training},impactMarker=null,dragon={position:{x:0,y:10}},neighborhood={school,targetBuildings:[],inspectionBounds:{minX:-220,maxX:220},park13:{collisionParcels:[]}};
 const flightCeiling=330,schoolDamage=0,schoolBounds={min:{x:-13.5,y:0,z:-58.4},max:{x:13.5,y:20,z:.4}};
 let meteors=[];const warnCrowd=()=>{};function drawRallyRecap(){}
 `+gameSource.slice(start,end)+`
 return {project:projectRadarThreat,alert:meteorAlert,draw(objects,mode='normal'){meteors=objects;freeFlightMode=mode==='sandbox';training=mode==='training';incoming=mode==='barrage'?{number:1,total:2,parents:3,eta:2}:null;calls.length=0;updateMeteorRadar(.2);return calls.slice();}};
 `)(ctx,calls,selectMeteorWarning,school,forecastImpact,traceMeteorCollision,containsParcel,meteorWorldTop,pendingStorm);
 const results=[],test=(name,fn)=>{fn();results.push(name);},o={x:0,y:0},close=(a,b)=>Math.abs(a-b)<1e-9;
 test('local scale and center',()=>{const p=api.project({x:20,y:10},o),q=api.project(o,o);check(p.x===95&&p.y===60.5&&!p.offRange&&q.x===80&&q.y===68,'local');});
 test('360 directions retain bearing and radial bounds',()=>{for(let i=0;i<360;i++){const a=i*Math.PI/180,p=api.project({x:Math.cos(a)*300,y:Math.sin(a)*300},o);check(p.offRange&&close(Math.hypot(p.x-80,p.y-68),45)&&close(p.ux,Math.cos(a))&&close(p.uy,-Math.sin(a)),'bearing '+i);}});
 test('continuous range boundary',()=>{const p=api.project({x:60,y:0},o),q=api.project({x:60.00001,y:0},o);check(!p.offRange&&q.offRange&&close(p.x,q.x),'boundary');});
 test('invalid positions rejected',()=>{for(const p of [null,{}, {x:NaN,y:0},{x:0,y:Infinity}])check(api.project(p,o)===null,'invalid');});
 test('school ETA unchanged',()=>{const m=meteor(),w=selectMeteorWarning([m],school,[]);check(w.label==='SCHOOL'&&w.eta===4&&w.meteor===m,'school');});
 test('upper entry does not emit a misleading local impact ETA',()=>{check(selectMeteorWarning([meteor(0,300,{vel:{y:-200},entryTransit:{height:106,speed:8.2}})],school,[])===null,'entry ETA');});
 test('street and parcel ownership unchanged',()=>{const m=meteor(0,25,{target:{x:10,y:0,z:19}}),block={x:0,z:-10,w:10,d:10};check(selectMeteorWarning([m],school,[]).label==='STREET','street');check(selectMeteorWarning([meteor()],school,[block]).label==='BLOCK','block');check(selectMeteorWarning([meteor()],school,[block],()=>false).label==='SCHOOL','callback');});
 test('resolved and malformed warnings suppressed',()=>{for(const patch of [{crunching:true},{harmless:true},{grounded:true},{fragment:true},{dragonHunter:true},{testMeteor:true},{target:{x:NaN,y:0,z:0}},{target:{x:0,y:Infinity,z:0}},{mesh:null},{mesh:{}}])check(selectMeteorWarning([meteor(0,60,patch)],school,[])===null,JSON.stringify(patch));check(selectMeteorWarning([null],school,[])===null,'null');});
 test('boss priority, stable tie and horizon unchanged',()=>{const m=meteor(),boss=meteor(0,65,{boss:true}),tie=meteor(0,70,{boss:true});check(selectMeteorWarning([m,boss],school,[]).meteor===boss,'boss');check(selectMeteorWarning([m,tie],school,[]).meteor===m,'tie');check(selectMeteorWarning([meteor(0,91)],school,[])===null,'horizon');});
 test('radar retains category colors, shapes, warning and ETA',()=>{const m=meteor(1,40),blue=meteor(2,25,{isPowerup:'blue_fireball',target:{x:30,y:0,z:20}}),hunter=meteor(-2,26,{dragonHunter:true}),c=api.draw([m,blue,hunter]);check(c.some(x=>x[0]==='fillText'&&x[1]==='SCHOOL IMPACT'),'label');check(c.some(x=>x[0]==='fillText'&&x[1]==='2s'),'eta');for(const color of ['#ff7a32','#60a5fa','#ff5252'])check(c.some(x=>x[0]==='fillStyle'&&x[1]===color),'color');check(c.filter(x=>x[0]==='closePath').length===2,'shapes');check(c.some(x=>x[0]==='fillText'&&x[1].includes('POWERUP')&&x[1].includes('HUNTER')),'legend');});
 test('panoramic off-range chevrons retain all four outward directions',()=>{for(const [x,y,ox,oy] of [[300,400,1,-1],[-300,400,-1,-1],[-300,-30,-1,1],[300,-30,1,1]]){const c=api.draw([meteor(x,y,{dragonHunter:true})]),n=Math.hypot(ox,oy),px=ox>0?708:12,py=oy>0?82:27;check(c.some(v=>v[0]==='lineTo'&&close(v[1],px+ox/n*7)&&close(v[2],py+oy/n*7)),'outward panorama tip');}});
 test('actual canonical forecast traces school roof and ETA, not target-only estimate',()=>{const m=meteor(0,60),c=api.draw([m]);const bounds={min:{x:-13.5,y:0,z:-58.4},max:{x:13.5,y:20,z:.4}};const hit=forecastImpact({position:m.mesh.position,velocity:m.vel,stage:'fireball',dt:1/15,maxSeconds:12,trace:(a,b)=>{const h=traceMeteorCollision(a,b,[],bounds,true,[]);return h?{fraction:h.t,regionId:h.kind}:null;}});check(hit?.regionId==='school'&&hit.seconds>0&&hit.seconds<4,'canonical school contact');check(c.some(v=>v[0]==='fillText'&&v[1]==='EST. SCHOOL IMPACT '+Math.ceil(hit.seconds)+'s'),'canonical ETA rendered');check(c.some(v=>v[0]==='lineTo'&&close(v[1],360)&&close(v[2],82-20/meteorWorldTop*55)),'roof path endpoint');});
 test('canonical forecast distinguishes ground and school and suppresses malformed vectors',()=>{const ground=meteor(80,60,{target:{x:80,y:0,z:19}}),c=api.draw([ground]);check(c.some(v=>v[0]==='fillText'&&v[1].startsWith('EST. GROUND IMPACT')),'ground region');const malformed=api.draw([meteor(0,40,{vel:{x:NaN,y:-10,z:0}}),meteor(0,40,{mesh:{position:{x:NaN,y:40,z:0}}})]);check(!malformed.some(v=>v[0]==='fillText'&&v[1].startsWith('EST.')),'invalid forecast');});
 test('priority ring drawn last over overlapping markers',()=>{const c=api.draw([meteor(0,40),meteor(0,40,{dragonHunter:true})]);check(c.findIndex(v=>v[0]==='strokeStyle'&&v[1]==='#fff2ce')>c.map(v=>v[0]).lastIndexOf('fill'),'order');});
 test('barrage pre-warning and giant ring use separate cues',()=>{const c=api.draw([meteor(0,180,{encounterStage:'parent'})],'barrage');check(!api.alert.hidden&&c.some(v=>v[0]==='fillText'&&v[1]==='BARRAGE 1/2'),'barrage');check(c.some(v=>v[0]==='strokeStyle'&&v[1]==='#ffd570'),'giant ring');});
 test('resolved and malformed radar marks suppressed',()=>{const c=api.draw([meteor(0,40,{crunching:true}),meteor(0,40,{harmless:true}),meteor(0,40,{grounded:true}),meteor(0,40,{mesh:null})]);check(!c.some(v=>v[0]==='fill'),'dot');check(c.some(v=>v[0]==='fillText'&&v[1].startsWith('INCOMING RADAR')),'header');});
 test('sandbox and academy retain warning suppression',()=>{for(const mode of ['sandbox','training']){const c=api.draw([meteor(0,40)],mode);check(c.some(v=>v[0]==='fillText'&&v[1].startsWith('INCOMING RADAR'))&&!c.some(v=>v[0]==='strokeStyle'&&v[1]==='#fff2ce')&&!c.some(v=>v[0]==='fillText'&&v[1].startsWith('EST.')),'mode');}});
 return results;
}
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const results=runRadarTests(read('src/simulation/meteor-warning.js'),read('src/game.js'));
for(const name of results)console.log('PASS '+name);
console.log(results.length+'/'+results.length+' focused radar fixtures passed');
