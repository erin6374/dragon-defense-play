// Post-run acceptance gate, NOT a renderer or test harness.
// Each measured property must be backed by artifacts from the exact pinned source.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const IDs=['IMM-01','IMM-02','IMM-03','IMM-04','IMM-05','IMM-06'];
const nativeTiers=['GTX 1060','GTX 1070','RTX 3060'];
const finite=(v)=>typeof v==='number'&&Number.isFinite(v);
const allWaves=(a)=>Array.isArray(a)&&a.length===17&&a.every((w,i)=>w===i+1);
export function evaluate(report){
 const failures=[];
 const require=(p,msg)=>{if(!p)failures.push(msg)};
 require(/^[a-f0-9]{40}$/.test(report.sourceCommit??''),'exact source commit required');
 require(report.rendererClass==='native'||report.rendererClass==='software','explicit renderer class required');
 const rows=report.scenarios??{};
 for(const id of IDs){
  const x=rows[id];
  require(x&&Array.isArray(x.artifacts)&&x.artifacts.length>0,id+' evidence artifacts missing');
  if(!x)continue;
  require(x.automatedFunctional==='PASS',id+' functional acceptance not passed');
  if(id!=='IMM-06'){
   require(x.renderedVisual==='PASS',id+' rendered visual acceptance not passed');
   require(x.subjectivePlaytest==='PASS',id+' subjective assessment not passed');
  }
 }
 const a=rows['IMM-01']??{};
 require(allWaves(a.waves),'IMM-01 requires ordered all 17 waves');
 require(a.daylightJumps===0&&a.activeWorldStormWaves===17,'IMM-01 atmospheric continuity failed');
 const b=rows['IMM-02']??{};
 require(b.hudOff===true&&b.blindChapterRecognition===5,'IMM-02 HUD-off recognition failed');
 const c=rows['IMM-03']??{};
 require(c.normalInput===true&&c.blindSpots===0&&c.cameraModes===2&&c.w17AltitudeReached>=336,'IMM-03 camera/flight qualification failed');
 const d=rows['IMM-04']??{};
 require(d.peakActiveRescues===4&&d.peakVisibleWashPools===4&&d.departures===4&&d.audioStopsOnPauseReset===true&&finite(d.peakDbfs)&&d.peakDbfs<=-0.5&&d.peakDbfs>=-60,'IMM-04 simultaneous convoy or audio failed');
 const e=rows['IMM-05']??{};
 require(e.waves?.join(',')==='15,16,17'&&e.backgroundRadarBlips===0&&finite(e.backgroundContrast)&&e.backgroundContrast<=.45,'IMM-05 foreground/background separation failed');
 const f=rows['IMM-06']??{};
 require(report.rendererClass==='native','IMM-06 cannot qualify from software measurements');
 const tiers=f.tiers??[];
 for(const name of nativeTiers){
  const t=tiers.find(x=>x.tier===name);
  require(t&&typeof t.renderer==='string'&&t.renderer.includes(name)&&!/(swiftshader|llvmpipe|software|warp|basic render)/i.test(t.renderer),'IMM-06 native renderer missing for '+name);
  require(t&&t.nativeGpuVerified===true&&t.windowSeconds>=30&&t.repairCycles>=5&&finite(t.maxFocusedStallMs)&&t.maxFocusedStallMs<100&&Number.isInteger(t.netBuffers)&&t.netBuffers<=5&&t.netBuffers>=0&&t.resetLeakedBuffers===0&&t.tierBudgetPass===true&&t.artifacts?.length>0,'IMM-06 endurance/buffer/budget evidence failed for '+name);
 }
 return {pass:failures.length===0,failures};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const result=evaluate(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
 console.log(JSON.stringify(result,null,2));if(!result.pass)process.exitCode=1;
}
