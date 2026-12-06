"""Optional real Chromium test of the read-only observer, not a WebGL game test."""
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from serve_explorer import make_server, ENTRY

ROOT = Path(__file__).resolve().parents[2]

def run(root=ROOT):
    server = make_server(root, port=0)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = "http://127.0.0.1:%d" % server.server_port
    try:
        with sync_playwright() as pw:
            options = {"headless": True, "args": ["--no-sandbox"]}
            executable = os.environ.get("LSE_CHROMIUM")
            if executable:
                options["executable_path"] = executable
            browser = pw.chromium.launch(**options)
            try:
                pages = [browser.new_context().new_page() for _ in range(2)]
                errors = []
                for page in pages:
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.goto(base + ENTRY + "shared-demo.json")
                evaluate = """async () => {
                    const m = await import('./shared-events.mjs');
                    const response = await fetch('/__lse/session', {cache:'no-store'});
                    const payload = await response.json();
                    const now = performance.now();
                    const session = m.acceptSession(null, payload, now);
                    return {
                        generation: session.generation,
                        elapsed: session.elapsed,
                        clock: m.observerClock(session, now),
                        stale: m.observerClock(session, now + 10000) - session.elapsed,
                        state: m.sampleShared(session.document, 18.25),
                        map: session.document.map
                    };
                }"""
                a, b = [page.evaluate(evaluate) for page in pages]
                assert a["generation"] == b["generation"]
                assert a["map"] == b["map"]
                assert b["elapsed"] >= a["elapsed"]
                assert abs(a["elapsed"] - b["elapsed"]) < 3
                assert a["state"] == b["state"]
                assert len(a["state"]["hazards"]) == 1
                assert len(a["state"]["emergency"]) == 2
                assert len(a["state"]["damage"]) == 1
                assert len(a["state"]["dragons"]) == 1
                assert abs(a["stale"] - 2.5) < 1e-9
                pages[1].reload()
                c = pages[1].evaluate(evaluate)
                assert c["generation"] == a["generation"]
                assert c["elapsed"] >= b["elapsed"]
                assert c["state"] == a["state"]
                assert not errors, errors
                print("PASS: two isolated Chromium contexts; identical fixed-time event state; common generation; late join/reload; stale-clock cap")
                print("Initial client timestamp separation: %.3f s" % (b["elapsed"] - a["elapsed"]))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)

if __name__ == "__main__":
    run()
