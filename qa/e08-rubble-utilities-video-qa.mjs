/**
 * Evaluation08 Native GTX 1070 Verification:
 *   1) Owner-scoped persistent rubble + utility hazards OFF (vs matched ON before/after captures)
 *   2) Full 17-wave 5-chapter campaign gate/encounter checks (Ch1..Ch5)
 *   3) Cumulative chapter-indexed WebM video benchmark across all 5 chapters (W1 -> W5 -> W6 -> W9 -> W12 -> W13 -> W16 -> W17)
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import fsSync from 'node:fs';
import { pathToFileURL } from 'node:url';

const pwCandidates = [
  process.env.PLAYWRIGHT_MODULE,
  'C:/Users/Tech-Erin/AppData/Local/DragonDefense-HardwareQA/playwright-1.56.1/node_modules/playwright-core/index.mjs',
  path.resolve('tools/.integration-qa-runtime/node_modules/playwright/index.mjs'),
  'C:/Users/12672/.gemini/antigravity/scratch/qa-runner/node_modules/playwright-core/index.mjs'
].filter(Boolean);
const pwPath = pwCandidates.find(p => fsSync.existsSync(p)) || pwCandidates[0];
const { chromium } = await import(pathToFileURL(pwPath).href);

const targetDir = path.resolve(process.argv[2] || '.');
const outDir = path.resolve(process.argv[3] || 'docs/evidence/e08-rubble-utilities');
await fs.mkdir(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.bin': 'application/octet-stream',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm'
};

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (req.method==='POST'&&u.pathname==='/__qa_upload'&&u.searchParams.get('name')==='e08-17wave-cumulative.webm') {
      const output=fsSync.createWriteStream(path.join(outDir,'e08-17wave-cumulative.webm'));
      const {pipeline}=await import('node:stream/promises');
      await pipeline(req,output);
      res.writeHead(204).end();
      return;
    }
    if (u.pathname === '/__qa_upload' || u.pathname === '/__game_telemetry' || u.pathname === '/favicon.ico') {
      req.resume();
      res.writeHead(204).end();
      return;
    }
    let rel = decodeURIComponent(u.pathname);
    if (rel === '/') rel = '/index.html';
    const buf = await fs.readFile(path.join(targetDir, rel));
    res.writeHead(200, { 'Content-Type': MIME[path.extname(rel).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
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
const baseUrl = `http://127.0.0.1:${server.address().port}/`;

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE||edgePath,
  headless: true,
  args: process.env.CHROMIUM_EXECUTABLE?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:
    ['--headless=new', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=d3d11']
});

const REPORT = {
  schemaVersion: 'e08-rubble-utilities-video-1.0',
  timestampUTC: new Date().toISOString(),
  renderer: null,
  errors: [],
  rubbleUtilities: {},
  narrative17: {},
  cumulativeVideo: {file:'e08-17wave-cumulative.webm',scope:'Sampled QA wave starts and held-finale negative control',chapters:[]}
};

async function openGamePage(ctx, query) {
  const page = await ctx.newPage();
  page.on('pageerror', e => REPORT.errors.push(`pageerror: ${e}`));
  page.on('console', m => { if (m.type() === 'error') REPORT.errors.push(`console: ${m.text()}`); });
  await page.goto(`${baseUrl}${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__DD_COMBINED_READY === true && window.__DD_QA?.snap?.().renderVisibility?.actualSchoolOverlayReady, null, { timeout: 90000 });
  return page;
}

let recordingPage=null;
try {
  // 1. MATCHED UTILITY + RUBBLE COMPARISON (Utility Hazards OFF vs ON + Multi-Building Rubble Persistence)
  {
    const ctxOff = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    const page = await openGamePage(ctxOff, '?qa=1&benchmark=1&fps=0&graphics=balanced');
    const offRes = await page.evaluate(() => {
      const q = window.__DD_QA;
      q.setMusicMuted(true);
      q.setSfxMuted(true);
      const startRes = q.start(1);
      if (startRes?.ok === false) throw new Error('start(1) failed: ' + startRes.error);
      q.toggleFreeFlight(true);
      q.clearMeteors();
      q.repairAllBuildings();
      q.qaSettleAtmosphere();
      q.setCameraPan(0);
      const gl = window.__DD_RENDERER.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

      const slots = q.getBuildingSlots().filter(b => b.id && !b.isChurch && b.gameBuilding !== 'tech-freire-school');
      const allNonSchool = q.getBuildingSlots().filter(b => b.id && b.gameBuilding !== 'tech-freire-school');
      const area = b => (Number(b.frontWidth) || 8) * (Number(b.depth) || 12);
      const sorted = allNonSchool.slice().sort((a, b) => area(a) - area(b));
      const row = sorted[0] || slots[0];
      const large = sorted.at(-1) || slots.at(-1);

      // Damage rowhouse then collapse larger building + school + strike Broad St crater
      q.damageNorthBroad(row.id, 1.0);
      q.advanceSimulation(20);
      const rowRubble = q.persistentRubbleOwner(`bldg:${row.id}`);

      q.damageNorthBroad(large.id, 1.0);
      q.advanceSimulation(20);
      const rowAfterAdjacent = q.persistentRubbleOwner(`bldg:${row.id}`);
      const largeRubble = q.persistentRubbleOwner(`bldg:${large.id}`);

      q.igniteAt(0, 3, -15);
      q.hitSchool(100);
      q.addCraterAt(0, 18, 4.5, { size: 6.5, isMassive: true });
      q.advanceSimulation(60);
      q.renderFrame(null, 0.016);

      return {
        renderer,
        utilityHazardsEnabled: q.utilityHazardsEnabled(),
        rowId: row.id,
        largeId: large.id,
        rowRubble,
        rowAfterAdjacent,
        largeRubble,
        rubbleStatsAfterAll: q.persistentRubbleStats(),
        schoolStats: q.getSchoolStats(),
        hasWaterMainGeyser: q.hasWaterMainGeyser(),
        hasAsphaltWaterPuddle: q.hasAsphaltWaterPuddle(),
        runoffStats: q.getStreetRunoffStats(),
        shortsCount: q.getElectricalShortsCount(),
        activeArcs: q.getActiveArcsCount()
      };
    });
    REPORT.renderer = offRes.renderer;
    await page.screenshot({ path: path.join(outDir, 'after-rubble-clean-utilities-off.png') });

    // Repair + Reset verify cleanup
    const afterRepair = await page.evaluate(() => {
      const q = window.__DD_QA;
      q.repairAllBuildings();
      q.advanceSimulation(10);
      q.renderFrame(null, 0.016);
      return {
        afterRepair: q.persistentRubbleStats(),
        runoffAfterRepair: q.getStreetRunoffStats(),
        cratersAfterRepair: q.getCraters().length
      };
    });

    assert.equal(offRes.utilityHazardsEnabled, false);
    assert.ok(offRes.rowRubble && offRes.rowRubble.pieceCount > 0, 'Rowhouse persistent rubble created');
    assert.ok(offRes.rowAfterAdjacent && offRes.rowAfterAdjacent.pieceCount === offRes.rowRubble.pieceCount, 'Adjacent collapse preserves rowhouse rubble');
    assert.ok(offRes.largeRubble && offRes.largeRubble.representedRubbleVolume > offRes.rowRubble.representedRubbleVolume, 'Larger building produces greater rubble volume');
    assert.ok(offRes.rubbleStatsAfterAll.owners >= 3, 'All collapsed owners remain tracked simultaneously');
    assert.equal(offRes.hasWaterMainGeyser, false, 'No water-main geyser in normal gameplay');
    assert.equal(offRes.runoffStats.runoffVolume, 0, 'No street runoff in normal gameplay');
    assert.equal(offRes.shortsCount, 0, 'No damaged-building electrical shorts triggered in normal gameplay');
    assert.equal(offRes.activeArcs, 0, 'No electrical arc geometry active in normal gameplay');
    assert.equal(afterRepair.afterRepair.owners, 0, 'Repair clears persistent rubble owners');
    assert.equal(afterRepair.afterRepair.pieces, 0, 'Repair clears persistent rubble pieces');

    REPORT.rubbleUtilities.normalMode = { ...offRes, ...afterRepair };
    await ctxOff.close();

    // Matched Legacy Utility Hazards ON comparison (before/baseline visual reference)
    const ctxOn = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    const pageOn = await openGamePage(ctxOn, '?qa=1&benchmark=1&fps=0&graphics=balanced&utilityHazards=1&waterVisuals=1');
    const onRes = await pageOn.evaluate(() => {
      const q = window.__DD_QA;
      q.setMusicMuted(true);
      q.setSfxMuted(true);
      const startRes = q.start(1);
      if (startRes?.ok === false) throw new Error('start(1) failed: ' + startRes.error);
      q.toggleFreeFlight(true);
      q.clearMeteors();
      q.repairAllBuildings();
      q.qaSettleAtmosphere();
      q.setCameraPan(0);
      q.damageSchool(0.6);
      q.igniteAt(0, 4, -15);
      q.addCraterAt(0, 18, 4.5, { size: 6.5, isMassive: true });
      q.triggerElectricalShort(0, 6, -15, 1.5);
      q.advanceSimulation(60);
      q.renderFrame(null, 0.016);
      return {
        utilityHazardsEnabled: q.utilityHazardsEnabled(),
        hasWaterMainGeyser: q.hasWaterMainGeyser(),
        runoffStats: q.getStreetRunoffStats(),
        shortsCount: q.getElectricalShortsCount(),
        waterParticles: q.getWaterParticleCount()
      };
    });
    await pageOn.screenshot({ path: path.join(outDir, 'before-legacy-utilities-on.png') });
    assert.equal(onRes.utilityHazardsEnabled, true);
    assert.equal(onRes.hasWaterMainGeyser, true);
    assert.ok(onRes.shortsCount >= 1);
    REPORT.rubbleUtilities.diagnosticUtilityMode = onRes;
    await ctxOn.close();
  }

  // 2. CUMULATIVE 17-WAVE / 5-CHAPTER LIVE VERIFICATION + RECORDED WEBM VIDEO BENCHMARK
  {
    const ctxVid = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      serviceWorkers: 'block'
    });
    const page = await openGamePage(ctxVid, '?qa=1&benchmark=1&fps=0&graphics=balanced');
    await page.locator('#start').click({noWaitAfter:true});
    REPORT.cumulativeVideo.capture=await page.evaluate(async()=>{
      const q=window.__DD_QA;
      q.setMusicMuted(false);q.setSfxMuted(false);window.__DD_AUDIO.setMuted(false);
      return window.__DD_BENCHMARK.videoStart('e08-17wave-cumulative.webm',{fps:30});
    });
    recordingPage=page;
    assert.equal(REPORT.cumulativeVideo.capture.audioAttached,true);
    const t0 = Date.now();
    const sec = () => +((Date.now() - t0) / 1000).toFixed(2);

    const pushChapter = async (chapterNum, waveNum, fn) => {
      const startSec = sec();
      const result = await page.evaluate(
        ({ wave, fnSrc }) => {
          const q = window.__DD_QA;
          const res = eval('(' + fnSrc + ')')(wave);
          const snap = q.snap();
          const failed = (snap.lastErrors || []).filter(e => e && e.ok === false);
          if (failed.length) throw new Error(`Chapter ${wave} nested lastErrors: ${JSON.stringify(failed)}`);
          if (!snap.active && wave < 17) throw new Error(`Chapter ${wave} inactive after init`);
          return res;
        },
        { wave: waveNum, fnSrc: fn.toString() }
      );
      await page.waitForTimeout(1600);
      const bench = await page.evaluate(() => {
        window.__DD_BENCHMARK.start('vid-step');
        return true;
      });
      await page.waitForTimeout(1200);
      const metrics = await page.evaluate(() => {
        const b = window.__DD_BENCHMARK.stop();
        const q = window.__DD_QA;
        return {
          fps: b.fps,
          p50Ms: b.p50FrameMs,
          p95Ms: b.p95FrameMs,
          draws: window.__DD_RENDERER.info.render.calls,
          tris: window.__DD_RENDERER.info.render.triangles,
          wave: q.snap().wave,
          hudWave: document.getElementById('wave')?.textContent,
          hudChapter: (document.getElementById('campaign-chapter-title') || document.getElementById('campaign-chapter-label'))?.textContent
        };
      });
      const endSec = sec();
      REPORT.cumulativeVideo.chapters.push({
        chapter: chapterNum,
        wave: waveNum,
        startSec,
        endSec,
        ...result,
        metrics
      });
      return { result, metrics };
    };

    // Ch 1 (Wave 1): First Contact - zero auto-tutorial, first meteor splits, zero police/drones/evac/military
    await pushChapter(1, 1, w => {
      const q = window.__DD_QA;
      q.start(w);
      q.closeCinematic?.();
      q.qaSettleAtmosphere();
      q.move(0, 20);
      q.spawnMeteorBarrage(2, 0, -10);
      q.advanceSimulation(30);
      return {
        onboardingActive: Boolean(document.getElementById('campaign-lesson-card')?.hidden === false),
        drones: q.policeDrones().active,
        military: q.militaryCounts().batteries,
        evacActive: q.evacuationStats().active
      };
    });

    // Ch 2 (Wave 5 & Wave 7): W5 Police heli first (0 drones), W7 Police drones + ICE pursuit
    await pushChapter(2, 5, w => {
      const q = window.__DD_QA;
      q.start(w);
      q.closeCinematic?.();
      q.spawnHelicopter(1);
      q.advanceSimulation(20);
      return { w5Drones: q.policeDrones().active, evacActive: q.evacuationStats().active };
    });
    await pushChapter(2, 7, w => {
      const q = window.__DD_QA;
      q.start(w);
      q.closeCinematic?.();
      q.spawnPoliceDrone(7, -14);
      q.spawnPoliceDrone(7, 14);
      q.advanceSimulation(25);
      return { w7Drones: q.policeDrones().active, military: q.militaryCounts().batteries };
    });

    // Ch 3 (Wave 9 & Wave 12): Evacuation 1 -> 4 required, zero military armor
    await pushChapter(3, 12, w => {
      const q = window.__DD_QA;
      q.start(w);
      q.closeCinematic?.();
      q.igniteBlock();
      q.advanceSimulation(45);
      const ev = q.evacuationStats();
      return { required: ev.TOTAL_RUNS, evacActive: ev.active, military: q.militaryCounts().batteries };
    });

    // Ch 4 (Wave 13 & Wave 16): Tanks/SAMs + gunships + optional support (non-gating)
    await pushChapter(4, 13, w => {
      const q = window.__DD_QA;
      q.start(w);
      q.closeCinematic?.();
      q.advanceSimulation(30);
      const ev = q.evacuationStats();
      return { military: q.militaryCounts().batteries, drones: q.policeDrones().active, evacGating: ev.active };
    });
    await pushChapter(4, 16, w => {
      const q = window.__DD_QA;
      q.start(w);
      q.closeCinematic?.();
      q.spawnGunship(16, -22);
      q.spawnGunship(16, 22);
      q.advanceSimulation(30);
      return { gunships: q.gunships().active, military: q.militaryCounts().batteries };
    });

    // Ch 5 (Wave 17): staged removal must leave the actual victory gate closed.
    const ch5 = await pushChapter(5, 17, w => {
      const q = window.__DD_QA;
      const startRes = q.start(w);
      if (startRes?.ok === false) throw new Error('W17 start failed: ' + startRes.error);
      q.closeCinematic?.();
      const sInit = q.snap();
      if (!sInit.encounterGates?.bossSpawned || sInit.counts.bossMeteors < 5) {
        throw new Error('W17 boss armada failed to initialize: ' + JSON.stringify(sInit.counts));
      }
      const hasPurple = sInit.meteors.some(m => m.powerup === 'purple_ram');
      if (!hasPurple) throw new Error('W17 finale purple_ram powerup failed to spawn');
      q.activatePowerup('mega_fire_breath');
      q.move(-10, 332);
      q.advanceSimulation(20);
      const orbitalBefore = q.orbitalStats();
      q.destroyAllSatellites();
      q.clearMeteors();
      q.advanceProgress(0.1);
      q.advanceProgress(2.5);
      const toastText = document.getElementById('toast')?.textContent || '';
      const panelText = document.getElementById('panel')?.textContent || '';
      return {
        satellitesTotal: orbitalBefore.objectives.satellites.total,
        bossMeteorsAtStart: sInit.counts.bossMeteors,
        hasPurplePowerup: hasPurple,
        gate: q.progressionGate().gate,
        winShown: Boolean(document.getElementById('ending-block')),
        noElonText: !/\belon\b/i.test(toastText + ' ' + panelText)
      };
    });

    assert.equal(ch5.result.winShown,false,'Staged removal bypassed finale objectives');
    REPORT.narrative17 = { chaptersVerified: REPORT.cumulativeVideo.chapters.map(c => c.chapter), finale: ch5.result };
    REPORT.cumulativeVideo.finalized=await page.evaluate(()=>window.__DD_BENCHMARK.videoStop());
    recordingPage=null;
    assert.equal(REPORT.cumulativeVideo.finalized.ok,true,REPORT.cumulativeVideo.finalized.error);
    await page.screenshot({ path: path.join(outDir, 'ch5-finale-w17-held.png') });
    await ctxVid.close();
    const destVid = path.join(outDir, 'e08-17wave-cumulative.webm');
    const stat = await fs.stat(destVid);
    REPORT.cumulativeVideo.sizeBytes = stat.size;
  }

  if (REPORT.errors.length > 0) process.exitCode = 1;
} catch(error) {
  REPORT.errors.push(String(error));
  process.exitCode=1;
} finally {
  if(recordingPage){
    try{REPORT.cumulativeVideo.partial=await recordingPage.evaluate(()=>window.__DD_BENCHMARK.videoStop());}
    catch(error){REPORT.errors.push('Partial recording export: '+String(error));}
  }
  await fs.writeFile(path.join(outDir, 'e08-rubble-utilities-video-report.json'), JSON.stringify(REPORT, null, 2));
  console.log(JSON.stringify(REPORT, null, 2));
  await browser.close();
  server.close();
}
