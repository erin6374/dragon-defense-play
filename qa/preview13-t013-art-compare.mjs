// Exact matched 3-type art comparison. No direct damage state injection.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='t013-art-comparison';await mkdir(out,{recursive:true});
const report={candidate:'e7fd53eb3ea05629e6a223280e4bd24259810898',baseline:'a037bce894f0da7d10b8d4309b6e6f100fd80830',scope:'same-runner matched source owners, real swept facade and fixed-step meteors, synchronized software WebGL, not native GPU FPS',cases:[],errors:[],passed:false};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [mode,port] of [['T01.2',8766],['T01.3',8765]]){
  const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
  page.on('pageerror',e=>report.errors.push(String(e)));
  await page.addInitScript(()=>{let s=20261201;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
  await page.goto('http://127.0.0.1:'+port+'/?qa=1&motion=1&t01=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&window.__DD_QA.park13ExpansionStats()?.buildings===165,undefined,{timeout:180000});
  const cases=await page.evaluate(async()=>{
   const q=window.__DD_QA,T=window.__DD_THREE,r=window.__DD_RENDERER,gl=r.getContext(),{T01_BAYS}=await import('/src/rendering/t01-destruction-kit.js'),{VIEWER_TO_GAME_X:dx,VIEWER_TO_GAME_Z:dz}=await import('/src/simulation/viewer-parcels.js');
   const rows=(await Promise.all(['park13-GIS-precise-20261127.json','park13-southern-20261127.json'].map(async n=>(await (await fetch('/broad-street/park13-integration/'+n)).json()).records))).flat();
   q.start(1);q.toggleFreeFlight(true);q.toggleDragon(false);q.setMusicMuted(true);q.setSfxMuted(true);
   const results=[];
   for(const id of ['park13-1000688','park13-1000916','park13-1002344']){
    q.clearMeteors();q.repairAllBuildings();q.qaSettleAtmosphere();
    const row=rows.find(x=>x.id===id),[a,b,c,d]=T01_BAYS[id].bay,x=(a+b)/2+dx,z=(c+d)/2+dz,span=Math.max(b-a,d-c,10),polys=row.polys.map(p=>p.map(ring=>ring.map(([x,z])=>[x+dx,z+dz]))),edges=[];
    for(const [ring] of polys)for(let i=1;i<ring.length;i++){const [a,b]=ring[i-1],[c,d]=ring[i],len=Math.hypot(c-a,d-b);if(len>=1)edges.push({x:(a+c)/2,z:(b+d)/2,dx:c-a,dz:d-b,len});}
    edges.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
    const y=Math.min(row.height*.6,7);let side;
    for(const e of edges){for(const sign of [-1,1]){const nx=sign*e.dz/e.len,nz=sign*-e.dx/e.len,start={x:e.x+nx*1.5,y:y+.2,z:e.z+nz*1.5},end={x:e.x-nx*.9,y:y-.2,z:e.z-nz*.9},hit=q.park13ProbeContact(start,end);if(hit?.id===id&&hit.point.y<row.height-.5){side={start,end,hit,nx,nz};break;}}if(side)break;}
    if(!side)throw Error('No matching facade '+id);
    const cam=new T.PerspectiveCamera(48,960/540,.1,900);
    cam.position.set(side.hit.point.x+side.nx*(span+8)+side.nz*span*.45,Math.max(5,row.height*.95),side.hit.point.z+side.nz*(span+8)-side.nx*span*.45);cam.lookAt(x,row.height*.3,z);
    const measure=()=>{for(let i=0;i<3;i++){q.renderFrame(cam,0);gl.finish();}const times=[];for(let i=0;i<9;i++){const t=performance.now();q.renderFrame(cam,0);gl.finish();times.push(performance.now()-t);}const sort=times.slice().sort((a,b)=>a-b),s=q.park13OwnerState(id);return {damage:s.damage,height:s.height,rubble:s.rubble.count,rooms:q.park13InteriorState(id).instances,samples:times,medianMs:sort[4],calls:r.info.render.calls,triangles:r.info.render.triangles,png:r.domElement.toDataURL('image/png').split(',')[1]};};
    const stages=[measure()];const hit=q.park13TraceImpact(side.start,side.end,1.35);if(hit?.result?.id!==id)throw Error('Facade hit failed '+id);stages.push(measure());
    const pts=polys.flat(2),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),points=[];
    for(let i=1;i<18;i++)for(let j=1;j<18;j++){const x=minX+(maxX-minX)*i/18,z=minZ+(maxZ-minZ)*j/18;if(q.park13TargetAt(x,z)?.id===id)points.push({x,z});}points.sort((p,v)=>Math.hypot(p.x-x,p.z-z)-Math.hypot(v.x-x,v.z-z));
    for(let n=0;n<3;n++){let best;for(const p of points){const h=q.park13ProbeContact({x:p.x,y:80,z:p.z},{x:p.x,y:.7,z:p.z});if(h?.id===id&&(!best||h.point.y>best.y))best={...p,y:h.point.y};}if(!best)throw Error('No surviving contact '+id);q.clearMeteors();const before=q.park13OwnerState(id).damage;if(!q.spawnTestMeteorAt(best.x,.7,best.z,3.6,'iron').ok)throw Error('spawn');for(let i=0;i<12&&q.park13OwnerState(id).damage===before;i++)q.advanceSimulation(15);}
    stages.push(measure());results.push({id,side:{start:side.start,end:side.end,hit:side.hit.point},stages});
   }
   return results;
  });
  for(const c of cases){assert.ok(Math.abs(c.stages[1].damage-.05)<.002);assert.ok(Math.abs(c.stages[2].damage-.50)<.002);for(const s of c.stages){await writeFile(out+'/'+mode+'-'+c.id+'-'+Math.round(s.damage*100)+'.png',Buffer.from(s.png,'base64'));delete s.png;}report.cases.push({mode,...c});}
  await page.close();
 }
 assert.deepEqual(report.errors,[]);assert.equal(report.cases.length,6);for(let i=0;i<3;i++)assert.deepEqual(report.cases[i].side,report.cases[i+3].side);report.passed=true;console.log('T013_ART_COMPARE '+JSON.stringify(report.cases.map(c=>({mode:c.mode,id:c.id,stages:c.stages.map(s=>({damage:s.damage,height:s.height,rubble:s.rubble,rooms:s.rooms,medianMs:s.medianMs,calls:s.calls,triangles:s.triangles}))}))));
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
