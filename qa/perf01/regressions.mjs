import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

export async function runRegressions({chromium,url,head,output,backend}) {
  const report = {source:head,checks:[],errors:[]};
  let browser;
  try {
    browser = await chromium.launch({
      ...(process.env.DD_QA_CHROMIUM ? {executablePath:process.env.DD_QA_CHROMIUM} : {channel:'chrome'}),
      args:['--use-gl=angle','--use-angle='+backend,'--ignore-gpu-blocklist',
        ...(backend==='swiftshader'?['--enable-unsafe-swiftshader']:[])]
    });
    const page = await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
    page.on('pageerror',e=>report.errors.push(String(e)));
    page.on('console',m=>{
      if (/shader error|shader compilation|program not valid|GL_INVALID_OPERATION|WebGL context lost/i.test(m.text())) report.errors.push(m.text());
    });
    await page.addInitScript(()=>{
      let seed=20261202;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    });
    const target = new URL(url);
    target.search = 'c02=1&park13=1&qa=1&motion=1&benchmark=1&perf01=1';
    const expandedArchitecture=process.env.PERF01_REGRESSION_ARCH==='1';
    if (expandedArchitecture) target.searchParams.set('archExp','1');
    await page.goto(target.href);
    await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:120000});
    report.identity = await page.evaluate(async()=>{
      const q=window.__DD_QA;
      await q.combinedReadiness?.();
      await window.__DD_PERF01.ready;
      const gl=window.__DD_RENDERER.getContext(), e=gl.getExtension('WEBGL_debug_renderer_info');
      return {renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):null,perf01:window.__DD_PERF01.snapshot(),
        combinedStartup:q.combinedStartup?.(),architecture:q.expandedArchitectureStats?.()};
    });
    assert.equal(report.identity.perf01.warmup.state,'ready');
    assert.ok(report.identity.perf01.cells.some(cell=>cell.savedDraws>0));
    if (expandedArchitecture) {
      assert.equal(report.identity.architecture.state,'ready');
      assert.equal(report.identity.combinedStartup.gameStarts,1);
      assert.equal(report.identity.combinedStartup.preparations,1);
    }
    report.checks.push({name:'production bootstrap completed',result:report.identity.perf01});
    const check = async (name,input,validate) => {
      const result=await page.evaluate(input);
      validate(result);
      report.checks.push({name,result});
      console.log('PERF01 PASS '+name);
    };

    await check('cinematic debris batches preserve pixels and exclude shadow participants',async()=>{
      const T=window.__DD_THREE;
      const {createDebrisRenderBatch}=await import('/src/rendering/debris-render-batch.js');
      const {createParcelRenderCuller}=await import('/src/rendering/viewer-city-models.js');
      const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
      renderer.setSize(160,96,false);renderer.shadowMap.enabled=true;
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,160/96,.1,40);
      camera.position.set(0,3,9);camera.lookAt(0,.5,0);
      scene.add(new T.HemisphereLight(0xffe2c3,0x665544,1.5));
      const light=new T.DirectionalLight(0xffffff,2);
      light.castShadow=true;light.position.set(4,6,4);scene.add(light);
      const geometry=new T.BoxGeometry(1,1,1),material=new T.MeshStandardMaterial({color:0xa57138});
      const meshes=[-2,0,2,3.5].map(x=>{
        const mesh=new T.Mesh(geometry,material);mesh.position.set(x,.45,0);scene.add(mesh);return mesh;
      });
      meshes[2].castShadow=true;meshes[3].receiveShadow=true;
      const debris=meshes.map(mesh=>({mesh})),batch=createDebrisRenderBatch(T,scene,geometry,[material]);
      function pixels(){
        renderer.render(scene,camera);
        const gl=renderer.getContext(),out=new Uint8Array(160*96*4);
        gl.readPixels(0,0,160,96,gl.RGBA,gl.UNSIGNED_BYTE,out);
        return out;
      }
      const normal=batch.render(debris,pixels,{shadows:true});
      let visibility;
      const actual=batch.render(debris,()=>{
        visibility=meshes.map(m=>m.visible);
        return pixels();
      },{shadows:true,allowShadowNeutral:true});
      let maxDelta=0;
      for(let i=0;i<normal.length;i++)maxDelta=Math.max(maxDelta,Math.abs(normal[i]-actual[i]));
      const stats=batch.stats(),restored=meshes.every(m=>m.visible);
      const offscreen=new T.Box3(new T.Vector3(100,1,0),new T.Vector3(102,2,1));
      const culler=createParcelRenderCuller(T,meshes.slice(2).map((model,i)=>({
        model,renderCull:{model,bounds:offscreen,objects:1,shadowNeutral:i===1}
      })));
      const during=culler.render(camera,()=>meshes.slice(2).map(m=>m.visible),{shadows:true,allowShadowNeutral:true});
      const cullRestored=meshes.every(m=>m.visible);
      batch.dispose();geometry.dispose();material.dispose();renderer.dispose();renderer.forceContextLoss();
      return {maxDelta,visibility,stats,restored,during,cullRestored};
    },r=>{
      assert.ok(r.maxDelta<=1);
      assert.deepEqual(r.visibility,[false,false,true,true]);
      assert.equal(r.stats.savedDraws,1);
      assert.deepEqual(r.during,[true,false]);
      assert.ok(r.restored&&r.cullRestored);
    });

    await check('evacuation notice reuses its background and retains text presentation',()=>{
      const notice=document.getElementById('dd-evac-notice');
      const style=getComputedStyle(notice);
      return {background:style.backgroundImage,backgroundSize:style.backgroundSize,
        shadow:style.boxShadow,border:style.borderTopWidth,position:style.position,visibility:style.display};
    },r=>{
      assert.match(r.background,/evacuation-notice-gradient\.png/);
      assert.equal(r.backgroundSize,'100% 100%');
      assert.notEqual(r.shadow,'none');
      assert.equal(r.border,'2px');
      assert.equal(r.position,'fixed');
      assert.equal(r.visibility,'none');
    });

    await check('sparse structural reset restores damage and leaves clean attributes alone',()=>{
      const q=window.__DD_QA,city=q.getCity(),T=window.__DD_THREE;
      q.repairAllBuildings();
      const parcel=city.buildings.find(b=>b.id==='1050174');
      const before=city.presentationRestoreStats();
      const fingerprint=()=>parcel.parts.map(p=>[
        p.state,p.health,p.renderState,...p.position.toArray(),...p.size.toArray(),...p.rotation.toArray(),
        Boolean(p.bucket.intactSlots?.has(p)),Boolean(p.bucket.brokenSlots?.has(p))
      ]);
      const clean=JSON.stringify(fingerprint());
      const attributes=new Set(parcel.parts.flatMap(({bucket})=>[
        bucket.mesh.instanceMatrix,bucket.mesh.instanceColor,bucket.broken.instanceMatrix
      ]).filter(Boolean));
      const versions=()=>Array.from(attributes,attr=>attr.version);
      const stable=versions();
      q.repairAllBuildings();
      const repeated=city.presentationRestoreStats();
      const cleanAttributes=JSON.stringify(stable)===JSON.stringify(versions());
      const exposed=city.exposeInterior(parcel,new T.Vector3(parcel.x,parcel.floorHeight*.5,parcel.z),.8);
      city.forceDamage(parcel,1);
      q.renderFrame(null,0);
      const damaged=parcel.damage;
      const pending=city.presentationRestoreStats().pending;
      q.repairAllBuildings();
      const restored=city.presentationRestoreStats();
      return {before,repeated,cleanAttributes,exposed,damaged,pending,restored,
        damage:parcel.damage,restoredGeometry:clean===JSON.stringify(fingerprint())};
    },r=>{
      assert.equal(r.before.enabled,true);
      assert.equal(r.repeated.last.rewritten,0);
      assert.equal(r.cleanAttributes,true);
      assert.ok(r.exposed>0&&r.pending>0);
      assert.equal(r.damaged,1);
      assert.equal(r.damage,0);
      assert.equal(r.restored.pending,0);
      assert.ok(r.restored.last.rewritten>0&&r.restored.last.rewritten<r.restored.last.components);
      assert.equal(r.restoredGeometry,true);
    });

    await check('traffic geometry sharing preserves triangles and per-vehicle control',async()=>{
      const T=window.__DD_THREE;
      const {buildRoadVehicle,captureVehicleResources,releaseVehicleResources,setRoadVehicleNight}=
        await import('/src/rendering/realistic-vehicles.js');
      const {batchVehicleVisuals,batchVehicleArticulations}=await import('/src/rendering/vehicle-batch.js');
      const {createVehicleGeometryCache}=await import('/src/rendering/perf01/vehicle-geometry.js');
      const cache=createVehicleGeometryCache();
      const result=[];
      for (const config of [
        {style:'sedan',length:3.7,bodyHex:0x223366},
        {style:'wagon',length:8.8,bodyHex:0xc52c2b,ladder:true,fireTruck:true,emergency:true},
        {style:'crossover',length:8,bodyHex:0x1a4574,bus:true}
      ]) {
        function build(bake,bodyHex) {
          const root=new T.Group();
          const {beacon,brakes}=buildRoadVehicle(T,root,{...config,bodyHex});
          captureVehicleResources(T,root);
          batchVehicleArticulations(T,root,bake);
          bake(T,root,{exclude:[beacon,root.userData.headlightBeam,...brakes]});
          captureVehicleResources(T,root,cache.isBorrowed);
          const baked=[];
          root.traverse(n=>{if(n.name==='batched-vehicle-material')baked.push(n);});
          return {root,beacon,brakes,baked};
        }
        const original=build(batchVehicleVisuals,config.bodyHex);
        const first=build(cache.bake,config.bodyHex);
        const second=build(cache.bake,config.bodyHex+1);
        let identical=first.baked.length===original.baked.length;
        for (const [i,{geometry}] of first.baked.entries()) {
          const reference=original.baked[i]?.geometry;
          if (!reference||!geometry.index||geometry.index.count!==reference.attributes.position.count) {
            identical=false;
            continue;
          }
          for (const prop of ['position','normal','uv']) {
            const a=geometry.attributes[prop],b=reference.attributes[prop];
            for (let j=0;j<b.count;j++) for (let k=0;k<b.itemSize;k++) {
              if (a.array[geometry.index.array[j]*a.itemSize+k]!==b.array[j*b.itemSize+k]) identical=false;
            }
          }
        }
        let sharedDisposals=0;
        const shared=first.baked.every(({geometry},i)=>{
          geometry.addEventListener('dispose',()=>{sharedDisposals++;});
          return geometry===second.baked[i]?.geometry;
        });
        const steer=first.root.userData.frontSteer[0],otherSteer=second.root.userData.frontSteer[0];
        steer.rotation.y=.31;
        if (first.root.userData.ladder) first.root.userData.ladder.rotation.y=.43;
        setRoadVehicleNight(first.root,1);
        const controls=steer?.parent===first.root&&otherSteer?.rotation.y===0&&
          first.brakes.every(b=>b.parent===first.root)&&second.brakes.every(b=>b.parent===second.root)&&
          first.root.userData.headlightBeam!==second.root.userData.headlightBeam&&
          (!config.ladder||(first.beacon?.parent===first.root&&second.root.userData.ladder.rotation.y===0));
        releaseVehicleResources(first.root);
        releaseVehicleResources(second.root);
        releaseVehicleResources(original.root);
        result.push({style:config.style,identical,shared,sharedDisposals,controls});
      }
      return {result,cache:cache.stats()};
    },r=>{
      assert.equal(r.result.length,3);
      for (const v of r.result) {
        assert.ok(v.identical&&v.shared&&v.controls,JSON.stringify(v));
        assert.equal(v.sharedDisposals,0);
      }
      assert.ok(r.cache.hits>0&&r.cache.bytes<48*1024*1024);
    });

    await check('original parcels keep cached transforms and new children keep live transforms',()=>{
      const T=window.__DD_THREE,q=window.__DD_QA,parcels=window.__DD_NORTH_BROAD;
      const entry=parcels.entries.find(e=>e.renderCull?.model===e.model);
      const mesh=entry.model.getObjectByProperty('isMesh',true);
      const before=mesh.matrixWorld.toArray();
      const replacement=new T.Group();
      replacement.position.z=4.25;
      parcels.root.add(replacement);
      try {
        q.renderFrame(null,0);
        replacement.position.z=8.5;
        q.renderFrame(null,0);
        return {count:window.__DD_PERF01.snapshot().staticParcelTransforms,
          cached:!entry.model.matrixWorldAutoUpdate,before,after:mesh.matrixWorld.toArray(),
          replacementZ:replacement.matrixWorld.elements[14]};
      } finally {replacement.removeFromParent();}
    },r=>{
      assert.ok(r.cached&&r.count>0);
      assert.deepEqual(r.after,r.before);
      assert.equal(r.replacementZ,8.5);
    });

    await check('global warmup is shared and restores renderer state on success and failure',async()=>{
      const {startRenderWarmup,warmDraw}=await import('/src/rendering/perf01/render-warmup.js');
      const T=window.__DD_THREE,r=window.__DD_RENDERER,gl=r.getContext();
      const joined=startRenderWarmup(T,r,window.__DD_SCENE,window.__DD_CAMERA);
      const single=joined.ready===window.__DD_PERF01.ready;
      const scene=new T.Scene();
      const view=new T.PerspectiveCamera(48,1,.1,10);
      view.position.z=3;
      const target=new T.WebGLRenderTarget(16,16);
      const previous={
        target:r.getRenderTarget(),viewport:r.getViewport(new T.Vector4()),
        scissor:r.getScissor(new T.Vector4()),scissorTest:r.getScissorTest()
      };
      const snapshot=()=>({
        target:r.getRenderTarget()===target,viewport:r.getViewport(new T.Vector4()).toArray(),
        scissor:r.getScissor(new T.Vector4()).toArray(),scissorTest:r.getScissorTest(),
        shadows:r.shadowMap.enabled,autoClear:r.autoClear,visibility:r.domElement.style.visibility,
        camera:view.matrixWorld.toArray(),targetViewport:target.viewport.toArray(),
        targetScissor:target.scissor.toArray(),targetScissorTest:target.scissorTest,
        boundViewport:Array.from(gl.getParameter(gl.VIEWPORT)),
        boundScissor:Array.from(gl.getParameter(gl.SCISSOR_BOX)),boundScissorTest:gl.isEnabled(gl.SCISSOR_TEST)
      });
      r.setRenderTarget(target);
      r.setViewport(1,2,13,12);
      r.setScissor(3,4,7,6);
      r.setScissorTest(true);
      view.updateMatrixWorld();
      const initial=snapshot();
      let after,afterThrow,caught=false;
      try {
        warmDraw(T,r,scene,view,null,!initial.shadows);
        after=snapshot();
        scene.onBeforeRender=()=>{throw Error('intentional warmup fixture');};
        try {warmDraw(T,r,scene,view,null,!initial.shadows);}
        catch(e){caught=e.message==='intentional warmup fixture';}
        afterThrow=snapshot();
      } finally {
        r.setViewport(previous.viewport);r.setScissor(previous.scissor);
        r.setScissorTest(previous.scissorTest);r.setRenderTarget(previous.target);target.dispose();
      }
      return {single,caught,initial,after,afterThrow};
    },r=>{
      assert.ok(r.single&&r.caught);
      assert.deepEqual(r.after,r.initial);
      assert.deepEqual(r.afterThrow,r.initial);
    });

    await check('Park13 breach changes the struck owner and repair restores it',async()=>{
      const q=window.__DD_QA;
      q.start(1);q.closeCinematic();q.toggleFreeFlight(true);q.toggleDragon(false);q.repairAllBuildings();
      const id='park13-1012856',x=-370.23,z=-158.9;
      const inspect = xx=>({start:{x:xx,y:4.4,z:z-10},end:{x:xx,y:4,z:z+1}});
      const fixture=[x,x-.5,x+.5].map(inspect).find(f=>q.park13ProbeContact(f.start,f.end)?.id===id);
      if (!fixture) throw Error('Park13 contact unavailable');
      const {loadPark13Expansion}=await import('/src/rendering/park13-expansion.js');
      const {records}=await loadPark13Expansion();
      const neighbors=records.map(n=>[n.id,q.park13OwnerState(n.id)?.damage]);
      const before=q.park13OwnerState(id);
      const hit=q.park13TraceImpact(fixture.start,fixture.end,1.35);
      const after=q.park13OwnerState(id);
      q.renderFrame(null,0);
      const changed=neighbors.filter(([owner,damage])=>owner!==id&&q.park13OwnerState(owner)?.damage!==damage);
      q.repairAllBuildings();
      const repaired=q.park13OwnerState(id);
      return {before:before.damage,collider:hit.result?.id,damage:after.damage,proxy:after.proxy,
        changed,repaired:repaired.damage};
    },r=>{
      assert.equal(r.collider,'park13-1012856');
      assert.equal(r.before,0);assert.ok(Math.abs(r.damage-.05)<.002);assert.equal(r.proxy,'breach-triangles');
      assert.deepEqual(r.changed,[]);assert.equal(r.repaired,0);
    });

    await check('legacy damage owner, collapse rendering and repair',()=>{
      const q=window.__DD_QA,T=window.__DD_THREE;
      q.repairAllBuildings();q.clearMeteors();
      const id='1050174',b=q.getCity().buildings.find(row=>row.id===id);
      const e=window.__DD_NORTH_BROAD.findEntry(id);
      let target;
      for(let i=1;i<20&&!target;i++)for(let j=1;j<20&&!target;j++){
        const x=b.x-b.w/2+b.w*i/20,z=b.z-b.d/2+b.d*j/20;
        if(q.park13ProbeContact({x,y:80,z},{x,y:.7,z})?.id===id) target={x,z};
      }
      if(!target)throw Error('Legacy contact unavailable');
      const others=q.getCity().buildings.filter(row=>row.id!==id).map(row=>[row,row.damage]);
      const hits=[];
      for(const size of [1.35,8,3.6]){
        q.clearMeteors();
        const spawn=q.spawnTestMeteorAt(target.x,Math.max(.7,b.h*.55),target.z,size,'iron');
        if(!spawn.ok)throw Error(spawn.error);
        for(let i=0;i<60;i++)q.advanceSimulation(15);
        hits.push({damage:b.damage,visible:e.model.visible});
      }
      const cam=new T.PerspectiveCamera(48,1280/720,.1,900);
      cam.position.set(b.x+8,b.h+12,b.z+25);cam.lookAt(b.x,b.h*.35,b.z);
      const reappeared=[];
      for(let i=0;i<12;i++){q.advanceSimulation(15);q.renderFrame(cam,0);if(e.model.visible)reappeared.push(i);}
      const result={hits,reappeared,changed:others.filter(([row,damage])=>row.damage!==damage).map(([row])=>row.id),
        school:q.getSchoolDamage(),full:b.fullCollapseReconciled};
      q.repairAllBuildings();
      return {...result,repaired:{damage:b.damage,visible:e.model.visible}};
    },r=>{
      assert.deepEqual(r.hits.map(h=>[Math.round(h.damage*100),h.visible]),[[10,true],[60,true],[100,false]]);
      assert.deepEqual(r.changed,[]);assert.deepEqual(r.reappeared,[]);assert.equal(r.school,0);assert.equal(r.full,true);
      assert.deepEqual(r.repaired,{damage:0,visible:true});
    });

    await check('water main and subway suppression with one train',()=>{
      const q=window.__DD_QA;
      q.start(1);q.closeCinematic();
      q.triggerWaterMain(0,16.25,4.2);q.runPresetSubway();q.igniteAt(0,2,16.25);
      q.advanceSimulation(12);q.renderFrame(null,0);
      return {...q.waterVisualAudit(),train:q.getSubwayCarsCount()};
    },r=>{
      assert.equal(r.enabled,false);assert.equal(r.activeWaterParticles,0);assert.equal(r.waterBillboards,0);
      assert.equal(r.renderedWaterBillboards,0);assert.ok(r.waterfalls.every(w=>!w.visible));
      assert.equal(r.train,1);assert.ok(r.runoff.runoffVolume>0);assert.ok(r.blockedWaterCalls>0);
    });

    const before=await page.evaluate(()=>{
      const q=window.__DD_QA;
      q.start(1);q.closeCinematic();q.toggleFreeFlight(true);q.toggleDragon(true);q.move(0,22);
      return q.pavementEvidence();
    });
    await page.keyboard.down('KeyD');
    try {
      await page.evaluate(()=>{const q=window.__DD_QA;q.advanceSimulation(48);q.renderFrame(null,0);});
    } finally {await page.keyboard.up('KeyD');}
    const after=await page.evaluate(()=>window.__DD_QA.pavementEvidence());
    assert.ok(after.x>before.x+1);assert.equal(after.hp,before.hp);assert.equal(after.score,before.score);
    report.checks.push({name:'ordinary keyboard control responds on the production frame path',result:{before,after}});

    const defeated=await page.evaluate(()=>{
      const q=window.__DD_QA;
      q.toggleFreeFlight(false);q.start(1);q.closeCinematic();
      q.hitSchool(100);
      return {active:q.snap().active,hp:q.getSchoolHp(),button:document.getElementById('again')?.textContent};
    });
    assert.deepEqual(defeated,{active:false,hp:0,button:'PLAY AGAIN'});
    await page.locator('#again').click();
    const retried=await page.evaluate(()=>{
      const q=window.__DD_QA;
      q.renderFrame(null,0);
      return {active:q.snap().active,hp:q.getSchoolHp(),water:q.waterVisualAudit().enabled};
    });
    assert.deepEqual(retried,{active:true,hp:100,water:false});
    report.checks.push({name:'assisted school defeat and ordinary Play Again button',result:{defeated,retried}});

    await check('spatial cells preserve pixels, cull offscreen, and scale to 5000 models',async()=>{
      const {batchStaticCells}=await import('/src/rendering/perf01/static-cells.js');
      const T=window.__DD_THREE;
      const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
      renderer.setSize(480,270,false);
      const gl=renderer.getContext();
      const results=[];
      for(const count of [1000,3000,5000]){
        const scene=new T.Scene();scene.background=new T.Color(0x667788);
        const root=new T.Group();scene.add(root);
        scene.add(new T.HemisphereLight(0xffffff,0x888888,2));
        const sun=new T.DirectionalLight(0xffffff,1);sun.position.set(3,10,2);scene.add(sun);
        const materials=[0x805643,0x867651,0x717a75,0x8c8d91].map(color=>new T.MeshStandardMaterial({color,roughness:.85}));
        const geometry=new T.BoxGeometry(1,1,1), parapet=new T.BoxGeometry(1,1,.85);
        for(let i=0;i<count;i++){
          const mesh=new T.Mesh(i%5===0?parapet:geometry,materials[i%4]);
          mesh.position.set((i%100)*8,2,Math.floor(i/100)*8);
          mesh.scale.set(5,4+i%3,5);
          root.add(mesh);
        }
        const camera=new T.PerspectiveCamera(50,480/270,.1,1000);
        camera.position.set(32,20,-18);camera.lookAt(115,0,36);
        const draw=()=>{
          renderer.render(scene,camera);gl.finish();
          const samples=[];
          for(let k=0;k<14;k++){const t=performance.now();renderer.render(scene,camera);gl.finish();samples.push(performance.now()-t);}
          const pixels=new Uint8Array(480*270*4);
          gl.readPixels(0,0,480,270,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          return {pixels,samples,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
        };
        const before=draw();
        const batch=batchStaticCells(T,root,{cellSize:40});
        const after=draw();
        let mismatched=0,maxDelta=0;
        for(let i=0;i<before.pixels.length;i++){
          const d=Math.abs(before.pixels[i]-after.pixels[i]);if(d>1)mismatched++;maxDelta=Math.max(maxDelta,d);
        }
        camera.position.set(-100,20,-100);camera.lookAt(-120,20,-120);
        const offscreen=draw();
        batch.dispose();
        const restored=root.children.length===count&&root.children.every(mesh=>mesh.visible);
        for(const material of materials)material.dispose();
        geometry.dispose();parapet.dispose();
        const strip=({pixels,...obj})=>obj;
        results.push({count,stats:batch.stats,before:strip(before),after:strip(after),offscreen:strip(offscreen),mismatched,maxDelta,restored});
      }
      renderer.dispose();renderer.forceContextLoss();
      return results;
    },rows=>{
      for(const r of rows){
        assert.ok(r.after.calls<r.before.calls*.8,JSON.stringify(r));
        assert.equal(r.offscreen.calls,0);assert.ok(r.mismatched<=40,JSON.stringify(r));
        assert.equal(r.restored,true);
      }
    });

    await page.evaluate(()=>window.__DD_QA.renderFrame(null,0));
    await page.screenshot({path:resolve(output,'perf01-game.png')});
    target.searchParams.delete('perf01');
    await page.goto(target.href);
    await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:120000});
    await check('ordinary startup leaves PERF01 disabled',()=>{
      const entry=window.__DD_NORTH_BROAD.entries.find(e=>e.renderCull?.model===e.model);
      const notice=document.getElementById('dd-evac-notice');
      return {prewarm:Boolean(window.__DD_PERF01),worldUpdates:entry.model.matrixWorldAutoUpdate,
        health:window.__DD_QA.getSchoolHp(),sparseRestore:window.__DD_QA.getCity().presentationRestoreStats().enabled,
        originalNotice:getComputedStyle(notice).backgroundImage.startsWith('linear-gradient(')};
    },r=>assert.deepEqual(r,{prewarm:false,worldUpdates:true,health:100,sparseRestore:false,originalNotice:true}));
    assert.deepEqual(report.errors,[]);
    report.pass=true;
  } catch(e) {
    report.errors.push(String(e));report.pass=false;console.error(e);
  } finally {
    await browser?.close();
    await writeFile(resolve(output,'regressions.json'),JSON.stringify(report,null,2));
  }
  return report;
}
