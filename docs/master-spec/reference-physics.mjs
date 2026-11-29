// Standalone analytical reference, not game source or production QA.
import {fileURLToPath} from 'node:url';
export function referenceRules(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 return {
 wave(w,d="normal"){w=Number.isFinite(Number(w))?clamp(Math.floor(Number(w)),1,50):1;const e=d==="easy",h=d==="hard";return {regular:Math.round(((e?4:h?26:7)+Math.round(Math.min(52,w*(e?1.5:h?4.2:2.5))))*(h?1.4:1)),spawnBase:Math.max(e?1.35:h?.18:.48,(e?2.5:h?.60:1.3)-w*(e?.025:h?.055:.045)),hunterMinInterval:Math.max(h?1.8:2.8,(h?6.5:9)-w*.38)};},
 impact(size,kind){const t={stone:[1,1,.15],iron:[.65,1.6,.08],molten:[1.3,1.35,1],flaming:[1.1,1,1.4]}[kind]||[1,1,.15];return {radius:clamp(size*2.4,.65,24)*t[0],strength:clamp(size*.9,.18,8)*t[1],fire:t[2],penetrates:kind==="iron"||size<.8,shockRadius:Math.max(1.6,size*4.5)};},
 split(size,active=0,flags={}){const room=Math.max(1,24-Math.max(0,active-1));if(flags.indestructible||flags.grounded||flags.dragonHunter)return [0,0];if(flags.boss)return [Math.min(3,room),2];if(flags.massive||size>=5.5)return [Math.min(2,room),4];if(size>=2.6)return [Math.min(2,room),2];if(size>=1.3)return [Math.min(2,room),.95];return [0,0];},
 support(ratios){let below=true;return ratios.map(x=>{below=below&&x>=.12;return below||x>=.20;});},
 schoolFireDelta(count,dt){return Math.min(.0075,count*.0012)*dt;},
 parcelFireIncrement(count,suppression){return (.012+Math.min(count,6)*.007)*Math.max(0,1-suppression);},
 hold(seconds){return seconds<.27?"fire":seconds<.7?"insufficient":"wind_eligible";}
 };
}
export function runReferenceFixtures(){const x=referenceRules();const eq=(a,b)=>typeof a==="number"&&typeof b==="number"?Math.abs(a-b)<1e-9:Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&a.every((v,i)=>eq(v,b[i])):a===b;const cases=[
["wave1-normal",x.wave(1).regular,10],["wave15-normal",x.wave(15).regular,45],["wave15-easy",x.wave(15,"easy").regular,27],["wave15-hard",x.wave(15,"hard").regular,109],["hard-spawn-floor",x.wave(15,"hard").spawnBase,.18],["wave-clamp",x.wave(99).regular,59],
["impact-min",x.impact(.1,"stone").radius,.65],["impact-max",x.impact(100,"stone").radius,24],["strength-max",x.impact(100,"iron").strength,12.8],["iron-penetration",x.impact(3,"iron").penetrates,true],["molten-fire",x.impact(1,"molten").fire,1],["shock-radius",x.impact(2,"stone").shockRadius,9],
["split-1.299",x.split(1.299),[0,0]],["split-1.3",x.split(1.3),[2,.95]],["split-2.599",x.split(2.599),[2,.95]],["split-2.6",x.split(2.6),[2,2]],["split-5.499",x.split(5.499),[2,2]],["split-5.5",x.split(5.5),[2,4]],["split-cap",x.split(5.5,24),[1,4]],["boss-plan-cap",x.split(10,24,{boss:true}),[1,2]],["indestructible",x.split(10,10,{indestructible:true}),[0,0]],
["support-low",x.support([.119,.199,.20]),[false,false,true]],["support-edge",x.support([.12,.12]),[true,true]],["support-recovery",x.support([0,.20,.12]),[false,true,false]],
["fire-zero",x.schoolFireDelta(0,1/60),0],["fire-one-tick",x.schoolFireDelta(1,1/60),.00002],["fire-cap",x.schoolFireDelta(10,1/60),.000125],["parcel-one",x.parcelFireIncrement(1,0),.019],["parcel-cap",x.parcelFireIncrement(10,0),.054],["parcel-suppressed",x.parcelFireIncrement(1,1),0],
["hold-.269",x.hold(.269),"fire"],["hold-.27",x.hold(.27),"insufficient"],["hold-.699",x.hold(.699),"insufficient"],["hold-.7",x.hold(.7),"wind_eligible"]];
const results=cases.map(([id,actual,expected])=>({id,actual,expected,pass:eq(actual,expected)}));return {ok:results.every(x=>x.pass),total:results.length,passed:results.filter(x=>x.pass).length,results,scope:"Independent formula reference tests only; no production game invocation."};}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){const r=runReferenceFixtures();console.log(JSON.stringify(r,null,2));process.exitCode=r.ok?0:1;}
