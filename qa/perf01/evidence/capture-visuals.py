"""Compare PERF01 game-scene pixels with static cell batching on and off."""
import argparse
import base64
import functools
import http.server
import json
from pathlib import Path
import subprocess
import threading

from playwright.sync_api import sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


VIEWS = {
    "day-school": {"wave": 1, "position": [15, 27, 74], "target": [0, 9, 6]},
    "day-junction": {"wave": 1, "position": [-66, 13, 23], "target": [-33, 3, 0]},
    "night-junction": {"wave": 7, "position": [-66, 13, 23], "target": [-33, 3, 0]},
}


def capture(page, views):
    return page.evaluate(
        """async views=>{
      const {batchStaticCells}=await import('/src/rendering/perf01/static-cells.js');
      const q=window.__DD_QA,T=window.__DD_THREE,r=window.__DD_RENDERER,gl=r.getContext();
      const street=window.__DD_SCENE.getObjectByName('Viewer street grid and public realm');
      const staticNames=new Set(['Review35 modeled Broad Street surface','Review37 school block and parking',
        'Review36 side-street approaches','Review40 frontage transitions']);
      const draw=c=>{
        q.renderFrame(c,0);gl.finish();
        const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
        const pixels=new Uint8Array(width*height*4);
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return {width,height,draws:r.info.render.calls,triangles:r.info.render.triangles,
          png:r.domElement.toDataURL().split(',')[1],pixels};
      };
      const output={};
      let dispose=()=>window.__DD_PERF01.dispose();
      for(const [name,v] of Object.entries(views)){
        window.__DD_BENCHMARK.reseed(20261202);q.start(v.wave);q.closeCinematic();
        q.toggleFreeFlight(true);q.repairAllBuildings();q.clearMeteors();q.cinematicStage('quiet');
        window.__DD_SANDBOX.setLevelAtmosphere(v.wave===7?5:1);q.qaSettleAtmosphere();
        const c=new T.PerspectiveCamera(48,1280/720,.1,1600);
        c.position.set(...v.position);c.lookAt(...v.target);
        const {pixels:a,...batched}=draw(c);
        dispose();
        const {pixels:b,...restored}=draw(c);
        const {width,height}=batched;
        if(width!==restored.width||height!==restored.height)throw Error('Different drawing buffer size');
        let different=0,error=0;
        for(let idx=0;idx<a.length;idx++){
          if(idx%4===3)continue;
          const delta=Math.abs(a[idx]-b[idx]);
          if(delta>1)different++;
          error+=delta;
        }
        const channels=width*height*3;
        output[name]={batched,restored,pixels:{width,height,channelsDifferentByMoreThanOne:different,
          fractionDifferentByMoreThanOne:different/channels,meanAbsoluteChannelError:error/channels}};
        const replacements=street.children.filter(root=>staticNames.has(root.name))
          .map(root=>batchStaticCells(T,root,{allowCraterMaterial:true}));
        dispose=()=>{for(const cells of replacements)cells.dispose();};
      }
      dispose();
      return output;
    }""",
        views,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("checkout", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=args.checkout, text=True).strip()
    assert not subprocess.check_output(
        ["git", "status", "--porcelain", "--untracked-files=no"], cwd=args.checkout, text=True
    ).strip()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=args.checkout))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    report = dict(source=head, errors=[], cases={})
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                channel="chrome", args=["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist"]
            )
            page = browser.new_page(viewport={"width": 1280, "height": 720}, service_workers="block")
            page.on("pageerror", lambda error: report["errors"].append(str(error)))
            page.add_init_script(
                """(()=>{let s=20261202;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);})()"""
            )
            page.goto(
                f"http://127.0.0.1:{server.server_port}/?c02=1&park13=1&qa=1&motion=1&benchmark=1&perf01=1"
            )
            page.wait_for_function("() => window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady", timeout=120000)
            page.evaluate("() => window.__DD_PERF01.ready")
            report["renderer"] = page.evaluate(
                """()=>{const gl=window.__DD_RENDERER.getContext();const e=gl.getExtension('WEBGL_debug_renderer_info');
                    return gl.getParameter(e.UNMASKED_RENDERER_WEBGL);}"""
            )
            assert "RTX 3060" in report["renderer"]
            report["cases"] = capture(page, VIEWS)
            for name, case in report["cases"].items():
                png_on = base64.b64decode(case["batched"].pop("png"))
                png_off = base64.b64decode(case["restored"].pop("png"))
                (args.output / (name + "-batched.png")).write_bytes(png_on)
                (args.output / (name + "-restored.png")).write_bytes(png_off)
            default_page = browser.new_page(viewport={"width": 1280, "height": 720}, service_workers="block")
            default_page.on("pageerror", lambda error: report["errors"].append(str(error)))
            default_page.goto(f"http://127.0.0.1:{server.server_port}/?c02=1&park13=1&qa=1&motion=1")
            default_page.wait_for_function("() => window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady", timeout=120000)
            report["defaultRoute"] = default_page.evaluate(
                """()=>{const q=window.__DD_QA;q.start(1);q.closeCinematic();q.renderFrame(null,0);
                    return {perf01:Boolean(window.__DD_PERF01),active:q.snap().active,hp:q.getSchoolHp()};}"""
            )
            assert report["defaultRoute"] == dict(perf01=False, active=True, hp=100), report["defaultRoute"]
            assert not report["errors"], report["errors"]
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        (args.output / "visual.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
