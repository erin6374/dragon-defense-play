/**
 * Builds crisp side-by-side Before/After comparison sheets in Edge Canvas
 * directly from captured PNGs in evidence-disaster-realism/{before,after}/.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = path.join(REPO, 'docs', 'preview13', 'evidence-disaster-realism');

function findChrome() {
  for (const p of [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ]) {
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
  const userDataDir = path.join(REPO, '.tmp-compare-' + Date.now());
  mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  const wsUrl = await new Promise((res) => proc.stderr.on('data', (d) => {
    stderr += d;
    const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) res(m[1]);
  }));
  const ts = await (await fetch(`http://127.0.0.1:${new URL(wsUrl).port}/json/list`)).json();
  const cdp = new CDP(ts[0].webSocketDebuggerUrl);
  await cdp.ready;

  const sheets = [
    {
      name: 'compare-01-meteors-and-impacts.png',
      rows: [
        { file: '02-meteor-approaches-day.png', label: 'Day Meteor Entry: Bow-Shock & Plasma Wake' },
        { file: '03-meteor-impact-crater.png', label: 'Street Crater Strike: Shockwave, Magma Rim & Ejecta' }
      ]
    },
    {
      name: 'compare-02-fires-and-destruction.png',
      rows: [
        { file: '04-urban-fires-smoke.png', label: 'Urban Fires: Heated Soot Plumes & Embers' },
        { file: '05-progressive-destruction.png', label: 'Progressive Neighborhood Destruction (55% School)' }
      ]
    },
    {
      name: 'compare-03-aerial-night-finale.png',
      rows: [
        { file: '06-aerial-disaster-day.png', label: 'Aerial Disaster Progression & Sky Smoke Columns' },
        { file: '08-final-wave-armada.png', label: 'Wave 15 Night Colossus Armada & Skyline Coherence' }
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
      ctx.fillStyle = '#0e141f';
      ctx.fillRect(0, 0, cv.width, cv.height);
      const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = src; });
      for (let i = 0; i < rows.length; i++) {
        const y0 = pad + i * (h + head + pad);
        const [ib, ia] = await Promise.all([load(rows[i].before), load(rows[i].after)]);
        ctx.fillStyle = '#e5edf7';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.fillText('BEFORE (16fe8e4b) — ' + rows[i].label, pad, y0 + 24);
        ctx.fillStyle = '#ffd07b';
        ctx.fillText('AFTER (Cinematic Disaster Realism) — ' + rows[i].label, pad * 2 + w, y0 + 24);
        ctx.drawImage(ib, pad, y0 + head, w, h);
        ctx.drawImage(ia, pad * 2 + w, y0 + head, w, h);
      }
      return cv.toDataURL('image/png').split(',')[1];
    })()`);
    writeFileSync(path.join(BASE, sheet.name), Buffer.from(b64Out, 'base64'));
    console.log('Generated comparison sheet:', sheet.name);
  }

  cdp.close();
  proc.kill();
  await new Promise((r) => setTimeout(r, 250));
  const fs = await import('node:fs');
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
}

main().catch((e) => { console.error(e); process.exit(1); });
