import assert from 'node:assert/strict';
import {completeOpeningLessons} from './campaign-lesson-input.mjs';
import {awaitDefeatResults} from './defeat-aftermath-acceptance.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const out = process.env.C02_UI_OUTPUT || 'qa-output/c02-release-ui';
const url = new URL(process.argv[2] || 'http://127.0.0.1:8765/?c02=1');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE ? {executablePath: process.env.CHROMIUM_EXECUTABLE} : {channel: 'chrome'}),
  args: process.env.C02_UI_NATIVE ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const report = { source: process.env.QA_SOURCE_SHA, checks: [], errors: [] };
async function test(name, fn) {
  try {
    report.checks.push({ name, passed: true, detail: await fn() });
    console.log('PASS', name);
  } catch (e) {
    report.checks.push({ name, passed: false, error: String(e) });
    console.error('FAIL', name, String(e));
  }
}
async function open(viewport, params = {}) {
  const page = await browser.newPage({ viewport, serviceWorkers: 'block' });
  page.on('pageerror', error => report.errors.push(String(error)));
  const address = new URL(url);
  for (const [key, value] of Object.entries(params)) address.searchParams.set(key, value);
  await page.goto(address.href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__DD_BOOT_OK && window.__DD_COMBINED_READY !== false, null, { timeout: 90000 });
  return page;
}
const layout = page => page.evaluate(() => {
  const rect = id => {
    const el = document.getElementById(id);
    if (!el?.getClientRects().length) return null;
    const { top, bottom, left, right } = el.getBoundingClientRect();
    return { top, bottom, left, right };
  };
  return Object.fromEntries(['hud', 'bottom', 'game-build', 'developer-lab-link', 'meteor-zone-key',
    'model-status', 'campaign-chapter-label', 'dd-inspector-card', 'incoming-radar', 'wind-meter'].map(id => [id, rect(id)]));
});
function assertClear(l, a, b) {
  const x = l[a], y = l[b];
  if (x && y) assert.ok(x.right <= y.left || y.right <= x.left || x.bottom <= y.top || y.bottom <= x.top,
    `${a} overlaps ${b}: ${JSON.stringify([x, y])}`);
}

