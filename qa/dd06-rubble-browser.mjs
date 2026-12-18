import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const base='de9f1626ecd02a16e2c44c6d28a6b4a15639f79a';
const prior='6b242278b71e42f20b1c216830a0ef51a02ca6cf';
const published='6e237301fadc6263e1220c9b689fc2d257c40917';
const refinement=process.env.DD06_GEM09==='1';
const native=process.env.DD06_NATIVE_GPU==='1';
const stressOnly=process.env.DD06_STRESS_ONLY==='1';
const pair=refinement?['published','refined']:['v2','v3'];
const dimensions=refinement?{width:1290,height:860}:{width:810,height:540};
const publishedFiles=new Map();
if(refinement)for(const path of ['rendering/rubble-realism.js','rendering/structural-city.js','rendering/viewer-city-models.js',
 'rendering/parcel-damage-mask.js','simulation/rubble-material-ledger.js']){
 const url='/src/'+path;
 publishedFiles.set(url,execFileSync('git',['show',published+':'+url.slice(1)],{encoding:'utf8'}));
}
const [, , snapshot, output='qa/dd06-rubble-evidence', ...only]=process.argv;
assert.ok(snapshot,'Supply the v3 patched AG snapshot path');
const root=resolve(snapshot),out=resolve(output);
const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const old=execFileSync('git',['show',base+':src/rendering/persistent-rubble.js'],{encoding:'utf8'});
assert.ok(old.includes('return { pieces, structuralVol };'));
const baseline="import {fitFrontageRubble} from '../simulation/frontage-rubble.js';\n"+
 old.replace('return { pieces, structuralVol };','return { pieces:fitFrontageRubble(building,pieces,structuralVol), structuralVol };');
const priorCity=execFileSync('git',['show',prior+':src/rendering/structural-city.js'],{encoding:'utf8'}).trimEnd()+
 '\nexport function createStructuralCityForComparison(...args){const city=createStructuralCity(...args);city.rubbleReport=()=>null;return city;}\n';
const fixture=readFileSync('qa/dd06-rubble-scene.mjs','utf8');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,
 args:[...(native?['--use-angle=d3d11','--disable-software-rasterizer']:
  ['--enable-unsafe-swiftshader','--use-angle=swiftshader']),'--disable-background-timer-throttling']});
const report={source,prior:refinement?published:prior,base,pair,dimensions,browser:browser.version(),
 mode:'Scripted generic component replays at fixed 60 Hz on the pinned Antigravity archive. '+(native?'Native ANGLE D3D11.':'Chromium SwiftShader.'),
 captures:[],cases:{},stress:{},settlement:{}};
