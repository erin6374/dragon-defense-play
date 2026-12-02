// Actual game crater paths, assisted production meteor spawns; no human play or native GPU claim.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview12-crater-output';await mkdir(out,{recursive:true});
const source=process.env.QA_SOURCE_SHA||process.env.GITHUB_SHA;assert.match(source??'',/^[a-f0-9]{40}$/);
const report={source,scope:'production crater creation and rendered masks, SwiftShader, assisted meteor spawns; existing flat meteor ground contact',errors:[],passed:false};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{let s=20261201;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
 await page.goto('http://127.0.0.1:8765/?qa=1&motion=1&park13=1'+(process.env.C01_COMBINED==='1'?'&c01=1&visualWorld=1':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&window.__DD_QA.park13ExpansionStats()?.buildings===165,undefined,{timeout:180000});
 await page.addStyleTag({content:'#dd-sandbox-toolbar,#dd-inspector-card,#bottom,#hud,#dd-insp-card,#performance-lab-panel{visibility:hidden!important}'});
 const initial=await page.evaluate(async()=>{
  const q=window.__DD_QA,{isBroadRoad}=await import('/src/simulation/road-corridors.js');
  q.start(1);q.toggleFreeFlight(true);q.toggleDragon(false);q.setMusicMuted(true);q.setSfxMuted(true);q.repairAllBuildings();
  const points=[];
  for(const sign of [-1,1]){
   for(let u=45;u<180;u+=5){const x=sign*u,z=16.25;
    if(isBroadRoad(x,z)&&q.park13ProbeContact({x,y:30,z},{x,y:0,z})?.kind==='ground'){points.push({x,z});break;}
   }
  }
  window.__P06_STATE=()=>q.getCraters().map(c=>({x:c.x,z:c.z,radius:c.radius,aspect:c.aspect,depth:c.depth,maskRadius:c.maskRadius,train:!!c.subwayGroup?.getObjectByName('septa-b4-subway-car'),waterOnly:c.waterOnly,life:c.life}));
  return {points,health:q.neighborhoodHealth(),school:q.getSchoolDamage(),mask:q.getCraterUniforms()};
 });
 assert.equal(initial.points.length,2);assert.ok(initial.mask.every(v=>!v.active));report.initial=initial;
 async function capture(point,name){
  const result=await page.evaluate(({x,z})=>{
   const q=window.__DD_QA,T=window.__DD_THREE,r=window.__DD_RENDERER,cam=new T.PerspectiveCamera(50,960/540,.1,650);
   cam.position.set(x+8,20,z+25);cam.lookAt(x,-1,z);q.renderFrame(cam,0);
   const counts={calls:r.info.render.calls,triangles:r.info.render.triangles,geometries:r.info.memory.geometries};
   return {png:r.domElement.toDataURL('image/png').split(',')[1],counts};
  },point);
  assert.ok(result.png.length>1000);await writeFile(out+'/'+name+'.png',Buffer.from(result.png,'base64'));return result.counts;
 }
 report.ordinary=[];
 for(const [i,p] of initial.points.entries()){
  const intact=await capture(p,'ordinary-'+i+'-intact');
  const h=await page.evaluate(({p,size})=>{
   const q=window.__DD_QA,T=window.__DD_THREE;
   q.clearMeteors();const start=q.spawnTestMeteorAt(p.x,.7,p.z,size,'iron');if(!start.ok)throw Error(start.error);
   const n=q.getCraters().length;let steps=0;while(q.getCraters().length===n&&steps++<16)q.advanceSimulation(15);
   const c=q.getCraters().find(c=>Math.hypot(c.x-p.x,c.z-p.z)<1);
   if(!c?.bowlMesh)throw Error('No production ordinary crater');
   c.bowlMesh.updateMatrixWorld(true);
   const ray=new T.Raycaster(new T.Vector3(c.x,15,c.z),new T.Vector3(0,-1,0));
   const hit=ray.intersectObject(c.bowlMesh)[0];
   const pos=c.bowlMesh.geometry.attributes.position,mask=q.getCraterUniforms().find(m=>m.active&&m.x===c.x&&m.z===c.z);
   // Outer ring covers mask even at the midpoint of each chord.
   let minOuter=Infinity;
   for(let i=0;i<28;i++){const j=(i+1)%28;const x=(pos.getX(i)+pos.getX(j))/2,z=(pos.getZ(i)+pos.getZ(j))/2;minOuter=Math.min(minOuter,Math.hypot(x,z/c.aspect));}
   const puddle=c.geyserGroup?.userData.puddle;let puddleY=null,puddleRadius=null;
   if(puddle){c.geyserGroup.updateMatrixWorld(true);puddleY=puddle.getWorldPosition(new T.Vector3()).y;puddleRadius=puddle.geometry.parameters.radius;}
   return {state:window.__P06_STATE().find(v=>v.x===c.x&&v.z===c.z),floorY:hit?.point.y??null,minOuter,mask,steps,health:q.neighborhoodHealth(),school:q.getSchoolDamage(),groundContact:q.park13ProbeContact({x:p.x,y:10,z:p.z},{x:p.x,y:-8,z:p.z}),triangles:c.bowlMesh.geometry.index.count/3,trains:q.getSubwayCarsCount(),puddleY,puddleRadius};
  },{p,size:i===0?1.35:3.6});
  assert.equal(h.trains,0);assert.ok(h.state.depth>2);assert.ok(h.floorY<-1);assert.ok(h.minOuter>Math.sqrt(h.mask.rSq));assert.ok(Math.abs(h.mask.aspect-h.state.aspect)<1e-6);assert.equal(h.groundContact.kind,'ground');assert.ok(Math.abs(h.groundContact.point.y-.7)<1e-6);assert.equal(h.health,initial.health);assert.equal(h.school,initial.school);
  assert.ok(h.puddleY!==null&&Math.abs(h.puddleY+h.state.depth-.04)<1e-6,'Surface puddle must sit in recessed bottom');
  assert.ok(h.puddleRadius<=h.state.radius*.18*h.state.aspect+1e-6);
  report.ordinary.push({intact,...h,render:await capture(p,'ordinary-'+i+'-impact')});
 }
 assert.notEqual(report.ordinary[0].state.aspect,report.ordinary[1].state.aspect);assert.notEqual(report.ordinary[0].state.depth,report.ordinary[1].state.depth);
 report.overlap=await page.evaluate(p=>{const q=window.__DD_QA,c=q.getCraters()[0],before=q.getCraters().length;
  const reused=q.addCraterAt(c.x+.3,c.z+.2,c.radius*.8,{size:3.6,isSubway:true});
  return {before,after:q.getCraters().length,same:reused===c,trains:q.getSubwayCarsCount()};
 },initial.points[0]);
 assert.equal(report.overlap.before,report.overlap.after);assert.ok(report.overlap.same);assert.equal(report.overlap.trains,0);
 // Delayed capture separates persistent crater geometry from transient impact rings.
 await page.evaluate(()=>{const q=window.__DD_QA;q.clearMeteors();for(let i=0;i<4;i++)q.advanceSimulation(120);});
 report.settled=[];for(const [i,p] of initial.points.entries())report.settled.push(await capture(p,'ordinary-'+i+'-settled'));
 report.reveal=await page.evaluate(()=>{
  const q=window.__DD_QA;
  q.runPresetSubway();const first=q.getCraters().find(c=>c.isSubway);q.runPresetSubway();
  const duplicate=q.addCraterAt(60,16.25,5.5,{designatedReveal:true,isSubway:true,size:6.8});
  return {states:window.__P06_STATE(),count:q.getSubwayCarsCount(),same:q.getCraters().find(c=>c.isSubway)===first,otherTrain:!!duplicate.subwayGroup?.getObjectByName('septa-b4-subway-car'),mask:q.getCraterUniforms()};
 });
 assert.equal(report.reveal.count,1);assert.ok(report.reveal.same);assert.equal(report.reveal.otherTrain,false);assert.equal(report.reveal.states.filter(c=>c.train).length,1);assert.equal(report.reveal.mask.filter(m=>m.active===1).length,1);
 report.reveal.render=await capture({x:0,z:18},'designated-reveal');
 report.cap=await page.evaluate(()=>{const q=window.__DD_QA;for(let i=0;i<10;i++)q.addCraterAt(100+i*22,16.25,2.7);return {states:window.__P06_STATE(),mask:q.getCraterUniforms(),trains:q.getSubwayCarsCount()};});
 assert.ok(report.cap.states.length<=8);assert.equal(report.cap.trains,1);assert.equal(report.cap.mask.filter(m=>m.active>0).length,report.cap.states.filter(c=>!c.waterOnly).length);
 report.waterOnly=await page.evaluate(()=>{const q=window.__DD_QA,c=q.addCraterAt(-140,16.25,3,{waterOnly:true}),p=c.geyserGroup.userData.puddle;return {waterOnly:c.waterOnly,puddleLocalY:p.position.y,mask:q.getCraterUniforms().some(m=>m.active&&m.x===c.x&&m.z===c.z)};});
 assert.deepEqual(report.waterOnly,{waterOnly:true,puddleLocalY:.04,mask:false});
 report.repair=await page.evaluate(()=>{const q=window.__DD_QA;q.repairAllBuildings();return {craters:q.getCraters().length,trains:q.getSubwayCarsCount(),mask:q.getCraterUniforms(),school:q.getSchoolDamage(),health:q.neighborhoodHealth()};});
 assert.equal(report.repair.craters,0);assert.equal(report.repair.trains,0);assert.ok(report.repair.mask.every(m=>m.active===0&&m.rSq===0&&m.aspect===1));assert.equal(report.repair.school,0);
 report.repair.render=await capture({x:0,z:18},'repaired');
 report.reset=await page.evaluate(()=>{const q=window.__DD_QA;q.addCraterAt(-45,16.25,3);q.runPresetSubway();q.start(1);return {craters:q.getCraters().length,trains:q.getSubwayCarsCount(),mask:q.getCraterUniforms()};});
 assert.equal(report.reset.craters,0);assert.equal(report.reset.trains,0);assert.ok(report.reset.mask.every(m=>m.active===0));
 assert.deepEqual(report.errors,[]);report.passed=true;console.log('P06_CRATER_RESULT '+JSON.stringify(report));
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
