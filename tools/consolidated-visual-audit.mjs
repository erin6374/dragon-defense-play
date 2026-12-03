/**
 * Consolidated Visual Showcase — 10-Perspective Multi-System Visual Audit
 *
 * Inspects the full accumulated Antigravity chain across:
 *   01-tech-freire-corridor-day
 *   02-north-broad-rowhouses-day
 *   03-south-broad-transition-day
 *   04-park13-west-corridor-day
 *   05-urban-vehicles-close-day
 *   06-pedestrians-parked-curb
 *   07-helicopters-day
 *   08-disaster-impacts-smoke
 *   09-night-emergency-blockade
 *   10-aerial-city-panorama
 *   11-wave15-colossus-finale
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

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outDir = outIdx >= 0 ? path.resolve(REPO, args[outIdx + 1]) : path.join(REPO, 'docs', 'preview13', 'evidence-consolidated', 'before');
  const rootIdx = args.indexOf('--root');
  const serveRoot = rootIdx >= 0 ? path.resolve(REPO, args[rootIdx + 1]) : REPO;
  const queryArgIdx = args.indexOf('--query');
  const query = queryArgIdx >= 0 ? args[queryArgIdx + 1] : 'c02=1&benchmark=1&qa=1&motion=1&expansion3=1';
  mkdirSync(outDir, { recursive: true });

  const chrome = findChrome();
  const { server, port } = await startStaticServer(serveRoot);
  const userDataDir = path.join(REPO, '.tmp-consolidated-audit-' + Date.now());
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
      window.__AUDIT_CAM = new THREE.PerspectiveCamera(48, 1280 / 720, 0.5, 2100);
    })()`);

    const scenarios = [
      {
        id: '01-tech-freire-corridor-day',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          q.move(-6, 12);
          for (let i = 0; i < 12; i++) q.stepFrame(1, 0.016);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '02-north-broad-rowhouses-day',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          for (let i = 0; i < 10; i++) q.stepFrame(1, 0.016);
          const cam = window.__AUDIT_CAM;
          cam.position.set(-220, 26, 46);
          cam.lookAt(-760, 12, -16);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '03-south-broad-transition-day',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          for (let i = 0; i < 10; i++) q.stepFrame(1, 0.016);
          const cam = window.__AUDIT_CAM;
          cam.position.set(-260, 30, 46);
          cam.lookAt(300, 14, -20);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '04-park13-west-corridor-day',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          for (let i = 0; i < 10; i++) q.stepFrame(1, 0.016);
          const cam = window.__AUDIT_CAM;
          cam.position.set(-40, 42, 42);
          cam.lookAt(-80, 8, -165);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '05-urban-vehicles-close-day',
        setup: `
          q.start(2); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          q.spawnCar(-14, 10.5, 1, 'police');
          q.spawnCar(-2, 14.0, 1, 'bus');
          q.spawnCar(12, 19.0, -1, 'firetruck');
          q.spawnCar(24, 22.5, -1, 'ambulance');
          for (let i = 0; i < 18; i++) q.stepFrame(1, 0.025);
          const cam = window.__AUDIT_CAM;
          cam.position.set(0, 6.2, 42);
          cam.lookAt(2, 1.3, 13);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '06-pedestrians-parked-curb',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          q.move(-10, 18);
          for (let i = 0; i < 20; i++) q.stepFrame(1, 0.028);
          const cam = window.__AUDIT_CAM;
          cam.position.set(-54, 4.4, 26);
          cam.lookAt(-26, 1.4, 5.2);
          cam.updateMatrixWorld(true);
          q.renderFrame(cam, 0);
        `
      },
      {
        id: '07-helicopters-day',
        setup: `
          q.start(2); q.closeCinematic(); q.clearMeteors();
          q.qaSettleAtmosphere();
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
        id: '08-disaster-impacts-smoke',
        setup: `
          q.start(4); q.closeCinematic(); q.clearMeteors();
          q.qaSettleAtmosphere();
          q.move(-8, 22);
          q.igniteBlock();
          q.igniteAt(-4, 6.5, 0.5);
          q.igniteAt(12, 8.5, -1.0);
          q.addCraterAt(6, 17, 4.8, { size: 4.8, isMassive: true });
          q.spawnTestMeteorAt(-22, 16, 10, 4.0, 'molten');
          q.spawnTestMeteorAt(18, 15, 9, 3.6, 'flaming');
          q.spawnNearBolide(-12, 38);
          for (let i = 0; i < 65; i++) q.stepFrame(1, 0.03);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '09-night-emergency-blockade',
        setup: `
          q.start(14); q.closeCinematic(); q.clearMeteors();
          q.qaSettleAtmosphere();
          q.spawnCar(-16, 10.5, 1, 'police');
          q.spawnCar(-4, 14.0, 1, 'bus');
          q.spawnCar(12, 19.0, -1, 'ambulance');
          q.spawnCar(22, 22.5, -1, 'firetruck');
          q.spawnLevelAsset('helicopter_police');
          q.igniteAt(-8, 7.2, 0.2);
          q.move(-10, 22);
          for (let i = 0; i < 24; i++) q.stepFrame(1, 0.025);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '10-aerial-city-panorama',
        setup: `
          q.start(1); q.closeCinematic(); q.clearMeteors(); q.extinguishAllFires();
          q.qaSettleAtmosphere();
          q.move(-150, 128);
          for (let i = 0; i < 14; i++) q.stepFrame(1, 0.018);
          q.renderFrame(null, 0);
        `
      },
      {
        id: '11-wave15-colossus-finale',
        setup: `
          q.start(15); q.closeCinematic();
          q.qaSettleAtmosphere();
          q.move(0, 36);
          q.stageBossForVisualQA();
          q.spawnTestMeteorAt(-26, 22, 10, 4.4, 'molten');
          q.spawnTestMeteorAt(24, 20, 10, 4.0, 'blue_plasma');
          for (let i = 0; i < 18; i++) q.stepFrame(1, 0.022);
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
        const m = window.__DD_GAME_METRICS || {};
        return {
          id: '${sc.id}',
          ms: dtMs,
          wave: s.wave,
          drawCalls: s.scene?.drawCalls ?? m.drawCalls ?? null,
          triangles: s.scene?.triangles ?? null,
          geometries: s.scene?.geometries ?? null,
          textures: s.scene?.textures ?? null,
          programs: s.scene?.programs ?? null,
          cars: q.carsList?.()?.length ?? s.counts?.cars ?? 0,
          helicopters: s.counts?.helicopters ?? 0,
          water: q.waterVisualAudit()?.enabled ?? false,
          exp3VisibleSectors: q.expansion3Stats?.()?.visibleSectors ?? null,
          urbanStats: q.urbanLifeStats?.() ?? null,
          disasterStats: q.disasterRealismStats?.() ?? null
        };
      })()`);
      await sleep(90);
      const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(outDir, `${sc.id}.png`), Buffer.from(png.data, 'base64'));
      records.push(info);
    }

    writeFileSync(path.join(outDir, 'audit-metrics.json'), JSON.stringify({ query, errors, records }, null, 2));
    if (args.includes('--diag')) {
      const breakdown = await cdp.eval(`(async () => {
        const THREE = await import('./vendor/three/build/three.module.js');
        const q = window.__DD_QA, sc = window.__DD_SCENE;
        const cam = window.__AUDIT_CAM;
        cam.position.set(-260, 30, 46); cam.lookAt(300, 14, -20); cam.updateMatrixWorld(true);
        q.renderFrame(cam, 0);
        const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        const byTop = {};
        function walk(o, top) {
          if (!o.visible) return;
          if ((o.isMesh || o.isLine || o.isSprite || o.isPoints) && o.geometry) {
            let inF = true;
            if (o.frustumCulled) {
              if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
              inF = frustum.intersectsSphere(o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld));
            }
            if (inF) byTop[top] = (byTop[top] || 0) + 1;
          }
          for (const c of o.children || []) walk(c, top);
        }
        sc.updateMatrixWorld(true);
        for (const ch of sc.children) {
          const top = ch.name || ch.type || 'root';
          if (ch.name === 'Group' || !ch.name) walk(ch, top);
          else if (ch.children.length > 20) {
            for (const sub of ch.children) walk(sub, ch.name + ' > ' + (sub.name || sub.type));
          } else walk(ch, top);
        }
        return {
          southCalls: q.snap().scene.drawCalls,
          topContributors: Object.entries(byTop).sort((a, b) => b[1] - a[1]).slice(0, 25)
        };
      })()`);
      writeFileSync(path.join(outDir, 'draw-breakdown.json'), JSON.stringify(breakdown, null, 2));
      console.log('TOP SOUTH DRAW CONTRIBUTORS:');
      for (const [k, v] of breakdown.topContributors.slice(0, 12)) console.log(`  ${k}: ${v}`);
    }
    console.log('CONSOLIDATED VISUAL AUDIT COMPLETE:', outDir, 'errors:', errors.length);
    for (const r of records) {
      console.log(`  ${r.id}: wave=${r.wave} draws=${r.drawCalls} tris=${r.triangles} progs=${r.programs} ms=${r.ms} water=${r.water}`);
    }
    if (errors.length) throw new Error('Runtime errors: ' + errors.join('; '));
    cdp.close();
  } finally {
    proc.kill();
    server.close();
    await sleep(250);
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
