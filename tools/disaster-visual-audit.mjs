/**
 * Cinematic Disaster Visual Realism — Multi-Scene Audit & Screenshot Probe
 *
 * Captures 9 deterministic gameplay disaster views:
 *   01-ordinary-flight-day
 *   02-meteor-approaches-day
 *   03-meteor-impact-crater
 *   04-urban-fires-smoke
 *   05-progressive-destruction
 *   06-aerial-disaster-day
 *   07-night-fires-meteors
 *   08-final-wave-armada
 *   09-night-aerial-skyline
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

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outDir = outIdx >= 0 ? path.resolve(REPO, args[outIdx + 1]) : path.join(REPO, 'docs', 'preview13', 'evidence-disaster-realism', 'before');
  const queryArgIdx = args.indexOf('--query');
  const query = queryArgIdx >= 0 ? args[queryArgIdx + 1] : 'c02=1&benchmark=1&qa=1&motion=1&expansion3=1';
  mkdirSync(outDir, { recursive: true });

  const chrome = findChrome();
  const { server, port } = await startStaticServer();
  const userDataDir = path.join(REPO, '.tmp-disaster-audit-' + Date.now());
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
      window.__AUDIT_CAM = new THREE.PerspectiveCamera(52, 1280 / 720, 1, 2100);
    })()`);

    const scenarios = [
      {
        id: '01-ordinary-flight-day',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          q.move(-18, 22);
          for (let i = 0; i < 12; i++) q.stepFrame(1, 0.016);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '02-meteor-approaches-day',
        setup: `
          q.start(2); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          q.move(-6, 26);
          q.spawnTestMeteorAt(-28, 12, 10, 4.2, 'molten');
          q.spawnTestMeteorAt(-8, 18, 8, 3.6, 'flaming');
          q.spawnTestMeteorAt(14, 15, 11, 3.8, 'molten');
          q.spawnTestMeteorAt(34, 10, 6, 3.0, 'blue_plasma');
          q.spawnNearBolide(-14, 42);
          for (let i = 0; i < 22; i++) q.stepFrame(1, 0.025);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '03-meteor-impact-crater',
        setup: `
          q.start(2); q.closeCinematic(); q.clearMeteors();
          q.qaSettleAtmosphere();
          q.move(4, 14);
          q.addCraterAt(6, 17, 5.2, { size: 5.0, isMassive: true });
          q.impactProfileAt(6, 0.6, 17, 4.4, 'molten');
          q.triggerBrickDustBurst(6, 1.4, 17, 1.8);
          for (let i = 0; i < 5; i++) q.stepFrame(1, 0.022);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '04-urban-fires-smoke',
        setup: `
          q.start(4); q.closeCinematic(); q.clearMeteors();
          q.qaSettleAtmosphere();
          q.move(-10, 22);
          q.igniteBlock();
          q.igniteAt(-4, 6.5, 0.5);
          q.igniteAt(8, 9.5, -1.0);
          q.igniteAt(-28, 7.5, -2.0);
          q.igniteAt(26, 8.0, -1.5);
          for (let i = 0; i < 95; i++) q.stepFrame(1, 0.035);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '05-progressive-destruction',
        setup: `
          q.start(2); q.closeCinematic(); q.clearMeteors();
          q.qaSettleAtmosphere();
          q.move(-14, 24);
          q.impactAt(-4, 0.4, 12);
          q.impactAt(6, 0.4, 16);
          q.damageSchool(0.45);
          q.impactNeighborhood('north-brick');
          q.damageNorthBroad(0, 0.55);
          q.damageNorthBroad(1, 0.65);
          q.addCraterAt(-16, 17, 4.4, { size: 4.4 });
          q.addCraterAt(14, 17, 4.0, { size: 4.0 });
          q.igniteAt(-4, 6.0, 0.2);
          q.igniteAt(18, 7.2, -1.2);
          q.igniteAt(-32, 8.0, -2.0);
          for (let i = 0; i < 95; i++) q.stepFrame(1, 0.035);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '06-aerial-disaster-day',
        setup: `
          q.qaSettleAtmosphere();
          q.igniteAt(42, 8.5, -2.0);
          q.igniteAt(-54, 7.5, -2.5);
          q.move(-42, 62);
          for (let i = 0; i < 75; i++) q.stepFrame(1, 0.035);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '07-night-fires-meteors',
        setup: `
          q.start(14); q.closeCinematic(); q.clearMeteors();
          q.qaSettleAtmosphere();
          q.move(-12, 26);
          q.igniteBlock();
          q.igniteAt(-2, 7.0, 0.5);
          q.igniteAt(18, 8.2, -1.0);
          q.addCraterAt(8, 17, 5.0, { size: 5.2, isMassive: true });
          q.spawnTestMeteorAt(-26, 16, 9, 4.4, 'molten');
          q.spawnTestMeteorAt(12, 14, 11, 3.9, 'flaming');
          q.spawnTestMeteorAt(36, 12, 7, 3.2, 'blue_plasma');
          for (let i = 0; i < 24; i++) q.stepFrame(1, 0.025);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '08-final-wave-armada',
        setup: `
          q.start(15); q.closeCinematic();
          q.qaSettleAtmosphere();
          q.move(0, 38);
          q.stageBossForVisualQA();
          q.spawnTestMeteorAt(-28, 22, 10, 4.6, 'molten');
          q.spawnTestMeteorAt(26, 20, 10, 4.2, 'blue_plasma');
          for (let i = 0; i < 18; i++) q.stepFrame(1, 0.022);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '09-night-aerial-skyline',
        setup: `
          q.start(14); q.closeCinematic(); q.clearMeteors();
          q.qaSettleAtmosphere();
          q.igniteBlock();
          q.igniteAt(-10, 8.0, 0.5);
          q.igniteAt(24, 9.0, -1.5);
          q.addCraterAt(-4, 17, 5.2, { size: 5.0 });
          q.move(-85, 68);
          for (let i = 0; i < 75; i++) q.stepFrame(1, 0.035);
          q.renderFrame(null, 0);
        `
      }
    ];

    const records = [];
    for (const sc of scenarios) {
      const info = await cdp.eval(`(() => {
        const q = window.__DD_QA;
        const t0 = performance.now();
        ${sc.setup}
        const dtMs = +(performance.now() - t0).toFixed(2);
        const s = q.snap();
        return {
          id: '${sc.id}',
          setupAndRenderMs: dtMs,
          wave: s.wave,
          schoolHp: s.schoolHp,
          meteors: q.meteorsList().length,
          fires: q.getFiresCount(),
          smoke: q.getSmokeStats(),
          water: q.waterVisualAudit(),
          exp3: q.expansion3Stats?.() ?? null,
          disasterRealism: q.disasterRealismStats?.() ?? null,
          drawCalls: s.drawCalls ?? window.__DD_GAME_METRICS?.drawCalls ?? null
        };
      })()`);
      await sleep(90);
      const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(outDir, `${sc.id}.png`), Buffer.from(png.data, 'base64'));
      records.push(info);
    }

    writeFileSync(path.join(outDir, 'audit-metrics.json'), JSON.stringify({ query, errors, records }, null, 2));
    console.log('DISASTER VISUAL AUDIT COMPLETE:', outDir, 'errors:', errors.length);
    for (const r of records) {
      console.log(`  ${r.id}: wave=${r.wave} meteors=${r.meteors} fires=${r.fires} smokePuffs=${r.smoke?.smokePuffs} water=${r.water?.enabled} ms=${r.setupAndRenderMs}`);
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
