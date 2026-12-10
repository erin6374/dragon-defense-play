// Real-time browser play. The QA bridge supplies observations only.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const address = new URL(process.argv[2]);
address.searchParams.set('c02', '1');
address.searchParams.set('qa', '1');
for (const flag of ['motion', 'benchmark', 'devlab', 'wave']) {
  assert.ok(!address.searchParams.has(flag), `Unexpected campaign flag: ${flag}`);
}
const out = process.env.C02_CAMPAIGN_OUTPUT || 'qa-output/normal-campaign';
const difficulty = process.env.C02_CAMPAIGN_DIFFICULTY || 'easy';
const firstWave = Number(process.env.C02_CAMPAIGN_START || 1);
const limit = Number(process.env.C02_CAMPAIGN_SECONDS || 1800) * 1000;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const report = {
  source: process.env.QA_SOURCE_SHA, difficulty, firstWave, build: null, renderer: null,
  inputs: 0, waves: [], cinematics: [], samples: [], errors: [], outcome: 'timeout'
};
const keys = new Set();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
page.on('pageerror', error => report.errors.push(String(error)));
page.on('requestfailed', request => {
  if (/\/src\/.*\.(?:m?js)(?:[?#]|$)/.test(request.url())) report.errors.push(request.failure().errorText);
});

async function steer(key, on) {
  if (keys.has(key) === on) return;
  if (on) {
    await page.keyboard.down(key);
    keys.add(key);
  } else {
    await page.keyboard.up(key);
    keys.delete(key);
  }
  report.inputs++;
}

try {
  await page.goto(address.href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__DD_BOOT_OK &&
    window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady, null, { timeout: 120000 });
  report.build = await page.evaluate(() => window.__DD_BUILD_INFO);
  report.renderer = await page.evaluate(() => {
    const gl = window.__DD_RENDERER.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  assert.match(report.renderer, /NVIDIA|Radeon|Intel/i);
  assert.doesNotMatch(report.renderer, /SwiftShader|llvmpipe|Basic Render/i);
  await page.selectOption('#difficulty', difficulty);
  await page.locator('#start-wave').fill(String(firstWave));
  await page.click('#start');
  const began = Date.now();
  let nextSample = 0, lastCinematic = '', lastBlock = 0;
  while (Date.now() - began < limit) {
    const state = await page.evaluate(() => {
      const qa = window.__DD_QA, s = qa.snap(), T = window.__DD_THREE, camera = window.__DD_CAMERA;
      const viewport = window.__DD_RENDERER.domElement.getBoundingClientRect();
      const { wave, elapsed, score, hp, dragon, paused, active, encounterGates, campaign } = s;
      const dr = new T.Vector3(dragon.x, dragon.y, dragon.z);
      const power = document.getElementById('power-status').textContent;
      const mega = /\bMEGA [\d.]+s/.test(power);
      const shotSpeed = mega ? 120 : power.includes('STREAM ') ? 78 : power.includes('BLUE ') ? 84 : 64;
      const threats = s.meteors.filter(m => !m.grounded && m.hp > 0);
      const satellites = window.__DD_ORBITAL_THEATER.satellites.filter(sat => !sat.destroyed);
      const candidates = threats.map(m => ({
        pos: new T.Vector3(m.x, m.y, m.z), vel: new T.Vector3(0, m.vy || 0, 0),
        size: m.size, megaPower: m.powerup === 'mega_fire_breath',
        hunter: m.kind === undefined && m.size < 1, school: Math.abs(m.x) < 16 && m.z < 7
      }));
      if (wave === 15 && mega) for (const sat of satellites) candidates.push({
        pos: sat.root.position, vel: null, size: 9, satellite: true
      });
      let shot = null, priority = -Infinity;
      for (const target of candidates) {
        const predicted = target.pos.clone();
        let travel = dr.distanceTo(predicted) / shotSpeed;
        if (target.vel) for (let step = 0; step < 3; step++) {
          predicted.copy(target.pos).addScaledVector(target.vel, travel + .06);
          travel = dr.distanceTo(predicted) / shotSpeed;
        }
        if (predicted.y < (wave === 15 ? 200 : 4) || travel > 1.85) continue;
        const rayPoint = predicted.clone();
        if (wave === 15 && Math.abs(rayPoint.z - dr.z) > 1) {
          rayPoint.sub(dr).multiplyScalar(-dr.z / (predicted.z - dr.z)).add(dr);
        }
        rayPoint.project(camera);
        if (rayPoint.x < -.96 || rayPoint.x > .96 || rayPoint.y < -.96 || rayPoint.y > .96 || rayPoint.z > 1) continue;
        const weight = (target.satellite ? 300 : target.megaPower ? 200 : target.hunter ? 65 :
          target.school ? 48 : 26) + target.size - travel * 18;
        if (weight <= priority) continue;
        priority = weight;
        shot = [viewport.left + (rayPoint.x + 1) * viewport.width / 2,
          viewport.top + (1 - rayPoint.y) * viewport.height / 2];
      }
      const powerup = candidates.find(m => m.megaPower);
      const objective = wave === 15 ?
        (mega ? satellites.sort((a,b) => a.root.position.distanceTo(dr) - b.root.position.distanceTo(dr))[0]?.root.position :
          powerup?.pos) : null;
      const header = document.querySelector('#panel h1');
      const overlay = getComputedStyle(document.getElementById('overlay')).display !== 'none';
      const cinematic = document.getElementById('cinematic-player');
      const block = document.getElementById('call-block');
      return { wave, elapsed, score, hp, dragon, paused, active, gates: encounterGates,
        progression: qa.progressionGate?.(), remaining: campaign.remaining,
        shotsInFlight: s.counts.shots, meteors: threats.length, power, mega, satellites: satellites.length,
        escort: qa.evacuationStats(), shot, target: objective ? [objective.x, objective.y] : null,
        block: !!block && !block.disabled && !!block.getClientRects().length && /100%/.test(block.textContent),
        title: overlay ? header?.textContent : null, cinematic: cinematic.hidden ? '' :
          document.getElementById('cinematic-chapter').textContent,
        alert: document.getElementById('meteor-barrage-alert').hidden ? '' :
          document.getElementById('meteor-barrage-title').textContent };
    });
    if (report.waves.at(-1)?.wave !== state.wave) {
      report.waves.push({ wave: state.wave, elapsed: state.elapsed, hp: state.hp, lives: state.dragon.lives, score: state.score });
      console.log('WAVE', JSON.stringify(report.waves.at(-1)));
    }
    if (Date.now() >= nextSample) {
      const { shot, ...sample } = state;
      report.samples.push(sample);
      nextSample = Date.now() + 1500;
      await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2));
    }
    if (state.title && /GAME OVER|PHILADELPHIA SAVED/.test(state.title)) {
      report.outcome = /PHILADELPHIA SAVED/.test(state.title) ? 'victory' : 'defeat';
      await page.screenshot({ path: join(out, 'result.png') });
      if (report.outcome === 'victory') {
        await page.click('#ending-block');
        report.ending = await page.locator('#panel h2').innerText();
        await page.screenshot({ path: join(out, 'ending.png') });
      }
      break;
    }
    if (!state.cinematic) lastCinematic = '';
    if (state.cinematic && state.cinematic !== lastCinematic) {
      lastCinematic = state.cinematic;
      report.cinematics.push({ wave: state.wave, title: state.cinematic });
      for (const key of keys) await steer(key, false);
      await page.waitForTimeout(800);
      await page.click('#cinematic-skip', { timeout: 10000 });
      report.inputs++;
    } else if (state.active && !state.paused) {
      const finale = state.wave === 15;
      const desiredY = finale ? (state.target?.[1] ?? 342) - 9 : 54;
      const desiredX = finale ? (state.target?.[0] ?? 0) :
        state.wave >= 5 ? Math.sin(state.elapsed * .68) * 55 : 0;
      await steer('KeyW', state.dragon.y < desiredY - 4);
      await steer('KeyS', state.dragon.y > desiredY + 5);
      await steer('KeyA', state.dragon.x > desiredX + 7);
      await steer('KeyD', state.dragon.x < desiredX - 7);
      if (!finale && state.block && Date.now() - lastBlock > 12000) {
        await page.click('#call-block', { timeout: 2000 });
        lastBlock = Date.now();
        report.inputs++;
      }
      if (state.shot) {
        await page.mouse.move(...state.shot);
        await page.keyboard.press('Space');
        report.inputs++;
      }
    }
    await page.waitForTimeout(145);
  }
} catch (error) {
  report.errors.push(error.stack || String(error));
} finally {
  for (const key of keys) await steer(key, false).catch(() => {});
  await browser.close();
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2));
}
console.log(JSON.stringify({ ...report, samples: report.samples.length }));
if (report.outcome !== 'victory' || report.errors.length) process.exitCode = 1;
