"""Compare the DD-10 opt-in layer with the protected five-site base in native Edge."""
import argparse
import base64
from copy import deepcopy
from datetime import datetime
import json
from pathlib import Path
import runpy
import statistics
import subprocess

from playwright.sync_api import sync_playwright


helpers=runpy.run_path(str(Path(__file__).with_name("t044-architecture-browser.py")))
BASE=helpers["FRAME_ROUTE"]
VIEWS={
    "player": None,
    "north": ([-215,29,44],[-420,9,-29]),
    "south": ([188,43,68],[380,14,-86]),
    "pma": ([137,19,-79],[131,1,-103]),
    "aerial": ([48,230,156],[-112,0,-226]),
    "recovered": ([-836,36,-118],[-932,3,-152]),
}

PROBE="""()=>{
  const q=__DD_QA,T=__DD_THREE,r=__DD_RENDERER,gl=r.getContext();
  const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  const contact=(x,z)=>q.park13ProbeContact({x,y:95,z},{x,y:-1,z});
  const owners={};
  const source=q.getCity().buildings;
  const wanted=['1005655','1003022','1005656','1007130'];
  for(const id of wanted){
    const building=source.find(b=>b.id===id);
    if(!building)throw Error('Protected fixture is missing: '+id);
    for(let dx=-.35;dx<=.36&&!owners[id];dx+=.1)for(let dz=-.35;dz<=.36&&!owners[id];dz+=.1){
      const hit=contact(building.x+dx*building.w,building.z+dz*building.d);
      if(hit?.id===id)owners[id]=hit;
    }
    if(!owners[id])throw Error('Protected fixture has no contact: '+id);
  }
  for(let x=-12;x<=12&&!owners.school;x+=2)for(let z=-29;z<0&&!owners.school;z+=2){
    const hit=contact(x,z);
    if(hit?.kind==='school')owners.school=hit;
  }
  let pmaPoint=null;
  for(let x=79;x<171&&!pmaPoint;x++)for(let z=-130;z<-90&&!pmaPoint;z++){
    const target=q.park13TargetAt(x,z);
    if(target?.id==='park13-1002344')pmaPoint=target;
  }
  if(!owners.school||!pmaPoint)throw Error('Missing active school or PMA contact');
  owners.pma=contact(pmaPoint.x,pmaPoint.z);
  const t044=q.t044Stats();
  return {renderer,owners,pmaPoint,t044:{offset:t044.offset,records:t044.records},park13:q.park13ExpansionStats().buildings,
    foreground:q.northBroadModels().result.loadedCount,architecture:q.expandedArchitectureStats?.()??null};
}"""

CAPTURE="""({views,night,shots})=>{
  const q=__DD_QA,T=__DD_THREE,r=__DD_RENDERER,gl=r.getContext();
  __DD_BENCHMARK.reseed(20261204);
  q.start(night?14:1);q.closeCinematic();q.cinematicStage('quiet');q.clearMeteors();
  q.setLevelAtmosphere(night?5:1);q.qaSettleAtmosphere();
  const camera=new T.PerspectiveCamera(48,960/540,.1,1600);
  const draw=active=>{
    const start=performance.now();q.renderFrame(active,0);const submit=performance.now()-start;gl.finish();
    return {submit,elapsed:performance.now()-start,draws:r.info.render.calls,triangles:r.info.render.triangles};
  };
  const out={};
  for(const [name,placement] of Object.entries(views)){
    if(placement){camera.position.fromArray(placement[0]);camera.lookAt(...placement[1]);}
    const active=placement?camera:null;
    const first=draw(active);
    const jpeg=shots?r.domElement.toDataURL('image/jpeg',.94).split(',')[1]:null;
    for(let i=0;i<3;i++)draw(active);
    const warm=Array.from({length:15},()=>draw(active));
    const s=q.expandedArchitectureStats?.();
    out[name]={first,warm,jpeg,visibleSectors:s?.visibleSectors??0,detailedSectors:s?.detailedSectors??0};
  }
  if(gl.isContextLost())throw Error('Native context lost');
  return out;
}"""

