import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EV_DIR = path.join(REPO, 'docs', 'preview13', 'evidence-visual-realism');
const OUT_DIR = path.join(EV_DIR, 'comparisons');

const PLATES = [
  {
    name: 'compare-01-corridors.png',
    title: 'North & South Broad St Corridors — Eliminated West-Broad Wasteland via Smooth Eye-Wedge Aperture',
    pairs: [
      ['before/03-north-facing-broad.png', 'BEFORE (de804b0d): Binary Corridor Hide (Blank West Corridor)', 'after/03-north-facing-broad.png', 'AFTER: Perspective Eye-Wedge + Tower Facades'],
      ['before/04-south-facing-broad.png', 'BEFORE: Empty West Corridor Looking South', 'after/04-south-facing-broad.png', 'AFTER: Complete West Broad Frontage + Horizon Haze']
    ]
  },
  {
    name: 'compare-02-street-flight.png',
    title: 'Street-Level & Dragon Flight — Glazing, Masonry Weathering, Palette & Sightline Clarity',
    pairs: [
      ['before/01-street-level-day.png', 'BEFORE: Street-Level Play', 'after/01-street-level-day.png', 'AFTER: Weathered Masonry, Glazing & Horizon Depth'],
      ['before/02-dragon-flight-day.png', 'BEFORE: Dragon Flight (Flat Slab Roofs/Green)', 'after/02-dragon-flight-day.png', 'AFTER: Penthouses, Roof Parapets & Multi-Lobe Trees']
    ]
  },
  {
    name: 'compare-03-aerial-midground.png',
    title: 'Midground Transition & Aerial Perspective — Organic Parks, Rooflines & Skyline Blend',
    pairs: [
      ['before/05-park13-midground.png', 'BEFORE: Midground Flat Extrusions & Bright Tar', 'after/05-park13-midground.png', 'AFTER: Partitioned Flanks, Dark Slate & Aerial Scatter'],
      ['before/06-aerial-overview.png', 'BEFORE: Neon Green Lawn Pads & Hard Horizon Edge', 'after/06-aerial-overview.png', 'AFTER: Mottled Urban Turf, Penthouses & Haze']
    ]
  },
  {
    name: 'compare-04-night-cityscape.png',
    title: 'Nighttime Coherence — Seeded Warm/Cool Emissive Windows, Uptown Marquee & Horizon Blend (0 Extra Lights)',
    pairs: [
      ['before/07-night-street-flight.png', 'BEFORE: Night Street Flight (Dark Midground)', 'after/07-night-street-flight.png', 'AFTER: Warm/Cool City Windows & Night Haze'],
      ['before/08-night-aerial-corridor.png', 'BEFORE: Night Aerial (Windows Culled >380m)', 'after/08-night-aerial-corridor.png', 'AFTER: Illuminated Citywide Corridors to Skyline']
    ]
  }
];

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

function plateHtml(plate) {
  return `<!doctype html><html><meta charset="utf-8"><body style="margin:0;background:#0e1522;color:#eef5ff;font-family:system-ui,sans-serif;padding:18px;box-sizing:border-box;">
    <h2 style="margin:0 0 12px 0;font-size:20px;color:#bde2ff">${plate.title}</h2>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
      ${plate.pairs.map(([bImg, bCap, aImg, aCap]) => `
        <div style="background:#162235;padding:8px;border-radius:8px;border:1px solid #355072;">
          <div style="font-size:13px;font-weight:700;margin-bottom:6px;color:#ffb4a8">${bCap}</div>
          <img src="/${bImg}" style="width:100%;display:block;border-radius:4px">
        </div>
        <div style="background:#162235;padding:8px;border-radius:8px;border:1px solid #355072;">
          <div style="font-size:13px;font-weight:700;margin-bottom:6px;color:#8ef5c4">${aCap}</div>
          <img src="/${aImg}" style="width:100%;display:block;border-radius:4px">
        </div>
      `).join('')}
    </div></body></html>`;
}

function startServer() {
  const server = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
    if (clean.startsWith('plate/')) {
      const idx = Number(clean.split('/')[1]);
      if (PLATES[idx]) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(plateHtml(PLATES[idx]));
        return;
      }
    }
    const full = path.resolve(EV_DIR, clean);
    if (!full.startsWith(EV_DIR) || !existsSync(full) || statSync(full).isDirectory()) {
      res.writeHead(404); res.end('404'); return;
    }
    res.writeHead(200, { 'Content-Type': full.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8' });
    res.end(readFileSync(full));
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ server, port: server.address().port })));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const { server, port } = await startServer();
  const chrome = findChrome();
  const userDataDir = path.join(REPO, '.tmp-cmp-' + Date.now());
  mkdirSync(userDataDir, { recursive: true });

  const proc = spawn(chrome, [
    '--headless=new', '--disable-gpu-sandbox', '--window-size=1600,980',
    '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let stderr = '';
  const wsReady = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('DevTools timeout')), 15000);
    proc.stderr.on('data', (c) => {
      stderr += c.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    });
  });

  try {
    const browserWs = await wsReady;
    const p = new URL(browserWs).port;
    const targets = await (await fetch(`http://127.0.0.1:${p}/json/list`)).json();
    const ws = new WebSocket((targets.find((t) => t.type === 'page') || targets[0]).webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));
    let id = 1;
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const my = id++;
      const onMsg = (ev) => {
        const m = JSON.parse(String(ev.data));
        if (m.id === my) {
          ws.removeEventListener('message', onMsg);
          if (m.error) reject(new Error(m.error.message));
          else resolve(m.result);
        }
      };
      ws.addEventListener('message', onMsg);
      ws.send(JSON.stringify({ id: my, method, params }));
    });
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 980, deviceScaleFactor: 1, mobile: false });

    for (let idx = 0; idx < PLATES.length; idx++) {
      const plate = PLATES[idx];
      await send('Page.navigate', { url: `http://127.0.0.1:${port}/plate/${idx}` });
      for (let w = 0; w < 40; w++) {
        await sleep(80);
        const ready = await send('Runtime.evaluate', {
          expression: `Array.from(document.images).length === 4 && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)`,
          returnByValue: true
        });
        if (ready.result?.value) break;
      }
      await sleep(100);
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(OUT_DIR, plate.name), Buffer.from(shot.data, 'base64'));
      console.log('Generated', plate.name);
    }
    ws.close();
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

main().catch((e) => { console.error(e); process.exit(1); });
