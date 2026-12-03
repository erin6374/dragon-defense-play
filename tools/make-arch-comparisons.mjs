/**
 * Builds matched Before/After architectural comparison sheets from
 * docs/preview13/evidence-arch-refinement/{before,after}/.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = path.join(REPO, 'docs', 'preview13', 'evidence-arch-refinement');

function findChrome() {
  for (const p of [
    process.env.CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean)) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Edge/Chrome found');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((r) => this.ws.addEventListener('open', r));
    this.ws.addEventListener('message', (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message));
        else resolve(m.result);
      }
    });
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

async function main() {
  const userDataDir = path.join(REPO, '.tmp-arch-compare-' + Date.now());
  mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  const wsUrl = await new Promise((res) => proc.stderr.on('data', (d) => {
    stderr += d;
    const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) res(m[1]);
  }));
  try {
    const ts = await (await fetch(`http://127.0.0.1:${new URL(wsUrl).port}/json/list`)).json();
    const cdp = new CDP(ts[0].webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: 'data:text/html,<html><body style="margin:0;background:#0f172a"></body></html>' });
    await new Promise((r) => setTimeout(r, 400));

    const sheets = [
      {
        name: 'compare-01-uptown-and-station.png',
        rows: [
          { file: '01-uptown-theater-day.png', label: 'Uptown Theater (2240 N Broad): Ziggurat Peak <= 32.07m & Blind Auditorium' },
          { file: '03-north-broad-station-day.png', label: 'North Broad Station & E.A. Wright Bldg (2601 & 2527 N Broad)' }
        ]
      },
      {
        name: 'compare-02-churches-and-corridor.png',
        rows: [
          { file: '04-broad-churches-day.png', label: 'Evangelistic United Church (2503 N Broad): Removed Fake Cone Steeple' },
          { file: '06-zone-a-corridor-tech-freire.png', label: 'Zone A Broad Corridor: James S. White Hall (White Brick) & Curbs' }
        ]
      },
      {
        name: 'compare-03-lots-and-temple.png',
        rows: [
          { file: '08-street-lots-ground-day.png', label: 'Street-Level Ground Datum, Parking Curb Markings & Vacant Lot Fencing' },
          { file: '09-temple-norris-hillel-day.png', label: 'Temple Campus (Shusterman/Sullivan/Hillel) Zero-Spire & Leaded Glazing' }
        ]
      },
      {
        name: 'compare-04-night-landmarks.png',
        rows: [
          { file: '05-dauphin-churches-day.png', label: 'New Psalmist / Dauphin Churches: Proportionate Corner Belfry & Glazing' },
          { file: '10-uptown-corridor-night.png', label: 'Night Uptown Theater Blade/Marquee, Windows & Emergency Corridor' }
        ]
      }
    ];

    for (const sheet of sheets) {
      const dataRows = sheet.rows.map((r) => ({
        label: r.label,
        before: 'data:image/png;base64,' + readFileSync(path.join(BASE, 'before', r.file)).toString('base64'),
        after: 'data:image/png;base64,' + readFileSync(path.join(BASE, 'after', r.file)).toString('base64')
      }));
      const b64Out = await cdp.eval(`(async () => {
        const rows = ${JSON.stringify(dataRows)};
        const w = 640, h = 360, pad = 16, head = 38;
        const cv = document.createElement('canvas');
        cv.width = w * 2 + pad * 3;
        cv.height = rows.length * (h + head + pad) + pad;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, cv.width, cv.height);
        for (let r = 0; r < rows.length; r++) {
          const y0 = pad + r * (h + head + pad);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 17px system-ui, sans-serif';
          ctx.fillText(rows[r].label, pad, y0 + 20);
          ctx.font = 'bold 13px system-ui, sans-serif';
          ctx.fillStyle = '#fca5a5';
          ctx.fillText('BEFORE (consolidated-showcase d08724b7)', pad, y0 + 34);
          ctx.fillStyle = '#86efac';
          ctx.fillText('AFTER (architectural-refinement)', pad * 2 + w, y0 + 34);
          for (const [col, src] of [[0, rows[r].before], [1, rows[r].after]]) {
            const img = new Image();
            img.src = src;
            await new Promise((res) => { img.onload = res; });
            ctx.drawImage(img, pad + col * (w + pad), y0 + head, w, h);
          }
        }
        return cv.toDataURL('image/png').split(',')[1];
      })()`);
      writeFileSync(path.join(BASE, sheet.name), Buffer.from(b64Out, 'base64'));
      console.log('Wrote comparison:', sheet.name);
    }
    cdp.close();
  } finally {
    proc.kill();
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
