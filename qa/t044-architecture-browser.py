"""Run the native WebGL T04.4 acceptance and paired baseline capture in Edge."""

import argparse
import base64
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import statistics
import subprocess
from threading import Thread

from playwright.sync_api import sync_playwright


VIEWS = {
    "pma": ([137, 19, -79], [131, 1, -103]),
    "mcdonalds": ([215, 20, -24], [207, .2, -24]),
    "archwell": ([116, 39, -37], [90, 1, -37]),
    "archwell-service": ([143, 8, -62], [140.86, 1, -72.42]),
    "tech": ([-4, 3, 8], [-10.02, .45, 3.16]),
    "york": ([-244, 4, 8], [-249.72, .55, 3.14]),
}
FRAME_ROUTE = "/?qa=1&motion=1&park13=1&benchmark=1"
SEED = 20261203


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def server_for(path):
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=path))
    Thread(target=server.serve_forever, daemon=True).start()
    return server


def open_game(browser, server, errors, route=FRAME_ROUTE, block=None, disable_decompression=False,
              replacement=None):
    page = browser.new_page(viewport={"width": 960, "height": 540}, device_scale_factor=1, service_workers="block")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(
        f"let t044Seed={SEED}; Math.random=()=>((t044Seed=(Math.imul(t044Seed,1664525)+1013904223)>>>0)/4294967296);"
    )
    if block:
        page.route(block, lambda route: route.abort())
    if replacement:
        pattern, body=replacement
        page.route(pattern, lambda route: route.fulfill(json=body))
    if disable_decompression:
        page.add_init_script("Object.defineProperty(window,'DecompressionStream',{value:undefined});")
    page.goto(f"http://127.0.0.1:{server.server_port}{route}", wait_until="domcontentloaded")
    if disable_decompression:
        # The separately compressed school mesh uses its own game fallback on
        # this route. Wait for the game bridge instead of that optional mesh.
        page.wait_for_function("() => Boolean(window.__DD_QA)", timeout=120000)
    else:
        page.wait_for_function("() => window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady", timeout=120000)
    page.evaluate("() => __DD_QA.t044Ready?.()")
    return page


CAPTURE = """({views, phase, seed, shots, frames}) => {
  const q=__DD_QA,T=__DD_THREE,r=__DD_RENDERER,gl=r.getContext();
  __DD_BENCHMARK.reseed(seed);
  q.start(phase===5?14:1);
  q.closeCinematic();
  q.cinematicStage('quiet');
  q.clearMeteors();
  q.setLevelAtmosphere(phase);
  q.qaSettleAtmosphere();
  const camera=new T.PerspectiveCamera(48,960/540,.1,1600);
  function draw(view) {
    if (view) {
      camera.position.fromArray(view[0]);
      camera.lookAt(...view[1]);
    }
    const start=performance.now();
    q.renderFrame(view?camera:null,0);
    const cpu=performance.now()-start;
    gl.finish();
    return {cpu, synced:performance.now()-start, draws:r.info.render.calls,
      triangles:r.info.render.triangles, textures:r.info.memory.textures, geometries:r.info.memory.geometries};
  }
  const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  const output={renderer,views:{}};
  const cases={...views,player:null};
  for (const [name,view] of Object.entries(cases)) {
    const first=draw(view);
    const jpeg=shots?r.domElement.toDataURL('image/jpeg',.94).split(',')[1]:null;
    const lod=q.t044Stats?.().sectors.filter(s=>s.lod>=0).map(s=>[s.key,s.lod]);
    output.views[name]={first,lod,jpeg};
  }
  for(const [name,view] of Object.entries(cases)) {
    for(let i=0;i<3;i++)draw(view);
    output.views[name].warm=Array.from({length:frames},()=>draw(view));
  }
  Object.assign(output,{settings:__DD_BENCHMARK.state(),width:gl.drawingBufferWidth,height:gl.drawingBufferHeight});
  return output;
}"""


