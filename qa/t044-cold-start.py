"""Fresh Edge processes for five-site startup, render, and PERF01 interactions."""

import argparse
from datetime import datetime
import json
from pathlib import Path
import random
import runpy
import statistics
import subprocess

from playwright.sync_api import sync_playwright


helpers = runpy.run_path(str(Path(__file__).with_name("t044-architecture-browser.py")))
ROUTE = helpers["FRAME_ROUTE"]
SEED = helpers["SEED"]
FLAGS = ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--disable-gpu-shader-disk-cache"]


def cold_case(playwright, server, output, errors, *, geometry=True, prewarm=False, photos=False):
    browser = playwright.chromium.launch(channel="msedge", args=FLAGS)
    try:
        page = browser.new_page(viewport={"width": 960, "height": 540}, device_scale_factor=1, service_workers="block")
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script(f"""let t044Seed={SEED};
            Math.random=()=>((t044Seed=(Math.imul(t044Seed,1664525)+1013904223)>>>0)/4294967296);
            performance.setResourceTimingBufferSize(4096);
            window.t044LongTasks=[];
            new PerformanceObserver(list=>t044LongTasks.push(...list.getEntries().map(
              ({{startTime,duration}})=>({{startTime,duration}})))).observe({{type:'longtask',buffered:true}});
        """)
        route = ROUTE + ("" if geometry else "&t044=0") + ("&perf01=1" if prewarm else "")
        page.goto(f"http://127.0.0.1:{server.server_port}{route}", wait_until="domcontentloaded")
        page.wait_for_function("() => Boolean(window.__DD_QA)", timeout=120000)
        load = page.evaluate("""async()=>{
            const q=window.__DD_QA;
            await q.t044Ready();
            const props=q.t044Stats();
            const assets=performance.getEntriesByType('resource').filter(
              e=>e.name.includes('/assets/models/t044/')).map(e=>({
                path:new URL(e.name).pathname, start:e.startTime, end:e.responseEnd, transfer:e.transferSize,
                encoded:e.encodedBodySize
              }));
            return {observedAt:performance.now(),state:props.state,loadMs:props.loadMs??null,assets};
        }""")
        assert load["state"] == ("ready" if geometry else "disabled"), load
        page.wait_for_function("() => __DD_QA.snap().renderVisibility.actualSchoolOverlayReady", timeout=120000)
        prep = page.evaluate("""async()=>{
            const q=window.__DD_QA;
            await q.t044Perf01Ready?.();
            return {elapsed:performance.now(),warmup:q.t044Perf01Stats?.()??null,longTasks:t044LongTasks};
        }""")
        if prewarm:
            assert prep["warmup"]["state"] == "ready", prep
        else:
            assert prep["warmup"] is None, prep
        label = "packed" if load["loadMs"] is not None else "original"
        day = helpers["capture"](page, output, label + "-day", 1, photos, 12)
        night = helpers["capture"](page, output, label + "-night", 5, photos, 12)
        incremental = page.evaluate("""()=>{
          const layer=__DD_SCENE.getObjectByName('T04.4 five-site architecture');
          if(!layer)return null;
          const q=__DD_QA,r=__DD_RENDERER,gl=r.getContext();
          const draw=visible=>{
            layer.visible=visible;
            const start=performance.now();
            q.renderFrame(null,0);gl.finish();
            return {ms:performance.now()-start,draws:r.info.render.calls};
          };
          const result={on:[],off:[]};
          try {
            for(let warm=0;warm<3;warm++){draw(true);draw(false);}
            for(let pair=0;pair<12;pair++){
              if(pair%2){result.on.push(draw(true));result.off.push(draw(false));}
              else{result.off.push(draw(false));result.on.push(draw(true));}
            }
          } finally {layer.visible=true;}
          return result;
        }""")
        assert "RTX 3060" in day["renderer"] and "Direct3D11" in day["renderer"], day["renderer"]
        return {"browser": browser.version, "load": load, "prep": prep, "day": day, "night": night,
                "incrementalNightPlayer": incremental}
    finally:
        browser.close()


def summarize(rows):
    values = {}
    for row in rows:
        values.setdefault(row["variant"], []).append(row)
    result = {}
    for variant, group in values.items():
        startup = [row["load"]["observedAt"] for row in group]
        first = [max(v["first"]["synced"] for v in row["day"]["views"].values()) for row in group]
        view_reports = {}
        for phase in ("day", "night"):
            view_reports[phase] = {}
            for view in group[0][phase]["views"]:
                records = [row[phase]["views"][view] for row in group]
                frames = [f for v in records for f in v["warm"]]
                times = sorted(f["synced"] for f in frames)
                view_reports[phase][view] = {
                    "firstMedianMs": round(statistics.median(r["first"]["synced"] for r in records), 2),
                    "firstMaxMs": round(max(r["first"]["synced"] for r in records), 2),
                    "p50Ms": round(statistics.median(times), 2), "p95Ms": round(times[int(.95*(len(times)-1))], 2),
                    "draws": int(statistics.median(f["draws"] for f in frames)),
                    "triangles": int(statistics.median(f["triangles"] for f in frames)),
                }
        stable_deltas = [statistics.median(on["ms"] - off["ms"] for on, off in
                                          zip(run["on"], run["off"], strict=True))
                         for row in group if (run := row["incrementalNightPlayer"])]
        result[variant] = {
            "runs": len(group), "medianAssetsObservedAtMs": round(statistics.median(startup), 1),
            "resourceRequests": [len(r["load"]["assets"]) for r in group],
            "medianTransferBytes": statistics.median(sum(e["transfer"] for e in r["load"]["assets"]) for r in group),
            "medianDistinctEncodedBytes": statistics.median(sum({e["path"]: e["encoded"] for e in
                                                                 r["load"]["assets"]}.values()) for r in group),
            "medianIncrementalNightPlayerMs": round(statistics.median(stable_deltas), 2) if stable_deltas else None,
            "medianFirstDayMaximumMs": round(statistics.median(first), 1), "maxFirstDayMs": round(max(first), 1),
            "firstDayViewsOver100Ms": sum(v["first"]["synced"] > 100
                                        for row in group for v in row["day"]["views"].values()),
            "views": view_reports,
        }
    return result


