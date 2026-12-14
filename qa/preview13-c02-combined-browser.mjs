import assert from 'node:assert/strict';
import {completeOpeningLessons} from './campaign-lesson-input.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const [candidate, rollback] = process.argv.slice(2);
const out = process.env.C02_COMBINED_OUTPUT || 'qa-output/c02-combined';
const withPerf01 = process.env.C02_CHECK_PERF01 === '1';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: process.env.C02_COMBINED_SOFTWARE ?
  ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] });
const report = { source: process.env.QA_SOURCE_SHA, browser: browser.version(), checks: {}, errors: [] };

async function open(base, flags = {}, intercept) {
  const url = new URL(base);
  for (const [name, value] of Object.entries({ c02: 1, qa: 1, ...flags })) url.searchParams.set(name, value);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  page.on('pageerror', error => report.errors.push(String(error)));
  if (intercept) await intercept(page);
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__DD_BOOT_OK &&
    window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady, null, { timeout: 120000 });
  return page;
}

const snapshot = page => page.evaluate(async () => {
  const q = window.__DD_QA, s = q.snap();
  await Promise.all([q.t044Ready?.(), q.expandedArchitectureReady?.(), q.combinedReadiness?.()]);
  const gl = window.__DD_RENDERER.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const contact = (x, z) => q.park13ProbeContact({ x, y: 95, z }, { x, y: -1, z });
  const at = id => {
    const b = q.getCity().buildings.find(row => row.id === id);
    for (const a of [-.3, -.1, .1, .3]) for (const d of [-.3, -.1, .1, .3]) {
      const hit = contact(b.x + a * b.w, b.z + d * b.d);
      if (hit?.id === id) return hit;
    }
    throw Error('No contact for ' + id);
  };
  let pma = null;
  for (let x = 79; x < 171 && !pma; x++) for (let z = -130; z < -90 && !pma; z++) {
    if (q.park13TargetAt(x, z)?.id === 'park13-1002344') pma = contact(x, z);
  }
  return {
    build: s.build, renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
    live: [s.wave, s.hp, s.dragon.lives, s.active], park13: q.park13ExpansionStats().buildings,
    owners: { school: contact(0, -20), commercial: at('1005655'), rowhouse: at('1007130'), pma },
    architecture: q.expandedArchitectureStats?.(), t044: q.t044Stats?.(), startup: q.combinedStartup?.(),
    expandedLayers: window.__DD_SCENE.children.flatMap(o => o.children)
      .filter(o => o.name === 'DD-10 expanded architecture').length
  };
});

