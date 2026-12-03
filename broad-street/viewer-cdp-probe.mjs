/**
 * Broad Street Viewer Headless Chrome WebGL CDP Probe & Screenshot Harness
 *
 * Launches an ephemeral static server + headless Chrome (ANGLE D3D11) against
 * `broad-street/mapped.html?scene=1` (or `?scene=1&unbatched=1`) and captures
 * matched camera views + cold/warm GPU timings + memory stats.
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
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.fbx': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.svg': 'image/svg+xml'
};

export const CAMERA_PRESETS = [
  { name: 'street-school', pos: [-238, 12, 46], target: [-238, 10, -22], fov: 50 },
  { name: 'street-uptown-theater', pos: [-268, 15, -6], target: [-299, 13, 18], fov: 54 },
  { name: 'street-west-broad', pos: [-372, 11, -6], target: [-308, 8, 16], fov: 54 },
  { name: 'corridor-2300-broad', pos: [-458, 12, -8], target: [-412, 8, 18], fov: 54 },
  { name: 'temple-south-corridor', pos: [122, 15, -10], target: [76, 9, 24], fov: 54 },
  { name: 'landmark-north-broad-station', pos: [-865, 14, 18], target: [-865, 11, -34], fov: 56 },
  { name: 'viaduct-broad-st', pos: [-885, 16, -2], target: [-980, 7, 2], fov: 54 },
  { name: 'landmark-military-academy', pos: [-132, 20, -88], target: [-132, 9, -153], fov: 52 },
  { name: 'church-evangelistic-united', pos: [-658, 14, 10], target: [-712, 11, -48], fov: 54 },
  { name: 'church-dauphin-cluster', pos: [-360, 14, 12], target: [-360, 10, 135], fov: 54 },
  { name: 'rowhouse-block-detail', pos: [-285, 8.5, 72.2], target: [-370, 6.5, 72.2], fov: 54 },
  { name: 'rear-watts-elevation', pos: [-305, 19, -135], target: [-245, 7, -95], fov: 52 },
  { name: 'aerial-facing-north', pos: [80, 120, -40], target: [-440, 5, 20], fov: 52 },
  { name: 'aerial-facing-south', pos: [-440, 120, 40], target: [80, 5, -25], fov: 52 },
  { name: 'aerial-top-down', pos: [-240, 320, 0], target: [-240, 0, -1], fov: 56 },
  { name: 'night-aerial-broad', pos: [-420, 110, 45], target: [40, 5, -20], night: true, rooms: true, fov: 52 },
  { name: 'night-west-broad', pos: [-268, 15, -6], target: [-299, 13, 18], night: true, rooms: true, fov: 54 },
  { name: 'long-distance-cityscape', pos: [-880, 185, 320], target: [180, 10, -120], fov: 50 }
];

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Users\\Tech-Erin\\AppData\\Local\\ms-playwright\\chromium-1255\\chrome-win64\\chrome.exe'
  ].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Chromium/Chrome/Edge executable found');
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = cleanUrl === '/' ? 'broad-street/mapped.html' : cleanUrl.replace(/^\/+/, '');
    const full = path.resolve(REPO, rel);
    if (!full.startsWith(REPO) || !existsSync(full) || statSync(full).isDirectory()) {
      console.log('[HTTP 404]', req.url, '->', full);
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

async function run() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outDir = outIdx >= 0 ? path.resolve(REPO, args[outIdx + 1]) : path.join(REPO, 'docs/preview13/evidence-v3/after');
  const query = args.includes('--unbatched') ? 'scene=1&unbatched=1' : 'scene=1';
  mkdirSync(outDir, { recursive: true });

  const { server, port } = await startStaticServer();
  const cdpPort = 9420 + Math.floor(Math.random() * 400);
  const userDataDir = path.join(process.env.TEMP || 'C:\\Windows\\Temp', `bsv-cdp-${Date.now()}`);
  const chromePath = findChrome();
  const targetUrl = `http://127.0.0.1:${port}/broad-street/mapped.html?${query}`;

  const chrome = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userDataDir}`,
    '--use-gl=angle',
    '--use-angle=d3d11',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,720',
    targetUrl
  ], { stdio: 'ignore' });

  let ws = null;
  try {
    let pageTab = null;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        const tabs = await fetch(`http://127.0.0.1:${cdpPort}/json`).then((r) => r.json());
        pageTab = tabs.find((t) => t.type === 'page' && t.webSocketDebuggerUrl && t.url?.includes('127.0.0.1'))
          || tabs.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (pageTab) break;
      } catch {}
    }
    if (!pageTab) throw new Error('Timed out waiting for Chrome CDP target');
    console.log('Connected CDP tab:', pageTab.url);

    ws = new WebSocket(pageTab.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    let msgId = 1;
    const runtimeErrors = [];
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const txt = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'unknown';
        runtimeErrors.push(`EXCEPTION: ${txt}`);
        console.error('[CDP EXCEPTION]', txt);
      } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params?.type === 'error' || msg.params?.type === 'warning')) {
        const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        if (msg.params.type === 'error') {
          runtimeErrors.push(`CONSOLE: ${txt}`);
          console.error('[CDP CONSOLE ERROR]', txt);
        }
      } else if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
        const txt = msg.params.entry.text || '';
        if (!txt.includes('404')) {
          runtimeErrors.push(`LOG: ${txt}`);
          console.error('[CDP LOG ERROR]', txt);
        }
      }
    };

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evalJs = async (expression) => {
      const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || 'JS eval exception');
      return res.result?.value;
    };

    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    if (!pageTab.url?.includes('mapped.html')) {
      await send('Page.navigate', { url: targetUrl });
    }

    // Wait for __BSV_QA and __schoolFBXQA
    let ready = false;
    for (let i = 0; i < 160; i++) {
      const state = await evalJs('({ href: location.href, rs: document.readyState, qa: Boolean(window.__BSV_QA?.renderView), fbx: Boolean(window.__schoolFBXQA?.ready), status: document.getElementById("scene-status")?.textContent || "", err: document.getElementById("viewer-runtime-status")?.textContent || "", schoolStatus: document.getElementById("school-model-status")?.textContent || "" })');
      if (state?.qa && state?.fbx) { ready = true; break; }
      if (i % 12 === 11) console.log('Waiting for viewer readiness...', state);
      await new Promise((r) => setTimeout(r, 250));
    }
    if (!ready) throw new Error('Timed out waiting for Broad Street Viewer + FBX readiness');

    // Full-viewport 1280x720 canvas for unobstructed before/after architectural comparisons
    await evalJs(`
      document.body.classList.add('scene-only');
      const canvas = document.getElementById('street');
      if (canvas) {
        canvas.style.position = 'fixed';
        canvas.style.inset = '0';
        canvas.style.width = '100vw';
        canvas.style.height = '100vh';
        canvas.style.zIndex = '9999';
      }
    `);

    const results = [];
    for (const preset of CAMERA_PRESETS) {
      const metrics = await evalJs(`window.__BSV_QA.renderView(${JSON.stringify({
        pos: preset.pos,
        target: preset.target,
        night: Boolean(preset.night),
        rooms: preset.rooms ?? true,
        fov: preset.fov ?? 52,
        warmFrames: 3
      })})`);
      await new Promise((r) => setTimeout(r, 80));
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(outDir, `${preset.name}.png`), Buffer.from(data, 'base64'));
      results.push({ name: preset.name, ...metrics });
      console.log(`${preset.name.padEnd(30)} calls=${String(metrics.renderInfo.calls).padStart(4)} cold=${String(metrics.coldRenderMs).padStart(6)}ms warm=${String(metrics.renderMs).padStart(5)}ms tex=${metrics.memory.textures}`);
    }

    const report = {
      capturedAt: new Date().toISOString(),
      query,
      runtimeErrors,
      results
    };
    writeFileSync(path.join(outDir, 'metrics.json'), JSON.stringify(report, null, 2));
    console.log(`CAPTURED ${results.length} views to ${outDir} (errors=${runtimeErrors.length})`);
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill(); } catch {}
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
