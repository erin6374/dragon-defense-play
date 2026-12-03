/**
 * Consolidated Visual Showcase — 3-Way A/B/C Hardware Benchmark & Invariant Gate
 *
 * Compares:
 *   - 8dac333ec (Cinematic Disaster Realism baseline)
 *   - ef51058c  (Urban Life pre-optimization baseline)
 *   - consolidated-showcase (mobile, balanced, cinematic)
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(REPO, 'docs', 'preview13', 'evidence-consolidated');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.fbx': 'application/octet-stream',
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

function summarize(stopRes) {
  const s = stopRes?.samples || [];
  if (!s.length) return { count: 0 };
  const sorted = (k) => s.map((x) => x[k]).sort((a, b) => a - b);
  const p = (arr, pct) => +arr[Math.min(arr.length - 1, Math.floor(arr.length * pct))].toFixed(2);
  const f = sorted('frameMs'), ren = sorted('renderMs'), dc = sorted('drawCalls');
  return {
    count: s.length,
    frameMsP50: p(f, 0.5),
    frameMsP95: p(f, 0.95),
    frameMsMax: p(f, 1.0),
    renderMsP95: p(ren, 0.95),
    drawCallsMedian: p(dc, 0.5),
    drawCallsPeak: p(dc, 1.0)
  };
}

async function runMode(chrome, port, modeName, query) {
  const userDataDir = path.join(REPO, `.tmp-consol-bench-${modeName}-${Date.now()}`);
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
    const t = setTimeout(() => reject(new Error(`Timeout for ${modeName}: ${stderr}`)), 15000);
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
      if (await cdp.eval(`Boolean(window.__DD_BOOT_OK && window.__DD_QA?.snap?.()?.renderVisibility?.actualSchoolOverlayReady && window.__DD_BENCHMARK)`)) {
        booted = true;
        break;
      }
    }
    if (!booted) throw new Error(`Boot timeout on ${modeName}`);

    // Phase 1: Street Traffic & Corridor (Daytime)
    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(1); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere(); q.move(-10, 20);
      q.spawnCar(-10, 10.5, 1, 'bus');
      q.spawnCar(12, 19.0, -1, 'truck');
      window.__DD_BENCHMARK.start('street-traffic');
    })()`);
    await sleep(1600);
    const streetTraffic = summarize(await cdp.eval(`window.__DD_BENCHMARK.stop()`));

    // Phase 2: Emergency Response + Helicopters + Fires
    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(2); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
      q.igniteAt(-4, 6.0, 0.5);
      q.spawnCar(-16, 10.5, 1, 'police');
      q.spawnCar(-2, 10.5, 1, 'ambulance');
      q.spawnCar(14, 14.0, -1, 'firetruck');
      q.spawnLevelAsset('helicopter_police');
      q.spawnLevelAsset('helicopter_news');
      window.__DD_BENCHMARK.start('emergency-response');
    })()`);
    await sleep(1700);
    const emergencyResponse = summarize(await cdp.eval(`window.__DD_BENCHMARK.stop()`));

    // Phase 3: Nighttime Emergency Illumination, Searchlights, Blockades & Meteor Barrage
    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(14); q.closeCinematic(); q.qaSettleAtmosphere();
      q.spawnCar(-12, 10.5, 1, 'police');
      q.spawnCar(8, 19.0, -1, 'firetruck');
      q.spawnLevelAsset('helicopter_police');
      q.spawnMeteorBarrage(6, 0, 10);
      window.__DD_BENCHMARK.start('night-emergency');
    })()`);
    await sleep(1700);
    const nightEmergency = summarize(await cdp.eval(`window.__DD_BENCHMARK.stop()`));

    const checks = await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(2); q.closeCinematic(); q.clearMeteors(); q.repairAllBuildings();
      const laneRes = q.laneSafety?.();
      const hpBefore = q.getSchoolHp();
      const schoolImpact = q.stageSchoolMeteor();
      const hpAfter = q.getSchoolHp();
      const intercept = q.stagePlayerInterception(0.7, false);
      const water = q.waterVisualAudit();
      const urban = q.urbanLifeStats?.() ?? null;
      return {
        trafficActive: (q.carsList?.()?.length ?? 0) > 0,
        laneCheckRan: Boolean(laneRes?.ok),
        hpBefore, hpAfter,
        schoolDamagedProperly: hpAfter < hpBefore && schoolImpact?.result?.owner === 'school',
        interceptWorked: Boolean(intercept?.ok && (intercept?.result?.directRemoved || (intercept?.result?.fragments?.length ?? 0) > 0)),
        waterSuppressed: water.enabled === false && water.waterBillboards === 0,
        urbanStats: urban
      };
    })()`);

    cdp.close();
    return { modeName, errors, checks, scenarios: { streetTraffic, emergencyResponse, nightEmergency } };
  } finally {
    proc.kill();
    await sleep(250);
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const chrome = findChrome();
  const base8Root = path.resolve(REPO, '..', 'cinematic-disaster-realism');
  const baseEfRoot = path.resolve(REPO, '..', 'urban-life-realism');
  const { server: s8, port: p8 } = await startStaticServer(base8Root);
  const { server: sef, port: pef } = await startStaticServer(baseEfRoot);
  const { server: sc, port: pc } = await startStaticServer(REPO);
  console.log(`Benchmarking 8dac333 (${p8}) vs ef51058 (${pef}) vs consolidated (${pc})`);
  try {
    const qBase = 'c02=1&benchmark=1&qa=1&expansion3=1&disasterRealism=1';
    const r8 = await runMode(chrome, p8, 'baseline-8dac333', qBase);
    const ref = await runMode(chrome, pef, 'baseline-ef51058', qBase + '&urbanLifeRealism=1&disasterQuality=balanced');
    const mobile = await runMode(chrome, pc, 'showcase-mobile', qBase + '&urbanLifeRealism=1&disasterQuality=mobile');
    const balanced = await runMode(chrome, pc, 'showcase-balanced', qBase + '&urbanLifeRealism=1&disasterQuality=balanced');
    const cinematic = await runMode(chrome, pc, 'showcase-cinematic', qBase + '&urbanLifeRealism=1&disasterQuality=cinematic');

    const report = { generatedAt: new Date().toISOString(), baseline8dac: r8, baselineEf51058: ref, mobile, balanced, cinematic };
    writeFileSync(path.join(OUT_DIR, 'benchmark-results.json'), JSON.stringify(report, null, 2));

    for (const m of [r8, ref, mobile, balanced, cinematic]) {
      console.log(`=== ${m.modeName} (errors=${m.errors.length}) ===`);
      console.log('  checks:', JSON.stringify(m.checks));
      for (const [k, v] of Object.entries(m.scenarios)) {
        console.log(`  ${k}: p50=${v.frameMsP50}ms p95=${v.frameMsP95}ms renderP95=${v.renderMsP95}ms draws=${v.drawCallsMedian}/${v.drawCallsPeak}`);
      }
      if (m.errors.length) throw new Error(`${m.modeName} errors: ${m.errors.join('; ')}`);
      if (!m.checks.schoolDamagedProperly || !m.checks.interceptWorked || !m.checks.waterSuppressed || !m.checks.trafficActive) {
        throw new Error(`${m.modeName} invariant failure: ${JSON.stringify(m.checks)}`);
      }
    }
  } finally {
    s8.close();
    sef.close();
    sc.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