AUDIT = """async () => {
  const q=__DD_QA,T=__DD_THREE,scene=__DD_SCENE;
  const root=scene.getObjectByName('T04.4 five-site architecture');
  const manifest=await fetch('/assets/models/t044/placements.json').then(r=>r.json());
  const {isBroadRoad,CROSS_STREETS}=await import('/src/simulation/road-corridors.js');
  const {curbAt}=await import('/broad-street/broad-street-grid-data.mjs');
  const {roads}=await import('/broad-street/district.js');
  const {GROUND_ZONES}=await import('/broad-street/block-ground-review37.mjs');
  const stats=q.t044Stats();
  const baseMeshes=[],ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  let layers=0;
  scene.traverseVisible(o=>{
    if(o.name===root.name)layers++;
    if(o.isMesh&&!root.getObjectById(o.id))baseMeshes.push(o);
  });
  scene.updateMatrixWorld(true);
  const world=root.getWorldPosition(new T.Vector3());
  function segmentClearance(x,z,[name,[[ax,az],[bx,bz]]]){
    const dx=bx-ax,dz=bz-az;
    const t=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    return Math.hypot(x-ax-t*dx,z-az-t*dz)-(name==='WATTS'?3:4.5);
  }
  const samples=stats.records.map(record=>{
    const r=manifest.records.find(r=>r.id===record.id);
    const matches=JSON.stringify(r.position)===JSON.stringify(record.position)&&r.yawDegrees===record.yawDegrees
      &&r.asset===record.asset&&r.owner===record.owner;
    const [x,y,z]=new T.Vector3(...record.localPosition).add(world).toArray();
    const yaw=T.MathUtils.degToRad(record.yawDegrees),c=Math.cos(yaw),s=Math.sin(yaw);
    const {min,max}=stats.assets[r.asset][0];
    const corners=[...new Set([min[0],max[0]])].flatMap(u=>[min[2],max[2]].map(v=>[x+c*u+s*v,z-s*u+c*v]));
    const roadFree=corners.every(([x,z])=>!isBroadRoad(x,z)&&CROSS_STREETS.every(st=>Math.abs(x-st.x)>st.roadHalfWidth));
    const rearRoadGap=Math.min(...roads.map(road=>
      Math.min(...corners.map(([x,z])=>segmentClearance(x-world.x,z-world.z,road)))));
    const vx=x-world.x,vz=z-world.z;
    const driveFree=!GROUND_ZONES.some(([name,kind,x0,z0,x1,z1])=>
      (kind==='road'||name.endsWith('driveway'))&&corners.some(([x,z])=>x-world.x>=x0&&x-world.x<=x1&&z-world.z>=z0&&z-world.z<=z1));
    const clearWalk=r.surface==='sidewalk-edge'?Math.min(...corners.map(([x,z])=>curbAt(x-world.x)[0]-.22+world.z-z)):null;
    const crowdGap=r.surface==='sidewalk-edge'?4-Math.max(...corners.map(([,z])=>z)):null;
    const lot=GROUND_ZONES.find(([name])=>name===r.surface);
    const lotSupport=lot?corners.every(([x,z])=>x-world.x>=lot[2]-.16&&x-world.x<=lot[4]+.16&&z-world.z>=lot[3]-.16&&z-world.z<=lot[5]+.16):null;
    const supportMeshes=[...baseMeshes];
    const pmaApron=root.getObjectByName(manifest.pavement.id);
    if(r.surface===manifest.pavement.id)supportMeshes.push(pmaApron);
    const point=new T.Vector3(x,y+4,z);
    const shot=(sx,sz,meshes)=>{ray.set(point.set(sx,y+4,sz),down);return ray.intersectObjects(meshes,false);};
    const support=shot(x,z,supportMeshes)[0];
    const duplicateHits=[[x,z],...corners.map(([sx,sz])=>[(sx+x)/2,(sz+z)/2])]
      .flatMap(([sx,sz])=>shot(sx,sz,baseMeshes))
      .filter(h=>h.point.y>y+.06&&h.point.y<y+max[1]+.15)
      .map(h=>h.object.name||h.object.parent.name||h.object.type);
    return {id:r.id,owner:r.owner,position:[x,y,z],yaw:r.yawDegrees,matches,roadFree,driveFree,rearRoadGap,
      clearWalk,crowdGap,lotSupport,supportY:support?.point.y,supportDelta:support?y+min[1]-support.point.y:null,
      duplicateHits:[...new Set(duplicateHits)],contact:q.park13ProbeContact({x,y:30,z},{x,y:-1,z})};
  });
  const camera=new T.PerspectiveCamera(48,960/540,.1,1600);
  const targets=[10,65,130,350].map(distance=>{
    camera.position.set(-10.02,distance,3.16);
    camera.up.set(0,0,-1);
    camera.lookAt(-10.02,0,3.16);
    q.renderFrame(camera,0);
    return q.t044Stats().sectors.find(s=>s.key.startsWith('tech:')).lod;
  });
  const boundsError=Math.max(...Object.entries(manifest.models).flatMap(([asset,levels])=>
    levels.flatMap(({sourceBounds},tier)=>['min','max'].flatMap(key=>
      sourceBounds[key].map((v,i)=>Math.abs(stats.assets[asset][tier][key][i]-v))))));
  let pma=null;
  for(let x=79;x<171&&!pma;x++)for(let z=-130;z<-90&&!pma;z++) {
    const hit=q.park13TargetAt(x,z);
    if(hit?.id==='park13-1002344')pma=hit;
  }
  const ownerBefore=q.park13OwnerState('park13-1002344');
  const impact=pma?q.park13TraceImpact({x:pma.x,y:pma.y+20,z:pma.z},
    {x:pma.x,y:0,z:pma.z},4).result:null;
  const repaired=q.park13RepairOwner('park13-1002344');
  const commercialImpact=q.damageNorthBroad('1005655',.55).result;
  q.repairAllBuildings();
  const afterRepair=q.park13OwnerState('park13-1002344');
  const repairedCommercial=q.northBroadModels().result.models.find(b=>b.id==='1005655');
  q.triggerWaterMain(0,16.25,4.2);
  q.runPresetSubway();
  q.advanceSimulation(12);
  q.renderFrame(null,0);
  const water=q.waterVisualAudit();
  return {stats,world:world.toArray(),samples,targets,boundsError,ownerBefore,impact,repaired,afterRepair,
    commercialImpact,repairedCommercial,water,
    existingParcels:q.northBroadModels().result.loadedCount,park13Owners:q.park13ExpansionStats().buildings,
    train:q.getSubwayCarsCount(),layers,
    uniqueIds:new Set(stats.records.map(r=>r.id)).size};
}"""


