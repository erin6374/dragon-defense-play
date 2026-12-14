import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const output = process.env.H01_OUTPUT || 'qa-output/helicopter-rescue';
const address = new URL(process.argv[2] || 'http://127.0.0.1:3000/');
const combined = address.searchParams.get('c02') === '1';
if (!combined) address.searchParams.set('c01', '1');
address.searchParams.set('qa', '1');
address.searchParams.set('motion', '1');
address.searchParams.set('campaignFixture', 'reference');
const report = {commit: process.env.QA_SOURCE_SHA ?? null, checks: [], errors: []};
await mkdir(output, {recursive: true});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE ? {executablePath: process.env.CHROMIUM_EXECUTABLE} : {channel: 'chrome'}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});

async function check(name, task) {
  try {
    const detail = await task();
    report.checks.push({name, detail});
    console.log('PASS', name, JSON.stringify(detail));
  } catch (error) {
    report.errors.push(String(error));
    console.error('FAIL', name, error);
  }
}

function maxStep(samples) {
  return Math.max(...samples.slice(1).map((p, i) =>
    Math.hypot(...p.position.map((n, axis) => n - samples[i].position[axis]))));
}

try {
  const page = await browser.newPage({viewport: {width: 800, height: 450}, serviceWorkers: 'block'});
  page.on('pageerror', e => report.errors.push(String(e)));
  await page.addInitScript(() => {
    let seed = 701;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  });
  await page.goto(address.href, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => window.__DD_BOOT_OK && window.__DD_COMBINED_READY === true && window.__DD_QA?.helicopterRescue,
    undefined, {timeout: 180000});
  console.log('BOOT', await page.evaluate(() => window.__DD_BUILD_INFO));

  async function checkDryCrash() {
    if (!combined) return;
    const water = await page.evaluate(() => window.__DD_QA.waterVisualAudit());
    assert.equal(water.enabled, false);
    assert.equal(water.activeWaterParticles, 0);
    assert.equal(water.waterBillboards, 0);
    assert.equal(water.renderedWaterBillboards, 0);
    assert.ok(water.waterfalls.every(fall => !fall.visible));
  }

  async function capture(name, point = null) {
    const detail = await page.evaluate(point => {
      const q = window.__DD_QA, THREE = window.__DD_THREE;
      const camera = point && new THREE.PerspectiveCamera(42, 960 / 540, .1, 900);
      if (camera) {
        camera.position.set(point[0] + 13, Math.max(9, point[1] + 5), point[2] + 30);
        camera.lookAt(point[0], point[1] + .8, point[2]);
      }
      const start = performance.now();
      q.renderFrame(camera, 0);
      const ms = performance.now() - start;
      const renderer = window.__DD_RENDERER;
      return {png: renderer.domElement.toDataURL(), ms, drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles, submittedParts: q.helicopterRescue().batches.submittedParts};
    }, point);
    await writeFile(join(output, name + '.png'), Buffer.from(detail.png.split(',')[1], 'base64'));
    const {png, ...metrics} = detail;
    return metrics;
  }

  for (const {wave, variant, role, source, pos} of [
    {wave: 2, variant: 0, role: 'news', source: 'meteor', pos: [-15, 22, 16]},
    {wave: 4, variant: 1, role: 'police', source: 'blast', pos: [-24, 23, 16]},
    {wave: 2, variant: 2, role: 'fire', source: 'meteor', pos: [19, 24, 15]},
    {wave: 7, variant: 1, role: 'ice', source: 'meteor', pos: [-10, 23, 16]}
  ]) {
    await check(role + ' flight to impact, wreck and individual crew egress', async () => {
      const route = await page.evaluate(({wave, variant, source, pos}) => {
        const q = window.__DD_QA;
        const begun = q.start(wave);
        if (!begun.ok) throw Error(begun.error);
        if (variant === 2) q.addCraterAt(19, 15, 3.5);
        const setup = q.stageHelicopterContact(variant, source, pos);
        if (!setup.ok) throw Error(setup.error);
        const start = q.snap();
        const samples = [];
        let impact, id, beforePause, afterPause, blastPenalty;
        for (let frame = 0; frame < 360; frame++) {
          const scoreBefore = source === 'blast' && !id ? q.snap().score : null;
          q.advanceSimulation(1);
          const state = q.helicopterRescue();
          const goingDown = state.aircraft.find(h => h.role === setup.result.role && h.id);
          if (goingDown) {
            if (scoreBefore !== null) blastPenalty = q.snap().score - scoreBefore;
            id = goingDown.id;
            samples.push(goingDown);
            if (samples.length === 16) {
              beforePause = goingDown.position;
              document.getElementById('pause').click();
              q.advanceSimulation(30);
              afterPause = q.helicopterRescue().aircraft.find(h => h.id === id)?.position;
              document.getElementById('pause').click();
            }
          }
          impact = state.wrecks.find(w => w.id === id);
          if (impact) {
            return {start, impact, samples, beforePause, afterPause, blastPenalty, onContact: state,
              atContact: q.snap(), blocked: q.helicopterGroundBlocked(impact.position[0], impact.position[2], .3),
              craterBlocked: variant === 2 && q.helicopterGroundBlocked(19, 15, .3)};
          }
        }
        return {start, samples, impact: null, final: q.helicopterRescue(), game: q.snap()};
      }, {wave, variant, source, pos});
      assert.ok(route.impact, JSON.stringify(route.final));
      assert.ok(route.samples.length > 75);
      assert.ok(maxStep([...route.samples, route.impact]) < .7);
      assert.ok(route.samples[0].position[1] > 16);
      assert.equal(route.impact.surfaceY, 0);
      assert.ok(route.impact.position[1] > 1 && route.impact.position[1] < 2);
      assert.ok(!route.blocked);
      assert.deepEqual(route.beforePause, route.afterPause);
      assert.ok(Math.abs(route.samples.at(-1).attitude[1] - route.samples[0].attitude[1]) > 3);
      const [startX, , startZ] = route.samples[0].position;
      const maxExcursion = Math.max(...[...route.samples, route.impact].map(({position}) =>
        Math.hypot(position[0] - startX, position[2] - startZ)));
      assert.ok(maxExcursion > 2, JSON.stringify({role, maxExcursion, start: route.samples[0], impact: route.impact}));
      if (variant === 2) assert.ok(route.craterBlocked, 'Fire helicopter fixture must keep the crater blocked');
      assert.equal(route.onContact.survivors.filter(p => p.visible).length, 0);
      assert.equal(route.atContact.lighting.activeHelicopters,
        route.onContact.aircraft.filter(h => !h.id).length);
      if (source === 'blast') assert.equal(route.blastPenalty, -250);
      const impactRender = role === 'news' ? await capture(role + '-impact', route.impact.position) : null;
      const crew = await page.evaluate(id => {
        const q = window.__DD_QA, trace = [];
        for (let i = 0; i < 230; i++) {
          q.advanceSimulation(1);
          const state = q.helicopterRescue();
          if (i % 8 === 0) trace.push(state.survivors.filter(p => Math.floor(p.id / 20) === id));
        }
        return {trace, score: q.snap().score};
      }, route.impact.id);
      const runners = crew.trace.at(-1).filter(p => p.stage === 'running');
      assert.ok(crew.trace.some(people => people.some(p => p.stage === 'exiting')));
      assert.equal(runners.length, variant === 2 ? 3 : 2, JSON.stringify({contact:route.impact,trace:crew.trace.slice(-3)}));
      assert.ok(runners.every(p => p.distance > 4 && p.visible), JSON.stringify(crew.trace.slice(-4)));
      const headingSpread = Math.max(...crew.trace.map(people => {
        const moving = people.filter(p => p.stage === 'running');
        return Math.max(0, ...moving.flatMap(a => moving.map(b => {
          const delta = a.heading - b.heading;
          return Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)));
        })));
      }));
      const separation = Math.max(...runners.flatMap(a => runners.map(b =>
        Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]))));
      assert.ok(headingSpread > .4 && separation > 3, JSON.stringify({headingSpread, separation, runners}));
      const egressRender = role === 'news' || role === 'fire' ? await capture(role + '-crew', route.impact.position) : null;
      if (egressRender) assert.ok(egressRender.submittedParts >= runners.length * 10);
      const cleared = await page.evaluate(() => {
        window.__DD_QA.repairAllBuildings();
        return window.__DD_QA.helicopterRescue();
      });
      assert.equal(cleared.wrecks.length + cleared.survivors.length + cleared.smoke, 0);
      return {role, descentFrames: route.samples.length, maxExcursion, maxFrameTravel: maxStep([...route.samples, route.impact]),
        blastPenalty: route.blastPenalty,
        initial: route.samples[0].position, contact: route.impact.position, runners, headingSpread, separation, score: crew.score,
        impactRender, egressRender};
    });
  }

  if (combined) await check('An environmental blast starts a rescue without charging the player', async () => {
    const result = await page.evaluate(() => {
      const q = window.__DD_QA;
      q.start(2);
      const setup = q.stageHelicopterContact(0, 'impact-blast', [-15, 22, 16]);
      if (!setup.ok) throw Error(setup.error);
      const before = q.snap().score;
      for (let frame = 0; frame < 20; frame++) {
        q.advanceSimulation(1);
        const crash = q.helicopterRescue().aircraft.find(h => h.role === setup.result.role && h.id);
        if (crash) return {id: crash.id, scoreDelta: q.snap().score - before};
      }
      throw Error('Environmental blast did not start a helicopter descent');
    });
    assert.equal(result.scoreDelta, 0);
    return result;
  });

  await check('Wave 3 natural meteor hit, finite escort gate, ramp exit, pause and reset', async () => {
    const trace = await page.evaluate(() => {
      const q = window.__DD_QA;
      const result = q.start(3);
      if (!result.ok) throw Error(result.error);
      const seed = q.stageHelicopterContact(0, 'blast', [-74, 23, 16]);
      if (!seed.ok) throw Error(seed.error);
      const samples = [];
      let previous, atHit, atContact, atPause, afterPause, blockedAdvance, rejectedEscape;
      for (let i = 0; i < 3600; i++) {
        const beforeContactScore = previous?.phase === 'crashing' ? q.snap().score : null;
        q.advanceSimulation(1);
        const s = q.evacuationStats();
        if (s.phase === 'crashing') {
          if (!atHit) {
            atHit = {previous, status: s, score: q.snap().score};
            rejectedEscape = q.triggerChopperEscape();
          }
          samples.push({position: s.chopperPos, attitude: s.attitude});
          if (samples.length === 25) {
            document.getElementById('pause').click();
            atPause = q.evacuationStats();
            q.advanceSimulation(90);
            afterPause = q.evacuationStats();
            document.getElementById('pause').click();
          }
        }
        if (s.phase === 'crashed') {
          atContact = {status: s, score: q.snap().score, beforeContactScore, world: q.helicopterRescue()};
          q.clearMeteors();
          const advanced = q.advanceProgress(5);
          blockedAdvance = advanced.result?.wave;
          return {samples, atHit, atContact, atPause, afterPause, rejectedEscape, blockedAdvance};
        }
        previous = s;
      }
      return {samples, atHit, previous, game: q.snap()};
    });
    assert.ok(trace.atContact, JSON.stringify(trace.previous));
    const {atHit, atContact} = trace;
    assert.equal(atHit.previous.phase, 'escort');
    assert.ok(atHit.previous.isShieldActive);
    assert.ok(atHit.status.chopperPos[1] > 5);
    assert.ok(trace.samples.length > 70);
    assert.ok(maxStep([...trace.samples, {position: atContact.status.chopperPos}]) < .6);
    assert.equal(atContact.world.wrecks.find(w => w.id === atContact.status.crashId)?.surfaceY, 0);
    assert.equal(atContact.status.totalEscaped, 0);
    assert.equal(atContact.status.totalCrashed, 1);
    assert.ok(atContact.beforeContactScore >= 300);
    assert.equal(atContact.score, atContact.beforeContactScore - 300);
    assert.equal(trace.rejectedEscape, false);
    assert.equal(trace.blockedAdvance, 3);
    assert.deepEqual(trace.atPause, trace.afterPause);
    const manifest = atContact.world.survivors.filter(p => Math.floor(p.id / 20) === atContact.status.crashId);
    assert.equal(manifest.length, 9);
    assert.equal(manifest.filter(p => p.visible).length, 0);
    const impact = atContact.status.chopperPos;
    const impactRender = await capture('chinook-actual-contact', impact);
    await checkDryCrash();
    const beforeInput = await page.evaluate(() => window.__DD_QA.snap().dragon.x);
    await page.keyboard.down('ArrowRight');
    await page.evaluate(() => window.__DD_QA.advanceSimulation(48));
    await page.keyboard.up('ArrowRight');
    const afterInput = await page.evaluate(() => {
      const q = window.__DD_QA;
      const x = q.snap().dragon.x;
      q.advanceSimulation(47);
      return x;
    });
    assert.ok(afterInput > beforeInput + 1);
    const egressRender = await capture('chinook-ramp-egress', impact);
    await checkDryCrash();
    const after = await page.evaluate(() => {
      const q = window.__DD_QA;
      q.advanceSimulation(115);
      q.advanceSimulation(80);
      return {status: q.evacuationStats(), world: q.helicopterRescue(), game: q.snap()};
    });
    const evacuees = after.world.survivors.filter(p => Math.floor(p.id / 20) === atContact.status.crashId);
    assert.equal(evacuees.length, 9);
    assert.ok(evacuees.every(p => p.stage === 'running' && p.distance > 3), JSON.stringify(evacuees));
    assert.ok(new Set(evacuees.map(p => Math.round(p.heading * 4))).size >= 5);
    assert.ok(egressRender.submittedParts > 20);
    assert.equal(after.status.totalCrashed, 1);
    assert.equal(after.game.dragon.lives, 3);
    const disperseRender = await capture('chinook-dispersal', impact);
    const gameplayRender = await capture('wave3-gameplay-camera');
    const phases = await page.evaluate(() => {
      const q = window.__DD_QA, phases = [];
      for (let i = 0; i < 10; i++) {
        q.clearMeteors();
        q.advanceSimulation(60);
        const {phase, currentRun} = q.evacuationStats();
        phases.push({phase,currentRun});
        if (phase === 'approach' && currentRun === 2) break;
      }
      q.start(3);
      return {phases, reset: q.helicopterRescue(), mission: q.evacuationStats()};
    });
    assert.ok(phases.phases.some(s => s.phase === 'fires'));
    assert.deepEqual(phases.phases.at(-1), {phase: 'approach', currentRun: 2});
    assert.equal(phases.reset.wrecks.length + phases.reset.survivors.length + phases.reset.smoke, 0);
    assert.equal(phases.mission.totalCrashed, 0);
    return {descentFrames: trace.samples.length, maxFrameTravel: maxStep(trace.samples),
      hit: atHit.status.chopperPos, impact, evacuees, phases: phases.phases,
      contactPenalty: atContact.score - atContact.beforeContactScore,
      inputTravel: afterInput - beforeInput, impactRender, egressRender, disperseRender, gameplayRender};
  });

  await check('Concurrent crashes stay within wreck, survivor and smoke limits', async () => {
    const result = await page.evaluate(() => {
      const q = window.__DD_QA;
      q.start(2);
      const peak = {wrecks: 0, survivors: 0, smoke: 0};
      for (let batch = 0; batch < 3; batch++) {
        for (const x of [-64, -25, 60]) q.stageHelicopterContact(2, 'blast', [x + batch * 1.5, 18, 16]);
        for (let i = 0; i < 40; i++) {
          q.advanceSimulation(6);
          const state = q.helicopterRescue();
          peak.wrecks = Math.max(peak.wrecks, state.wrecks.length);
          peak.survivors = Math.max(peak.survivors, state.allocated.survivors);
          peak.smoke = Math.max(peak.smoke, state.allocated.smoke);
        }
      }
      return {peak, limits: q.helicopterRescue().limits};
    });
    assert.equal(result.peak.wrecks, result.limits.wrecks);
    assert.ok(result.peak.survivors >= 10 && result.peak.survivors <= result.limits.survivors);
    assert.ok(result.peak.smoke >= 15 && result.peak.smoke <= result.limits.smoke);
    return result;
  });

  await check('Secondary escort can cross its normal escape boundary only once', async () => {
    const result = await page.evaluate(() => {
      const q = window.__DD_QA;
      q.start(7);
      window.__DD_SANDBOX.setTrafficEnabled(false);
      for (let i = 0; i < 3 && !q.evacuationStats().active; i++) q.advanceSimulation(120);
      for (let i = 0; i < 120; i++) {
        // Assist by clearing live threats; the aircraft still flies the production route.
        q.clearMeteors();
        const before = q.snap().score;
        q.advanceSimulation(30);
        const stats = q.evacuationStats();
        if (stats.totalEscaped) {
          const atEscape = q.snap();
          const duplicateEscape = q.triggerChopperEscape();
          const duplicateCrash = q.triggerChopperCrash();
          return {stats, before, atEscape, duplicateEscape, duplicateCrash, after: q.snap()};
        }
      }
      return {stats: q.evacuationStats()};
    });
    assert.equal(result.stats.totalEscaped, 1);
    assert.equal(result.stats.totalCrashed, 0);
    assert.ok(Math.abs(result.stats.chopperPos[0]) > 275 || result.stats.chopperPos[1] > 95);
    assert.equal(result.atEscape.score - result.before, 500);
    assert.equal(result.after.score, result.atEscape.score);
    assert.equal(result.duplicateEscape, false);
    assert.equal(result.duplicateCrash, false);
    const stepDeparture = () => page.evaluate(() => {
      const q=window.__DD_QA, frames=[];
      for(let j=0;j<4;j++){
        q.clearMeteors();
        q.advanceSimulation(30);
        frames.push(q.evacuationStats());
      }
      return frames;
    });
    const safeSkyRender = await capture('chinook-safe-sky', result.stats.chopperPos);
    const climbing = await stepDeparture();
    const departureRender = await capture('chinook-departure', climbing.at(-1).chopperPos);
    const departure = [result.stats, ...climbing, ...await stepDeparture()];
    const visible = departure.filter(s => s.departure.active && s.departure.visible);
    assert.ok(visible.length >= 5, 'same Chinook remains visible beyond the reward boundary');
    assert.ok(visible.at(-1).chopperPos[1] > visible[0].chopperPos[1] + 5);
    assert.ok(maxStep(visible.map(s => ({ position: s.chopperPos }))) < 24);
    assert.equal(departure.at(-1).departure.active,true,'Timer must not hide an unobserved aircraft');
    const cleared=await page.evaluate(()=>{
      const q=window.__DD_QA;
      q.renderFrame(null,0);
      return q.evacuationStats();
    });
    assert.deepEqual(cleared.departure, { active: false, visible: false });
    assert.equal(cleared.retirementReason,'outside-player-view');
    return {position: result.stats.chopperPos, credited: result.atEscape.score - result.before,
      departure: departure.map(s => ({position:s.chopperPos,...s.departure})), safeSkyRender, departureRender};
  });
} finally {
  await browser.close();
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  if (report.errors.length) process.exitCode = 1;
}
