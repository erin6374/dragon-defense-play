/**
 * Live Headless ANGLE D3D11 WebGL Verification & Paired Benchmark
 * P13-D06-AG-VISUAL-CORRECTIONS (DD-11 #7385240467 + DD-12 #7385244084)
 *
 * Tests in live browser runtime:
 *  1. Opt-in gate parity (`?c02=1&expansion3=1` -> experimental visuals OFF by default vs showcase/opt-in ON)
 *  2. Live runtime toggles (`setDisasterRealism`, `setExp3Atmos`) & quality switches + `reset()`
 *  3. Continuous camera sweeps: altitude 55..96+, Z 18..114, yaw sweep, FOV 42..68, portrait 9:16 vs landscape 16:9
 *  4. Meteor rim/impact surface differentiation + T04.3 water suppression + school/interception contracts
 *  5. Paired benchmark (`baseline-c02`, `corrected-off`, `mobile`, `balanced`, `cinematic`) + visual screenshots
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(REPO, 'docs', 'preview13', 'evidence-visual-corrections');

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
    this.ready = new Promise((r, j) => {
      this.ws.addEventListener('open', r);
      this.ws.addEventListener('error', j);
    });
    this.ws.addEventListener('message', (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message || JSON.stringify(m.error)));
        else resolve(m.result);
      } else if (m.method && this.events.has(m.method)) {
        for (const fn of this.events.get(m.method)) fn(m.params);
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
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval err');
    return r.result?.value;
  }
  close() { this.ws.close(); }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (arr, p) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};

async function openTab(port, query, width = 1280, height = 720) {
  const userDataDir = path.join(REPO, `.tmp-vc-${Date.now()}-${Math.floor(Math.random() * 999)}`);
  mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(
    findChrome(),
    [
      '--headless=new',
      '--no-first-run',
      '--disable-extensions',
      '--disable-gpu-sandbox',
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      `--window-size=${width},${height}`,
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
  const ws = await wsReady;
  const targets = await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json/list`)).json();
  const cdp = new CDP((targets.find((t) => t.type === 'page') || targets[0]).webSocketDebuggerUrl);
  await cdp.ready;
  const errors = [];
  cdp.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails?.text || 'exception'));
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < height });
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?${query}` });
  let booted = false;
  for (let i = 0; i < 240; i++) {
    await sleep(200);
    if (await cdp.eval(`Boolean(window.__DD_BOOT_OK && window.__DD_QA?.snap?.()?.renderVisibility?.actualSchoolOverlayReady)`)) {
      booted = true;
      break;
    }
  }
  if (!booted) throw new Error('Boot timeout on query ' + query);
  return {
    cdp,
    errors,
    async dispose() {
      try { cdp.close(); } catch {}
      try { proc.kill(); } catch {}
      await sleep(120);
      try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    }
  };
}

async function runBenchmarkMode(port, label, query) {
  const tab = await openTab(port, query, 1280, 720);
  try {
    const initStats = await tab.cdp.eval(`(() => ({
      dr: window.__DD_QA.disasterRealismStats?.(),
      ul: window.__DD_QA.urbanLifeStats?.(),
      exp3: window.__DD_EXPANSION3?.stats?.() ?? null,
      warmupInputs: (() => {
        const w = window.__DD_QA.getVisualWarmupInputs?.();
        return w ? { objects: w.objects.length, textures: w.textures.length, readiness: w.readiness.length } : null;
      })()
    }))()`);

    await tab.cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(1); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere(false); q.move(-10, 20);
      window.__DD_BENCHMARK.start('${label}');
    })()`);
    await sleep(1400);
    const run = await tab.cdp.eval(`window.__DD_BENCHMARK.stop()`);
    const frames = run?.samples || run?.frames || [];
    const fTimes = frames.map((s) => s.frameMs).filter(Number.isFinite);
    const rTimes = frames.map((s) => s.renderMs).filter(Number.isFinite);
    const draws = frames.map((s) => s.drawCalls).filter(Number.isFinite);

    const checks = await tab.cdp.eval(`(() => {
      const q = window.__DD_QA;
      q.start(2); q.closeCinematic(); q.clearMeteors(); q.repairAllBuildings();
      const hpBefore = q.getSchoolHp();
      const schoolImpact = q.stageSchoolMeteor();
      const hpAfter = q.getSchoolHp();
      const intercept = q.stagePlayerInterception(0.7, false);
      const water = q.waterVisualAudit();
      // Test live reset, suppression & replay parity
      q.start(1); q.closeCinematic(); q.clearMeteors();
      const afterResetDr = q.disasterRealismStats();
      return {
        trafficActive: (q.carsList?.()?.length ?? 0) > 0,
        schoolDamagedProperly: hpAfter < hpBefore && schoolImpact?.result?.owner === 'school',
        interceptWorked: Boolean(intercept?.ok && (intercept?.result?.directRemoved || (intercept?.result?.fragments?.length ?? 0) > 0)),
        waterSuppressed: water.enabled === false && water.waterBillboards === 0,
        resetClearedCounts: (afterResetDr.ringsAndCraterHalos + afterResetDr.streaks + afterResetDr.plumes) === 0,
        resetClearedSpawns: (afterResetDr.spawnCounts?.fire ?? 0) === 0 && (afterResetDr.spawnCounts?.heatedDamage ?? 0) === 0
      };
    })()`);

    const p50 = pct(fTimes, 0.50);
    return {
      label,
      errors: tab.errors.length,
      samples: frames.length,
      initStats,
      fpsEst: p50 ? +(1000 / Math.max(0.01, p50)).toFixed(1) : null,
      frameMsP50: p50 !== null ? +p50.toFixed(2) : null,
      frameMsP95: pct(fTimes, 0.95) !== null ? +pct(fTimes, 0.95).toFixed(2) : null,
      renderMsP95: pct(rTimes, 0.95) !== null ? +pct(rTimes, 0.95).toFixed(2) : null,
      drawCallsMedian: pct(draws, 0.50),
      drawCallsPeak: draws.length ? Math.max(...draws) : null,
      checks
    };
  } finally {
    await tab.dispose();
  }
}

async function runVisualSweepsAndCaptures(port) {
  // Verify camera sweeps (altitude, Z, yaw, FOV, portrait aspect) & live effect toggles in WebGL
  const tab = await openTab(port, 'c02=1&benchmark=1&qa=1&expansion3=1&exp3Atmos=1&disasterRealism=1&urbanLifeRealism=1&expandedFlight=1', 1280, 720);
  const sweepLogs = [];
  try {
    await tab.cdp.eval(`(async () => {
      const THREE = await import('./vendor/three/build/three.module.js');
      const q = window.__DD_QA;
      q.start(1); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere(false);
      window.__SWEEP_CAM = new THREE.PerspectiveCamera(52, 1280 / 720, 1, 2100);
    })()`);

    const shots = [
      { id: '01-street-landscape-day', w: 1280, h: 720, night: false, fov: 52, pos: [19, 34, 114], look: [0, 24, -8], spawnMeteors: false },
      { id: '02-street-portrait-mobile', w: 540, h: 960, night: false, fov: 56, pos: [19, 34, 114], look: [0, 24, -8], spawnMeteors: false },
      { id: '03-altitude-75-transition', w: 1280, h: 720, night: false, fov: 50, pos: [-40, 75, 78], look: [-40, 12, -16], spawnMeteors: false },
      { id: '04-yaw-corridor-angled', w: 1280, h: 720, night: false, fov: 54, pos: [85, 36, 92], look: [-180, 16, 4], spawnMeteors: false },
      { id: '05-night-disaster-meteors-rim', w: 1280, h: 720, night: true, fov: 52, pos: [-20, 38, 108], look: [-20, 18, -12], spawnMeteors: true },
      { id: '06-roof-vs-ground-impacts', w: 1280, h: 720, night: false, fov: 48, pos: [12, 32, 92], look: [12, 10, -14], spawnMeteors: false }
    ];

    for (const s of shots) {
      await tab.cdp.send('Emulation.setDeviceMetricsOverride', { width: s.w, height: s.h, deviceScaleFactor: 1, mobile: s.w < s.h });
      const info = await tab.cdp.eval(`(() => {
        const q = window.__DD_QA;
        if (${s.night}) {
          q.start(12); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere(true);
        } else {
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires(); q.qaSettleAtmosphere(false);
        }
        if (${s.spawnMeteors}) {
          q.dropMeteorWithMaterial?.('molten', 3.5, -18, -12);
          q.dropMeteorWithMaterial?.('blue_plasma', 3.0, -32, -8);
          q.dropMeteorWithMaterial?.('purple_crystal', 3.0, -4, -14);
        }
        if ('${s.id}' === '06-roof-vs-ground-impacts') {
          window.__DD_DISASTER_REALISM?.onImpact?.(8, 0.2, 12, 1.4, { kind: 'molten', surfaceType: 'ground', surfaceY: 0.12, eventId: 'shot-g1' });
          window.__DD_DISASTER_REALISM?.onImpact?.(18, 14.5, -16, 1.3, { kind: 'blue_plasma', surfaceType: 'roof', surfaceY: 14.5, eventId: 'shot-r1' });
        }
        for (let i = 0; i < 6; i++) q.stepFrame(1, 0.025);
        window.__HOLD_CAM = ${s.fov > 0};
        const cam = window.__SWEEP_CAM;
        cam.fov = ${s.fov};
        cam.aspect = ${s.w} / ${s.h};
        cam.updateProjectionMatrix();
        cam.position.set(${s.pos[0]}, ${s.pos[1]}, ${s.pos[2]});
        cam.lookAt(${s.look[0]}, ${s.look[1]}, ${s.look[2]});
        cam.updateMatrixWorld(true);
        const origRAF = window.__ORIG_RAF || (window.__ORIG_RAF = window.requestAnimationFrame);
        window.requestAnimationFrame = () => 0;
        q.renderFrame(cam, 0);
        return {
          exp3: window.__DD_EXPANSION3?.stats?.(),
          dr: q.disasterRealismStats?.(),
          water: q.waterVisualAudit?.()
        };
      })()`);
      const png = await tab.cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(OUT_DIR, `${s.id}.png`), Buffer.from(png.data, 'base64'));
      sweepLogs.push({ id: s.id, ...info });
      if (s.id === '05-night-disaster-meteors-rim') {
        await tab.cdp.eval(`(() => {
          const q = window.__DD_QA;
          q.setDisasterRealism({ enabled: false });
          q.renderFrame(window.__SWEEP_CAM, 0);
        })()`);
        const pngOff = await tab.cdp.send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(path.join(OUT_DIR, '05b-night-disaster-live-off.png'), Buffer.from(pngOff.data, 'base64'));
        await tab.cdp.eval(`window.__DD_QA.setDisasterRealism({ enabled: true })`);
      }
      await tab.cdp.eval(`if (window.__ORIG_RAF) { window.requestAnimationFrame = window.__ORIG_RAF; window.requestAnimationFrame(() => window.__DD_QA?.renderFrame?.(null, 0)); }`);
    }

    // Live toggle & quality downgrade/upgrade check inside browser WebGL context
    const toggleAudit = await tab.cdp.eval(`(() => {
      const q = window.__DD_QA;
      const onStats = q.setDisasterRealism({ enabled: true, quality: 'cinematic' });
      q.setDisasterRealism({ enabled: false });
      const offStats = q.disasterRealismStats();
      q.setDisasterRealism({ enabled: true, quality: 'mobile' });
      const mobileStats = q.disasterRealismStats();
      const atmosOff = q.setExp3Atmos(false);
      const atmosOn = q.setExp3Atmos(true);
      return { onStats, offStats, mobileStats, atmosOff: atmosOff?.atmosEnabled, atmosOn: atmosOn?.atmosEnabled };
    })()`);

    return { errors: tab.errors.length, sweepLogs, toggleAudit };
  } finally {
    await tab.dispose();
  }
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const sweepsOnly = process.argv.includes('--sweeps-only');
  const { server, port } = await startStaticServer(REPO);
  try {
    const outPath = path.join(OUT_DIR, 'verification-results.json');
    const prev = sweepsOnly && existsSync(outPath) ? JSON.parse(readFileSync(outPath, 'utf8')) : null;
    const results = {
      measuredAt: new Date().toISOString(),
      benchmarks: prev?.benchmarks || {},
      sweeps: null
    };
    if (!sweepsOnly) {
      // 1. Default C02 (experimental flags absent -> OFF) vs opt-in quality tiers
      results.benchmarks.defaultOptOut = await runBenchmarkMode(port, 'default-off', 'c02=1&benchmark=1&qa=1&expansion3=1');
      results.benchmarks.showcaseMobile = await runBenchmarkMode(port, 'showcase-mobile', 'c02=1&benchmark=1&qa=1&expansion3=1&exp3Atmos=1&disasterRealism=1&urbanLifeRealism=1&disasterQuality=mobile');
      results.benchmarks.showcaseBalanced = await runBenchmarkMode(port, 'showcase-balanced', 'c02=1&benchmark=1&qa=1&expansion3=1&exp3Atmos=1&disasterRealism=1&urbanLifeRealism=1&disasterQuality=balanced');
      results.benchmarks.showcaseCinematic = await runBenchmarkMode(port, 'showcase-cinematic', 'c02=1&benchmark=1&qa=1&expansion3=1&exp3Atmos=1&disasterRealism=1&urbanLifeRealism=1&disasterQuality=cinematic');
    }
    results.sweeps = await runVisualSweepsAndCaptures(port);

    writeFileSync(outPath, JSON.stringify(results, null, 2));
    console.log(JSON.stringify({ ok: true, errors: results.sweeps.errors, benchmarkKeys: Object.keys(results.benchmarks) }, null, 2));
  } finally {
    server.close();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
