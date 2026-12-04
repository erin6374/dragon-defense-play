/**
 * Corridor Refinement Visual Capture Tool (Milestones 2-8)
 *
 * Captures targeted close-ups & gameplay perspectives of:
 *   01-mcdonalds-2109-broad (2109-21 N Broad St + parking/driveway)
 *   02-archwell-cvs-2131-broad (2131 N Broad St + parking lot + neighboring 2152-58 West Broad)
 *   03-autozone-2431-broad (2431-45 N Broad St + 2401-29 + parking)
 *   04-west-broad-commercial-2300 (2256-2356 N Broad: Grooming, Eli, Cure Pharmacy, Tribe Cafe, Dunkin)
 *   05-west-broad-2500-sunoco (2500-34 N Broad, LT Beauty School, 2503 Broad, E.A. Wright)
 *   06-churches-institutions-corridor (1409-25 Dauphin, 1420 Susquehanna, Temple Broad)
 *   07-rowhouse-porch-stoop-close (West Broad / 15th / Susquehanna / Dauphin rowhouse bays, transoms, glazing)
 *   08-interior-glazing-storefronts-dusk (Dusk/night interior depth, window blinds/curtains, storefront lobbies)
 *   09-streetscape-lots-alleys-ground (Sidewalks, curbs, parking bumpers, vacant lot fences, alleyways)
 *   10-flight-corridor-day (Gameplay dragon flight along N Broad corridor)
 *   11-night-corridor-emergency (Gameplay night emergency corridor)
 *   12-aerial-corridor-overview (High aerial overview of full refined N Broad corridor)
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.fbx': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream'
};

function findChrome() {
  for (const p of [
    process.env.CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean)) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Edge/Chrome executable found');
}

function startStaticServer(serveRoot) {
  const server = http.createServer((req, res) => {
    const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    const full = path.resolve(serveRoot, rel);
    if (!full.startsWith(serveRoot) || !existsSync(full) || statSync(full).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(readFileSync(full));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method && this.events.has(msg.method)) {
        for (const fn of this.events.get(msg.method)) fn(msg.params);
      }
    });
  }
  on(m, fn) {
    if (!this.events.has(m)) this.events.set(m, []);
    this.events.get(m).push(fn);
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || JSON.stringify(res.exceptionDetails));
    return res.result?.value;
  }
  close() { this.ws.close(); }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SCENARIOS = [
  {
    id: '01-mcdonalds-2109-broad',
    label: "McDonald's (2109-21 N Broad) & Parking/Drive-thru",
    camPos: [164, 10, 14],
    lookAt: [195, 3, -18],
    night: false
  },
  {
    id: '02-archwell-cvs-2131-broad',
    label: 'ArchWell / Former Rite Aid (2131 N Broad) & Temple Rainbow (2152-58)',
    camPos: [82, 14, 18],
    lookAt: [122, 5, -24],
    night: false
  },
  {
    id: '03-autozone-2431-broad',
    label: 'AutoZone (2431-45 N Broad), Ruth Williams (2413) & Shell (2401)',
    camPos: [-355, 16, 22],
    lookAt: [-395, 6, -24],
    night: false
  },
  {
    id: '04-west-broad-commercial-2300',
    label: "West Broad Commercial (2256-2356 N Broad: Salon, Eli, Cure Pharmacy, Tribe, Dunkin')",
    camPos: [-110, 14, 4],
    lookAt: [-165, 6, 42],
    night: false
  },
  {
    id: '05-west-broad-2500-sunoco',
    label: 'North Broad 2500-2644 Commercial (2500 N Broad, LT Beauty School, Station, Sunoco)',
    camPos: [-450, 18, 2],
    lookAt: [-545, 7, 55],
    night: false
  },
  {
    id: '06-churches-institutions-corridor',
    label: 'Corridor Churches & Institutions (2503 Broad, Dauphin, White Hall, Temple)',
    camPos: [95, 24, -4],
    lookAt: [195, 10, 60],
    night: false
  },
  {
    id: '07-rowhouse-porch-stoop-close',
    label: 'West Broad / 15th / Susquehanna Rowhouse Porches, Bays & Transoms',
    camPos: [48, 9, 44],
    lookAt: [96, 5, 86],
    night: false
  },
  {
    id: '08-interior-glazing-storefronts-dusk',
    label: 'Interior Depth, Storefront Glazing & Lit Window Rooms at Dusk',
    camPos: [-95, 11, 8],
    lookAt: [-155, 6, 44],
    night: true
  },
  {
    id: '09-streetscape-lots-alleys-ground',
    label: 'Sidewalks, Curbs, Alleys & Vacant/Parking Lot Contact',
    camPos: [-215, 11, 6],
    lookAt: [-295, 2, 46],
    night: false
  },
  {
    id: '10-flight-corridor-day',
    label: 'Playable Dragon Flight View Looking North-South along Broad',
    camPos: [-165, 36, 18],
    lookAt: [120, 10, 12],
    night: false
  },
  {
    id: '11-night-corridor-emergency',
    label: 'Playable Night Emergency Corridor View',
    camPos: [-65, 26, 14],
    lookAt: [105, 8, 12],
    night: true
  },
  {
    id: '12-aerial-corridor-overview',
    label: 'Aerial Panorama of Full Playable Broad Corridor',
    camPos: [-120, 145, 125],
    lookAt: [-120, 4, 8],
    night: false
  }
];

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outDir = outIdx >= 0 ? path.resolve(REPO, args[outIdx + 1]) : path.join(REPO, 'docs', 'preview13', 'evidence-corridor-refinement', 'before');
  const queryIdx = args.indexOf('--query');
  const query = queryIdx >= 0 ? args[queryIdx + 1] : 'c02=1&benchmark=1&qa=1&motion=1&expansion3=1&exp3Atmos=1&disasterRealism=1&urbanLifeRealism=1&expandedFlight=1';
  mkdirSync(outDir, { recursive: true });

  const chrome = findChrome();
  const { server, port } = await startStaticServer(REPO);
  const userDataDir = path.join(REPO, '.tmp-corridor-audit-' + Date.now());
  mkdirSync(userDataDir, { recursive: true });

  const proc = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu-sandbox',
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--window-size=1280,720',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank'
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let stderr = '';
  const wsReady = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('DevTools timeout: ' + stderr)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    });
  });

  try {
    const browserWs = await wsReady;
    const targets = await (await fetch(`http://127.0.0.1:${new URL(browserWs).port}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.ready;

    const errors = [];
    cdp.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails?.text || 'exception'));
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?${query}` });

    let booted = false;
    for (let i = 0; i < 240; i++) {
      await sleep(250);
      if (await cdp.eval(`Boolean(window.__DD_BOOT_OK && window.__DD_QA?.snap?.()?.renderVisibility?.actualSchoolOverlayReady)`)) {
        booted = true;
        break;
      }
    }
    if (!booted) throw new Error('Game boot timeout');

    await cdp.eval(`(async () => {
      const THREE = await import('./vendor/three/build/three.module.js');
      const q = window.__DD_QA;
      q.start(1);
      q.closeCinematic();
      q.clearMeteors();
      q.qaSettleAtmosphere();
      q.stepFrame(1, 0);
      window.__AUDIT_CAM = new THREE.PerspectiveCamera(48, 1280 / 720, 0.5, 2200);
    })()`);

    const metrics = [];
    for (const sc of SCENARIOS) {
      await cdp.eval(`(() => {
        const q = window.__DD_QA;
        if (${sc.night}) {
          q.start(12);
          q.closeCinematic();
          q.clearMeteors();
          q.extinguishAllFires();
          q.qaSettleAtmosphere(true);
        } else {
          q.start(1);
          q.closeCinematic();
          q.clearMeteors();
          q.extinguishAllFires();
          q.qaSettleAtmosphere(false);
        }
        for (let i = 0; i < 8; i++) q.stepFrame(1, 0.016);
        const cam = window.__AUDIT_CAM;
        cam.position.set(${sc.camPos[0]}, ${sc.camPos[1]}, ${sc.camPos[2]});
        cam.lookAt(${sc.lookAt[0]}, ${sc.lookAt[1]}, ${sc.lookAt[2]});
        cam.updateMatrixWorld(true);
        q.renderFrame(cam, 0);
      })()`);
      await sleep(200);
      const snap = await cdp.eval(`window.__DD_QA.snap()`);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(outDir, `${sc.id}.png`), Buffer.from(shot.data, 'base64'));
      metrics.push({
        id: sc.id,
        label: sc.label,
        drawCalls: snap?.render?.calls ?? null,
        waterLeakCount: snap?.waterVisualAudit?.leakCount ?? 0
      });
    }

    writeFileSync(path.join(outDir, 'audit-metrics.json'), JSON.stringify({ capturedAt: new Date().toISOString(), errors, metrics }, null, 2));
    console.log(JSON.stringify({ ok: true, outDir, errors: errors.length, scenarios: metrics.length }, null, 2));
    cdp.close();
  } finally {
    try { proc.kill(); } catch {}
    server.close();
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
