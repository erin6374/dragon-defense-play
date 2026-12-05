// Measure visible real-time C02 campaign play on a Windows hardware renderer.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const url = new URL(process.argv[2]);
for (const flag of ['c02', 'qa', 'benchmark']) url.searchParams.set(flag, '1');
const out = process.env.C02_NATIVE_OUTPUT || 'qa-output/c02-native';
const night = process.env.C02_NATIVE_SCENARIO === 'night-reset';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false });
const report = {
  source: process.env.QA_SOURCE_SHA, browser: browser.version(),
  device: execFileSync('nvidia-smi', ['--query-gpu=name,driver_version', '--format=csv,noheader'], { encoding: 'utf8' }).trim(),
  renderer: null, flags: Object.fromEntries(url.searchParams), wave: night ? 6 : 3,
  viewport: { width: 1280, height: 720 }, seed: 20261204, errors: []
};
try {
  const page = await browser.newPage({ viewport: report.viewport, serviceWorkers: 'block', deviceScaleFactor: 1 });
  page.on('pageerror', error => report.errors.push(String(error)));
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.bringToFront();
  await page.waitForFunction(() => window.__DD_BOOT_OK && window.__DD_BENCHMARK &&
    window.__DD_QA.snap().renderVisibility.actualSchoolOverlayReady, null, { timeout: 120000 });
  report.build = await page.evaluate(() => window.__DD_BUILD_INFO);
  report.startup = await page.evaluate(async () => {
    const qa = window.__DD_QA;
    await qa.combinedReadiness?.();
    return qa.combinedStartup?.() ?? null;
  });
  report.renderer = await page.evaluate(({ seed, night }) => {
    const gl = window.__DD_RENDERER.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    window.__DD_BENCHMARK.reseed(seed);
    const graphics = document.getElementById('graphics');
    graphics.value = night ? 'cinematic' : 'balanced';
    graphics.dispatchEvent(new Event('change'));
    window.__DD_BENCHMARK.setCap(45);
    return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  }, { seed: report.seed, night });
  assert.match(report.renderer, /NVIDIA GeForce RTX 3060.*D3D11/);
  if (url.searchParams.get('archExp') === '1') {
    await page.waitForFunction(() => window.__DD_QA.expandedArchitectureStats()?.state === 'ready', null,
      { timeout: 120000 });
  }
  await page.locator('#start-wave').fill(String(report.wave));
  if (night) await page.evaluate(() => window.__DD_BENCHMARK.start('wave-6-night-start-and-restart'));
  await page.click('#start');
  if (!night) await page.evaluate(() => window.__DD_BENCHMARK.start('wave-3-evacuation-and-barrages'));
  const route = night ? ['KeyD', 'KeyA', 'KeyD', 'KeyA'] : ['KeyD', 'KeyA', 'KeyD', 'KeyA', 'KeyD', 'KeyA', 'KeyD', 'KeyA'];
  for (const [index, key] of route.entries()) {
    if (night && index === 2) await page.click('#restart');
    await page.keyboard.down(key);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(850);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(4100);
    await page.keyboard.up(key);
  }
  const { samples, scene, rendererBlockEvents, resourceAudit, resourceAuditAtStart, ...metrics } =
    await page.evaluate(() => window.__DD_BENCHMARK.stop());
  report.metrics = metrics;
  report.observations = {
    wave: scene.wave, elapsed: scene.elapsed, hp: scene.hp, barrages: scene.meteorEncounter,
    escort: scene.encounterGates.escort, focusedFrames: samples.filter(s => s.focused).length,
    contextLostFrames: samples.filter(s => s.contextLost).length
  };
  await writeFile(join(out, 'frames.json'), JSON.stringify({ samples, rendererBlockEvents, resourceAudit, resourceAuditAtStart }));
  assert.equal(scene.wave, report.wave);
  assert.equal(metrics.testSettings.preset, night ? 'cinematic' : 'balanced');
  assert.equal(metrics.testSettings.fpsCap, 45);
  assert.ok(report.observations.focusedFrames >= metrics.frames * .95, 'Browser lost focus during measurement');
  assert.equal(report.observations.contextLostFrames, 0);
} catch (error) {
  report.errors.push(error.stack || String(error));
} finally {
  await browser.close();
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2));
}
console.log(JSON.stringify(report));
if (report.errors.length) process.exitCode = 1;
