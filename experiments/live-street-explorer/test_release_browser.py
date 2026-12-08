"""Native/emulated browser acceptance for exact LSE 0.11 checkout.
Requires playwright and its Chromium browser (or LSE_CHROMIUM).
Run from this directory: python test_release_browser.py
This harness has not been executed by the authoring session.
"""
import json
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from serve_explorer import make_server, ENTRY

ROOT = Path(__file__).resolve().parents[2]

def inspect(page):
    return page.evaluate("window.__LSE_INSPECT()")

def check_layout(page):
    result = page.evaluate("""() => {
      const box = id => {
        const e=document.getElementById(id);
        if (!e || !e.getClientRects().length || getComputedStyle(e).visibility==='hidden') return null;
        const r=e.getBoundingClientRect();
        return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};
      };
      const overlap=(a,b)=>!!a&&!!b&&a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5;
      const hud=box('drivehud'),wheel=box('wheel'),panel=box('panel'),head=box('panelhead');
      const pedals=[...document.querySelectorAll('#mobileDrive button')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}});
      return {hud,wheel,panel,head,pedals,hudPedal:pedals.some(p=>overlap(hud,p)),wheelPedal:pedals.some(p=>overlap(wheel,p)),hudWheel:overlap(hud,wheel),panelHud:overlap(panel,hud),wheelClipped:!!wheel&&(wheel.top<0||wheel.bottom>innerHeight+.5),hint:document.getElementById('controlshelp').textContent,coarse:matchMedia('(pointer:coarse)').matches};
    }""")
    for flag in ("hudPedal","wheelPedal","hudWheel","panelHud","wheelClipped"):
        assert not result[flag], (flag,result)
    return result

def main():
    server=make_server(ROOT,port=0,scenario="extended")
    thread=threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    url=f"http://127.0.0.1:{server.server_port}{ENTRY}"
    records=[]
    try:
        with sync_playwright() as pw:
            opts={"headless":True,"args":["--no-sandbox"]}
            if os.environ.get("LSE_CHROMIUM"):
                opts["executable_path"]=os.environ["LSE_CHROMIUM"]
            browser=pw.chromium.launch(**opts)
            clients=[]
            errors=[]
            for w,h,touch in [(1280,720,False),(390,844,True),(844,390,True),(320,640,True)]:
                context=browser.new_context(viewport={"width":w,"height":h},has_touch=touch,is_mobile=touch)
                page=context.new_page()
                page.on("pageerror",lambda exc:errors.append(str(exc)))
                page.goto(url,wait_until="domcontentloaded")
                page.wait_for_function("window.__LSE_INSPECT && window.__LSE_INSPECT().ready",timeout=90000)
                assert page.locator("h1").inner_text().endswith("v0.11.0")
                assert page.locator("#settings").is_hidden()
                page.locator("#mode").click()
                assert inspect(page)["mode"]=="drive"
                chase=check_layout(page)
                page.locator("#view").click()
                assert inspect(page)["view"]=="driver"
                driver=check_layout(page)
                assert ("Gas" in driver["hint"]) if touch else ("W/S" in driver["hint"] and "Touch:" not in driver["hint"])
                page.locator("#compact").click()
                assert page.locator("#settings").is_visible()
                assert inspect(page)["settingsOpen"]
                assert page.locator("#drivehud").is_hidden()
                page.locator("#network").scroll_into_view_if_needed()
                assert page.locator("#network").is_visible()
                page.locator("#network").click()
                page.wait_for_function("window.__LSE_INSPECT().observerGeneration!==null",timeout=15000)
                assert page.locator("#eventstatus").is_hidden()
                page.locator("#compact").click()
                assert not inspect(page)["settingsOpen"]
                check_layout(page)
                records.append({"viewport":[w,h],"touch":touch,"chase":chase,"driver":driver})
                clients.append((context,page))
            a,b=clients[:2]
            first,second=inspect(a[1]),inspect(b[1])
            assert first["observerGeneration"]==second["observerGeneration"]
            for _,p in clients:
                p.wait_for_function("window.__LSE_INSPECT().sharedState!==null")
            first,second=inspect(a[1]),inspect(b[1])
            clock1=first["sharedState"]["cycle"]*72+first["sharedState"]["clock"]
            clock2=second["sharedState"]["cycle"]*72+second["sharedState"]["clock"]
            assert abs(clock1-clock2)<2.5,(clock1,clock2)
            assert not errors,errors
            print(json.dumps({"layout":records,"generation":first["observerGeneration"],"clockDelta":abs(clock1-clock2),"pageErrors":errors},indent=2))
            for c,_ in clients:c.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)
if __name__=="__main__":
    main()
