/**
 * Dragon Defense — Real Game WebGL A/B Hardware Benchmark & Screenshot Probe
 *
 * Launches an ephemeral HTTP server + headless Edge/Chrome (ANGLE D3D11)
 * against `index.html?c02=1&benchmark=1&qa=1&devlab=1` (Baseline) and
 * `index.html?c02=1&benchmark=1&qa=1&devlab=1&expansion3=1` (Expansion III PoC).
 *
 * Measures real requestAnimationFrame telemetry via `window.__DD_BENCHMARK`
 * and captures matched gameplay screenshots across 4 scenarios:
 *  1. Ordinary flight
 *  2. Meteor barrages
 *  3. Foreground building & Park13 destruction
 *  4. Cinematic camera transitions (nighttime, high aerial, subway breach) + water check
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(REPO, 'docs', 'preview13', 'evidence-game-poc');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.fbx': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.svg': 'image/svg+xml'
};

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Edge/Chrome executable found');
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    const full = path.resolve(REPO, rel);
    if (!full.startsWith(REPO) || !existsSync(full) || statSync(full).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(readFileSync(full));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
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
  on(method, fn) {
    if (!this.events.has(method)) this.events.set(method, []);
    this.events.get(method).push(fn);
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
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }
  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function summarizeSamples(bench) {
  const s = bench?.samples || [];
  const fms = s.map((x) => x.frameMs).filter(Number.isFinite).sort((a, b) => a - b);
  const rms = s.map((x) => x.renderMs).filter(Number.isFinite).sort((a, b) => a - b);
  const sms = s.map((x) => x.simMs).filter(Number.isFinite);
  const pct = (arr, p) => (arr.length ? arr[Math.min(arr.length - 1, Math.floor(arr.length * p))] : null);
  const mean = (arr) => (arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : null);
  return {
    sampleCount: s.length,
    meanFrameMs: mean(fms),
    p95FrameMs: pct(fms, 0.95),
    maxFrameMs: fms.length ? fms[fms.length - 1] : null,
    meanRenderMs: mean(rms),
    p95RenderMs: pct(rms, 0.95),
    maxRenderMs: bench.maxRendererSubmitMs,
    meanSimMs: mean(sms),
    maxDrawCalls: bench.maxDrawCalls,
    stalls50: bench.stalls50,
    stalls100: bench.stalls100,
    stalls500: bench.stalls500
  };
}

async function runMode(chrome, port, modeName, query) {
  const userDataDir = path.join(REPO, '.tmp-bench-' + modeName + '-' + Date.now());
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
    const timer = setTimeout(() => reject(new Error('DevTools timeout: ' + stderr)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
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
    cdp.on('Log.entryAdded', (e) => {
      if (e.entry?.level === 'error') errors.push(e.entry.text);
    });
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    const targetUrl = `http://127.0.0.1:${port}/index.html?${query}`;
    await cdp.send('Page.navigate', { url: targetUrl });

    // Wait for boot + school + game metrics
    let booted = false;
    for (let i = 0; i < 240; i++) {
      await sleep(250);
      const ok = await cdp.eval(`(() => Boolean(window.__DD_BOOT_OK && window.__DD_QA?.snap?.()?.renderVisibility?.actualSchoolOverlayReady && window.__DD_BENCHMARK))()`);
      if (ok) {
        booted = true;
        break;
      }
    }
    if (!booted) throw new Error(`Game did not finish booting for ${modeName}`);

    const snap = async (filename) => {
      await sleep(80);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(OUT_DIR, filename), Buffer.from(shot.data, 'base64'));
    };

    const exp3StatsBoot = await cdp.eval(`window.__DD_QA.expansion3Stats?.() ?? null`);

    // -----------------------------------------------------------------
    // SCENARIO 1: Ordinary Flight (Campaign Wave 1, flight across Broad St)
    // -----------------------------------------------------------------
    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(1);
      q.closeCinematic();
      q.cinematicStage('quiet');
      q.clearMeteors();
      q.qaSettleAtmosphere();
      q.move(-60, 26);
      window.__DD_BENCHMARK.reseed(20261202);
      window.__DD_BENCHMARK.start('ordinary-flight');
    })()`);
    for (const [x, y] of [[-180, 32], [-280, 44], [-140, 38], [40, 28], [-40, 34]]) {
      await cdp.eval(`window.__DD_QA.move(${x}, ${y})`);
      await sleep(600);
    }
    const flightBench = await cdp.eval(`window.__DD_BENCHMARK.stop()`);
    const flightExpStats = await cdp.eval(`window.__DD_QA.expansion3Stats?.() ?? null`);
    await snap(`flight-${modeName}.png`);

    // -----------------------------------------------------------------
    // SCENARIO 2: Meteor Barrages (10-bolide incoming + impacts + fireballs)
    // -----------------------------------------------------------------
    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.move(-10, 30);
      window.__DD_BENCHMARK.start('meteor-barrages');
      q.spawnMeteorBarrage(10, -20, 12);
    })()`);
    await sleep(1600);
    await cdp.eval(`window.__DD_QA.spawnMeteorBarrage(8, 25, -18)`);
    await sleep(1800);
    const barrageBench = await cdp.eval(`window.__DD_BENCHMARK.stop()`);
    const barrageWaterAudit = await cdp.eval(`window.__DD_QA.waterVisualAudit()`);
    await snap(`barrage-${modeName}.png`);

    // -----------------------------------------------------------------
    // SCENARIO 3: Foreground Building Destruction & Park13/T01 Isolation
    // -----------------------------------------------------------------
    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.clearMeteors();
      q.move(-20, 32);
      window.__DD_BENCHMARK.start('building-destruction');
      q.hitSchool(45);
      q.damageNorthBroad('2233 N Broad St', 0.65);
      q.damageNorthBroad('2241 N Broad St', 1.0);
      q.igniteBlock();
    })()`);
    await sleep(1200);
    await cdp.eval(`window.__DD_QA.spawnTestMeteorAt(-115, 22, -45, 4.2, 'iron')`);
    await sleep(1800);
    const destructionBench = await cdp.eval(`window.__DD_BENCHMARK.stop()`);
    const destructionState = await cdp.eval(`(() => {
      const q = window.__DD_QA;
      return {
        schoolHp: q.getSchoolHp(),
        nb2241: q.getNorthBroadEntry('2241 N Broad St'),
        exp3: q.expansion3Stats?.() ?? null,
        park13: q.park13ExpansionStats?.() ?? null
      };
    })()`);
    await snap(`destruction-${modeName}.png`);

    // -----------------------------------------------------------------
    // SCENARIO 4: Cinematic Transitions (Nighttime -> High Aerial -> Subway Breach -> Street)
    // -----------------------------------------------------------------
    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.repairAllBuildings();
      q.setLevelAtmosphere(5);
      q.qaSettleAtmosphere();
      q.move(-240, 38);
      window.__DD_BENCHMARK.start('cinematic-transitions');
    })()`);
    await sleep(900);
    await snap(`night-${modeName}.png`);
    const nightExpStats = await cdp.eval(`window.__DD_QA.expansion3Stats?.() ?? null`);

    // High-altitude flight (triggers full West-side corridor visibility >= 85m!)
    await cdp.eval(`window.__DD_QA.move(-160, 128)`);
    await sleep(1000);
    const aerialExpStats = await cdp.eval(`window.__DD_QA.expansion3Stats?.() ?? null`);
    await snap(`aerial-${modeName}.png`);

    // Subway chasm breach camera + return to street
    await cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.runPresetSubway();
      q.setSubwayCam(true);
    })()`);
    await sleep(1000);
    await snap(`subway-${modeName}.png`);
    const subwayAudit = await cdp.eval(`({ flooded: window.__DD_QA.hasFloodedSubwayWater(), water: window.__DD_QA.waterVisualAudit() })`);
    await cdp.eval(`window.__DD_QA.setSubwayCam(false); window.__DD_QA.move(0, 30);`);
    await sleep(700);
    const transitionsBench = await cdp.eval(`window.__DD_BENCHMARK.stop()`);

    cdp.close();
    return {
      mode: modeName,
      errors,
      bootExp3Stats: exp3StatsBoot,
      scenarios: {
        ordinaryFlight: { ...summarizeSamples(flightBench), exp3: flightExpStats },
        meteorBarrages: { ...summarizeSamples(barrageBench), waterVisualsEnabled: barrageWaterAudit.enabled },
        buildingDestruction: { ...summarizeSamples(destructionBench), destructionState },
        cinematicTransitions: { ...summarizeSamples(transitionsBench), nightExpStats, aerialExpStats, subwayAudit }
      }
    };
  } finally {
    proc.kill();
    await sleep(250);
    try {
      const fs = await import('node:fs');
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const chrome = findChrome();
  const { server, port } = await startStaticServer();
  console.log(`Benchmark server http://127.0.0.1:${port} | browser=${chrome}`);
  try {
    const baseQuery = 'c02=1&benchmark=1&qa=1&devlab=1';
    const baseline = await runMode(chrome, port, 'baseline', baseQuery);
    console.log('BASELINE:', JSON.stringify(baseline, null, 2));
    const expansion3 = await runMode(chrome, port, 'expansion3', baseQuery + '&expansion3=1');
    console.log('EXPANSION3:', JSON.stringify(expansion3, null, 2));

    const summary = { generatedAt: new Date().toISOString(), chrome, baseline, expansion3 };
    writeFileSync(path.join(OUT_DIR, 'benchmark-results.json'), JSON.stringify(summary, null, 2));
    if (baseline.errors.length || expansion3.errors.length) {
      throw new Error(`Runtime errors detected: baseline=${baseline.errors.length}, exp3=${expansion3.errors.length}`);
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