def isolate_first_use(playwright, server, errors, prewarm):
    """Prime the legacy world, then time the first use of only the new layer."""
    browser = playwright.chromium.launch(channel="msedge", args=FLAGS)
    try:
        page = helpers["open_game"](browser, server, errors, ROUTE + ("&perf01=1" if prewarm else ""))
        page.evaluate("() => __DD_QA.t044Perf01Ready()")
        return page.evaluate("""({views,seed})=>{
          const q=__DD_QA,T=__DD_THREE,r=__DD_RENDERER,gl=r.getContext();
          const layer=__DD_SCENE.getObjectByName('T04.4 five-site architecture');
          const camera=new T.PerspectiveCamera(48,960/540,.1,1600);
          const cases={...views,player:null};
          __DD_BENCHMARK.reseed(seed);q.start(1);q.closeCinematic();q.cinematicStage('quiet');
          q.clearMeteors();q.qaSettleAtmosphere();
          const render=view=>{
            if(view){camera.position.fromArray(view[0]);camera.lookAt(...view[1]);}
            const start=performance.now();
            q.renderFrame(view?camera:null,0);gl.finish();
            return {ms:performance.now()-start,draws:r.info.render.calls};
          };
          const first={};
          try {
            layer.visible=false;
            for(const view of Object.values(cases)) for(let i=0;i<3;i++)render(view);
            for(const [name,view] of Object.entries(cases)){
              layer.visible=false;
              const baseline=render(view);
              layer.visible=true;
              first[name]={baseline,architecture:render(view)};
            }
          } finally {layer.visible=true;}
          if(gl.isContextLost())throw Error('Context lost during isolated first-use capture');
          return {first,warmup:q.t044Perf01Stats(),renderer:gl.getParameter(
            gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
        }""", {"views": helpers["VIEWS"], "seed": SEED})
    finally:
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--pairs", type=int, default=5)
    parser.add_argument("--matrix", type=int, default=2, help="Repetitions of the packed geometry × PERF01 matrix")
    parser.add_argument("--isolate", type=int, default=0, help="Fresh runs per PERF01 state after preparing legacy views")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    repos = {"baseline": args.baseline.resolve(), "candidate": Path(__file__).resolve().parents[1]}
    servers = {name: helpers["server_for"](path) for name, path in repos.items()}
    report = {
        "startET": datetime.now().astimezone().isoformat(timespec="seconds"),
        "commits": {k: subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=v, text=True).strip()
                    for k, v in repos.items()},
        "flags": FLAGS, "errors": [], "runs": [], "matrix": [], "isolatedFirstUse": [],
    }
    order = random.Random(SEED)
    pair_order = [index % 2 for index in range(args.pairs)]
    order.shuffle(pair_order)
    try:
        with sync_playwright() as p:
            for pair, reverse in enumerate(pair_order):
                variants = list(reversed(servers)) if reverse else list(servers)
                for variant in variants:
                    print(f"Fresh pair {pair + 1}/{args.pairs} {variant}", flush=True)
                    run = cold_case(p, servers[variant], args.output, report["errors"], photos=not pair)
                    report["runs"].append({"variant": variant, "pair": pair + 1, **run})
            for rep in range(args.matrix):
                cells = [(g, w) for g in (False, True) for w in (False, True)]
                order.shuffle(cells)
                for geometry, warm in cells:
                    variant = f"geometry-{int(geometry)}-warmup-{int(warm)}"
                    print(f"Fresh matrix {rep + 1}/{args.matrix} {variant}", flush=True)
                    run = cold_case(p, servers["candidate"], args.output, report["errors"],
                                    geometry=geometry, prewarm=warm)
                    report["matrix"].append({"variant": variant, "repeat": rep + 1, **run})
            for rep in range(args.isolate):
                order_pair = (True, False) if rep % 2 else (False, True)
                for warm in order_pair:
                    print(f"Isolated first use {rep + 1}/{args.isolate} prewarm={warm}", flush=True)
                    run = isolate_first_use(p, servers["candidate"], report["errors"], warm)
                    report["isolatedFirstUse"].append({"prewarm": warm, "repeat": rep + 1, **run})
            assert not report["errors"], report["errors"]
        report["summary"] = summarize(report["runs"]) if report["runs"] else {}
        report["matrixSummary"] = summarize(report["matrix"]) if report["matrix"] else {}
        report["finishET"] = datetime.now().astimezone().isoformat(timespec="seconds")
        print(json.dumps({k: {name: row["medianFirstDayMaximumMs"] for name, row in report[k].items()}
                          for k in ("summary", "matrixSummary")}, indent=2))
    finally:
        (args.output / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        for server in servers.values():
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
