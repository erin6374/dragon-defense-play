/**
 * Expansion III Visual Realism — Multi-Perspective Gameplay Audit & Screenshot Probe
 *
 * Captures 8 deterministic gameplay views (street-level, dragon-flight, north-facing,
 * south-facing, Park13 corridor, aerial overview, deep night flight, deep night aerial)
 * against `work/preview13-expansion3-game-poc` (before) and `work/preview13-expansion3-visual-realism` (after).
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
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
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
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

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outDir = outIdx >= 0 ? path.resolve(REPO, args[outIdx + 1]) : path.join(REPO, 'docs', 'preview13', 'evidence-visual-realism', 'before');
  const queryArgIdx = args.indexOf('--query');
  const query = queryArgIdx >= 0 ? args[queryArgIdx + 1] : 'c02=1&benchmark=1&qa=1&motion=1&expansion3=1';
  mkdirSync(outDir, { recursive: true });

  const chrome = findChrome();
  const { server, port } = await startStaticServer();
  const userDataDir = path.join(REPO, '.tmp-audit-' + Date.now());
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

    // Initialize clean Wave 1 day state & custom capture camera helper
    await cdp.eval(`(async () => {
      const THREE = await import('./vendor/three/build/three.module.js');
      const q = window.__DD_QA;
      q.start(1);
      q.closeCinematic();
      q.cinematicStage('quiet');
      q.clearMeteors();
      q.qaSettleAtmosphere();
      q.stepFrame(1, 0);
      window.__AUDIT_CAM = new THREE.PerspectiveCamera(52, 1280 / 720, 1, 2100);
    })()`);

    const views = [
      { id: '01-street-level-day', type: 'gameplay', wave: 1, move: [-12, 8], steps: 10 },
      { id: '02-dragon-flight-day', type: 'gameplay', wave: 1, move: [-180, 36], steps: 12 },
      { id: '03-north-facing-broad', type: 'camera', wave: 1, pos: [-220, 26, 46], look: [-780, 12, -18] },
      { id: '04-south-facing-broad', type: 'camera', wave: 1, pos: [-280, 32, 46], look: [310, 14, -22] },
      { id: '05-park13-midground', type: 'camera', wave: 1, pos: [-40, 42, 42], look: [-80, 8, -165] },
      { id: '06-aerial-overview', type: 'gameplay', wave: 1, move: [-160, 130], steps: 10 },
      { id: '07-night-street-flight', type: 'gameplay', wave: 14, move: [-160, 34], steps: 10 },
      { id: '08-night-aerial-corridor', type: 'gameplay', wave: 14, move: [-160, 128], steps: 10 }
    ];

    const records = [];
    for (const v of views) {
      const info = await cdp.eval(`(() => {
        const q = window.__DD_QA;
        const currentWave = q.snap().wave;
        if (currentWave !== ${v.wave}) {
          q.start(${v.wave});
          q.closeCinematic();
          q.cinematicStage('quiet');
          q.clearMeteors();
        }
        q.qaSettleAtmosphere();
        if ('${v.type}' === 'gameplay') {
          q.move(${v.move?.[0] ?? 0}, ${v.move?.[1] ?? 30});
          for (let i = 0; i < ${v.steps ?? 8}; i++) q.stepFrame(1, 0.016);
          const t0 = performance.now();
          q.renderFrame(null, 0);
          const ms = +(performance.now() - t0).toFixed(2);
          return { id: '${v.id}', ms, exp3: q.expansion3Stats?.() ?? null, metrics: window.__DD_GAME_METRICS ?? null };
        } else {
          const cam = window.__AUDIT_CAM;
          cam.position.set(${(v.pos || [0, 30, 100]).join(',')});
          cam.lookAt(${(v.look || [0, 10, 0]).join(',')});
          cam.updateMatrixWorld(true);
          const t0 = performance.now();
          q.renderFrame(cam, 0);
          const ms = +(performance.now() - t0).toFixed(2);
          return { id: '${v.id}', ms, exp3: q.expansion3Stats?.() ?? null };
        }
      })()`);
      await sleep(80);
      const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(outDir, `${v.id}.png`), Buffer.from(png.data, 'base64'));
      records.push(info);
    }

    writeFileSync(path.join(outDir, 'audit-metrics.json'), JSON.stringify({ query, errors, records }, null, 2));
    console.log('AUDIT COMPLETE:', outDir, 'errors:', errors.length);
    for (const r of records) {
      console.log(`  ${r.id}: render=${r.ms}ms | visibleSectors=${r.exp3?.visibleSectors} | corridor=${r.exp3?.corridorOccluderVisible}`);
    }
    if (errors.length) throw new Error('Runtime errors: ' + errors.join('; '));
    cdp.close();
  } finally {
    proc.kill();
    server.close();
    await sleep(250);
    try {
      const fs = await import('node:fs');
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
