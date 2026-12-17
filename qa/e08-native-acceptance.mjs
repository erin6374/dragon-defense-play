/**
 * Evaluation08 Native RTX 3060 D3D11 Acceptance, Stress & 17-Wave Benchmark Suite
 * Covers Items 6, 7, 8, 9, 10:
 *   - 5 Evaluation08 Chapter Acceptance scenarios (Ch1..Ch5 across Waves 1..17)
 *   - 6 Focused Stress scenarios (4 transports, combined ground military, gunships, fighters+BG, orbital, W17 recOFF/recON)
 *   - Reusable directly against DD03's future combined candidate:
 *       node qa/e08-native-acceptance.mjs <targetDirOrUrl> <outDir> [label]
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { loadScenarioCorpus, validateScenarioCorpus, mulberry32ScriptSource } from './fc-scenario-library.mjs';

import fsSync from 'node:fs';
const pwCandidates = [
  process.env.PLAYWRIGHT_MODULE,
  'C:/Users/Tech-Erin/AppData/Local/DragonDefense-HardwareQA/playwright-1.56.1/node_modules/playwright-core/index.mjs',
  path.resolve('tools/.integration-qa-runtime/node_modules/playwright/index.mjs'),
  'C:/Users/12672/.gemini/antigravity/scratch/qa-runner/node_modules/playwright-core/index.mjs'
].filter(Boolean);
const pwPath = pwCandidates.find(p => fsSync.existsSync(p)) || pwCandidates[0];
const { chromium } = await import(pathToFileURL(pwPath).href);

const targetArg = process.argv[2] || path.resolve('.');
const outDir = process.argv[3] || path.resolve('docs/evidence/e08-acceptance');
const label = process.argv[4] || 'e08-compat-head';
await fs.mkdir(outDir, { recursive: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const corpus = loadScenarioCorpus(path.resolve(__dirname, 'scenarios/e08-17wave-scenarios.json'));
validateScenarioCorpus(corpus);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.bin': 'application/octet-stream',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm'
};

let server = null;
let baseUrl = targetArg;
if (!/^https?:\/\//i.test(targetArg)) {
  const rootDir = path.resolve(targetArg);
  server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname === '/__qa_upload' || u.pathname === '/__game_telemetry' || u.pathname === '/favicon.ico') {
        req.resume();
        res.writeHead(204).end();
        return;
      }
      let rel = decodeURIComponent(u.pathname);
      if (rel === '/') rel = '/index.html';
      const full = path.join(rootDir, rel);
      const buf = await fs.readFile(full);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(buf);
    } catch {
      if (new URL(req.url, 'http://127.0.0.1').pathname === '/PACKAGE-MANIFEST.json') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('{"source":"qa-workspace"}');
        return;
      }
      res.writeHead(404).end();
    }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${server.address().port}/`;
}

const REPORT = {
  schemaVersion: 'e08-acceptance-1.0',
  label,
  target: targetArg,
  timestampUTC: new Date().toISOString(),
  renderer: null,
  resolution: '1280x720',
  errors: [],
  chapters: {},
  stress: {},
  cumulativeBench17: {}
};

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browser = await chromium.launch({
  executablePath: edgePath,
  headless: true,
  args: ['--headless=new', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=d3d11']
});

async function runScenario(sc, mode = 'standard') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.addInitScript(mulberry32ScriptSource(sc.seed));
  page.on('pageerror', e => REPORT.errors.push(`${sc.id}/${mode} pageerror: ${e}`));
  page.on('console', m => { if (m.type() === 'error') REPORT.errors.push(`${sc.id}/${mode} console: ${m.text()}`); });

  const leadWave = sc.waves[0];
  await page.goto(`${baseUrl}?qa=1&benchmark=1&fps=0&graphics=${sc.preset}&startWave=${leadWave}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__DD_COMBINED_READY === true && window.__DD_QA?.snap?.().renderVisibility?.actualSchoolOverlayReady, null, { timeout: 90000 });

  const init = await page.evaluate(cfg => {
    const q = window.__DD_QA;
    const assertOk = (res, label) => {
      if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
        throw new Error(`${label} failed: ${res.error || JSON.stringify(res)}`);
      }
      return res;
    };
    q.setMusicMuted(true);
    q.setSfxMuted(true);
    assertOk(q.start(cfg.wave), `q.start(${cfg.wave})`);
    assertOk(q.closeCinematic?.(), 'closeCinematic');
    assertOk(q.qaSettleAtmosphere(), 'qaSettleAtmosphere');
    q.setCameraPan?.(0);
    const gl = window.__DD_RENDERER.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

    if (cfg.stressType === 'four-transports-night' || cfg.chapter === 3) {
      assertOk(q.igniteBlock?.(), 'igniteBlock');
      assertOk(q.spawnMeteorBarrage?.(4, 14, -10), 'spawnMeteorBarrage');
      assertOk(q.move(0, 22), 'move');
      for (let k = 0; k < 5 && !(q.evacuationStats?.()?.lighting?.washVisible); k++) q.advanceSimulation?.(120);
      q.renderFrame?.(null, 0.05);
    } else if (cfg.stressType === 'combined-ground-military' || cfg.chapter === 4) {
      assertOk(q.spawnMeteorBarrage?.(6, 0, -12), 'spawnMeteorBarrage');
      assertOk(q.move(10, 24), 'move');
    } else if (cfg.chapter === 2) {
      q.spawnHelicopter?.(1);
      q.spawnPoliceDrone?.(7, -12);
      q.spawnPoliceDrone?.(7, 10);
      q.spawnPoliceDrone?.(7, 22);
      assertOk(q.move(0, 18), 'move');
    } else if (cfg.stressType === 'gunship-formations' || cfg.chapter === 5 || cfg.stressType === 'fighter-circuits-background' || cfg.stressType === 'full-finale-rec-ab') {
      q.spawnGunship?.(16, -24);
      q.spawnGunship?.(16, 22);
      assertOk(q.activatePowerup?.('mega_fire_breath'), 'activatePowerup');
      assertOk(q.spawnMeteorBarrage?.(6, 0, -10), 'spawnMeteorBarrage');
      assertOk(q.move(0, 30), 'move');
    } else if (cfg.stressType === 'orbital-combat') {
      assertOk(q.activatePowerup?.('mega_fire_breath'), 'activatePowerup');
      assertOk(q.move(-18, 336), 'move');
      q.setCameraPan?.(-14);
    } else {
      assertOk(q.spawnMeteorBarrage?.(4, 0, -8), 'spawnMeteorBarrage');
      assertOk(q.move(0, 22), 'move');
    }
    const s = q.snap();
    const failedLogs = (s.lastErrors || []).filter(e => e && e.ok === false);
    if (failedLogs.length) throw new Error('QA init nested lastErrors: ' + JSON.stringify(failedLogs));
    if (!s.active || s.wave !== cfg.wave) throw new Error(`Incomplete init: active=${s.active}, wave=${s.wave}, expected=${cfg.wave}`);
    if (cfg.wave >= 17 && !s.encounterGates?.bossSpawned) throw new Error('W17 init incomplete: bossSpawned=false');
    return { renderer, snapWave: s.wave, bossSpawned: s.encounterGates?.bossSpawned ?? false };
  }, { wave: leadWave, chapter: sc.chapter, stressType: sc.stressType });
  if (!REPORT.renderer) REPORT.renderer = init.renderer;

  await page.waitForTimeout(1200);
  if (mode === 'recON') {
    await page.evaluate(() => { window.__DD_CAPTURE.start(); });
    await page.waitForTimeout(250);
  }
  await page.evaluate(id => { window.__DD_BENCHMARK.start(id); }, `${sc.id}-${mode}`);

  const steps = mode === 'recON' || mode === 'recOFF' ? 5 : 3;
  for (let i = 0; i < steps; i++) {
    await page.evaluate(({ st, wave, stressType }) => {
      const q = window.__DD_QA;
      if (stressType === 'orbital-combat') {
        q.move(-24 + Math.sin(st) * 32, 336);
      } else {
        q.move(Math.sin(st * 1.1) * 20, wave >= 15 ? 30 : 20);
      }
      if (st % 2 === 1 && wave >= 5) q.spawnMeteorBarrage?.(2, 0, -10);
    }, { st: i, wave: leadWave, stressType: sc.stressType });
    await page.waitForTimeout(900);
  }

  const bench = await page.evaluate(() => window.__DD_BENCHMARK.stop());
  const state = await page.evaluate(() => {
    const q = window.__DD_QA;
    const snap = q.snap();
    const failedLogs = (snap.lastErrors || []).filter(e => e && e.ok === false);
    if (failedLogs.length) throw new Error('QA post-run nested lastErrors: ' + JSON.stringify(failedLogs));
    return {
      evac: q.evacuationStats?.(),
      drones: q.policeDrones?.(),
      gunships: q.gunships?.(),
      military: q.militaryCounts?.(),
      bg: q.backgroundBattle?.(),
      orbital: q.orbitalStats?.(),
      draws: window.__DD_RENDERER.info.render.calls,
      tris: window.__DD_RENDERER.info.render.triangles,
      lighting: snap.lighting,
      lastErrorsCount: failedLogs.length
    };
  });

  if (mode === 'recON') await page.evaluate(() => window.__DD_CAPTURE.stop());
  const shotName = `${sc.id}-${mode}.png`;
  await page.screenshot({ path: path.join(outDir, shotName) });
  await ctx.close();
  return { bench, state, screenshot: shotName };
}

try {
  for (const sc of corpus.scenarios) {
    if (sc.kind === 'chapter-acceptance') {
      REPORT.chapters[sc.id] = await runScenario(sc, 'standard');
    } else if (sc.benchmarkRecPair) {
      REPORT.cumulativeBench17.recOFF = await runScenario(sc, 'recOFF');
      REPORT.cumulativeBench17.recON = await runScenario(sc, 'recON');
    } else {
      REPORT.stress[sc.id] = await runScenario(sc, 'stress');
    }
  }
  const summarize = row => row ? {
    fps: row.bench?.fps,
    p50Ms: row.bench?.p50FrameMs,
    p95Ms: row.bench?.p95FrameMs,
    maxMs: row.bench?.maxFrameMs,
    draws: row.state?.draws,
    tris: row.state?.tris
  } : null;
  await fs.writeFile(path.join(outDir, `${label}-acceptance-report.json`), JSON.stringify(REPORT, null, 2));
  console.log(JSON.stringify({
    label,
    renderer: REPORT.renderer,
    chapters: Object.fromEntries(Object.entries(REPORT.chapters).map(([k, v]) => [k, summarize(v)])),
    stress: Object.fromEntries(Object.entries(REPORT.stress).map(([k, v]) => [k, summarize(v)])),
    recOFF: summarize(REPORT.cumulativeBench17.recOFF),
    recON: summarize(REPORT.cumulativeBench17.recON),
    errors: REPORT.errors
  }, null, 2));
  if (REPORT.errors.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
  server?.close();
}