def capture(page, out, label, phase, shots, frames):
    result = page.evaluate(CAPTURE, {"views": VIEWS, "phase": phase, "seed": SEED, "shots": shots, "frames": frames})
    for name, row in result["views"].items():
        jpeg = row.pop("jpeg")
        if jpeg:
            (out / f"{label}-{name}.jpg").write_bytes(base64.b64decode(jpeg))
    assert not page.evaluate("() => __DD_RENDERER.getContext().isContextLost()")
    return result


def check_release(page):
    result = page.evaluate("""()=>{
      const q=__DD_QA,r=__DD_RENDERER;
      const before={...r.info.memory};
      const objects=q.t044WarmupObjects().length;
      q.t044Dispose();
      q.t044Dispose();
      return {before,after:{...r.info.memory},objects,retained:q.t044WarmupObjects().length,
        state:q.t044Stats().state,root:!!__DD_SCENE.getObjectByName('T04.4 five-site architecture')};
    }""")
    assert result["objects"] > 0 and result["retained"] == 0 and result["state"] == "disposed", result
    assert not result["root"] and result["before"]["geometries"] > result["after"]["geometries"], result
    return result


def check_audit(audit, base):
    assert audit["stats"]["state"] == "ready", audit["stats"]["error"]
    assert audit["world"] == [255.88, 0, 22.06]
    assert audit["layers"] == 1
    assert audit["uniqueIds"] == len(audit["samples"]) == 25
    assert len(audit["stats"]["assets"]) == 14
    assert sum(map(len, audit["stats"]["assets"].values())) == 42
    assert audit["targets"] == [0, 1, 2, -1], audit["targets"]
    assert audit["boundsError"] < .001, audit["boundsError"]
    assert audit["existingParcels"] == 122 and audit["park13Owners"] == 165
    for r, contact in zip(audit["samples"], base, strict=True):
        assert r["matches"] and r["roadFree"] and r["driveFree"] and r["lotSupport"] is not False, r
        assert r["rearRoadGap"] > 0, r
        assert r["supportDelta"] is not None and abs(r["supportDelta"]) < .02, r
        assert not r["duplicateHits"] and r["contact"] == contact, r
        if r["clearWalk"] is not None:
            assert r["clearWalk"] > 1.8 and r["crowdGap"] > .4, r
    impact = audit["impact"]
    assert impact["id"] == "park13-1002344" and impact["after"] > impact["before"], impact
    assert audit["repaired"] and audit["afterRepair"]["damage"] == audit["ownerBefore"]["damage"]
    assert audit["commercialImpact"]["id"] == "1005655" and audit["commercialImpact"]["damage"] > 0
    assert audit["repairedCommercial"]["damage"] == 0
    water = audit["water"]
    assert water["enabled"] is False and water["activeWaterParticles"] == water["renderedWaterBillboards"] == 0
    assert audit["train"] == 1 and len(water["waterfalls"]) == 2 and not any(w["visible"] for w in water["waterfalls"])


