/**
 * Urban Life & Emergency Response — Multi-Perspective Visual Audit & Screenshot Probe
 *
 * Captures 8 deterministic gameplay views across civilian traffic, emergency responders,
 * helicopters, pedestrians, street furniture, and day/night lighting.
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

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outDir = outIdx >= 0 ? path.resolve(REPO, args[outIdx + 1]) : path.join(REPO, 'docs', 'preview13', 'evidence-urban-life', 'before');
  const rootIdx = args.indexOf('--root');
  const serveRoot = rootIdx >= 0 ? path.resolve(REPO, args[rootIdx + 1]) : REPO;
  const queryArgIdx = args.indexOf('--query');
  const query = queryArgIdx >= 0 ? args[queryArgIdx + 1] : 'c02=1&benchmark=1&qa=1&motion=1&expansion3=1&disasterRealism=1';
  mkdirSync(outDir, { recursive: true });

  const chrome = findChrome();
  const { server, port } = await startStaticServer(serveRoot);
  const userDataDir = path.join(REPO, '.tmp-urban-audit-' + Date.now());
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
      window.__AUDIT_CAM = new THREE.PerspectiveCamera(44, 1280 / 720, 0.5, 2100);
    })()`);

    const scenarios = [
      {
        id: '01-street-traffic-day',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
          q.spawnCar(-14, 10.5, 1, 'sedan');
          q.spawnCar(-2, 14.0, 1, 'bus');
          q.spawnCar(14, 19.0, -1, 'truck');
          q.spawnCar(24, 22.5, -1, 'van');
          for (let i = 0; i < 18; i++) q.stepFrame(1, 0.025);
          const cam = window.__AUDIT_CAM;
          cam.position.set(2, 6.2, 42);
          cam.lookAt(4, 1.2, 13);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '02-emergency-vehicles-day',
        setup: `
          q.start(2); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
          q.igniteAt(6, 5.5, 1.0);
          q.spawnCar(-14, 10.5, 1, 'police');
          q.spawnCar(-2, 10.5, 1, 'ambulance');
          q.spawnCar(14, 14.0, -1, 'firetruck');
          for (let i = 0; i < 20; i++) q.stepFrame(1, 0.025);
          const cam = window.__AUDIT_CAM;
          cam.position.set(-2, 5.8, 38);
          cam.lookAt(1, 1.5, 11);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '03-pedestrians-crosswalk-day',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
          q.move(-10, 18);
          for (let i = 0; i < 24; i++) q.stepFrame(1, 0.03);
          const cam = window.__AUDIT_CAM;
          cam.position.set(-14, 4.5, 22);
          cam.lookAt(-3, 1.3, 4);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '04-helicopters-day',
        setup: `
          q.start(2); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
          q.spawnLevelAsset('helicopter_police');
          q.spawnLevelAsset('helicopter_news');
          q.spawnLevelAsset('helicopter_fire');
          for (let i = 0; i < 16; i++) q.stepFrame(1, 0.025);
          const cam = window.__AUDIT_CAM;
          let targetHeli = null;
          window.__DD_SCENE?.traverse?.((o) => {
            if (!targetHeli && o.userData?.aircraftVariant && o.visible) targetHeli = o;
          });
          if (targetHeli) {
            const p = targetHeli.position;
            cam.position.set(p.x * 0.85, p.y + 2.2, p.z + 11.5);
            cam.lookAt(p.x, p.y, p.z);
          } else {
            cam.position.set(-60, 24, 30);
            cam.lookAt(-76, 21, 0);
          }
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '05-street-furniture-curb',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
          for (let i = 0; i < 12; i++) q.stepFrame(1, 0.025);
          const cam = window.__AUDIT_CAM;
          cam.position.set(-54, 4.2, 25);
          cam.lookAt(-28, 1.4, 5.5);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '06-night-traffic-lights',
        setup: `
          q.start(14); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
          q.spawnCar(-16, 10.5, 1, 'police');
          q.spawnCar(-4, 14.0, 1, 'bus');
          q.spawnCar(12, 19.0, -1, 'ambulance');
          q.spawnCar(22, 22.5, -1, 'firetruck');
          for (let i = 0; i < 22; i++) q.stepFrame(1, 0.025);
          const cam = window.__AUDIT_CAM;
          cam.position.set(-4, 6.4, 42);
          cam.lookAt(2, 1.4, 14);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '07-night-helicopter-searchlight',
        setup: `
          q.start(14); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
          q.spawnLevelAsset('helicopter_police');
          q.spawnLevelAsset('helicopter_chinook');
          q.move(-6, 22);
          for (let i = 0; i < 22; i++) q.stepFrame(1, 0.025);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '08-aerial-living-city',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.qaSettleAtmosphere();
          q.move(-30, 56);
          for (let i = 0; i < 20; i++) q.stepFrame(1, 0.025);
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
          ms: dtMs,
          wave: s.wave,
          cars: q.carsList?.()?.length ?? s.counts?.cars ?? 0,
          helicopters: s.counts?.helicopters ?? 0,
          drawCalls: s.scene?.drawCalls ?? null,
          water: q.waterVisualAudit()?.enabled ?? false,
          urbanStats: q.urbanLifeStats?.() ?? null
        };
      })()`);
      await sleep(90);
      const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(outDir, `${sc.id}.png`), Buffer.from(png.data, 'base64'));
      records.push(info);
    }

    writeFileSync(path.join(outDir, 'audit-metrics.json'), JSON.stringify({ query, errors, records }, null, 2));
    console.log('URBAN LIFE AUDIT COMPLETE:', outDir, 'errors:', errors.length);
    for (const r of records) {
      console.log(`  ${r.id}: wave=${r.wave} cars=${r.cars} helis=${r.helicopters} draws=${r.drawCalls} ms=${r.ms}`);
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