try {
  const base = await open(rollback);
  const baseline = await snapshot(base);
  await base.close();
  // Diagnostic rollback routes (?showcase=0 and ?archExp=0) preserve exact staging parity.
  for (const offFlags of [{ showcase: 0, perf01: 0 }, { archExp: 0, perf01: 0 }]) {
    const off = await open(candidate, offFlags);
    const disabled = await snapshot(off);
    await off.close();
    assert.deepEqual(disabled.owners, baseline.owners);
    assert.deepEqual(disabled.live, baseline.live);
    assert.equal(disabled.park13, 165);
    assert.equal(disabled.architecture.state, 'disabled');
    assert.equal(disabled.t044.state, 'disabled');
    if (withPerf01) {
      assert.equal(disabled.startup.gameStarts, 1);
      assert.equal(disabled.startup.preparations, 0);
    }
    report.checks.defaultOff = { baseline, disabled };
  }

  const flags = { ...(withPerf01 ? { perf01: 1 } : {}) };
  const active = await open(candidate, flags);
  const expanded = await snapshot(active);
  assert.deepEqual(expanded.owners, baseline.owners);
  assert.equal(expanded.owners.school.kind, 'school');
  assert.equal(expanded.owners.pma.id, 'park13-1002344');
  assert.equal(expanded.architecture.state, 'ready');
  assert.equal(expanded.architecture.renderedIds.length, 8517);
  assert.equal(new Set(expanded.architecture.renderedIds).size, 8517);
  assert.equal(expanded.architecture.autoAssignDamageOwner, false);
  assert.deepEqual(expanded.architecture.offset, [255.88, -.34, 22.06]);
  assert.equal(expanded.t044.records.length, 25);
  assert.equal(expanded.expandedLayers, 1);
  if (flags.perf01) {
    assert.equal(expanded.startup.gameStarts, 1);
    assert.equal(expanded.startup.preparations, 1);
    assert.ok(expanded.startup.architectureObjects >= 65);
    assert.ok(expanded.startup.extraTextures > 0);
    assert.equal(expanded.startup.error, null);
    assert.equal(expanded.startup.perf01.warmup.state, 'ready');
  }
  report.checks.protectedArchitecture = expanded;
  // Exercise ordinary controls only after startup and actual foreground focus.
  // Retain the original >3 world-unit movement assertion; never step or teleport via QA.
  await active.bringToFront();
  await active.waitForFunction(() => window.__DD_BOOT_OK === true &&
    window.__DD_COMBINED_READY !== false && document.hasFocus() && !document.hidden,
    undefined, {timeout: 60000, polling: 250});
  await active.click('#start', {timeout: 60000});
  await active.waitForFunction(() => window.__DD_QA.snap().active && document.hasFocus() &&
    !document.hidden, undefined, {timeout: 60000, polling: 250});
  report.checks.openingBriefing=await completeOpeningLessons(active);
  const inputSample = () => active.evaluate(() => ({
    x: window.__DD_QA.snap().dragon.x, input: window.__DD_QA.inputEvidence(),
    focus: document.hasFocus(), visibility: document.visibilityState,
    renderUTC: window.__DD_LAST_RENDER_UTC
  }));
  const initial = await inputSample();
  const before = initial.x;
  report.inputDiagnostics = {initial, elapsedMs: null, final: null};
  const inputStart = Date.now();
  try {
    await active.keyboard.down('ArrowRight');
    await active.waitForFunction(x => window.__DD_QA.snap().dragon.x > x + 3, before,
      {timeout: 60000, polling: 250});
  } finally {
    try { report.inputDiagnostics.whileHeld = await inputSample(); }
    finally { await active.keyboard.up('ArrowRight'); }
    report.inputDiagnostics.elapsedMs = Date.now() - inputStart;
    report.inputDiagnostics.final = await inputSample();
    console.log('C02_REAL_INPUT_DIAGNOSTICS', JSON.stringify(report.inputDiagnostics));
  }
  assert.ok(report.inputDiagnostics.final.x > before + 3, 'ordinary keyboard traversal');
  await active.screenshot({ path: join(out, 'play.png') });
  report.checks.realInput = true;
  const lifecycle = await active.evaluate(({ commercial, pma }) => {
    const q = window.__DD_QA;
    const contact = ({ x, z }) => q.park13ProbeContact({ x, y: 95, z }, { x, y: -1, z });
    const hit = q.park13TraceImpact({ ...pma.point, y: 95 }, { ...pma.point, y: 0 }, 4);
    const parkedDamage = q.park13OwnerState(pma.id);
    const collapsed = q.collapseNorthBroad(commercial.id);
    const terminal = contact(commercial.point)?.id ?? null;
    q.repairAllBuildings();
    q.park13RepairOwner(pma.id);
    const restored = contact(commercial.point)?.id;
    q.runPresetSubway();
    q.triggerWaterMain(0, 16.25, 4.2);
    q.advanceSimulation(12);
    const water = q.waterVisualAudit();
    return { hit, parkedDamage, collapsed, terminal, restored, water: {
      enabled: water.enabled, visibleWaterfalls: water.waterfalls.filter(x => x.visible).length, trains: q.getSubwayCarsCount()
    } };
  }, expanded.owners);
  assert.equal(lifecycle.hit.ok, true);
  assert.ok(lifecycle.parkedDamage.damage > 0);
  assert.equal(lifecycle.collapsed.ok, true);
  assert.notEqual(lifecycle.terminal, expanded.owners.commercial.id);
  assert.equal(lifecycle.restored, expanded.owners.commercial.id);
  assert.deepEqual(lifecycle.water, { enabled: false, visibleWaterfalls: 0, trains: 1 });
  report.checks.destructionAndWater = lifecycle;
  await active.evaluate(() => window.__DD_QA.expandedArchitectureDispose());
  assert.equal(await active.evaluate(() => !!window.__DD_SCENE.getObjectByName('DD-10 expanded architecture')), false);
  await active.close();

  const missing = await open(candidate, flags, page => page.route('**/broad-street/expanded-neighborhood-data.json', route =>
    route.fulfill({ status: 404, body: 'Missing fixture' })));
  const fallback = await snapshot(missing);
  assert.equal(fallback.architecture.state, 'fallback');
  assert.equal(fallback.expandedLayers, 0);
  assert.deepEqual(fallback.owners, baseline.owners);
  await missing.click('#start');
  await missing.waitForFunction(() => window.__DD_QA.snap().active && window.__DD_LAST_RENDER_UTC > 0);
  report.checks.missingPack = fallback;
  await missing.close();

  const duplicate = await open(candidate, flags, page => page.route('**/broad-street/expanded-neighborhood-data.json', async route => {
    const original = await route.fetch();
    const body = await original.json();
    body.buildings = [{ id: '1003073' }];
    await route.fulfill({ response: original, json: body });
  }));
  const rejected = await snapshot(duplicate);
  assert.equal(rejected.architecture.state, 'fallback');
  assert.match(rejected.architecture.error, /Expanded showcase dataset contract mismatch/i);
  assert.equal(rejected.expandedLayers, 0);
  assert.deepEqual(rejected.owners, baseline.owners);
  report.checks.rejectedPack = rejected;
  await duplicate.close();

  if (flags.perf01) {
    const broken = await open(candidate, flags, page => page.route('**/perf01/startup.js', route =>
      route.fulfill({ contentType: 'text/javascript', body: `export function createPerf01(){throw Error('test warmup failure');}` })));
    const recovered = await snapshot(broken);
    assert.equal(recovered.startup.gameStarts, 1);
    assert.equal(recovered.startup.preparations, 1);
    assert.match(recovered.startup.error, /test warmup failure/);
    assert.equal(recovered.architecture.state, 'ready');
    assert.equal(recovered.expandedLayers, 1);
    await broken.click('#start');
    await broken.waitForFunction(() => window.__DD_QA.snap().active && window.__DD_LAST_RENDER_UTC > 0);
    report.checks.failedWarmup = recovered;
    await broken.close();
  }
} catch (error) {
  report.errors.push(error.stack || String(error));
} finally {
  await browser.close();
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ source: report.source, checks: Object.keys(report.checks), errors: report.errors }));
if (report.errors.length) process.exitCode = 1;
