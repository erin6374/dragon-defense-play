import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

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
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function sampleFrames(page, count = 90) {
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
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    const max = sorted[sorted.length - 1];
    const m = window.__DD_GAME_METRICS || {};
    const ri = window.__DD_RENDERER?.info?.render || {};
    return {
      rendererInfo,
      sampleCount: times.length,
      avgFrameMs: +avg.toFixed(2),
      p95FrameMs: +p95.toFixed(2),
      maxFrameMs: +max.toFixed(2),
      drawCalls: m.drawCalls ?? ri.calls ?? null,
      triangles: m.triangles ?? ri.triangles ?? null,
      fps: m.fps ?? +(1000 / avg).toFixed(1),
    };
  }, count);
}

const targetRoot = argValue('--root', process.cwd());
const explicitUrl = argValue('--url', null);
const outDir = path.resolve(argValue('--out', path.join(process.cwd(), 'qa-output', 'fc-rtx3060')));
await fs.mkdir(outDir, { recursive: true });

let srv = null;
let baseUrl = explicitUrl;
if (!baseUrl) {
  srv = await startStaticServer(targetRoot);
  baseUrl = srv.url;
}

const { chromium } = await import(pathToFileURL(PLAYWRIGHT_PATH).href);
const browser = await chromium.launch({
  channel: process.env.C01_BROWSER || 'msedge',
  headless: true,
});

const report = {
  timestampEST: new Date().toLocaleString('en-US', { timeZone: 'America/New_York', hour12: false }) + ' EST',
  targetRoot: path.resolve(targetRoot),
  checks: {},
  errors: [],
};

async function openWave(waveNum, extraQuery = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|THREE\.WebGLProgram/i.test(m.text())) errors.push(m.text());
  });
  const u = new URL(baseUrl);
  for (const [k, v] of Object.entries({
    c02: 1,
    qa: 1,
    a04Family: 1,
    archExp: 1,
    perf01: 1,
    showcase: 1,
    adaptiveCam: 1,
    disasterRealism: 1,
    ...extraQuery,
  })) {
    u.searchParams.set(k, v);
  }
  await page.goto(u.href, { waitUntil: 'domcontentloaded' });
  await page.bringToFront();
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
  if (waveNum !== 1) {
    await page.locator('#start-wave').fill(String(waveNum));
  }
  await page.locator('#start').click({ timeout: 30000 });
  await page.waitForFunction(() => window.__DD_QA.snap().active === true, null, { timeout: 30000 });
  return { page, errors };
}

