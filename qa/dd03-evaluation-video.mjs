import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {strFromU8,unzipSync} from '../vendor/three/examples/jsm/libs/fflate.module.js';
import {selectEvaluationScenarios} from '../src/core/evaluation-scenarios.js';

const [address,source,out='qa-output/evaluation06',...focused]=process.argv.slice(2);
assert.match(source??'',/^[a-f0-9]{40}$/);
const viewportSize=process.env.DD03_VIDEO_VIEWPORT??'960x540';
assert.match(viewportSize,/^[1-9]\d{2,3}x[1-9]\d{2,3}$/);
const [width,height]=viewportSize.split('x').map(Number);
const viewport={width,height};
execFileSync('ffprobe',['-version'],{stdio:'ignore'});
execFileSync('ffmpeg',['-version'],{stdio:'ignore'});
await mkdir(out,{recursive:true});
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
});

function parse(files,name){return JSON.parse(strFromU8(files[name]));}
function verifyInstructionTrace(row){
 const ids=row.id==='onboarding'
  ?['meteor','radar','fragments','patrol','rescue-arrival','rescue-landing']
  :['supply','shield','pursuer','military','finale'];
 const cuts=row.traces['objective-cuts'],returns=row.traces['player-camera-restored'];
 assert.ok(cuts?.length&&returns?.length,'Instruction footage has no live camera trace');
 for(const id of ids){
  const frames=cuts.filter(frame=>frame.id===id);
  assert.ok(frames.length>=5,id+' must be recorded across multiple actual game frames');
  assert.ok(frames.every(frame=>frame.elapsed===frames[0].elapsed&&frame.school===frames[0].school),id+' advanced game time or damage');
  assert.ok(returns.some(frame=>frame.after===id&&frame.camera==='player'),id+' did not return to the player camera');
 }
}
async function evidence(page,mode,url,start){
 const pending=page.waitForEvent('download',{timeout:(mode==='full'?135:mode==='partial'?6:30)*60*1000});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 if(mode==='full'){
  await page.waitForFunction(()=>window.__DD_COMBINED_READY===true,null,{timeout:150000});
  await page.locator('#run-full-benchmark').click({timeout:120000,noWaitAfter:true});
 }
 if(start)await start();
 const download=await pending;
 const path=join(out,mode+'.zip');
 await download.saveAs(path);
 return unzipSync(new Uint8Array(await readFile(path)));
}
function decodedPeak(path,phase){
 const audible=!phase.musicMuted||!phase.sfxMuted;
 // Let queued encoder packets from the previous mix clear before testing silence.
 const start=(phase.startMs+(audible?175:650))/1000;
 const end=(phase.endMs-(audible?60:180))/1000;
 assert.ok(end>start,phase.label+' audio phase is too short');
 const args=['-nostdin','-hide_banner','-nostats','-i',path,'-map','0:a:0',
  '-af','atrim=start='+start+':end='+end+',volumedetect','-f','null','-'];
 const {stderr,status,error}=spawnSync('ffmpeg',args,{encoding:'utf8',timeout:120000});
 assert.equal(status,0,error?.message??stderr);
 const samples=Number([...stderr.matchAll(/n_samples: (\d+)/g)].at(-1)?.[1]);
 const peak=Number(stderr?.match(/max_volume: (-?[\d.]+) dB/)?.[1]);
 assert.ok(samples>=4800&&Number.isFinite(peak),phase.label+' has no decodable audio window');
 assert.ok(audible?peak>=-45:peak<=-60,phase.label+' decoded at '+peak+' dBFS');
 return {label:phase.label,peakDbfs:peak,samples};
}
async function decode(files,clip,minFrames,audioPhases){
 assert.ok(clip?.file&&files[clip.file]?.length===clip.bytes,JSON.stringify(clip));
 const path=join(out,clip.file.replaceAll('/','-'));
 await writeFile(path,files[clip.file]);
 const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-count_frames',
  '-show_entries','stream=codec_type,codec_name,width,height,nb_read_frames','-of','json',path],{encoding:'utf8'}));
 const video=streams.find(stream=>stream.codec_type==='video');
 const audio=streams.find(stream=>stream.codec_type==='audio');
 assert.ok(['vp8','vp9','h264','av1'].includes(video.codec_name));
 assert.equal(video.width,clip.width??960);
 assert.equal(video.height,clip.height??540);
 assert.ok(Number(video.nb_read_frames)>=minFrames,path+' only decoded '+video.nb_read_frames+' frames');
 if(!audioPhases)return {...video,audio:audio??null};
 assert.ok(Number(audio?.nb_read_frames)>0,path+' has no decodable gameplay audio');
 assert.deepEqual(audioPhases.map(({musicMuted,sfxMuted})=>[musicMuted,sfxMuted]),
  [[false,true],[true,true],[true,false],[false,false]]);
 return {...video,audio:{...audio,phases:audioPhases.map(phase=>decodedPeak(path,phase))}};
}

