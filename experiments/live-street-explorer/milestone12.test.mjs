import assert from 'node:assert/strict';
import {makeCar,stepCar} from './driving.mjs';
import {MAP_ID,stadium,agent} from './street-simulation.mjs';
import {SESSION_SCHEMA,SHARED_DEMO,acceptSession} from './shared-events.mjs';
import {circleEntryBlocked,stepRacer} from './street-life.mjs';
import {RESTORATION_PIN,auditEnvironment,compareCanonicalShells,shellPlacement,environmentReady} from './environment-compatibility.mjs';
import {acceptLocalFixture,fixtureFreshness} from './local-world-fixture.mjs';
const reject=fn=>{try{fn();return false;}catch{return true;}};
const b={id:'li-a',h:5,cx:1,cz:1,p:[[0,0],[2,0],[2,2],[0,2]]},pack={offset:[...RESTORATION_PIN.offset],buildings:[b]};
const cw={datasetSha256:RESTORATION_PIN.datasetSha256,coordinateOffset:pack.offset,terrainDatum:-.58,admittedIds:['li-a'],excluded:[{id:'li-alias',primaryReason:'protected-owner-alias',matchedOwners:['park13-a']}],reconciledRoutes:[],counts:{admittedBuildings:1,excludedBuildings:1,reconciledRouteBuildings:0,sourceBuildings:2}};
const registry=auditEnvironment(cw,pack),placement=shellPlacement(b),ready={base:122,park:165,shell:139,school:true,polygons:429};
const ctx={map:'test-map',bounds:[-50,500,-50,100],road:(x,z)=>z<30,blocked:(x,z)=>x===20,registry,localOwners:new Set(['park13-a','li-a'])};
const f={schema:'lse.local-fixture/1',mode:'fixture',map:ctx.map,generation:'g1',sequence:1,time:4,frame:'game-metres',traffic:[{id:'car1',position:{x:1,y:0,z:1},yaw:0,speed:4}],meteors:[{id:'m1',position:{x:1,y:30,z:1},radius:1}],debris:[{id:'d1',position:{x:2,y:0,z:2},radius:1}],damage:[{id:'b1',buildingId:'li-alias',severity:.5}]};
const first=acceptLocalFixture(null,f,ctx,1000),next=acceptLocalFixture(first,{...f,sequence:2,time:5,traffic:[],debris:[],damage:[]},ctx,2000);
const restart=acceptLocalFixture(next,{...f,generation:'g2',sequence:0,time:0},ctx,2200);
const payload={schema:SESSION_SCHEMA,map:MAP_ID,generation:'g',elapsed:2,document:SHARED_DEMO},session=acceptSession(null,payload,1000);
const car={...makeCar(0,0),speed:.01,slip:.8},world={floor:()=>0,surface:()=>'road',blocked:()=>false},stopped=stepCar(car,{brake:true},1/120,world);
const track=stadium(),ai={...agent('a',track,0,8),lane:1,speed:0},a2=stepRacer(ai,track,1/30,()=>false,()=>'road');
const checks=[
 ['source parity',compareCanonicalShells({buildings:[b]},pack,registry).exactSourceParity],
 ['height mismatch',!compareCanonicalShells({buildings:[{...b,h:6}]},pack,registry).exactSourceParity],
 ['footprint mismatch',!compareCanonicalShells({buildings:[{...b,p:[[0,0],[3,0],[2,2],[0,2]]}]},pack,registry).exactSourceParity],
 ['offset once',placement.collisionPolygon[0][0][0]===255.88&&placement.collisionPolygon[0][0][1]===22.06],
 ['foundation alignment',Math.abs(placement.groundY+.60)<1e-9&&Math.abs(placement.roofY-4.66)<1e-9],
 ['degenerate ring',reject(()=>shellPlacement({...b,p:[[0,0],[1,1],[2,2]]}))],
 ['complete map',environmentReady(ready)],['missing school',!environmentReady({...ready,school:false})],['missing polygon',!environmentReady({...ready,polygons:428})],
 ['entry blocked',circleEntryBlocked({x:2,z:0},{x:.5,z:0},[{x:0,z:0}])],
 ['escape',!circleEntryBlocked({x:.3,z:0},{x:.5,z:0},[{x:0,z:0}])],
 ['deeper blocked',circleEntryBlocked({x:.5,z:0},{x:.3,z:0},[{x:0,z:0}])],
 ['brake removes slip',stopped.slip===0&&stopped.speed===0&&stopped.z===0],
 ['stationary AI no lateral slip',a2.lane===1],
 ['duplicate host sample held',acceptSession(session,payload,2000)===session],
 ['four types',first.traffic.length===1&&first.meteors.length===1&&first.debris.length===1&&first.damage.length===1&&!first.authoritative],
 ['alias visual only',first.damage[0].buildingId==='park13-a'&&first.damage[0].visualOnly],
 ['snapshot removes missing',next.traffic.length===0&&next.debris.length===0&&next.damage.length===0],
 ['older sequence held',acceptLocalFixture(next,f,ctx,2100)===next],
 ['restart',restart.generation==='g2'&&restart.sequence===0],
 ['stale',fixtureFreshness(first,4000)==='stale'],
 ['wrong map',reject(()=>acceptLocalFixture(null,{...f,map:'bad'},ctx,1000))],
 ['authority refused',reject(()=>acceptLocalFixture(null,{...f,mode:'authoritative'},ctx,1000))],
 ['duplicate traffic',reject(()=>acceptLocalFixture(null,{...f,traffic:[f.traffic[0],f.traffic[0]]},ctx,1000))],
 ['unknown owner held',acceptLocalFixture(null,{...f,damage:[{id:'bad',buildingId:'unloaded',severity:.8}]},ctx,1000).damage.length===0],
 ['off-road debris held',acceptLocalFixture(null,{...f,debris:[{id:'x',position:{x:2,y:0,z:40},radius:1}]},ctx,1000).debris.length===0],
 ['out of region held',acceptLocalFixture(null,{...f,traffic:[{...f.traffic[0],position:{x:600,y:0,z:1}}]},ctx,1000).traffic.length===0],
 ['viewer frame',acceptLocalFixture(null,{...f,frame:'viewer-ground-metres'},ctx,1000).traffic[0].x===256.88],
 ['invalid radius',reject(()=>acceptLocalFixture(null,{...f,meteors:[{...f.meteors[0],radius:99}]},ctx,1000))],
 ['older receipt',reject(()=>acceptLocalFixture(next,{...f,sequence:3},ctx,1500))]
];for(const [name,pass] of checks){assert(pass,name);console.log('PASS '+name);}console.log(checks.length+'/'+checks.length+' passed');