try {
  await test('Full desktop HUD separates chapter, model status and footer controls', async () => {
    const page = await open({ width: 1280, height: 720 }, { hud: 'full', qa: '1' });
    try {
      await page.waitForFunction(()=>typeof window.__DD_QA?.campaignLesson==='function');
      await page.locator('#start').click({noWaitAfter:true});
      await completeOpeningLessons(page);
      await page.screenshot({ path: join(out, 'full.png') });
      const l = await layout(page);
      for (const pair of [['model-status', 'campaign-chapter-label'], ['meteor-zone-key', 'bottom'],
        ['game-build', 'developer-lab-link'], ['game-build', 'bottom'], ['wind-meter', 'bottom']]) assertClear(l, ...pair);
      assert.equal(l['dd-inspector-card'], null, 'A hidden inspector must stay hidden in campaign');
      return l;
    } finally { await page.close(); }
  });

  await test('Compact Flight Academy keeps the inspector hidden and exposes Restart', async () => {
    const page = await open({ width: 800, height: 450 }, { hud: 'cinematic' });
    try {
      await page.click('#start-training');
      await page.screenshot({ path: join(out, 'training.png') });
      const l = await layout(page);
      assert.equal(l['dd-inspector-card'], null);
      assert.ok(await page.locator('#restart').isVisible(), 'Restart must be available in Cinematic HUD');
      await page.click('#settings-btn');
      const build = await page.evaluate(() => window.__DD_BUILD_INFO);
      assert.match(await page.locator('#dd-settings-dialog .dd-settings-header').innerText(),
        new RegExp(build.version.replaceAll('.', '\\.')));
      await page.click('#dd-settings-close-btn');
      await page.click('#restart');
      assert.equal(await page.locator('#wave').innerText(), 'TRAIN');
      return l;
    } finally { await page.close(); }
  });

  await test('Finale replay loads the matching comic segment and resumes Wave 15', async () => {
    const page = await open({ width: 1280, height: 720 }, { qa: '1', motion: '1', campaign: 'classic' });
    try {
      await page.locator('#start-wave').fill('15');
      await page.click('#start');
      if (await page.locator('#cinematic-player').isVisible()) await page.click('#cinematic-skip');
      const immediate = await page.evaluate(() => {window.__DD_QA.hitSchool(100);return window.__DD_QA.snap();});
      assert.equal(immediate.defeatAftermath.pending,true);
      assert.equal(immediate.defeatAftermath.progress,0);
      await awaitDefeatResults(page);
      await page.click('#again');
      await page.locator('#cinematic-player').waitFor({ state: 'visible' });
      const chapter = await page.locator('#cinematic-chapter').innerText();
      const comic = page.frameLocator('#cinematic-frame');
      const text = await comic.locator('#title').innerText();
      await page.screenshot({ path: join(out, 'finale-retry.png') });
      assert.match(chapter, /CHAPTER 5.*THE LAST METEOR/);
      assert.equal(text, 'The Last Meteor');
      assert.doesNotMatch(await comic.locator('body').innerText(), /No game files changed/);
      await page.click('#cinematic-skip');
      const state = await page.evaluate(() => window.__DD_QA.snap());
      assert.deepEqual([state.wave, state.hp, state.paused, state.active], [15, 100, false, true]);
      return { chapter, text };
    } finally { await page.close(); }
  });

  await test('Public Aerial Guardian checkpoint retries the current chapter and preserves launch settings', async () => {
    const page = await open({width: 800, height: 540}, {qa: '1', motion: '1', benchmark: '1'});
    try {
      await page.waitForFunction(()=>typeof window.__DD_QA?.guardianEvidence==='function');
      await page.locator('#start-wave').fill('6');
      await page.locator('#start').click({noWaitAfter:true});
      await page.evaluate(()=>window.__DD_QA.renderFrame(null,0));
      await page.waitForFunction(()=>window.__DD_QA.snap().active&&!document.querySelector('#guardian-controls').hidden);
      const checkpoint=await page.evaluate(()=>window.__DD_QA.guardianEvidence());
      assert.equal(checkpoint.enabled,true);
      assert.equal(checkpoint.mission.title,'City Under Siege');
      await page.evaluate(()=>window.__DD_QA.hitSchool(100));
      await awaitDefeatResults(page);
      assert.equal(await page.locator('#again').innerText(),'RETRY CHAPTER FROM CHECKPOINT');
      await page.locator('#again').click();
      if(await page.locator('#cinematic-player').isVisible())await page.locator('#cinematic-skip').click();
      const restored=await page.evaluate(()=>({state:window.__DD_QA.snap(),guardian:window.__DD_QA.guardianEvidence(),
        configured:document.querySelector('#dd-modal-start-wave').value}));
      assert.deepEqual([restored.state.wave,restored.state.hp,restored.state.active,restored.configured],[6,100,true,'6']);
      assert.equal(restored.guardian.seed,checkpoint.seed);
      return {chapter:restored.guardian.mission.title,seedPreserved:true};
    } finally {await page.close();}
  });

  await test('Military vehicles yaw the turret and pitch the cannon independently', async () => {
    const page = await open({ width: 1280, height: 720 }, { qa: '1', motion: '1' });
    try {
      const aim = await page.evaluate(() => {
        const staged = window.__DD_QA.labStageMilitarySearchlights();
        if (!staged.ok) throw Error(staged.error);
        const result = [];
        window.__DD_SCENE.traverse(object => {
          if (object.name !== 'military-searchlight-beam') return;
          const turret = object.parent;
          const cannon = turret.children.find(child => child.isGroup && child.position.x === .9);
          result.push({ yaw: turret.rotation.y, turretPitch: turret.rotation.z, cannonPitch: cannon.rotation.z });
        });
        return result;
      });
      assert.ok(aim.length >= 2);
      assert.ok(aim.every(value => value.turretPitch === 0 && value.cannonPitch > .1 && Math.abs(value.yaw) > .1),
        JSON.stringify(aim));
      return aim;
    } finally { await page.close(); }
  });
} finally {
  await browser.close();
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
if (report.errors.length || report.checks.some(result => !result.passed)) process.exitCode = 1;
