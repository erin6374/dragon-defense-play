import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview12-effects-repair-output';await mkdir(out,{recursive:true});
let browser;const report={commit:process.env.GITHUB_SHA,scope:'Actual Chromium WebGL renderer and production repair hook; assisted effects and direct impact; CPU wall-clock submission not physical GPU timing',checks:[],errors:[]};
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1,serviceWorkers:'block'});page.on('pageerror',e=>report.errors.push(String(e)));
 await page.goto(new URL('?qa=1&motion=1',process.argv[2]||'http://127.0.0.1:8765/').href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
 const isolated=await page.evaluate(async()=>{
  const T=window.__DD_THREE,{createCinematicEffects}=await import('/src/rendering/cinematic-effects.js');
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,16/9,.1,500),renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(640,360,false);
  scene.background=new T.Color(0x8795a0);const tex=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);tex.needsUpdate=true;
  const fx=createCinematicEffects(T,scene,cam,{images:{smoke:tex,dust:tex,flame:tex}}),a=new T.Vector3(-7,2,0),b=new T.Vector3(7,2,0);
  const frames=[];
  const capture=(name,distance)=>{cam.position.set(0,8,distance);cam.lookAt(0,3,0);fx.flush(cam);const ms=[];for(let i=0;i<10;i++){const start=performance.now();renderer.render(scene,cam);ms.push(performance.now()-start);}return {name,distance,stats:fx.stats(),school:fx.ownedEffects('school'),other:fx.ownedEffects('building:2'),drawCalls:renderer.info.render.calls,meanSubmitMs:ms.reduce((a,b)=>a+b,0)/ms.length,png:renderer.domElement.toDataURL('image/png').split(',')[1]};};
  fx.demolitionDustWave(a,b,1,{owner:'school'});fx.burst(a,1,'school');fx.dustBurst(b,1,{count:4,owner:'building:2'});fx.burst(b,1,'building:2');fx.steamBurst(b,1);fx.begin(.15);fx.fire(a,3,1,0,'structure',0,'school');fx.fire(b,3,1,0,'structure',0,'building:2');
  frames.push(capture('normal-near',32));const before=fx.ownedEffects('building:2');const cleared=fx.clearBuildingEffects('school');frames.push(capture('owner-repaired-near',32));frames.push(capture('owner-repaired-far',90));
  fx.reset();fx.demolitionDustWave(new T.Vector3(-50,2,0),new T.Vector3(50,2,0),1,{owner:'school'});fx.begin(.15);frames.push(capture('long-far',130));fx.clearBuildingEffects();frames.push(capture('long-repaired-far',130));fx.reset();frames.push(capture('reset',32));renderer.dispose();return {frames,before,cleared};
 });
 for(const f of isolated.frames){await writeFile(out+'/'+f.name+'.png',Buffer.from(f.png,'base64'));delete f.png;}
 const [normal,owner,far,long,repaired,reset]=isolated.frames;assert.equal(normal.school.dust,60);assert.ok(normal.school.smoke>0&&normal.other.dust===4&&normal.stats.smokePuffs>0);assert.deepEqual(owner.school,{smoke:0,dust:0});assert.deepEqual(owner.other,isolated.before);assert.deepEqual(far.other,isolated.before);assert.ok(owner.stats.smokePuffs>0&&owner.stats.submittedBillboards<normal.stats.submittedBillboards);assert.equal(long.school.dust,132);assert.ok(long.stats.activeDustPuffs<=140);assert.equal(repaired.stats.activeDustPuffs,0);assert.equal(reset.stats.submittedBillboards,0);
 report.checks.push({name:'Actual renderer owner removal, near/far, normal/long demolition, reset',result:isolated});
 const actual=await page.evaluate(()=>{const q=window.__DD_QA;q.start(1);q.toggleFreeFlight(true);q.clearMeteors();q.repairAllBuildings();const b=q.getCity().buildings.find(b=>b.viewerParcel&&!b.school&&b.w>4&&b.d>4&&Math.abs(b.x)>25);if(!b)throw Error('No target parcel');const before=q.getOwnedCinematicEffects();const hit=q.impactProfileAt(b.x,b.h*.6,b.z,1.35,'iron');if(!hit.ok)throw Error(hit.error);const active=q.getOwnedCinematicEffects();const owner=q.getOwnedCinematicEffects('building:'+b.id);q.repairAllBuildings();q.renderFrame(null,0);const after=q.getOwnedCinematicEffects();return {id:b.id,before,active,owner,after,stats:q.getCinematicStats(),health:q.getSchoolHp()};});assert.equal(actual.before.dust,0);assert.ok(actual.owner.dust>0);assert.deepEqual(actual.after,{smoke:0,dust:0});assert.equal(actual.health,100);report.checks.push({name:'Existing block repair clears actual parcel-owned dust',result:actual});
 await page.screenshot({path:out+'/actual-repair.png'});assert.equal(report.errors.length,0);
}catch(e){report.errors.push(String(e));console.error(e);}
finally{report.passed=report.errors.length===0&&report.checks.length===2;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('E02_SUMMARY '+JSON.stringify(report));if(browser)await browser.close().catch(()=>{});process.exitCode=report.passed?0:1;}