def shared_warmup(page, perf01, geometry=True):
    module = perf01 / "src/rendering/perf01/render-warmup.js"
    url = "/qa/t044-perf01-probe.js"
    page.route("**" + url, lambda route: route.fulfill(path=module, content_type="text/javascript"))
    result = page.evaluate("""async url=>{
      const {startRenderWarmup}=await import(url);
      const T=__DD_THREE,r=__DD_RENDERER,c=__DD_CAMERA,s=__DD_SCENE;
      const objects=__DD_QA.t044WarmupObjects();
      const snapshot=()=>({shadow:r.shadowMap.enabled,viewport:r.getViewport(new T.Vector4()).toArray(),
        scissor:r.getScissor(new T.Vector4()).toArray(),scissorTest:r.getScissorTest(),
        camera:c.position.toArray(),target:r.getRenderTarget()?.uuid??null,
        lod:__DD_QA.t044Stats().sectors.map(sector=>sector.lod)});
      const before=snapshot();
      const warmup=startRenderWarmup(T,r,s,c,{objects});
      await warmup.ready;
      return {objects:objects.length,before,after:snapshot(),telemetry:warmup.snapshot()};
    }""", url)
    assert (result["objects"] > 0) == geometry and result["before"] == result["after"], result
    assert result["telemetry"]["state"] == "ready", result
    result["commit"] = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=perf01, text=True).strip()
    return result


def perf01_matrix(browser, server, out, errors, perf01):
    results = []
    for geometry, warm in ((False, False), (True, True), (True, False), (False, True)):
        page = open_game(browser, server, errors, FRAME_ROUTE + ("&t044=0" if not geometry else ""))
        assert page.evaluate("() => __DD_QA.t044Stats().state") == ("ready" if geometry else "disabled")
        warmup = shared_warmup(page, perf01, geometry) if warm else None
        result = capture(page, out, "interaction", 1, False, 10)
        results.append({"geometry": geometry, "sharedPrewarm": warm, "warmup": warmup, "results": result})
        page.close()
    return results