async function verifyFailureExport(){
 const broken=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 await broken.addInitScript(()=>{
  addEventListener('dragon-defense-qa-ready',()=>{
   let calls=0;
   const bridge=window.__DD_QA,render=bridge.renderFrame;
   bridge.renderFrame=(...args)=>{
    if(bridge.inputEvidence().active&&++calls===9)throw Error('Injected recording fixture failure');
    return render(...args);
   };
  });
 });
 const partialAddress=new URL(address);
 for(const [key,value] of Object.entries({qa:1,motion:1,benchmark:1,eval06:'individual',feature:'launch'}))partialAddress.searchParams.set(key,value);
 const partial=await evidence(broken,'partial',partialAddress.href);
 const failure=parse(partial,'report.json');
 assert.equal(failure.passed,false);
 assert.match(failure.results[0].error,/Injected recording fixture failure/);
 await broken.close();
 return decode(partial,failure.results[0].video,2);
}

async function verifyFullExport(){
 const page=await browser.newPage({viewport,serviceWorkers:'block'});
 const failures=[];
 page.on('pageerror',error=>failures.push(String(error)));
 page.on('console',message=>{
  if(message.text().startsWith('Evaluation06 '))console.log(message.text());
 });
 const full=await evidence(page,'full',address);
 const report=parse(full,'report.json'),index=parse(full,'chapter-index.json');
 assert.equal(report.session.provenance.package.sourceCommit,source);
 assert.match(report.session.provenance.package.manifestSha256,/^[a-f0-9]{64}$/);
 assert.deepEqual(report.results.map(row=>row.id),selectEvaluationScenarios('full',null,'panel').map(row=>row.id));
 assert.deepEqual(index.chapters.map(row=>row.id),report.results.map(row=>row.id));
 await decode(full,index.startup,2);
 const decoded={},errors=[];
 for(const [i,row] of report.results.entries()){
  try{
   assert.ok(row.startMs<=row.endMs&&(!i||row.startMs>=report.results[i-1].endMs));
   assert.ok(row.gameFrames>=2,row.id+' '+row.error);
   const minimum=Math.max(2,Math.min(20,Math.ceil(row.gameFrames/10)));
   if(row.id==='audio')assert.ok(row.traces.audioMix?.length,'Audio mix phases missing');
   if(row.id.startsWith('onboarding'))verifyInstructionTrace(row);
   decoded[row.id]=await decode(full,row.video,minimum,row.traces.audioMix);
  }catch(error){errors.push(row.id+' '+error.message);}
 }
 const rescue=report.results.find(row=>row.id==='rescue');
 assert.equal(rescue.camera,'Normal player camera');
 assert.ok(rescue.traces.aircraft?.length>50);
 assert.equal(rescue.traces.aircraft[0].phase,'approach');
 assert.equal(rescue.traces.aircraft[0].inFrustum,false);
 assert.equal(rescue.data?.outcome,'outside-player-view');
 assert.equal(new Set(rescue.traces.aircraft.map(frame=>frame.aircraftId)).size,1);
 assert.ok(rescue.traces['escort-trajectories']?.some(frame=>Math.abs(frame.measuredSpeed-38)<.05));
 assert.ok(rescue.data?.escortInterceptions?.some(contact=>contact.escort&&contact.hp<=0));
 const retired=rescue.traces.aircraft.at(-1);
 assert.equal(retired.retirementReason,'outside-player-view');
 assert.equal(retired.departure.visible,false);
 assert.equal(retired.inFrustum,false);
 assert.equal(retired.viewMatrix.length,16);
 assert.equal(retired.projectionMatrix.length,16);
 assert.equal(report.passed,true,JSON.stringify(report.results.filter(row=>!row.passed).map(row=>[row.id,row.error])));
 assert.deepEqual(errors,[]);
 assert.deepEqual(failures,[]);
 await page.close();
 return decoded;
}