try {
  // 1. Wave 1 Daylight: FC-G01 / G02 / G04 / G05 / G06 / G07 / G10 / G11 + Full Corridor Stress
  {
    const { page, errors } = await openWave(1);
    const startup = await page.evaluate(() => {
      const q = window.__DD_QA;
      return {
        r02: q.showcaseAuthoredStats().r02,
        archIds: q.expandedArchitectureStats().renderedIds.length,
        water: q.waterVisualAudit().enabled,
        startup: q.combinedStartup(),
        hud: {
          hasLives: !!document.getElementById('lives'),
          hasDragonHealthGauge: !!document.getElementById('dragon-health') || !!document.getElementById('dragon-hp'),
          hasSchoolShieldGauge: !!document.getElementById('school-shield') || !!document.getElementById('shield-bar'),
          hasRadarCanvas: !!document.getElementById('incoming-radar'),
        },
      };
    });
    const requireR02 = process.argv.includes('--require-r02');
    if (requireR02 || startup.r02) {
      assert.equal(startup.r02?.enabled, true);
      assert.equal(startup.r02?.replaced, 1007);
    }
    assert.equal(startup.archIds, 8517);
    assert.equal(startup.water, false);
    assert.equal(startup.hud.hasRadarCanvas, true);

    // Advance 5.5s via 3 x 110 ticks (advanceSimulation caps each call at 120 ticks)
    await page.evaluate(() => {
      const q = window.__DD_QA;
      for (let i = 0; i < 3; i++) q.advanceSimulation(110);
      q.stepFrame(4, 0.05);
    });
    const wave1Obs = await page.evaluate(() => {
      const q = window.__DD_QA;
      const cars = q.getCars().map((c) => c.root?.position?.x).filter(Number.isFinite);
      const det = q.simulationDetails();
      const pedX = det.pedestrians.map((p) => p.x).filter(Number.isFinite);
      const radar = document.getElementById('incoming-radar');
      const ctx = radar?.getContext('2d');
      let radarNonZero = 0;
      if (ctx) {
        const d = ctx.getImageData(0, 0, radar.width, radar.height).data;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) radarNonZero++;
      }
      const urban = q.showcaseUrbanStats();
      const snap = q.snap();
      const meteors = (snap.meteors || []).map((m) => ({
        x: m.x, y: m.y, z: m.z, size: m.size, stage: m.encounterStage ?? null,
      }));
      return {
        carCount: cars.length,
        carSpanX: cars.length ? [+Math.min(...cars).toFixed(1), +Math.max(...cars).toFixed(1)] : null,
        pedCount: pedX.length,
        pedSpanX: pedX.length ? [+Math.min(...pedX).toFixed(1), +Math.max(...pedX).toFixed(1)] : null,
        totalParked: urban?.totalParked ?? 0,
        visibleParked: urban?.visibleParked ?? 0,
        radarNonZeroPixels: radarNonZero,
        activeMeteorsCount: meteors.length,
        activeMeteorsSample: meteors.slice(0, 6),
        cameraY: +window.__DD_CAMERA.position.y.toFixed(2),
      };
    });

    // Horizontal + vertical flight traversal stress (-160m -> 0 -> +160m, height 10 -> 95)
    await page.evaluate(() => {
      const q = window.__DD_QA;
      q.toggleFreeFlight(true);
      window.__DD_CAMERA.position.set(-160, 22, 110);
      q.stepFrame(4, 0.05);
      window.__DD_CAMERA.position.set(160, 90, 120);
      q.stepFrame(4, 0.05);
      window.__DD_CAMERA.position.set(0, 32, 110);
      q.toggleFreeFlight(false);
    });

    // Trigger surface impact + fire + repair verification (FC-G06 / G07)
    await page.evaluate(() => {
      const q = window.__DD_QA;
      const getDisaster = () => (q.disasterRealismStats ?? q.showcaseDisasterStats)?.();
      q.igniteAt(0, 8, -20);
      q.spawnTestMeteorAt(0, 55, -16, 1.4, 'iron');
      for (let i = 0; i < 10 && getDisaster().spawnCounts.fire === 0; i++) q.stepFrame(1, 0.05);
    });
    const fireCount = await page.evaluate(() => (window.__DD_QA.disasterRealismStats ?? window.__DD_QA.showcaseDisasterStats)().spawnCounts.fire);
    assert.ok(fireCount > 0, 'expected fireCount > 0');
    await page.screenshot({ path: path.join(outDir, 'day_corridor_stress.png') });
    const dayFrames = await sampleFrames(page, 120);
    assert.match(dayFrames.rendererInfo.renderer, /RTX 3060/i);
    await page.evaluate(() => window.__DD_QA.repairAllBuildings());
    const afterRepairFire = await page.evaluate(() => (window.__DD_QA.disasterRealismStats ?? window.__DD_QA.showcaseDisasterStats)().spawnCounts.fire);
    assert.equal(afterRepairFire, 0);
    assert.deepEqual(errors, []);

    report.checks.wave1Daylight = {
      status: 'PASS',
      startup,
      wave1Obs,
      fireCount,
      afterRepairFire,
      dayFrames,
      errors,
    };
    await page.close();
  }

  // 2. Wave 12 Night + Chapter 3 Military Occupation Stress (FC-G03 / G08 / G09 / G10)
  {
    const { page, errors } = await openWave(12);
    await page.evaluate(() => {
      const q = window.__DD_QA;
      q.qaSettleAtmosphere();
      q.spawnHelicopter(0);
      q.advanceSimulation(240);
      q.stepFrame(6, 0.05);
    });
    const nightObs = await page.evaluate(() => {
      const q = window.__DD_QA;
      const atmo = q.qaSettleAtmosphere();
      let visibleBeams = 0;
      let maxBeamStrength = 0;
      let rotorDiscs = 0;
      window.__DD_SCENE.traverse((o) => {
        if (o.userData?.rotorBlurDisc) rotorDiscs++;
        if (o.userData?.headlightBeam) {
          if (o.userData.headlightBeam.visible) visibleBeams++;
          const s = o.userData.headlightBeam.material?.uniforms?.strength?.value ?? 0;
          if (s > maxBeamStrength) maxBeamStrength = s;
        }
      });
      const det = q.simulationDetails();
      return {
        darkness: atmo?.result?.darkness ?? atmo?.darkness ?? 0,
        carCount: det.cars.length,
        militaryInCars: det.cars.filter((c) => !c.fireTruck && !c.ambulance && !c.police && !c.bus).length,
        visibleBeams,
        maxBeamStrength: +maxBeamStrength.toFixed(4),
        rotorDiscs,
        rescueStats: q.helicopterRescue(),
      };
    });
    await page.screenshot({ path: path.join(outDir, 'night_military_stress.png') });
    const nightFrames = await sampleFrames(page, 120);
    assert.match(nightFrames.rendererInfo.renderer, /RTX 3060/i);
    assert.ok(nightObs.darkness >= 0.8);
    assert.deepEqual(errors, []);

    report.checks.wave12NightMilitary = {
      status: 'PASS',
      nightObs,
      nightFrames,
      errors,
    };
    await page.close();
  }
} catch (e) {
  report.errors.push(e.stack || String(e));
  process.exitCode = 1;
} finally {
  await browser.close();
  if (srv) srv.server.close();
  await fs.writeFile(path.join(outDir, 'fc-g01-g11-rtx-report.json'), JSON.stringify(report, null, 2));
}

console.log('FC_G01_G11_RTX3060_HARNESS', JSON.stringify({
  timestampEST: report.timestampEST,
  daylightAvgMs: report.checks.wave1Daylight?.dayFrames?.avgFrameMs,
  daylightMaxMs: report.checks.wave1Daylight?.dayFrames?.maxFrameMs,
  nightAvgMs: report.checks.wave12NightMilitary?.nightFrames?.avgFrameMs,
  nightMaxMs: report.checks.wave12NightMilitary?.nightFrames?.maxFrameMs,
  errors: report.errors,
}));
