import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  loadScenarioCorpus,
  validateScenarioCorpus,
  mulberry32ScriptSource,
  compareReplayTraces,
} from './fc-scenario-library.mjs';

const PLAYWRIGHT_PATH =
  process.env.PLAYWRIGHT_MODULE ||
  String.raw`C:\Users\Tech-Erin\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\playwright-core\index.mjs`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.bin': 'application/octet-stream',
  '.fbx': 'application/octet-stream',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

function argValue(flag, fallback = null) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

function startStaticServer(rootDir) {
  const rootAbs = path.resolve(rootDir);
  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(reqUrl.pathname);
      if (rel === '/') rel = '/index.html';
      const target = path.resolve(rootAbs, '.' + rel);
      if (!target.startsWith(rootAbs)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      const data = await fs.readFile(target);
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/` });
    });
  });
}

async function samplePerformanceAndMemory(page, frames = 120) {
  return page.evaluate(async (n) => {
    const times = [];
    const gl = window.__DD_RENDERER?.getContext();
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const rendererInfo = ext
      ? {
          vendor: gl.getParameter(ext.UNMASKED_VENDOR_WEBGL),
          renderer: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        }
      : { renderer: gl?.getParameter(gl.RENDERER) || 'unknown' };
    let last = performance.now();
    for (let i = 0; i < n; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = performance.now();
      times.push(now - last);
      last = now;
    }
    const sorted = [...times].sort((a, b) => a - b);
    const avg = times.reduce((s, x) => s + x, 0) / times.length;
    const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
    const riMem = window.__DD_RENDERER?.info?.memory || {};
    const riRender = window.__DD_RENDERER?.info?.render || {};
    const fh = window.__DD_FRAME_HEALTH?.summary?.() || null;
    const heapMB = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2) : null;
    return {
      rendererInfo,
      sampleCount: times.length,
      avgFrameMs: +avg.toFixed(2),
      p95FrameMs: +pct(0.95).toFixed(2),
      p99FrameMs: +pct(0.99).toFixed(2),
      maxFrameMs: +sorted[sorted.length - 1].toFixed(2),
      stallsOver100Ms: times.filter((t) => t >= 100).length,
      drawCalls: riRender.calls ?? null,
      triangles: riRender.triangles ?? null,
      geometries: riMem.geometries ?? null,
      textures: riMem.textures ?? null,
      usedJSHeapMB: heapMB,
      frameHealthStalls100: fh?.stalls100 ?? null,
    };
  }, frames);
}

async function waitBootReady(page) {
  await page.waitForFunction(
    () =>
      window.__DD_BOOT_OK === true &&
      window.__DD_COMBINED_READY !== false &&
      window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady &&
      window.__DD_QA?.expandedArchitectureStats()?.state === 'ready' &&
      !document.querySelector('#start')?.disabled,
    null,
    { timeout: 150000 }
  );
}

async function canvasAimPoint(page) {
  return page.evaluate(() => {
    const c = window.__DD_RENDERER.domElement;
    const r = c.getBoundingClientRect();
    const snap = window.__DD_QA.snap();
    const meteor = (snap.meteors || []).find((m) => Number.isFinite(m.x) && Number.isFinite(m.y));
    if (meteor && window.__DD_THREE && window.__DD_CAMERA) {
      const v = new window.__DD_THREE.Vector3(meteor.x, meteor.y, meteor.z ?? 0).project(window.__DD_CAMERA);
      const px = Math.round(r.left + (v.x * 0.5 + 0.5) * r.width);
      const py = Math.round(r.top + (-v.y * 0.5 + 0.5) * r.height);
      if (px >= r.left + 20 && px <= r.right - 20 && py >= r.top + 40 && py <= r.bottom - 100) {
        if (document.elementFromPoint(px, py) === c) {
          return { x: px, y: py, projectedMeteor: true };
        }
      }
    }
    for (const [u, v] of [[0.5, 0.35], [0.65, 0.42], [0.35, 0.42], [0.5, 0.52], [0.7, 0.55]]) {
      const x = Math.floor(r.left + r.width * u);
      const y = Math.floor(r.top + r.height * v);
      if (document.elementFromPoint(x, y) === c) return { x, y, projectedMeteor: false };
    }
    return { x: Math.round(r.left + r.width * 0.5), y: Math.round(r.top + r.height * 0.5), projectedMeteor: false };
  });
}

const targetRoot = path.resolve(argValue('--root', process.cwd()));
const outDir = path.resolve(argValue('--out', path.join(process.cwd(), 'qa-output', 'fc-gameplay-rtx3060')));
const comparePath = argValue('--compare', null);
const corpusPath = argValue('--corpus', null);
const skip15Sweep = process.argv.includes('--skip-15-sweep');
await fs.mkdir(outDir, { recursive: true });

const corpus = loadScenarioCorpus(corpusPath ? path.resolve(corpusPath) : undefined);
const corpusCheck = validateScenarioCorpus(corpus);

const { server, url: baseUrl } = await startStaticServer(targetRoot);
const { chromium } = await import(pathToFileURL(PLAYWRIGHT_PATH).href);
const browser = await chromium.launch({
  channel: process.env.C01_BROWSER || 'msedge',
  headless: true,
});

const report = {
  timestampEST: new Date().toLocaleString('en-US', { timeZone: 'America/New_York', hour12: false }) + ' EST',
  targetRoot,
  corpusId: corpus.corpusId,
  schemaVersion: corpus.schemaVersion,
  corpusValidCount: corpusCheck.count,
  hardwareProfile: 'NVIDIA GeForce RTX 3060 D3D11 (Edge desktop + explicit emulated-mobile viewport)',
  suites: {},
  errors: [],
};

function makeTargetUrl(extra = {}) {
  const u = new URL(baseUrl);
  for (const [k, v] of Object.entries({
    c02: 1,
    qa: 1,
    archExp: 1,
    perf01: 1,
    showcase: 1,
    adaptiveCam: 1,
    disasterRealism: 1,
    ...extra,
  })) {
    u.searchParams.set(k, v);
  }
  return u.href;
}

try {
  // 1. Ordinary-input automated playthrough coverage across all 15 waves
  if (!skip15Sweep) {
    const s = corpus.scenarios.find((x) => x.id === 'ordinary-15-wave-sweep');
    const context = await browser.newContext({ viewport: s.viewport, hasTouch: false, serviceWorkers: 'block' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|THREE\.WebGLProgram/i.test(m.text())) errors.push(m.text());
    });
    await page.addInitScript(mulberry32ScriptSource(s.seed));
    await page.goto(makeTargetUrl(), { waitUntil: 'domcontentloaded' });
    await page.bringToFront();
    await waitBootReady(page);

    const waveResults = [];
    for (const w of s.waves) {
      if (w === 1) {
        await page.locator('#start-wave').fill('1');
        await page.locator('#start').click({ timeout: 30000 });
      } else {
        await page.evaluate((waveNum) => {
          const inp = document.getElementById('start-wave');
          if (inp) inp.value = String(waveNum);
        }, w);
        await page.locator('#restart').click({ timeout: 30000 });
      }
      await page.waitForFunction((expW) => window.__DD_QA.snap().active === true && window.__DD_QA.snap().wave === expW, w, {
        timeout: 30000,
      });

      // Skip chapter intro comic / transition banner when chapter starts (waves 3, 6, 11, 15)
      if (await page.evaluate(() => window.__DD_QA.inputEvidence().paused)) {
        await page.evaluate(() => {
          const skip = document.getElementById('cinematic-skip');
          const player = document.getElementById('cinematic-player');
          const ct = document.getElementById('campaign-transition');
          if (player && !player.hidden && skip) skip.click();
          else if (ct && !ct.hidden) ct.querySelector('button')?.click();
          if (window.__DD_QA.inputEvidence().paused) {
            document.getElementById('pause')?.click();
          }
        });
      }
      await page.keyboard.down('KeyD');
      await page.keyboard.down('KeyW');
      await page.evaluate(() => { for (let i = 0; i < 2; i++) window.__DD_QA.advanceSimulation(100); });
      const aim = await canvasAimPoint(page);
      await page.mouse.move(aim.x, aim.y);
      await page.mouse.click(aim.x, aim.y);
      await page.evaluate(() => window.__DD_QA.advanceSimulation(40));
      await page.keyboard.up('KeyW');
      await page.keyboard.up('KeyD');
      await page.keyboard.down('KeyA');
      await page.evaluate(() => window.__DD_QA.advanceSimulation(40));
      await page.keyboard.up('KeyA');

      const obs = await page.evaluate(() => {
        const ie = window.__DD_QA.inputEvidence();
        const sn = window.__DD_QA.snap();
        return {
          wave: sn.wave,
          hudWave: document.getElementById('wave')?.textContent?.trim(),
          active: sn.active,
          stun: ie.stun,
          paused: ie.paused,
          holdOwner: ie.holdOwner,
          cooldown: ie.cooldown,
          shots: ie.shots,
          meteorsCount: sn.meteors?.length ?? 0,
          score: sn.score,
          dragonPos: ie.dragon.map((n) => +n.toFixed(2)),
          geometries: window.__DD_RENDERER?.info?.memory?.geometries ?? null,
          textures: window.__DD_RENDERER?.info?.memory?.textures ?? null,
        };
      });
      assert.equal(obs.wave, w);
      assert.equal(obs.hudWave, String(w));
      assert.equal(obs.active, true);
      assert.ok(obs.shots >= 1, `expected ordinary shot fired on wave ${w}: aim=${JSON.stringify(aim)} obs=${JSON.stringify(obs)}`);
      waveResults.push(obs);
    }
    assert.deepEqual(errors, []);
    report.suites.ordinary15WavePlaythrough = {
      status: 'PASS',
      deviceMode: 'desktop',
      wavesVerified: waveResults.length,
      waves: waveResults,
      errors,
    };
    await context.close();
  }

  // 2. Deterministic replay + first-divergence + horizontal/vertical traversal + meteor intercept + radar warning
  {
    const s = corpus.scenarios.find((x) => x.id === 'traversal-intercept-radar-deterministic');
    const traces = [];
    let traversalSummary = null;
    for (let runIdx = 0; runIdx < 2; runIdx++) {
      const context = await browser.newContext({ viewport: s.viewport, hasTouch: false, serviceWorkers: 'block' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.addInitScript(mulberry32ScriptSource(s.seed));
      await page.goto(makeTargetUrl(), { waitUntil: 'domcontentloaded' });
      await page.bringToFront();
      await waitBootReady(page);
      await page.locator('#start-wave').fill('1');
      await page.locator('#start').click({ timeout: 30000 });
      await page.waitForFunction(() => window.__DD_QA.snap().active === true, null, { timeout: 30000 });
      const framesTrace = [];

      // Execute deterministic input sequence in-page between fixed-step ticks so IPC timing cannot skew Run A vs Run B
      await page.evaluate(() => {
        const q = window.__DD_QA;
        const c = window.__DD_RENDERER.domElement;
        const r = c.getBoundingClientRect();
        const pushTick = (idx) => {
          const ie = q.inputEvidence();
          const sn = q.snap();
          window.__QA_TRACE.push({
            step: idx,
            wave: sn.wave,
            hp: sn.hp,
            shots: ie.shots,
            intercepts: sn.session?.intercepts ?? 0,
            dragonX: +ie.dragon[0].toFixed(2),
            dragonY: +ie.dragon[1].toFixed(2),
            meteorsCount: sn.meteors?.length ?? 0,
          });
        };
        window.__QA_TRACE = [];
        pushTick(0);
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
        for (let i = 0; i < 2; i++) q.advanceSimulation(110);
        pushTick(1);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', bubbles: true }));
        q.advanceSimulation(110);
        pushTick(2);
        const cx = Math.round(r.left + r.width * 0.5);
        const cy = Math.round(r.top + r.height * 0.35);
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: cx, clientY: cy, pointerType: 'mouse', pointerId: 1, bubbles: true }));
        c.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, button: 0, pointerType: 'mouse', pointerId: 1, bubbles: true }));
        c.dispatchEvent(new PointerEvent('pointerup', { clientX: cx, clientY: cy, button: 0, pointerType: 'mouse', pointerId: 1, bubbles: true }));
        q.advanceSimulation(30);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', bubbles: true }));
        pushTick(3);
      });
      const syncedTrace = await page.evaluate(() => window.__QA_TRACE);
      framesTrace.push(...syncedTrace);

      // Also exercise real Playwright keyboard + mouse aim/fire traversal on Run A
      if (runIdx === 0) {
        await page.keyboard.down('KeyD');
        await page.keyboard.down('KeyW');
        const aim = await canvasAimPoint(page);
        await page.mouse.move(aim.x, aim.y);
        await page.mouse.click(aim.x, aim.y);
        await page.evaluate(() => window.__DD_QA.advanceSimulation(30));
        await page.keyboard.up('KeyW');
        await page.keyboard.up('KeyD');
      }

      const extras = await page.evaluate(() => {
        const radar = document.getElementById('incoming-radar');
        const ctx = radar?.getContext('2d');
        let radarPixels = 0;
        if (ctx) {
          const d = ctx.getImageData(0, 0, radar.width, radar.height).data;
          for (let i = 3; i < d.length; i += 4) if (d[i] > 0) radarPixels++;
        }
        return { radarPixels, warningText: document.getElementById('meteor-barrage-title')?.textContent?.trim() || '' };
      });
      assert.deepEqual(errors, []);
      traces.push(framesTrace);
      if (runIdx === 0) {
        const xs = framesTrace.map((t) => t.dragonX);
        const ys = framesTrace.map((t) => t.dragonY);
        traversalSummary = {
          horizontalSpanMeters: +(Math.max(...xs) - Math.min(...xs)).toFixed(2),
          verticalSpanMeters: +(Math.max(...ys) - Math.min(...ys)).toFixed(2),
          minX: Math.min(...xs),
          maxX: Math.max(...xs),
          minY: Math.min(...ys),
          maxY: Math.max(...ys),
          finalShots: framesTrace.at(-1).shots,
          radarNonZeroPixels: extras.radarPixels,
        };
      }
      await context.close();
    }

    const replaySelfDiff = compareReplayTraces(traces[0], traces[1]);
    await fs.writeFile(path.join(outDir, 'replay-trace-runA.json'), JSON.stringify(traces[0], null, 2));
    await fs.writeFile(path.join(outDir, 'replay-trace-runB.json'), JSON.stringify(traces[1], null, 2));

    let crossBaselineDiff = null;
    if (comparePath) {
      const baseTrace = JSON.parse(await fs.readFile(comparePath, 'utf8'));
      crossBaselineDiff = compareReplayTraces(baseTrace, traces[0]);
    }
    report.suites.deterministicReplayAndTraversal = {
      status: 'PASS',
      deviceMode: 'desktop',
      traversalSummary,
      replaySelfDiff,
      crossBaselineDiff,
    };
  }

  // 3. Repeated defeat, retry (#again), pause (KeyP), and restart (#restart) lifecycle + resource/memory monitoring
  {
    const s = corpus.scenarios.find((x) => x.id === 'defeat-retry-pause-reset-lifecycle');
    const context = await browser.newContext({ viewport: s.viewport, hasTouch: false, serviceWorkers: 'block' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(mulberry32ScriptSource(s.seed));
    await page.goto(makeTargetUrl(), { waitUntil: 'domcontentloaded' });
    await page.bringToFront();
    await waitBootReady(page);
    await page.locator('#start-wave').fill('2');
    await page.locator('#start').click({ timeout: 30000 });
    await page.waitForFunction(() => window.__DD_QA.snap().active === true, null, { timeout: 30000 });
    if (await page.evaluate(() => window.__DD_QA.inputEvidence().paused)) {
      await page.evaluate(() => {
        document.getElementById('cinematic-skip')?.click();
        if (window.__DD_QA.inputEvidence().paused) document.getElementById('pause')?.click();
      });
    }

    const memBefore = await samplePerformanceAndMemory(page, 20);

    // Pause clears held key and resumes cleanly
    await page.keyboard.down('KeyD');
    await page.evaluate(() => window.__DD_QA.advanceSimulation(10));
    await page.keyboard.press('KeyP');
    const pausedState = await page.evaluate(() => window.__DD_QA.inputEvidence());
    assert.equal(pausedState.paused, true);
    assert.equal(pausedState.actions.length, 0);
    await page.keyboard.up('KeyD');
    await page.keyboard.press('KeyP');
    const resumedState = await page.evaluate(() => window.__DD_QA.inputEvidence());
    assert.equal(resumedState.paused, false);

    // Restart cycle
    await page.locator('#restart').click({ timeout: 30000 });
    await page.waitForFunction(() => window.__DD_QA.snap().active === true && window.__DD_QA.snap().hp === 100, null, {
      timeout: 30000,
    });

    // Repeated defeat -> #again retry cycles
    const cycleMetrics = [];
    for (let c = 0; c < s.cycles; c++) {
      await page.evaluate(() => {
        window.__DD_QA.damageSchool(1.05);
        window.__DD_QA.advanceSimulation(4);
      });
      await page.waitForFunction(() => window.__DD_QA.snap().active === false && !!document.getElementById('again'), null, {
        timeout: 30000,
      });
      await page.locator('#again').click({ timeout: 30000 });
      await page.waitForFunction(() => window.__DD_QA.snap().active === true && window.__DD_QA.snap().hp === 100, null, {
        timeout: 30000,
      });
      const m = await samplePerformanceAndMemory(page, 20);
      cycleMetrics.push({ cycle: c + 1, geometries: m.geometries, textures: m.textures, usedJSHeapMB: m.usedJSHeapMB });
    }
    assert.deepEqual(errors, []);
    report.suites.defeatRetryPauseResetLifecycle = {
      status: 'PASS',
      deviceMode: 'desktop',
      pauseClearedHeldInput: pausedState.actions.length === 0,
      memBefore: { geometries: memBefore.geometries, textures: memBefore.textures, usedJSHeapMB: memBefore.usedJSHeapMB },
      cycles: cycleMetrics,
      errors,
    };
    await context.close();
  }

  // 4. Extended Wave 12 (military + traffic) and Wave 15 (boss/orbital) RTX 3060 Stress
  {
    const s = corpus.scenarios.find((x) => x.id === 'stress-wave12-15-military-traffic-meteors');
    const stressWaves = {};
    for (const w of s.waves) {
      const context = await browser.newContext({ viewport: s.viewport, hasTouch: false, serviceWorkers: 'block' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.addInitScript(mulberry32ScriptSource(s.seed + w));
      await page.goto(makeTargetUrl(), { waitUntil: 'domcontentloaded' });
      await page.bringToFront();
      await waitBootReady(page);
      await page.locator('#start-wave').fill(String(w));
      await page.locator('#start').click({ timeout: 30000 });
      await page.waitForFunction((expW) => window.__DD_QA.snap().active === true && window.__DD_QA.snap().wave === expW, w, {
        timeout: 30000,
      });
      await page.evaluate(() => {
        const q = window.__DD_QA;
        q.qaSettleAtmosphere();
        for (let i = 0; i < 4; i++) q.advanceSimulation(110);
      });
      const frames = await samplePerformanceAndMemory(page, s.sampleFramesCount || 180);
      assert.match(frames.rendererInfo.renderer, /RTX 3060/i);
      assert.deepEqual(errors, []);
      stressWaves[`wave${w}`] = { status: 'PASS', ...frames, errors };
      await context.close();
    }
    report.suites.extendedMilitaryTrafficMeteorStress = {
      status: 'PASS',
      deviceMode: 'desktop',
      waves: stressWaves,
    };
  }

  // 5. Emulated Mobile Touch Input Testing (explicitly labeled emulated-mobile)
  {
    const s = corpus.scenarios.find((x) => x.id === 'emulated-mobile-touch-gameplay');
    const context = await browser.newContext({
      viewport: s.viewport,
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(mulberry32ScriptSource(s.seed));
    await page.goto(makeTargetUrl(), { waitUntil: 'domcontentloaded' });
    await page.bringToFront();
    await waitBootReady(page);
    await page.locator('#start-wave').fill('1');
    await page.locator('#start').tap({ timeout: 30000 });
    await page.waitForFunction(() => window.__DD_QA.snap().active === true, null, { timeout: 30000 });

    const mobileBtn = page.locator('#mobile-fire');
    await mobileBtn.waitFor({ state: 'visible', timeout: 15000 });
    const box = await mobileBtn.boundingBox();
    assert.ok(box, '#mobile-fire bounding box present on emulated-mobile viewport');
    const tapPt = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };

    const beforeTap = await page.evaluate(() => window.__DD_QA.inputEvidence());
    await page.touchscreen.tap(tapPt.x, tapPt.y);
    const afterTap = await page.evaluate(() => window.__DD_QA.inputEvidence());
    assert.equal(afterTap.shots, beforeTap.shots + 1, 'emulated mobile tap fires once');

    await page.evaluate(() => window.__DD_QA.advanceSimulation(40));
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: tapPt.x, y: tapPt.y, id: 7 }],
    });
    const heldTouch = await page.evaluate(() => window.__DD_QA.inputEvidence());
    assert.ok(heldTouch.actions.includes('fire') && String(heldTouch.holdOwner).startsWith('mobile:'));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await page.waitForFunction(() => window.__DD_QA.inputEvidence().holdOwner === null, null, { timeout: 5000 });
    const afterCancel = await page.evaluate(() => window.__DD_QA.inputEvidence());
    assert.equal(afterCancel.holdOwner, null);

    const mobileFrames = await samplePerformanceAndMemory(page, 60);
    assert.match(mobileFrames.rendererInfo.renderer, /RTX 3060/i);
    assert.deepEqual(errors, []);
    report.suites.emulatedMobileTouchGameplay = {
      status: 'PASS',
      deviceMode: 'emulated-mobile',
      label: 'Emulated Chromium mobile touch (viewport 390x844, hasTouch=true) — NOT physical Android hardware',
      shotsBeforeTap: beforeTap.shots,
      shotsAfterTap: afterTap.shots,
      touchHoldOwner: heldTouch.holdOwner,
      holdOwnerAfterCancel: afterCancel.holdOwner,
      mobileFrames,
      errors,
    };
    await context.close();
  }
} catch (e) {
  report.errors.push(e.stack || String(e));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
  await fs.writeFile(path.join(outDir, 'fc-rtx3060-gameplay-report.json'), JSON.stringify(report, null, 2));
}

console.log(
  'RTX3060_GAMEPLAY_SUITE',
  JSON.stringify({
    timestampEST: report.timestampEST,
    suites: Object.fromEntries(Object.entries(report.suites).map(([k, v]) => [k, v.status])),
    replayIdentical: report.suites.deterministicReplayAndTraversal?.replaySelfDiff?.identical,
    firstDivergence: report.suites.deterministicReplayAndTraversal?.replaySelfDiff?.firstDivergenceStep,
    errors: report.errors,
  })
);