REGRESS="""({pmaPoint,record,commercialPoint,schoolPoint})=>{
  const q=__DD_QA,T=__DD_THREE,r=__DD_RENDERER;
  const before=q.park13OwnerState('park13-1002344');
  const pma=q.park13TraceImpact({x:pmaPoint.x,y:pmaPoint.y+25,z:pmaPoint.z},
    {x:pmaPoint.x,y:0,z:pmaPoint.z},4).result;
  const pmaRepaired=q.park13RepairOwner('park13-1002344');
  const commercial=q.damageNorthBroad('1005655',.55).result;
  const collapsed=q.collapseNorthBroad('1005655').result;
  const trace=p=>q.park13ProbeContact({x:p.x,y:95,z:p.z},{x:p.x,y:-1,z:p.z});
  const terminalContact=trace(commercialPoint),schoolContact=trace(schoolPoint);
  q.repairAllBuildings();
  const repairedContact=trace(commercialPoint);
  const repaired=q.northBroadModels().result.models.find(b=>b.id==='1005655');
  q.triggerWaterMain(0,16.25,4.2);q.runPresetSubway();
  q.advanceSimulation(12);q.renderFrame(null,0);
  const water=q.waterVisualAudit(),train=q.getSubwayCarsCount();
  const memoryBefore={...r.info.memory};
  const root=__DD_SCENE.getObjectByName('DD-10 expanded architecture');
  const names=root.children.map(o=>o.name);
  // Check the PMA fence that belongs to the existing T04.4 layer.
  const t044=__DD_SCENE.getObjectByName('T04.4 five-site architecture');
  const fence=q.t044Stats().records.find(r=>r.id===record);
  const loc=new T.Vector3(...fence.localPosition).add(t044.position).toArray();
  const pmaAfter=q.park13OwnerState('park13-1002344');
  q.expandedArchitectureDispose();q.expandedArchitectureDispose();
  return {before,pma,pmaRepaired,pmaAfter,commercial,collapsed,terminalContact,schoolContact,
    repaired,repairedContact,water,train,names,fence:loc,
    memoryBefore,memoryAfter:{...r.info.memory},state:q.expandedArchitectureStats().state,
    rootRetained:!!__DD_SCENE.getObjectByName('DD-10 expanded architecture'),t044Retained:!!t044.parent};
}"""

PLACEMENT="""({id,p,h})=>{
  const q=__DD_QA,T=__DD_THREE;
  const root=__DD_SCENE.getObjectByName('DD-10 expanded architecture');
  const [x,z]=p[0];
  const matches=[];
  for(const mesh of root.children.filter(o=>o.name.startsWith('expanded-shell:'))){
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      if(Math.abs(positions.getX(i)-x)>.001||Math.abs(positions.getZ(i)-z)>.001)continue;
      const world=mesh.localToWorld(new T.Vector3().fromBufferAttribute(positions,i));
      matches.push(world.toArray());
    }
  }
  const groundRoot=__DD_SCENE.getObjectByName('RC174 residential context beyond Viewer grid');
  const ground=new T.Box3().setFromObject(groundRoot.children[0]);
  return {id,mounted:q.expandedArchitectureStats().renderedIds.includes(id),matches,
    worldExpected:{x:x+255.88,z:z+22.06,roof:h-.34,foundation:-.60},
    ground:{min:ground.min.toArray(),max:ground.max.toArray()}};
}"""


def captures(page, output, variant, shots=True):
    modes={}
    for night in (False,True):
        mode="night" if night else "day"
        rows=page.evaluate(CAPTURE,{"views":VIEWS,"night":night,"shots":shots})
        for name,row in rows.items():
            jpeg=row.pop("jpeg")
            if shots:
                data=base64.b64decode(jpeg)
                assert len(data)>2000, name
                (output/f"{variant}-{mode}-{name}.jpg").write_bytes(data)
        modes[mode]=rows
    return modes


def metrics(rows):
    return {phase:{k:{"draws":int(statistics.median(f["draws"] for f in row["warm"])),
                      "triangles":int(statistics.median(f["triangles"] for f in row["warm"])),
                      "p95Ms":round(statistics.quantiles([f["elapsed"] for f in row["warm"]],
                                                        n=100,method="inclusive")[94],2),
                      "firstMs":round(row["first"]["elapsed"],2)}
                   for k,row in values.items()} for phase,values in rows.items()}