mkdirSync(out,{recursive:true});
const errors=[];
const images=new Set();
try{
 const page=await browser.newPage({viewport:dimensions});
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),isPublished=url.pathname.startsWith('/published/');
  const path=isPublished?url.pathname.slice('/published'.length):url.pathname;
  if(url.hostname!=='dd06.test')return route.abort();
  if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;overflow:hidden}</style><script type=importmap>{"imports":{"three":"/vendor/three/build/three.module.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>'});
  if(path.startsWith('/render/')){
   const file=path.slice('/render/'.length);
   if(!images.has(file))return route.abort();
   return route.fulfill({body:readFileSync(resolve(out,file)),contentType:'image/jpeg'});
  }
  const file=resolve(root,'.'+path);
  if(!file.startsWith(root+sep))return route.abort();
  let body;
  if(isPublished&&publishedFiles.has(path))body=publishedFiles.get(path);
  else if(path==='/qa/dd06-rubble-scene.mjs')body=fixture;
  else if(path==='/qa/dd06-baseline-scene.mjs')body=fixture.replace(
   "import {createStructuralCity} from '../src/rendering/structural-city.js';",
   "import {createStructuralCityForComparison as createStructuralCity} from '../src/rendering/dd06-v2-city.js';");
  else if(path==='/src/rendering/dd06-v2-city.js')body=priorCity;
  else if(path==='/src/rendering/persistent-rubble.js')body=baseline;
  else body=readFileSync(file);
  await route.fulfill({body,contentType:'text/javascript'});
 });
 const moduleFor=version=>version==='v2'?'/qa/dd06-baseline-scene.mjs':
  version==='published'?'/published/qa/dd06-rubble-scene.mjs':'/qa/dd06-rubble-scene.mjs';
 async function open(profile,version){
  await page.goto('http://dd06.test/');
  return page.evaluate(async ({profile,version,path,dimensions})=>{
   window.replay=(await import(path)).setup(profile,version,dimensions);
   const gl=window.replay.renderer.getContext(), extension=gl.getExtension('WEBGL_debug_renderer_info');
   return extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  },{profile,version,path:moduleFor(version),dimensions});
 }
 async function capture(image){
  await page.screenshot({path:resolve(out,image),type:'jpeg',quality:87});
  const jpeg=readFileSync(resolve(out,image));
  assert.equal(jpeg.readUInt16BE(0),0xffd8);
  assert.equal(jpeg.readUInt16BE(jpeg.length-2),0xffd9);
  report.captures.push(image);
  images.add(image);
 }
 const profiles=['rowhouse','masonry','timber','concrete','steel','institutional'];
 const stages=['intact','75','50','25','19','settled','repaired'];
 for(const profile of profiles.filter(p=>!stressOnly&&(!only.length||only.includes(p)))){
  const selected=report.cases[profile]={};
  for(const version of pair){
   report.graphicsRenderer=await open(profile,version);
   if(native)assert.match(report.graphicsRenderer,/RTX 3060/i);
   const frames=selected[version]=[];
   for(const stage of stages){
    const result=await page.evaluate(stage=>window.replay.step(stage),stage);
    result.views={};
    const cameras=stage==='settled'?['ground','elevated','detail']:['ground','elevated'];
    if(refinement){
     if(['75','50'].includes(stage))cameras.push('opposite');
     if(['50','25'].includes(stage))cameras.push('breach');
     if(stage==='25')cameras.push('night-breach');
     if(stage==='settled')cameras.push('night-detail');
    }
    for(const camera of cameras){
     await page.evaluate(camera=>window.replay.view(camera),camera);
     result.views[camera]=await page.evaluate(camera=>{
      const draws=Array.from({length:3},()=>window.replay.view(camera));
      return {...draws[1],drawSamplesMs:draws.map(r=>r.drawAndSyncMs)};
     },camera);
     if(refinement||version==='v3'||['50','19','settled'].includes(stage))await capture(profile+'-'+version+'-'+stage+'-'+camera+'.jpg');
    }
    frames.push(result);
    console.log(profile,version,stage,'active='+result.active,'calls='+result.views.ground.calls,'settled='+(result.ledger?.settled.toFixed(2)??result.prior?.pieces));
   }
   assert.deepEqual(frames.map(r=>r.standing),[true,true,true,true,false,false,true]);
   assert.deepEqual(frames.map(r=>+r.integrity.toFixed(2)),[1,.75,.50,.25,0,0,1]);
   assert.ok(frames.every(r=>r.peak<=220));
   assert.equal(frames[5].active,0);
   assert.equal(frames[6].views.ground.triangles,frames[0].views.ground.triangles);
   if(version!=='v2'){
    assert.ok(frames.slice(1,4).every(r=>r.ledger.settled>0));
    assert.ok(frames.every(r=>Math.abs(r.ledger.residual)<1e-7 && Math.abs(r.ledger.cellSolid-r.ledger.settled)<1e-7));
    assert.equal(frames[6].ledger.settled,0);
    assert.ok(frames[5].ledger.render.pieces.fine>0);
    assert.equal(frames[5].pending,0);
    if(version==='refined')assert.ok(frames[5].ledger.remnant>0);
   }
   if(refinement&&['rowhouse','concrete'].includes(profile)){
    await open(profile,version);
    const series=(report.settlement[profile]??={})[version]=[];
    await page.evaluate(()=>{for(const stage of ['75','50','25'])window.replay.step(stage);});
    for(let i=0;i<=10;i++){
     const term=await page.evaluate(i=>{
      const state=window.replay.step(i===0?'19':'advance',i===0?0:30);
      window.replay.view('ground');
      return state;
     },i);
     series.push({seconds:i*.5,...term});
     await capture(profile+'-'+version+'-settlement-'+i+'.jpg');
    }
   }
  }
  assert.deepEqual(errors,[]);
  writeFileSync(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');
 }
 if(native&&!only.length){
  report.renderedStress={};
  for(const version of pair){
   await page.goto('http://dd06.test/');
   const result=await page.evaluate(async ({version,path})=>(await import(path)).stress(version,true),
    {version,path:moduleFor(version)});
   assert.match(result.graphicsRenderer,/RTX 3060/i);
   assert.equal(result.activeAfter,0);
   report.renderedStress[version]=result;
  }
 }
 if(!only.length)for(let repeat=0;repeat<(refinement?3:1);repeat++)for(const version of pair){
  await page.goto('http://dd06.test/');
  const r=await page.evaluate(async ({version,path})=>(await import(path)).stress(version),{version,path:moduleFor(version)});
  if(refinement)(report.stress[version]??=[]).push(r);
  else report.stress[version]=r;
  assert.equal(r.peak,220);
  assert.equal(r.activeAfter,0);
  assert.ok(r.cameraAway.triangles<r.near.triangles);
  assert.equal(r.before.calls,r.repaired.calls);
  assert.equal(r.before.triangles,r.repaired.triangles);
  if(version!=='v2'){
   assert.equal(r.settledOwners,12);
   assert.ok(r.bypassed>0 && r.lodNear>0 && r.lodFar===0 && r.simpleHullFar===12);
   assert.equal(r.repairedRubbleMeshes,0);
  }
  if(version==='refined')assert.equal(r.rebuild.pending,0);
  console.log('Stress',version,r);
 }
 await page.goto('http://dd06.test/');
 report.decoded=await page.evaluate(async ({files,width,height})=>{
  let decoded=0;
  for(const file of files){
   const img=new Image();
   img.src='/render/'+file;
   await img.decode();
   if(img.naturalWidth!==width||img.naturalHeight!==height)throw Error('Unexpected capture dimensions '+file);
   decoded++;
  }
  return decoded;
 },{files:report.captures,...dimensions});
 assert.equal(report.decoded,report.captures.length);
 assert.deepEqual(errors,[]);
 writeFileSync(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');
}finally{await browser.close();}
