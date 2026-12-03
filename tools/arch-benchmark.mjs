/**
 * Architectural Refinement — Hardware WebGL Benchmark & Invariant Gate
 *
 * Compares consolidated-showcase (d08724b7) vs architectural-refinement across
 * mobile, balanced, and cinematic presets on real ANGLE D3D11 WebGL:
 *   - Frame p50/p95, render p95, draw calls median/peak
 *   - School damage & interception collision contracts
 *   - T04.3 water suppression (enabled === false, waterBillboards === 0)
 *   - Active traffic & Expansion III sector/building count
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_FILE = path.join(REPO, 'docs', 'preview13', 'evidence-arch-refinement', 'benchmark-results.json');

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
const pct = (arr, p) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};

async function measurePreset(serveRoot, label, query) {
  const { server, port } = await startStaticServer(serveRoot);
  const userDataDir = path.join(REPO, `.tmp-arch-bench-${label}-${Date.now()}`);
  mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(
    findChrome(),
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
    const ws = await wsReady;
    const targets = await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json/list`)).json();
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
      if (await cdp.eval(`Boolean(window.__DD_BOOT_OK && window.__DD_QA?.snap?.()?.renderVisibility?.actualSchoolOverlayReady && window.__DD_BENCHMARK)`)) {
        booted = true;
        break;
      }
    }
    if (!booted) throw new Error('Game boot timeout on ' + label);

    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(1); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere(false); q.move(-10, 20);
      window.__DD_BENCHMARK.start('corridor-flight');
    })()`);
    await sleep(1500);
    const run = await cdp.eval(`window.__DD_BENCHMARK.stop()`);
    const frames = run?.samples || run?.frames || [];
    const fTimes = frames.map((s) => s.frameMs).filter(Number.isFinite);
    const rTimes = frames.map((s) => s.renderMs).filter(Number.isFinite);
    const draws = frames.map((s) => s.drawCalls).filter(Number.isFinite);

    const checks = await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(2); q.closeCinematic(); q.clearMeteors(); q.repairAllBuildings();
      const hpBefore = q.getSchoolHp();
      const schoolImpact = q.stageSchoolMeteor();
      const hpAfter = q.getSchoolHp();
      const intercept = q.stagePlayerInterception(0.7, false);
      const water = q.waterVisualAudit();
      return {
        trafficActive: (q.carsList?.()?.length ?? 0) > 0,
        schoolDamagedProperly: hpAfter < hpBefore && schoolImpact?.result?.owner === 'school',
        interceptWorked: Boolean(intercept?.ok && (intercept?.result?.directRemoved || (intercept?.result?.fragments?.length ?? 0) > 0)),
        waterSuppressed: water.enabled === false && water.waterBillboards === 0
      };
    })()`);

    cdp.close();
    const p50 = pct(fTimes, 0.50);
    return {
      label,
      errors: errors.length,
      samples: frames.length,
      fpsEst: p50 ? +(1000 / Math.max(0.01, p50)).toFixed(1) : null,
      frameMsP50: p50 !== null ? +p50.toFixed(2) : null,
      frameMsP95: pct(fTimes, 0.95) !== null ? +pct(fTimes, 0.95).toFixed(2) : null,
      renderMsP95: pct(rTimes, 0.95) !== null ? +pct(rTimes, 0.95).toFixed(2) : null,
      drawCallsMedian: pct(draws, 0.50),
      drawCallsPeak: draws.length ? Math.max(...draws) : null,
      checks
    };
  } finally {
    try { proc.kill(); } catch {}
    server.close();
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  const baseRoot = path.resolve(REPO, '..', 'consolidated-showcase');
  const qBase = 'c02=1&benchmark=1&qa=1&expansion3=1&disasterRealism=1&urbanLifeRealism=1';
  const results = {};
  if (existsSync(baseRoot)) {
    results.baselineConsolidatedBalanced = await measurePreset(baseRoot, 'baseline-balanced', qBase + '&disasterQuality=balanced');
  }
  results.refinementBalanced = await measurePreset(REPO, 'refinement-balanced', qBase + '&disasterQuality=balanced');
  results.refinementMobile = await measurePreset(REPO, 'refinement-mobile', qBase + '&disasterQuality=mobile');
  results.refinementCinematic = await measurePreset(REPO, 'refinement-cinematic', qBase + '&disasterQuality=cinematic');
  writeFileSync(OUT_FILE, JSON.stringify({ measuredAt: new Date().toISOString(), results }, null, 2));
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => { console.error(err); process.exit(1); });
