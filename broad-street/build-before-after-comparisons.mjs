/**
 * Generates labeled side-by-side BEFORE (daabb356) vs AFTER (Expansion III)
 * photographic comparison contact sheets using headless Chrome Canvas.
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BEFORE_DIR = path.join(REPO, 'docs/preview13/evidence-v3/before');
const AFTER_DIR = path.join(REPO, 'docs/preview13/evidence-v3/after');
const COMP_DIR = path.join(REPO, 'docs/preview13/evidence-v3/comparisons');
mkdirSync(COMP_DIR, { recursive: true });

const SHEETS = [
  {
    file: 'compare-01-landmarks.png',
    title: 'Expansion III Comparison 01 — Major Landmarks (Uptown Theater, North Broad Station, PMA Elverson)',
    rows: [
      { key: 'street-uptown-theater', label: 'Uptown Theater (2240-48 N Broad St) — Art Deco terracotta, UPTOWN blade, marquee & lamp clearance' },
      { key: 'landmark-north-broad-station', label: 'North Broad Street Station (2601 N Broad St) — Milford granite plinth, 6 Doric columns, classical pediment' },
      { key: 'landmark-military-academy', label: 'Philadelphia Military Academy at Elverson (2118-60 N 13th St) — Gothic bays & open wrought-iron picket fence' }
    ]
  },
  {
    file: 'compare-02-broad-corridor.png',
    title: 'Expansion III Comparison 02 — North Broad Commercial & Institutional Corridor',
    rows: [
      { key: 'street-west-broad', label: 'West Broad Corridor (2250-2330 N Broad) — Storefront bulkheads, mullions, awnings & cold upload elimination' },
      { key: 'corridor-2300-broad', label: '2300-2356 N Broad Commercial Block — Multi-pane sash windows, masonry palettes & rear church gables' },
      { key: 'temple-south-corridor', label: '2000-2042 N Broad & Temple Edge — Individualized brick/stone storefronts & multi-pane upper windows' }
    ]
  },
  {
    file: 'compare-03-churches-viaduct.png',
    title: 'Expansion III Comparison 03 — Churches & Reading Railroad Cut',
    rows: [
      { key: 'church-evangelistic-united', label: 'Evangelistic United Church (2503 N Broad) — Slate gable roof, stone buttresses, framed lancets & belfry spire' },
      { key: 'church-dauphin-cluster', label: 'Dauphin St Churches & Corridor — Party-wall step cleanup, masonry variation & crosswalk intersections' },
      { key: 'viaduct-broad-st', label: 'North Broad & Reading Main Line Cut — Removed grade-crossing tracks; added tunnel portal parapet walls' }
    ]
  },
  {
    file: 'compare-04-rowhouses-aerial.png',
    title: 'Expansion III Comparison 04 — Zone A Rowhouse Streetscape, Night & Aerial',
    rows: [
      { key: 'rowhouse-block-detail', label: 'N Carlisle St Rowhouses — Double-hung sashes, tubular stoop rails, intersection-trimmed sidewalks & Uptown rear' },
      { key: 'night-west-broad', label: 'Night Illumination — Lit Uptown blade/marquee, warm window rooms & streetlamps' },
      { key: 'aerial-facing-south', label: 'South-Facing Aerial — 98% cold frame stall eliminated (58/58 pre-uploaded textures)' }
    ]
  }
];

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Users\\Tech-Erin\\AppData\\Local\\ms-playwright\\chromium-1255\\chrome-win64\\chrome.exe'
  ].filter(Boolean);
  for (const p of candidates) if (existsSync(p)) return p;
  throw new Error('No Chromium executable found');
}

async function run() {
  const html = `<!doctype html><html><body style="margin:0;background:#11181c;color:#fff;font-family:Segoe UI,Arial,sans-serif">
  <canvas id="cv" width="1600" height="1560"></canvas>
  <script>
  window.renderSheet = async function(sheet) {
    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#12191d';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#e9f2f0';
    ctx.font = 'bold 26px Segoe UI, Arial, sans-serif';
    ctx.fillText(sheet.title, 28, 42);
    ctx.font = 'bold 18px Segoe UI, Arial, sans-serif';
    ctx.fillStyle = '#e79e85';
    ctx.fillText('BEFORE — Expansion II (daabb356)', 28, 76);
    ctx.fillStyle = '#9ce6db';
    ctx.fillText('AFTER — Expansion III (work/preview13-neighborhood-expansion-v3)', 812, 76);

    const loadImg = (src) => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });

    for (let i = 0; i < sheet.rows.length; i++) {
      const r = sheet.rows[i];
      const yTop = 94 + i * 484;
      ctx.fillStyle = '#202d34';
      ctx.fillRect(24, yTop, 1552, 468);
      ctx.fillStyle = '#d7e4e1';
      ctx.font = '600 17px Segoe UI, Arial, sans-serif';
      ctx.fillText(r.label, 36, yTop + 26);

      const [bImg, aImg] = await Promise.all([
        loadImg('/before/' + r.key + '.png'),
        loadImg('/after/' + r.key + '.png')
      ]);
      ctx.drawImage(bImg, 32, yTop + 36, 760, 427);
      ctx.drawImage(aImg, 808, yTop + 36, 760, 427);
      ctx.strokeStyle = '#d96f55';
      ctx.lineWidth = 2;
      ctx.strokeRect(32, yTop + 36, 760, 427);
      ctx.strokeStyle = '#53bfa9';
      ctx.strokeRect(808, yTop + 36, 760, 427);
    }
    return cv.toDataURL('image/png');
  };
  </script></body></html>`;

  const server = http.createServer((req, res) => {
    const u = (req.url || '/').split('?')[0];
    if (u === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (u.startsWith('/before/') || u.startsWith('/after/')) {
      const dir = u.startsWith('/before/') ? BEFORE_DIR : AFTER_DIR;
      const fn = u.replace(/^\/(before|after)\//, '');
      const full = path.join(dir, fn);
      if (existsSync(full)) {
        res.writeHead(200, { 'Content-Type': 'image/png' });
        res.end(readFileSync(full));
        return;
      }
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const cdpPort = 9640 + Math.floor(Math.random() * 200);
  const chrome = spawn(findChrome(), [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${process.env.TEMP}\\bsv-cmp-${Date.now()}`,
    '--no-first-run',
    `http://127.0.0.1:${port}/`
  ], { stdio: 'ignore' });

  let ws = null;
  try {
    let tab = null;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 200));
      try {
        const tabs = await fetch(`http://127.0.0.1:${cdpPort}/json`).then((r) => r.json());
        tab = tabs.find((t) => t.type === 'page' && t.url?.includes('127.0.0.1'));
        if (tab) break;
      } catch {}
    }
    ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = r; });
    let id = 1;
    const pending = new Map();
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) {
        pending.get(m.id)(m.result);
        pending.delete(m.id);
      }
    };
    const send = (method, params = {}) => new Promise((res) => {
      const cur = id++;
      pending.set(cur, res);
      ws.send(JSON.stringify({ id: cur, method, params }));
    });
    await send('Runtime.enable');
    for (let i = 0; i < 40; i++) {
      const ok = await send('Runtime.evaluate', { expression: 'Boolean(window.renderSheet)', returnByValue: true });
      if (ok?.result?.value) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    for (const sheet of SHEETS) {
      const res = await send('Runtime.evaluate', {
        expression: `window.renderSheet(${JSON.stringify(sheet)})`,
        returnByValue: true,
        awaitPromise: true
      });
      const dataUrl = res.result?.value;
      const b64 = dataUrl.replace(/^data:image\/png;base64,/, '');
      const outPath = path.join(COMP_DIR, sheet.file);
      writeFileSync(outPath, Buffer.from(b64, 'base64'));
      console.log('SAVED COMPARISON SHEET:', sheet.file);
    }
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill(); } catch {}
    server.close();
  }
}

run().catch((err) => { console.error(err); process.exit(1); });
