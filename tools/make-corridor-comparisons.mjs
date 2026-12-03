/**
 * Builds matched Before/After corridor comparison sheets from
 * docs/preview13/evidence-corridor-refinement/{before,after}/.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = path.join(REPO, 'docs', 'preview13', 'evidence-corridor-refinement');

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
  const userDataDir = path.join(REPO, '.tmp-corridor-compare-' + Date.now());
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
        name: 'compare-01-broad-commercial-c02.png',
        rows: [
          { file: '01-mcdonalds-2109-broad.png', label: '2109-21 N Broad (McDonald\'s & West Broad Facing Storefronts)' },
          { file: '02-archwell-cvs-2131-broad.png', label: '2131 N Broad (ArchWell / Former CVS-Rite Aid) & 2152-58 West Broad' },
          { file: '03-autozone-2431-broad.png', label: '2431-45 N Broad (AutoZone Standard-Lit Sign) & 2401-29 Strip' }
        ]
      },
      {
        name: 'compare-02-west-broad-sunoco.png',
        rows: [
          { file: '04-west-broad-commercial-2300.png', label: '2256-2356 N Broad: Storefronts (Dunkin, Cure Pharmacy, Tribe, Eli, Grooming)' },
          { file: '05-west-broad-2500-sunoco.png', label: '2500-2644 N Broad: Strip Storefronts, Bus Garage Bays & Sunoco Pump Canopy' },
          { file: '06-churches-institutions-corridor.png', label: 'Churches & Institutions (Buttress Caps, Gothic Hood Molds, Carnell Hall 12s)' }
        ]
      },
      {
        name: 'compare-03-rowhouses-interiors-lots.png',
        rows: [
          { file: '07-rowhouse-porch-stoop-close.png', label: 'Rowhouse Corridor: Bay/Porch Templates & Grounded Stoops' },
          { file: '08-interior-glazing-storefronts-dusk.png', label: 'Dusk Storefront Translucent Glass, Illuminated Interiors & Upper Blinds' },
          { file: '09-streetscape-lots-alleys-ground.png', label: 'West Broad 2400-2458 Fenced Meadow Parcels, Curbs & Wheel Stops' }
        ]
      },
      {
        name: 'compare-04-gameplay-corridor.png',
        rows: [
          { file: '10-flight-corridor-day.png', label: 'Dragon Flight Day Camera: Playable N Broad Corridor' },
          { file: '11-night-corridor-emergency.png', label: 'Night Corridor: Storefront Interiors, Luminaires & Non-Bloomed Signage' },
          { file: '12-aerial-corridor-overview.png', label: 'High Aerial Corridor Overview: Vacant Gap Reconciled & Continuous Blocks' }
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
          ctx.fillText('BEFORE (architectural-refinement 5ed3581)', pad, y0 + 34);
          ctx.fillStyle = '#86efac';
          ctx.fillText('AFTER (corridor-refinement)', pad * 2 + w, y0 + 34);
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
