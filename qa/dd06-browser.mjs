import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const root=resolve(process.argv[2]),out='qa/dd06-evidence';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:720,height:480}});
 page.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname!=='dd06.test')return route.abort();
  if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><script type=importmap>{"imports":{"three":"/vendor/three/build/three.module.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>'});
  const path=resolve(root,'.'+u.pathname);
  if(!path.startsWith(root+sep))return route.abort();
  try{
   let body=readFileSync(path);
   if(u.pathname.endsWith('/expanded-architecture.js'))body=body.toString()+'\nexport {buildProtectedRoutes,classifyGeography};';
   if(u.pathname.endsWith('/persistent-rubble.js')){
    const source=body.toString();
    if(!source.includes('return { pieces, structuralVol };'))throw Error('AG adapter drift');
    body="import {fitFrontageRubble} from '../simulation/frontage-rubble.js';\n"+source.replace('return { pieces, structuralVol };','return { pieces:fitFrontageRubble(building,pieces,structuralVol), structuralVol };');
   }
   await route.fulfill({body,contentType:path.endsWith('.png')?'image/png':path.endsWith('.json')?'application/json':'text/javascript'});
  }catch(e){console.error(e.message);await route.abort()}
 });
 if(process.argv[3]==='motion'){
  const frames=[];
  for(const id of ['1007131','li-1050692']){
   await page.goto('http://dd06.test/');
   await page.evaluate(async id=>{window.step=await (await import('/qa/dd06-scene.mjs')).setup(id)},id);
   const stages=new Map([[0,'intact'],[10,'glazing'],[22,'breach'],[36,'interior'],[54,'roof'],[72,'fall'],[114,'repair']]);
   for(let frame=0;frame<126;frame++){
    const data=await page.evaluate(stage=>{
     window.step(stage,5);
     return document.querySelector('canvas').toDataURL('image/jpeg',.92).split(',')[1];
    },stages.get(frame)??'advance');
    frames.push(Buffer.from(data,'base64'));
   }
  }
  assert.deepEqual(errors,[]);
  execFileSync(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','12','-c:v','mjpeg','-i','pipe:0','-c:v','libvpx','-b:v','1700k','-pix_fmt','yuv420p','-deadline','realtime',out+'/progression.webm'],{input:Buffer.concat(frames)});
  console.log('Encoded',frames.length,'frames');
 }else if(process.argv[3]==='audit'){
  await page.goto('http://dd06.test/');
  const result=await page.evaluate(async()=> (await import('/qa/dd06-scene.mjs')).audit());
  assert.equal(result.owners.length,85);
  assert.deepEqual(result.owners.filter(o=>!o.glazingProbe).map(o=>o.id).sort(),
   ['1007129','1007135','1009021','1050174','1079073','1079074']);
  assert.ok(result.owners.every(o=>(o.profile==='open-canopy'?o.slabs===0:o.slabs&&o.exposed)&&o.detached&&o.sample>0));
  assert.deepEqual(errors,[]);
  writeFileSync(out+'/owners.json',JSON.stringify(result,null,2));
  console.log(result.culling);
 }else{
 const report={source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),base:'de9f1626ecd02a16e2c44c6d28a6b4a15639f79a',mode:'Isolated Chromium SwiftShader; AG rubble projection injected in QA response only; scripted physical budgets; school gauge and collapse directed by fixture',browser:browser.version(),cases:{}};
 for(const id of (process.argv.slice(3).length?process.argv.slice(3):['1007131','1073318','1050168','li-1050692','li-1000272','1009021','3000691','park13-1012856','t01-1012856','1003073'])){
  await page.goto('http://dd06.test/');
  await page.evaluate(async id=>{
   const {setup}=await import('/qa/dd06-scene.mjs');
   window.step=await setup(id);
  },id);
  const frames=report.cases[id]=[];
  for(const stage of ['intact','glazing','breach','interior','roof','fall','rubble','repair']){
   const result=await page.evaluate(stage=>window.step(stage),stage);
   console.log(id,stage,result.damage,result.calls,result.exposed);
   frames.push(result);
   await page.screenshot({path:out+'/'+id+'-'+stage+'.jpg',quality:92});
  }
  if(id==='1003073'){
   assert.equal(frames[1].schoolCollapsing,false);
   assert.equal(frames[4].schoolCollapsing,false);
  }
  assert.equal(frames[4].damage,.8);
  assert.equal(frames[5].damage,1);
  assert.equal(frames[7].damage,0);
  assert.equal(frames[7].rubble.owners,0);
  assert.equal(frames[6].active,0);
  assert.equal(frames[7].active,0);
  assert.ok(frames[6].rubble.pieces>0);
  assert.equal(frames[7].triangles,frames[0].triangles);
  assert.deepEqual(errors,[]);
  const filename=process.argv[3]?'selected-report.json':'report.json';
  writeFileSync(out+'/'+filename,JSON.stringify(report,null,2));
 }
 }
}finally{await browser.close()}