def live_sample(browser, server, errors, variant):
    page = open_game(browser, server, errors, "/?qa=1&park13=1&benchmark=1")
    page.locator("#start").click()
    page.wait_for_function("() => __DD_QA.snap().active")
    page.evaluate("""seed=>{
      __DD_BENCHMARK.reseed(seed);
      __DD_QA.closeCinematic();
      __DD_QA.cinematicStage('quiet');
      __DD_QA.toggleFreeFlight(true);
      __DD_BENCHMARK.setCap(0);
    }""", SEED)
    for x in [0, -250, 125, 207]:
        page.evaluate("x=>__DD_QA.move(x,30)", x)
        page.wait_for_timeout(800)
    page.evaluate("variant=>__DD_BENCHMARK.start('live route '+variant)", variant)
    for x in [0, -250, 125, 207]:
        page.evaluate("x=>__DD_QA.move(x,30)", x)
        page.wait_for_timeout(1400)
    result = page.evaluate("() => __DD_BENCHMARK.stop()")
    page.close()
    assert result["frames"] >= 60 and result["scene"]["active"], result["frames"]
    result.pop("scene")
    return result


def warm_summary(runs):
    summary = {}
    for variant in ("baseline", "candidate"):
        results = [run["results"] for run in runs if run["variant"] == variant]
        summary[variant] = {}
        for name in results[0]["views"]:
            rows = [run["views"][name] for run in results]
            warm = [sample for row in rows for sample in row["warm"]]
            sync = sorted(sample["synced"] for sample in warm)
            summary[variant][name] = {
                "draws": int(statistics.median(sample["draws"] for sample in warm)),
                "triangles": int(statistics.median(sample["triangles"] for sample in warm)),
                "cpuP50": round(statistics.median(sample["cpu"] for sample in warm), 2),
                "syncedP50": round(statistics.median(sync), 2),
                "syncedP95": round(sync[int(.95 * (len(sync) - 1))], 2),
                "firstMedian": round(statistics.median(row["first"]["synced"] for row in rows), 2),
                "firstMax": round(max(row["first"]["synced"] for row in rows), 2),
            }
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--pairs", type=int, default=5)
    parser.add_argument("--frames", type=int, default=15)
    parser.add_argument("--perf01", type=Path)
    parser.add_argument("--perf01-matrix", action="store_true")
    args = parser.parse_args()
    if args.perf01_matrix and not args.perf01:
        parser.error("--perf01-matrix requires --perf01")
    checkout = Path(__file__).resolve().parents[1]
    args.output.mkdir(parents=True, exist_ok=True)
    repos = {"baseline": args.baseline.resolve(), "candidate": checkout}
    servers = {name: server_for(path) for name, path in repos.items()}
    report = {
        "tested": datetime.now().astimezone().isoformat(timespec="seconds"),
        "commits": {name: subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=path, text=True).strip()
                    for name, path in repos.items()},
        "pairs": args.pairs, "warmFramesPerViewPerRun": args.frames, "errors": [], "runs": [],
    }
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="msedge", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
            report["browser"] = browser.version
            if args.perf01_matrix:
                report["perf01Matrix"] = perf01_matrix(browser, servers["candidate"], args.output, report["errors"],
                                                       args.perf01.resolve())
                assert not report["errors"], report["errors"]
                return
            for pair in range(args.pairs):
                for name in (tuple(servers) if pair % 2 == 0 else tuple(reversed(servers))):
                    print(f"Native pair {pair + 1}/{args.pairs}: {name}", flush=True)
                    page = open_game(browser, servers[name], report["errors"])
                    if name == "candidate":
                        assert page.evaluate("() => __DD_QA.t044Stats().state") == "ready"
                    result = capture(page, args.output, name + "-day", 1, pair == 0, args.frames)
                    report["runs"].append({"pair": pair + 1, "variant": name, "results": result})
                    if pair == 0:
                        report[name + "Night"] = capture(page, args.output, name + "-night", 5, True, args.frames)
                        if name == "candidate":
                            report["audit"] = page.evaluate(AUDIT)
                            report["release"] = check_release(page)
                        else:
                            raw = json.loads((checkout / "assets/models/t044/placements.json").read_text())
                            report["baselineContacts"] = page.evaluate("""records => records.map(({position:[u,,v]})=>{
                              const x=u+255.88,z=v+22.06;
                              return __DD_QA.park13ProbeContact({x,y:30,z},{x,y:-1,z});
                            })""", raw["records"])
                    page.close()
            failed = open_game(browser, servers["candidate"], report["errors"], block="**/t044/models/packed.glb*")
            report["fallback"] = failed.evaluate("""()=>{
              const q=__DD_QA,s=q.t044Stats();
              return {state:s.state,error:s.error,attached:!!__DD_SCENE.getObjectByName('T04.4 five-site architecture'),
                baselineSurface:!!__DD_SCENE.getObjectByName('Review37 school block and parking')};
            }""")
            assert report["fallback"]["state"] == "fallback" and not report["fallback"]["attached"]
            assert report["fallback"]["baselineSurface"]
            failed.close()
            failed_texture = open_game(browser, servers["candidate"], report["errors"], block="**/t044/textures/*.png")
            report["textureFallback"] = failed_texture.evaluate("""()=>{
              const q=__DD_QA;
              return {state:q.t044Stats().state,objects:q.t044WarmupObjects().length,
                attached:!!__DD_SCENE.getObjectByName('T04.4 five-site architecture')};
            }""")
            assert report["textureFallback"] == {"state": "fallback", "objects": 0, "attached": False}
            failed_texture.close()
            compatibility = open_game(browser, servers["candidate"], report["errors"], disable_decompression=True)
            report["uncompressed"] = compatibility.evaluate("""()=>({
              state:__DD_QA.t044Stats().state, loaded:__DD_QA.t044Stats().records.length,
              requests:performance.getEntriesByType('resource').filter(e=>e.name.includes('/models/packed.glb'))
                .map(e=>new URL(e.name).pathname)
            })""")
            assert report["uncompressed"] == {"state": "ready", "loaded": 25,
                                                "requests": ["/assets/models/t044/models/packed.glb"]}
            compatibility.close()
            ordinary = open_game(browser, servers["candidate"], report["errors"], "/?qa=1")
            ordinary.locator("#start").click()
            ordinary.wait_for_function("() => __DD_QA.snap().active")
            if ordinary.locator("#cinematic-skip").is_visible():
                ordinary.locator("#cinematic-skip").click()
            ordinary.wait_for_function("() => window.__DD_LAST_RENDER_UTC > 0")
            report["ordinary"] = ordinary.evaluate("""()=>({
              active:__DD_QA.snap().active, loaded:__DD_QA.t044Stats().records.length,
              water:__DD_QA.waterVisualAudit().enabled, expanded:!!__DD_QA.park13ExpansionStats()
            })""")
            assert report["ordinary"] == {"active": True, "loaded": 25, "water": False, "expanded": False}
            ordinary.close()
            opt_in = open_game(browser, servers["candidate"], report["errors"], "/?qa=1&perf01=1")
            opt_in.locator("#start").click()
            opt_in.wait_for_function("() => __DD_QA.snap().active")
            opt_in.evaluate("() => __DD_QA.t044Perf01Ready()")
            opt_in.wait_for_function("() => window.__DD_LAST_RENDER_UTC > 0")
            report["ordinaryPrewarmed"] = opt_in.evaluate("""()=>({
              active:__DD_QA.snap().active, loaded:__DD_QA.t044Stats().records.length,
              warmup:__DD_QA.t044Perf01Stats()
            })""")
            assert report["ordinaryPrewarmed"]["active"] and report["ordinaryPrewarmed"]["loaded"] == 25
            assert report["ordinaryPrewarmed"]["warmup"]["state"] == "ready"
            opt_in.close()
            if args.perf01:
                shared = open_game(browser, servers["candidate"], report["errors"])
                report["perf01Shared"] = shared_warmup(shared, args.perf01.resolve())
                shared.close()
            if args.pairs > 1:
                report["live"] = {name: live_sample(browser, server, report["errors"], name)
                                  for name, server in servers.items()}
            browser.close()
        check_audit(report["audit"], report["baselineContacts"])
        assert not report["errors"], report["errors"]
        report["summary"] = warm_summary(report["runs"])
        print(json.dumps(report["summary"], indent=2))
    finally:
        (args.output / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        for server in servers.values():
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