def live_play(browser, server, errors, candidate):
    route="/?qa=1&benchmark=1&park13=1&perf01=1"+("&archExp=1" if candidate else "")
    page=helpers["open_game"](browser,server,errors,route)
    page.locator("#start").click()
    page.wait_for_function("() => __DD_QA.snap().active")
    page.evaluate("() => __DD_QA.t044Perf01Ready()")
    page.wait_for_function("() => window.__DD_LAST_RENDER_UTC > 0")
    page.wait_for_timeout(800)
    state="""()=>{
      const q=__DD_QA,s=q.snap(),d=q.simulationDetails(),r=__DD_RENDERER.getContext();
      return {x:s.dragon.x,active:s.active,wave:s.wave,cars:d.cars.length,pedestrians:d.pedestrians.length,
        renderer:r.getParameter(r.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
    }"""
    before=page.evaluate(state)
    page.evaluate("() => {__DD_BENCHMARK.setCap(0);__DD_BENCHMARK.start('ordinary Start and keyboard flight');}")
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(850)
    page.keyboard.up("ArrowRight")
    page.wait_for_timeout(4800)
    perf=page.evaluate("() => __DD_BENCHMARK.stop()")
    after=page.evaluate(state)
    assert after["active"] and after["x"]-before["x"]>2,(before,after)
    assert max(before["cars"],after["cars"])>0 and max(before["pedestrians"],after["pedestrians"])>0,(before,after)
    assert "RTX 3060" in after["renderer"]
    perf.pop("scene",None)
    page.close()
    return {"before":before,"after":after,"telemetry":perf}


