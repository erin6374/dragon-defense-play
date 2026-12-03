/**
 * Architectural Accuracy & Landmark Refinement — Multi-Angle Audit & Capture Tool
 *
 * Captures targeted landmark, corridor church, rowhouse block, street-level, and
 * night gameplay views under Edge/Chrome WebGL (`?c02=1&benchmark=1&qa=1&motion=1&expansion3=1&expandedFlight=1`).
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
  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Game coords = viewer + [+255.88, -0.34, +22.06]
const SCENARIOS = [
  {
    id: '01-uptown-theater-day',
    label: 'Uptown Theater (2240-48 N Broad)',
    camPos: [-112, 22, 6],
    lookAt: [-42, 16, 56],
    night: false
  },
  {
    id: '02-pma-elverson-day',
    label: 'PMA at Elverson (2118-60 N 13th)',
    camPos: [42, 20, -104],
    lookAt: [122, 11, -132],
    night: false
  },
  {
    id: '03-north-broad-station-day',
    label: 'North Broad Station & Reading Viaduct (2601 N Broad)',
    camPos: [-528, 22, 12],
    lookAt: [-609, 11, -22],
    night: false
  },
  {
    id: '04-broad-churches-day',
    label: 'Evangelistic United Church (2503 N Broad)',
    camPos: [-388, 20, 12],
    lookAt: [-457, 10, -27],
    night: false
  },
  {
    id: '05-dauphin-churches-day',
    label: 'New Psalmist & Moore Memorial Churches (1409-25 W Dauphin)',
    camPos: [-198, 22, 92],
    lookAt: [-123, 11, 76],
    night: false
  },
  {
    id: '06-zone-a-corridor-tech-freire',
    label: 'Tech Freire Surroundings & White Hall / Temple Broad',
    camPos: [30, 32, 8],
    lookAt: [210, 14, 18],
    night: false
  },
  {
    id: '07-rowhouse-blocks-day',
    label: 'Representative North Broad & Susquehanna Rowhouses',
    camPos: [-186, 15, -62],
    lookAt: [-135, 8, -28],
    night: false
  },
  {
    id: '08-street-lots-ground-day',
    label: 'Street-Level Contact, Sidewalks & Vacant/Parking Lots',
    camPos: [-275, 11, 14],
    lookAt: [-345, 3, 24],
    night: false
  },
  {
    id: '09-temple-norris-hillel-day',
    label: 'Temple Campus (Shusterman/Sullivan/Hillel) Zero-Spire Audit',
    camPos: [565, 22, 84],
    lookAt: [622, 12, -62],
    night: false
  },
  {
    id: '10-uptown-corridor-night',
    label: 'Night Uptown Theater & Broad Corridor',
    camPos: [-128, 24, 10],
    lookAt: [-42, 15, 52],
    night: true
  }
];

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outDir = outIdx >= 0 ? path.resolve(REPO, args[outIdx + 1]) : path.join(REPO, 'docs', 'preview13', 'evidence-arch-refinement', 'before');
  const queryIdx = args.indexOf('--query');
  const query = queryIdx >= 0 ? args[queryIdx + 1] : 'c02=1&benchmark=1&qa=1&motion=1&expansion3=1&expandedFlight=1';
  mkdirSync(outDir, { recursive: true });

  const chrome = findChrome();
  const { server, port } = await startStaticServer(REPO);
  const userDataDir = path.join(REPO, '.tmp-arch-audit-' + Date.now());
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
    const portNum = new URL(browserWs).port;
    const targets = await (await fetch(`http://127.0.0.1:${portNum}/json/list`)).json();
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
        triangles: snap?.render?.triangles ?? null,
        expansion3: snap?.expansion3 ?? null,
        waterLeakCount: snap?.waterVisualAudit?.leakCount ?? 0
      });
    }

    writeFileSync(path.join(outDir, 'audit-metrics.json'), JSON.stringify({ capturedAt: new Date().toISOString(), errors, metrics }, null, 2));
    console.log(JSON.stringify({ ok: true, outDir, errors: errors.length, scenarios: metrics.length, sample: metrics.slice(0, 3) }, null, 2));
    cdp.close();
  } finally {
    try { proc.kill(); } catch {}
    server.close();
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