async function verifyChapter(id){
 const selected=selectEvaluationScenarios('individual',id,'panel');
 const page=await browser.newPage({viewport,serviceWorkers:'block'});
 page.on('console',message=>{
  if(message.text().startsWith('Evaluation06 '))console.log(message.text());
 });
 const url=new URL(address);
 const flags={qa:1,motion:1,benchmark:1};
 if(id!=='audio')Object.assign(flags,{eval06:'individual',feature:id});
 for(const [key,value] of Object.entries(flags))url.searchParams.set(key,value);
 try{
  const archive=await evidence(page,id,url.href,id==='audio'?async()=>{
   await page.waitForFunction(()=>window.__DD_COMBINED_READY===true,null,{timeout:150000});
   await page.evaluate(()=>{
    window.__DD_AUDIO.setMusicMuted(true);
    window.__DD_AUDIO.setSfxMuted(true);
    window.__DD_PERF_UI.open();
   });
   await page.getByRole('combobox',{name:'Benchmark scenario'}).selectOption('audio');
   await page.getByRole('button',{name:'Run selected scenario'}).click({noWaitAfter:true});
  }:null);
  const report=parse(archive,'report.json'),row=report.results[0];
  assert.equal(report.session.provenance.package.sourceCommit,source);
  assert.deepEqual(report.results.map(item=>item.id),selected.map(item=>item.id));
  assert.equal(report.passed,true,JSON.stringify({id,error:row.error,performance:row.performance}));
  if(id.startsWith('onboarding'))verifyInstructionTrace(row);
  if(id==='audio'){
   assert.deepEqual(row.audioMix,{muted:false,musicMuted:false,sfxMuted:false});
   assert.ok(row.traces.audioMix?.length,'Audio mix phases missing');
   assert.deepEqual(await page.evaluate(()=>[
    window.__DD_AUDIO.isMuted(),window.__DD_AUDIO.isMusicMuted(),window.__DD_AUDIO.isSfxMuted()
   ]),[false,true,true]);
  }
  const clip=await decode(archive,row.video,id.startsWith('onboarding')?20:2,row.traces.audioMix);
  return clip;
 }finally{await page.close();}
}

try{
 const results={source};
 const checks=focused.length?focused.map(id=>[id,id==='partial'?verifyFailureExport:()=>verifyChapter(id)]):
  [['preserved',verifyFailureExport],['decoded',verifyFullExport]];
 for(const [name,verify] of checks){
  try{results[name]=await verify();}
  catch(error){results[name+'Error']=String(error);console.error(error);}
  await writeFile(join(out,'video-acceptance.json'),JSON.stringify(results,null,2)+'\n');
 }
 assert.ok(checks.every(([name])=>results[name]),'One or more extracted-package video checks failed');
}finally{await browser.close();}
