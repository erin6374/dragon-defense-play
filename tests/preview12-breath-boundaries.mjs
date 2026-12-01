// G06 exact releaseWind boundaries, mocked attack/clock state (not browser).
import {readFileSync} from 'node:fs';
function runBreathFixtures(source){
 const slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);if(i<0||j<=i)throw Error("missing "+a);return source.slice(i,j);};
 const hold=slice("let holdStart=0;","let windActive"),release=slice("function gustCooldownReset()","let gasHolding=false;");
 const make=new Function(hold+`
 let now=1000,shots=0,gustId=0,gustTime=0,windCooldown=0,windActive=false,gustRoadNotified=false,gustMissileNotified=false;
 let active=true,paused=false,dragonEnabled=true,dragonStun=0,freeFlightMode=false,sandboxTool='',wave=1,elapsed=0,notices=[];
 const performance={now:()=>now};const shoot=()=>{if(active&&!paused&&!dragonStun)shots++};
 const syncWindMouth=()=>{},sound=()=>{},message=s=>notices.push(s);
 `+release+`
 return {start:()=>startBreathHold('mouse'),end:ms=>{now+=ms;releaseWind();},cancel:cancelBreathHold,set:s=>{if('windCooldown'in s)windCooldown=s.windCooldown;if('paused'in s)paused=s.paused;if('active'in s)active=s.active;if('dragonEnabled'in s)dragonEnabled=s.dragonEnabled;if('dragonStun'in s)dragonStun=s.dragonStun;if('freeFlightMode'in s)freeFlightMode=s.freeFlightMode;if('sandboxTool'in s)sandboxTool=s.sandboxTool;},snap:()=>({shots,gustId,gustTime,windCooldown,windActive,holdOwner,notices: [...notices]})};`);
 const checks=[],assert=(v,m)=>{if(!v)throw Error(m);},test=(n,f)=>{f();checks.push(n);};
 for(const [ms,shots,gust] of [[269,1,0],[270,0,0],[271,0,0],[699,0,0],[700,0,1],[701,0,1]]){
  test('actual release '+ms+'ms',()=>{const f=make();f.start();f.end(ms);const s=f.snap();assert(s.shots===shots&&s.gustId===gust&&s.holdOwner===null,'boundary '+JSON.stringify(s));if(gust)assert(s.gustTime===.85&&s.windCooldown===4&&s.windActive,'gale contract');else if(!shots)assert(s.notices.at(-1)==='HOLD LONGER TO INHALE','intermediate notice');f.end(ms);assert(f.snap().shots===shots&&f.snap().gustId===gust,'duplicate');});
 }
 test('cooldown blocks gale but not ordinary shot',()=>{const f=make();f.set({windCooldown:1});f.start();f.end(700);assert(f.snap().gustId===0&&f.snap().notices.at(-1)==='WIND RECHARGING','cooldown');f.start();f.end(269);assert(f.snap().shots===1,'short shot blocked');f.set({windCooldown:0});f.start();f.end(700);assert(f.snap().gustId===1,'recovery');});
 test('canceled hold never attacks even after threshold',()=>{const f=make();f.start();f.cancel();f.end(900);assert(f.snap().shots===0&&f.snap().gustId===0,'cancel');});
 test('inactive, paused, stunned, disabled and sandbox meteor tool suppress gale',()=>{for(const guard of [{active:false},{paused:true},{dragonStun:1},{dragonEnabled:false},{freeFlightMode:true,sandboxTool:'meteor'}]){const f=make();f.set(guard);f.start();f.end(700);assert(f.snap().gustId===0&&f.snap().holdOwner===null,JSON.stringify(guard));}});
 test('ownership cannot be replaced while held',()=>{const f=make();assert(f.start()&&!f.start(),'ownership');f.end(700);assert(f.snap().gustId===1,'gale lost');});
 return checks;
}
const checks=runBreathFixtures(readFileSync(new URL('../src/game.js',import.meta.url),'utf8'));
for(const c of checks)console.log('PASS '+c);
console.log(checks.length+'/'+checks.length+' native breath boundary fixtures passed');
