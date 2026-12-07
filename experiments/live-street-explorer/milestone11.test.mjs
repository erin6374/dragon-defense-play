import assert from 'node:assert/strict';
import {MAP_ID,stadium,makeContest} from './street-simulation.mjs';
import {SHARED_DEMO,SESSION_SCHEMA,acceptSession,observerClock,sampleShared} from './shared-events.mjs';
import {exitPositions,canExitVehicle,gateLegProgress,trackRank} from './street-life.mjs';
import {RESTORATION_PIN,coordinatePoint,auditEnvironment,admitOwnerOverlay} from './environment-compatibility.mjs';
const reject=fn=>{try{fn();return false;}catch{return true;}};
const payload={schema:SESSION_SCHEMA,map:MAP_ID,generation:'one',elapsed:10,document:SHARED_DEMO};
const oldSession=acceptSession(null,payload,1000,10.5),fresh=acceptSession(oldSession,{...payload,elapsed:10.1},1100,10.15);
const peer=acceptSession(null,{...payload,elapsed:10.1},1100,10.15);
const track=stadium(),race=makeContest(track.gates,2),curve={...race,index:1};
const car={x:0,z:0,yaw:0},doors=exitPositions(car),bounds=[-10,10,-10,10],clear=()=>false;
const cross={datasetSha256:RESTORATION_PIN.datasetSha256,coordinateOffset:[...RESTORATION_PIN.offset],terrainDatum:-.58,admittedIds:['li-a','li-b','li-c'],excluded:[{id:'li-d',primaryReason:'protected-owner-alias',matchedOwners:['park13-d']}],reconciledRoutes:[{id:'li-c',originalArea:100,reconciledArea:95}],counts:{admittedBuildings:3,excludedBuildings:1,reconciledRouteBuildings:1,sourceBuildings:4}};
const pack={offset:[...RESTORATION_PIN.offset],buildings:[{id:'li-a'}]},reg=auditEnvironment(cross,pack),owners=new Set(['park13-d','li-a']);
const checks=[
 ['raw host monotonic despite reduced RTT',fresh!==oldSession&&fresh.rawElapsed===10.1&&fresh.elapsed===10.15],
 ['old host response ignored',acceptSession(fresh,payload,1200)===fresh],
 ['older receipt ignored',acceptSession(fresh,{...payload,elapsed:11},1050)===fresh],
 ['bounded latency estimate',reject(()=>acceptSession(null,payload,1000,10.6))],
 ['restart can begin below previous clock',acceptSession(fresh,{...payload,generation:'two',elapsed:.1},1200).rawElapsed===.1],
 ['same synthetic peer state',JSON.stringify(sampleShared(SHARED_DEMO,observerClock(fresh,1300)))===JSON.stringify(sampleShared(SHARED_DEMO,observerClock(peer,1300)))],
 ['frozen clock cap',observerClock(fresh,10000)===12.65],
 ['side door is available',canExitVehicle(doors[0],[car],clear,bounds)&&canExitVehicle(doors[1],[car],clear,bounds)],
 ['blocked door refused',!canExitVehicle(doors[0],[car],()=>true,bounds)],
 ['other vehicle blocks exit',!canExitVehicle(doors[0],[car,{...doors[0],yaw:0}],clear,bounds)],
 ['edge exit refused',!canExitVehicle({x:9.9,z:0},[car],clear,bounds)],
 ['straight course progress',Math.abs(gateLegProgress(race,track.at(50),track)-.5)<.03],
 ['curved leg progress',gateLegProgress(curve,track.at((track.gates[0].s+track.gates[1].s)/2),track)>.3],
 ['off course receives no within-leg credit',gateLegProgress(race,{x:90,z:80},track)===0],
 ['track rank resolves progress',trackRank(race,track.at(30),[race],[track.at(60)],track)===2],
 ['viewer offset keeps absolute grade',coordinatePoint({x:0,y:-.58,z:0},'viewer-ground-metres').y===-.58],
 ['expanded local Y receives offset',coordinatePoint({x:0,y:0,z:0},'expanded-local-metres').y===-.34],
 ['already game coordinates unchanged',coordinatePoint({x:1,y:2,z:3},'game-metres').x===1],
 ['unknown frame rejected',reject(()=>coordinatePoint({x:1,y:2,z:3},'unspecified'))],
 ['source pin mismatch refused',reject(()=>auditEnvironment({...cross,datasetSha256:'wrong'},pack))],
 ['duplicate admission refused',reject(()=>auditEnvironment({...cross,admittedIds:['li-a','li-a','li-c']},pack))],
 ['alias resolves only to present exact owner',reg.resolve('li-d',owners).owner==='park13-d'&&reg.resolve('li-d').state==='alias-held'],
 ['unloaded admitted building is held',reg.resolve('li-b').state==='not-loaded'],
 ['route clipped building held',reg.resolve('li-c').state==='route-reconciled-held'],
 ['ID compatible does not establish geometry',reg.resolve('li-a').state==='shell-id-compatible'&&!reg.summary.geometryVerified],
 ['visual overlay admits explicit loaded owner',admitOwnerOverlay({buildingId:'li-d',severity:.4},reg,owners)?.buildingId==='park13-d'],
 ['unloaded overlay rejected',admitOwnerOverlay({buildingId:'li-b',severity:.4},reg,owners)===null],
 ['unverified alias overlay rejected',admitOwnerOverlay({buildingId:'li-d',severity:.4},reg,new Set())===null],
 ['alias never resolves to a duplicate local source ID',reg.resolve('li-d',new Set(['li-d'])).state==='alias-held'],
 ['clipped source remains held even if a local ID matches',reg.resolve('li-c',new Set(['li-c'])).state==='route-reconciled-held'],
 ['out of range severity rejected',admitOwnerOverlay({buildingId:'li-a',severity:2},reg,owners)===null]
];for(const [name,pass] of checks){assert(pass,name);console.log('PASS '+name);}console.log(checks.length+'/'+checks.length+' passed');