def verify_fallback(browser, server, errors, pack, school):
    pattern="**/expanded-architecture/buildings.json"
    x,z=(school[k] for k in ("x","z"))
    x-=pack["offset"][0]
    z-=pack["offset"][2]
    alias={"id":"fixture-school-bin","bin":"1003073"}
    footprint={"id":"fixture-school-overlap","p":[[x-.5,z-.5],[x+.5,z-.5],[x+.5,z+.5],[x-.5,z+.5]],
               "cx":x,"cz":z}
    duplicate={k:pack["buildings"][1][k] for k in ("p","cx","cz")}
    failures={"schoolBin":(alias,"school:1003073"),"schoolFootprint":(footprint,"school:1003073"),
              "duplicateFootprint":({"id":"fixture-duplicate",**duplicate},"fixture-duplicate")}
    outcomes={}
    for name in ("missing",*failures):
        opts={"block":pattern}
        if name!="missing":
            changes,expected=failures[name]
            body=deepcopy(pack)
            body["buildings"][0].pop("bin",None)
            body["buildings"][0].update(changes)
            opts={"replacement":(pattern,body)}
        page=helpers["open_game"](browser,server,errors,BASE+"&archExp=1",**opts)
        outcomes[name]=page.evaluate("""async()=> {
          const q=__DD_QA;await q.expandedArchitectureReady();
          const s=q.expandedArchitectureStats();
          return {state:s.state,error:s.error,root:!!__DD_SCENE.getObjectByName('DD-10 expanded architecture'),
            fiveSites:q.t044Stats().records.length,park13:q.park13ExpansionStats().buildings};
        }""")
        page.close()
        actual=outcomes[name]
        assert actual["state"]=="fallback" and not actual["root"] and actual["fiveSites"]==25
        assert actual["park13"]==165,actual
        if name!="missing":
            assert "Expanded parcel conflict" in actual["error"] and expected in actual["error"],actual
    return outcomes


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--fresh-pairs",type=int,default=0)
    parser.add_argument("--live-only",action="store_true")
    parser.add_argument("--baseline-expanded",action="store_true")
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    checkout=Path(__file__).resolve().parents[1]
    repos={"baseline":args.baseline.resolve(),"candidate":checkout}
    asset="assets/models/expanded-architecture/buildings.json"
    pack=json.loads((checkout/asset).read_text())
    servers={key:helpers["server_for"](path) for key,path in repos.items()}
    report={"startET":datetime.now().astimezone().isoformat(timespec="seconds"),"errors":[],"freshPairs":[],
            "commits":{k:subprocess.check_output(["git","rev-parse","HEAD"],cwd=v,text=True).strip() for k,v in repos.items()}}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="msedge",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
            report["browser"]=browser.version
            if args.live_only:
                report["live"]={name:live_play(browser,server,report["errors"],name=="candidate" or args.baseline_expanded)
                                for name,server in servers.items()}
                browser.close()
                assert not report["errors"],report["errors"]
                report["pass"]=True
                return
            for name,server in servers.items():
                print("Hardware capture",name,flush=True)
                route=BASE+("&archExp=1" if name=="candidate" or args.baseline_expanded else "")
                page=helpers["open_game"](browser,server,report["errors"],route)
                page.evaluate("() => __DD_QA.expandedArchitectureReady?.()")
                checked=page.evaluate(PROBE)
                assert "RTX 3060" in checked["renderer"] and "Direct3D11" in checked["renderer"],checked["renderer"]
                rows=captures(page,args.output,name)
                report[name]={"probe":checked,"captures":rows,"summary":metrics(rows)}
                if name=="candidate":
                    s=checked["architecture"]
                    assert s["state"]=="ready",s["error"]
                    assert s["autoAssignDamageOwner"] is False and s["offset"]==[255.88,-.34,22.06]
                    assert s["sectors"]>1 and len(s["renderedIds"])>100
                    assert len(set(s["renderedIds"]))==len(s["renderedIds"])
                    assert len(s["renderedIds"])+len(s["runtimeExclusions"])==s["counts"]["eligible"]
                    ledger=json.loads((checkout/"handoff/expanded-architecture-exclusions.json").read_text())
                    protected={r["id"] for r in ledger["exclusions"]}
                    assert not protected.intersection(s["renderedIds"])
                    assert rows["day"]["aerial"]["visibleSectors"]>0
                    assert any(v["detailedSectors"]>0 for v in rows["day"].values())
                    fixture=next(row for row in pack["buildings"] if row["id"]=="li-1048421")
                    placement=page.evaluate(PLACEMENT,{k:fixture[k] for k in ("id","p","h")})
                    expected=placement["worldExpected"]
                    assert placement["mounted"] and placement["matches"],placement
                    assert all(abs(x-expected["x"])<.001 and abs(z-expected["z"])<.001
                               for x,y,z in placement["matches"])
                    assert any(abs(y-expected["roof"])<.001 for x,y,z in placement["matches"])
                    assert any(abs(y-expected["foundation"])<.001 for x,y,z in placement["matches"])
                    assert abs(placement["ground"]["max"][1]+.53)<.001
                    assert placement["ground"]["min"][2]<expected["z"]<placement["ground"]["max"][2]
                    report["placement"]=placement
                    report["regressions"]=page.evaluate(REGRESS,{"pmaPoint":checked["pmaPoint"],
                      "record":"p13-c02-pma-rear-picket-01","commercialPoint":checked["owners"]["1005655"]["point"],
                      "schoolPoint":checked["owners"]["school"]["point"]})
                page.close()
            print("Hardware fallback and PERF01",flush=True)
            server=servers["candidate"]
            report["fallbacks"]=verify_fallback(browser,server,report["errors"],pack,
                                             report["candidate"]["probe"]["owners"]["school"]["point"])
            ordinary=helpers["open_game"](browser,server,report["errors"],"/?qa=1&archExp=1&perf01=1&park13=1")
            ordinary.locator("#start").click()
            ordinary.wait_for_function("() => __DD_QA.snap().active")
            ordinary.evaluate("() => __DD_QA.t044Perf01Ready()")
            ordinary.wait_for_function("() => window.__DD_LAST_RENDER_UTC > 0")
            report["sharedPerf01"]=ordinary.evaluate("""()=>({
              ready:__DD_QA.expandedArchitectureStats().state,active:__DD_QA.snap().active,
              prewarm:__DD_QA.t044Perf01Stats(),water:__DD_QA.waterVisualAudit().enabled,
              structures:__DD_QA.expandedArchitectureStats().renderedIds.length
            })""")
            ordinary.close()
            disabled=helpers["open_game"](browser,server,report["errors"],BASE)
            report["default"]=disabled.evaluate("""()=>({
              state:__DD_QA.expandedArchitectureStats().state,
              fetched:performance.getEntriesByType('resource').some(r=>r.name.includes('/expanded-architecture/')),
              t044:__DD_QA.t044Stats().records.length
            })""")
            browser.close()
            for i in range(args.fresh_pairs):
                pair={}
                names=list(servers) if i%2==0 else list(reversed(servers))
                for name in names:
                    print(f"Fresh process {i+1}/{args.fresh_pairs} {name}",flush=True)
                    fresh=pw.chromium.launch(channel="msedge",args=["--use-angle=d3d11","--ignore-gpu-blocklist",
                                                                    "--disable-gpu-shader-disk-cache"])
                    try:
                        route=BASE+("&archExp=1" if name=="candidate" or args.baseline_expanded else "")
                        page=helpers["open_game"](fresh,servers[name],report["errors"],route)
                        page.evaluate("() => __DD_QA.expandedArchitectureReady?.()")
                        probe=page.evaluate(PROBE)
                        assert "RTX 3060" in probe["renderer"] and "Direct3D11" in probe["renderer"]
                        if name=="candidate":
                            assert probe["architecture"]["state"]=="ready",probe["architecture"]
                        rows=captures(page,args.output,name,shots=False)
                        pair[name]={"captures":rows,"summary":metrics(rows),"renderer":probe["renderer"]}
                    finally:
                        fresh.close()
                report["freshPairs"].append(pair)
        base=report["baseline"]["probe"]
        cand=report["candidate"]["probe"]
        assert base["owners"]==cand["owners"] and base["t044"]==cand["t044"]
        assert cand["foreground"]==base["foreground"]==122 and cand["park13"]==base["park13"]==165
        if args.baseline_expanded:
            old=base["architecture"]
            new=cand["architecture"]
            previous=set(old["renderedIds"])
            current=set(new["renderedIds"])
            assert old["state"]=="ready" and previous < current
            old_pack=json.loads((repos["baseline"]/asset).read_text())
            new_by_id={b["id"]:b for b in pack["buildings"]}
            for b in old_pack["buildings"]:
                if b["id"] in previous:
                    retained={k:v for k,v in new_by_id[b["id"]].items() if k!="bin"}
                    assert retained==b,b["id"]
            assert new["sectors"]<old["sectors"]
            report["retainedStructures"]=len(previous)
            report["newStructureIds"]=sorted(current-previous)
        reg=report["regressions"]
        assert reg["pma"]["id"]=="park13-1002344" and reg["pma"]["after"]>reg["before"]["damage"]
        assert reg["pmaRepaired"] and reg["pmaAfter"]["damage"]==reg["before"]["damage"]
        assert reg["commercial"]["damage"]>0 and reg["repaired"]["damage"]==0
        assert reg["collapsed"]["damage"]==1,reg["collapsed"]
        assert not reg["terminalContact"] or reg["terminalContact"]["id"]!="1005655"
        assert reg["repairedContact"]["id"]=="1005655" and reg["schoolContact"]["kind"]=="school"
        assert reg["train"]==1 and reg["water"]["enabled"] is False and reg["water"]["renderedWaterBillboards"]==0
        assert all(abs(a-b)<.00001 for a,b in zip(reg["fence"],[119.89,-.53,-100.74]))
        assert reg["state"]=="disposed" and not reg["rootRetained"] and reg["t044Retained"]
        assert reg["memoryAfter"]["geometries"]<reg["memoryBefore"]["geometries"]
        assert report["default"]=={"state":"disabled","fetched":False,"t044":25}
        prewarm=report["sharedPerf01"]
        assert prewarm["ready"]=="ready" and prewarm["active"] and prewarm["water"] is False
        assert prewarm["prewarm"]["state"]=="ready" and prewarm["structures"]>100,prewarm
        assert not report["errors"],report["errors"]
        report["pass"]=True
        print(json.dumps({k:report[k]["summary"] for k in repos},indent=2))
    finally:
        report["finishET"]=datetime.now().astimezone().isoformat(timespec="seconds")
        (args.output/"report.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
        for s in servers.values():s.shutdown();s.server_close()


if __name__=="__main__":
    main()
