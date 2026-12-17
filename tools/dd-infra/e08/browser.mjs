/* Real-time Evaluation08 play. QA calls below read production state only. */
import { createHash } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

const config = JSON.parse(await readFile(process.argv[2], 'utf8'));
const { checkout, out, address, provenance, conditions, playwright, executable } = config;
const { chromium } = await import(pathToFileURL(playwright));
const { mulberry32ScriptSource } = await import(pathToFileURL(join(checkout, 'qa/fc-scenario-library.mjs')));
const { E08_TOTAL_WAVES, e08PhaseRules } = await import(pathToFileURL(join(checkout, 'src/simulation/e08-campaign-schedule.js')));
if (E08_TOTAL_WAVES !== 17) throw Error('Source does not implement the expected 17-wave schedule');

const report = {
  schema: 'dd-e08-independent-1', provenance, conditions,
  execution: {
    method: 'ordinary-browser-input', start_wave: conditions.start_wave,
    mutations: [], forced_victory: false, injected_entities: false, diagnostic_flags: [], synthetic: false,
    randomness: 'seeded-browser-Math.random-and-guardian', timing: 'real-time',
    inputs: { steering: 0, fire: 0, skips: 0 },
  },
  initialization: {},
  scheduled_rules: Array.from({ length: E08_TOTAL_WAVES }, (_, index) => e08PhaseRules(index + 1)),
  samples: [], cinematics: [], errors: [], terminal: { kind: 'incomplete' },
};
async function persist() {
  const path = join(out, 'report.json');
  await writeFile(path + '.tmp', JSON.stringify(report, null, 2) + '\n');
  await rename(path + '.tmp', path);
}
const remember = (error) => report.errors.push(error?.stack ?? String(error));
await persist();

let browser, context, page, video, processSession, recordingClock;
const held = new Set();
async function key(name, on) {
  if (held.has(name) === on) return;
  if (on) {
    await page.keyboard.down(name);
    held.add(name);
  } else {
    await page.keyboard.up(name);
    held.delete(name);
  }
  report.execution.inputs[name === 'Space' ? 'fire' : 'steering']++;
}

function observe({ drain, aim }) {
  const qa = window.__DD_QA;
  const s = qa.snap();
  const renderer = window.__DD_RENDERER;
  const camera = window.__DD_CAMERA;
  const THREE = window.__DD_THREE;
  const motion = qa.inputEvidence();
  const theater = window.__DD_ORBITAL_THEATER;
  const stats = qa.orbitalStats?.();
  const drones = qa.policeDrones?.();
  const gunships = qa.gunships?.();
  const military = qa.militaryCounts?.();
  const aircraft = qa.simulationDetails?.().helicopters || [];
  const fleet = qa.evacuationStats?.().fleet ?? null;
  const background = qa.backgroundBattle?.();
  const groundUnits = window.__DD_SCENE.children.filter(node =>
    node.visible && ['m1-tank', 'advanced-tank', 'mobile-rocket-launcher'].includes(node.userData.vehicleVariant));
  const meteors = s.meteors.filter(item => !item.grounded && item.hp > 0);
  const satellites = theater?.satellites ?? [];
  const actors = [...satellites, ...theater?.orbitalCraft ?? []];
  const orbital = actors.map((actor, index) => ({
    id: String(actor.id ?? actor.root.id),
    role: index < satellites.length ? 'satellite'
      : ({ 'rocket-vehicle': 'booster', 'spacecraft-gunship': 'orbital-gunship' }[actor.kind] ?? actor.kind),
    alive: !actor.destroyed && actor.root.visible && theater.group.visible,
    destroyed: actor.destroyed,
    // Attribution is optional telemetry. A destroyed asset alone proves no cause.
    player_retired: actor.retirementSource === 'player',
    x: actor.root.position.x,
  }));
  const occupancy = [
    ...meteors.map(row => ({ kind: 'meteor', id: String(row.id), x: row.x })),
    ...drones?.states?.map(row => ({ kind: 'drone', id: String(row.id), x: row.x })) || [],
    ...gunships?.units?.map(row => ({ kind: 'gunship', id: String(row.id), x: row.x })) || [],
    ...qa.getCars().map(car => ({ kind: 'vehicle', id: String(car.root.id), x: car.root.position.x })),
    ...groundUnits.map(node => ({ kind: 'military-ground', id: String(node.id), x: node.position.x })),
    ...fleet?.aircraft?.filter(row => row.flight?.departure?.visible).map(row => ({
      kind: row.role, id: String(row.id), x: row.flight.chopperPos[0],
    })) || [],
    ...orbital.filter(row => row.alive).map(row => ({ kind: row.role, id: row.id, x: row.x })),
  ];
  const viewport = renderer.domElement.getBoundingClientRect();
  const player = new THREE.Vector3(...motion.dragon);
  const power = document.querySelector('#power-status')?.textContent || '';
  const mega = /\bMEGA [\d.]+s/.test(power);
  const speed = mega ? 120 : power.includes('STREAM ') ? 78 : power.includes('BLUE ') ? 84 : 64;
  let shot = null;
  let priority = -Infinity;
  const candidates = meteors.map(m => ({
    pos: new THREE.Vector3(m.x, m.y, m.z), velocity: new THREE.Vector3(m.vx || 0, m.vy || 0, m.vz || 0),
    weight: m.powerup === 'mega_fire_breath' ? 200 : m.boss ? 100 : Math.abs(m.x) < 16 ? 48 : 26,
  }));
  if (s.wave === 17 && theater?.group.visible) {
    for (const actor of actors) {
      if (!actor.destroyed && actor.root.visible && (actor.kind || mega)) {
        candidates.push({ pos: actor.root.position, weight: mega ? 300 : 160 });
      }
    }
  }
  for (const target of aim ? candidates : []) {
    const predicted = target.pos.clone();
    let travel = player.distanceTo(predicted) / speed;
    if (target.velocity) for (let step = 0; step < 3; step++) {
      predicted.copy(target.pos).addScaledVector(target.velocity, travel + .06);
      travel = player.distanceTo(predicted) / speed;
    }
    if (predicted.y < 4 || travel > 2.1) continue;
    const ray = predicted.clone();
    if (s.wave === 17 && Math.abs(predicted.z - player.z) > 1) {
      const intersection = -player.z / (predicted.z - player.z);
      if (intersection > 0) ray.sub(player).multiplyScalar(intersection).add(player);
    }
    ray.project(camera);
    if (Math.abs(ray.x) > .96 || Math.abs(ray.y) > .96 || ray.z < -1 || ray.z > 1) continue;
    const weight = target.weight - travel * 18;
    if (weight <= priority) continue;
    priority = weight;
    shot = [viewport.left + (ray.x + 1) * viewport.width / 2, viewport.top + (1 - ray.y) * viewport.height / 2];
  }
  const moveTarget = candidates.filter(row => row.weight >= 40)
    .sort((a, b) => b.weight - a.weight || player.distanceTo(a.pos) - player.distanceTo(b.pos))[0];
  const overlay = document.querySelector('#overlay');
  const cinematic = document.querySelector('#cinematic-player');
  const intercepts = qa.combatEvidence?.().intercepts;
  const flight = qa.dd03FlightFire?.();
  const liveDrones = drones?.states?.filter(row => row.state !== 'crashed') ?? [];
  return {
    sample: {
      wave: s.wave, game_t: s.elapsed, active: s.active, paused: s.paused,
      school: s.hp, block: qa.neighborhoodHealth(), score: s.score, shots: motion.shots, intercepts,
      player: { position: motion.dragon, velocity: motion.velocity, attitude: qa.dragonPose?.(),
        wingover: flight?.wingover, wing_amplitude: flight?.wingAmplitude, anti_stationary: qa.antiStationary?.() },
      school_shield: s.schoolShield,
      progress: { pending: s.campaign.remaining, settling_or_recovering: s.campaign.between > 0 ||
        !!s.chapterTransition.active || !!s.chapterTransition.postCutsceneWave },
      campaign_mode: { free_flight: s.campaign.freeFlightMode },
      frame_ms: drain ? window.__ddE08Frames.splice(0) : [],
      draw_calls: s.scene.drawCalls, resources: {
        geometries: s.scene.meshes, textures: s.scene.textures, used_js_heap_bytes: performance.memory?.usedJSHeapSize,
      },
      encounters: {
        meteors: meteors.length, hunter_meteors: meteors.filter(row => row.kind === undefined && !row.fragment).length,
        police_helicopters: aircraft.filter(row => ['ice', 'police'].includes(row.role) && !row.crashing).length,
        ice: aircraft.filter(row => row.role === 'ice' && !row.crashing).length,
        drones: drones?.active, police_drones: liveDrones.filter(row => row.variant === 'police').length,
        military_drones: liveDrones.filter(row => row.variant === 'military').length,
        gunships: gunships?.active, military_ground: military?.batteries,
        background_battle: background?.active ? background.fighters + background.tanks + background.gunships : 0,
        fighters: s.finalSquadron.fighters, orbital: s.wave === 17 && theater?.group.visible ? stats?.satellitesActive : 0,
      },
      occupancy, fleet, orbital: s.wave === 17 ? { active_satellites: stats?.satellitesActive, targets: orbital } : null,
      injected_meteors: s.meteors.filter(row => row.testMeteor).map(row => row.id),
      boss_meteors: s.meteors.filter(row => row.boss).length,
      fragments: s.meteors.filter(row => row.fragment).map(row => ({
        id: row.encounterId ?? row.id, parent_id: row.parentId, y: row.y, vy: row.vy, grounded: row.grounded,
      })),
      drone_states: liveDrones,
      military_units: groundUnits.map(node => ({ id: node.id, variant: node.userData.vehicleVariant,
        x: node.position.x, z: node.position.z })),
      powerups: s.meteors.map(row => row.powerup).filter(Boolean),
      meteor_impacts: s.meteorEncounter?.impacts ?? [], lastErrors: s.lastErrors,
      gates: s.encounterGates,
    },
    target: moveTarget?.pos.toArray(),
    shot, fallback: [viewport.left + viewport.width / 2, viewport.top + viewport.height * .32],
    title: overlay?.getClientRects().length ? document.querySelector('#panel h1')?.textContent : null,
    cinematic: cinematic && !cinematic.hidden ? document.querySelector('#cinematic-chapter')?.textContent : '',
  };
}

try {
  browser = await chromium.launch({ executablePath: executable, args: ['--enable-unsafe-swiftshader'] });
  const viewport = { width: conditions.viewport[0], height: conditions.viewport[1] };
  context = await browser.newContext({
    viewport, serviceWorkers: 'block',
    ...(conditions.record ? { recordVideo: { dir: out, size: viewport } } : {}),
  });
  processSession = await browser.newBrowserCDPSession().catch(() => null);
  conditions.browser_version = browser.version();
  await context.addInitScript({ content: mulberry32ScriptSource(conditions.seed) });
  await context.addInitScript(({ seed, origin }) => {
    if (window.top !== window || location.origin !== origin) return;
    // This build consumes one Uint32 as its campaign seed on the ordinary start action.
    const draw = crypto.getRandomValues;
    crypto.getRandomValues = function (array) {
      if (!(array instanceof Uint32Array) || array.length !== 1 ||
          !new Error().stack.includes('safelyStart')) return draw.call(this, array);
      array[0] = seed;
      window.__ddE08GuardianSeed = seed;
      crypto.getRandomValues = draw;
      return array;
    };
  }, { seed: conditions.seed, origin: new URL(address).origin });
  await context.addInitScript(() => {
    window.__ddE08Frames = [];
    let previous;
    function tick(now) {
      if (previous !== undefined && window.__ddE08Frames.length < 600) window.__ddE08Frames.push(now - previous);
      previous = now;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  recordingClock = performance.now();
  page = await context.newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', remember);
  page.on('crash', () => remember('Chromium page crashed'));
  page.on('requestfailed', request => {
    const message = request.failure()?.errorText;
    if (/\/src\/[^?#]+\.m?js(?:[?#]|$)/.test(request.url()) && message !== 'net::ERR_ABORTED') {
      remember(`${message} ${new URL(request.url()).pathname}`);
    }
  });
  page.on('response', response => {
    if (response.status() >= 400 && /\/src\/[^?#]+\.m?js(?:[?#]|$)/.test(response.url())) {
      remember(`HTTP ${response.status()} ${new URL(response.url()).pathname}`);
    }
  });
  video = page.video();
  const manifest = await page.request.get(new URL('/PACKAGE-MANIFEST.json', address).href);
  const digest = createHash('sha256').update(await manifest.body()).digest('hex');
  report.initialization.package_verified = manifest.ok() && digest === provenance.package_manifest_sha256;
  if (!report.initialization.package_verified) throw Error('Served manifest failed the provenance check');
  await page.goto(address, { waitUntil: 'domcontentloaded' });
  // Persist partial readiness even when a build never makes it to its menu.
  const bootDeadline = performance.now() + 150000;
  while (performance.now() < bootDeadline) {
    const ready = await page.evaluate(() => ({
      boot: window.__DD_BOOT_OK === true,
      combined_ready: window.__DD_COMBINED_READY === true,
      school_overlay_ready: window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady === true,
      startup_error: window.__DD_QA?.combinedStartup?.().error || null,
      build: window.__DD_BUILD_INFO?.build,
    }));
    const { build, startup_error: startupError, ...flags } = ready;
    Object.assign(report.initialization, flags);
    if (startupError) throw Error(`Combined startup: ${startupError}`);
    if (report.errors.length) throw Error('Runtime exception during initialization');
    if (Object.values(flags).every(Boolean)) {
      if (build !== provenance.build) throw Error(`Loaded build disagrees with package: ${build}`);
      break;
    }
    await page.waitForTimeout(750);
  }
  if (!report.initialization.school_overlay_ready || !report.initialization.boot ||
      !report.initialization.combined_ready) throw Error('Initialization deadline expired');
  provenance.renderer = conditions.renderer = await page.evaluate(() => {
    const gl = window.__DD_RENDERER.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  });
  await page.selectOption('#difficulty', conditions.difficulty);
  await page.selectOption('#graphics', conditions.graphics);
  await page.locator('#start-wave').fill(String(conditions.start_wave));
  const start = page.locator('#start');
  if (!await start.isEnabled()) throw Error('Campaign start control is disabled');
  await start.press('Enter');
  report.initialization.start_clicked = true; // Keyboard activation of the ordinary start button.
  const activation = performance.now();
  const started = await page.evaluate(() => {
    window.__ddE08Frames.length = 0;
    const state = window.__DD_QA.snap();
    return { wave: state.wave, active: state.active, settings: state.campaignSettings,
      graphics: state.renderVisibility.preset, guardian_seed: window.__ddE08GuardianSeed ?? null,
      startup_error: window.__DD_START_ERROR ?? null };
  });
  const { startup_error: startupError, ...observed } = started;
  report.initialization.start_observed = observed;
  if (startupError) throw Error(startupError);
  if (started.settings.startWave !== conditions.start_wave || started.settings.difficulty !== conditions.difficulty) {
    throw Error('Campaign menu did not apply the requested run settings');
  }
  if (started.guardian_seed !== conditions.seed) throw Error('Campaign did not consume the pinned Guardian seed');
  if (started.graphics !== conditions.graphics) throw Error('Campaign did not apply the requested graphics preset');
  await persist();
  let began;
  let nextSample = 0;
  let lastCinematic = '';
  let lastWave;
  while (began === undefined || performance.now() - began < conditions.horizon_seconds * 1000) {
    const state = await page.evaluate(observe, {
      drain: began === undefined || performance.now() - began >= nextSample, aim: conditions.strategy !== 'inactive',
    });
    if (began === undefined) {
      began = performance.now();
      report.recording = { requested: conditions.record, gameplay_start_ms: Math.round(began - recordingClock),
        start_to_first_sample_ms: Math.round(began - activation) };
    }
    const { sample } = state;
    const t = Math.round(performance.now() - began) / 1000;
    const result = state.title?.match(/PHILADELPHIA SAVED|GAME OVER/i)?.[0];
    if (result || t * 1000 >= nextSample || sample.wave !== lastWave) {
      if (processSession) {
        const info = await processSession.send('SystemInfo.getProcessInfo').catch(() => null);
        if (info) sample.resources.browser_cpu_seconds = info.processInfo.reduce((sum, process) => sum + process.cpuTime, 0);
      }
      report.samples.push({ ...sample, t });
      lastWave = sample.wave;
      nextSample = t * 1000 + conditions.sample_ms;
      await persist();
    }
    if (report.errors.length) throw Error('Runtime exception after start');
    if (result) {
      const victory = /PHILADELPHIA SAVED/i.test(result);
      report.terminal = { kind: victory ? 'victory' : 'defeat', wave: sample.wave,
        active: sample.active, victory_panel: victory, title: state.title };
      break;
    }
    if (!state.cinematic) lastCinematic = '';
    if (state.cinematic && state.cinematic !== lastCinematic) {
      lastCinematic = state.cinematic;
      report.cinematics.push({ wave: sample.wave, title: state.cinematic, t });
      for (const name of [...held]) await key(name, false);
      const skip = page.locator('#cinematic-skip');
      if (await skip.isVisible()) {
        await skip.press('Enter');
        report.execution.inputs.skips++;
      }
    } else if (sample.active && !sample.paused && conditions.strategy !== 'inactive') {
      if (conditions.strategy === 'mobile') {
        const [x, y] = sample.player.position;
        const [targetX, targetY] = state.target || [Math.sin(sample.game_t * .68) * 56, 54];
        const altitude = sample.wave === 17 ? Math.max(270, targetY - 9) : Math.min(175, Math.max(33, targetY - 12));
        await key('KeyW', y < altitude - 4);
        await key('KeyS', y > altitude + 5);
        await key('KeyA', x > targetX + 6);
        await key('KeyD', x < targetX - 6);
      }
      await page.mouse.move(...(state.shot || state.fallback));
      await key('Space', true);
    }
    await page.waitForTimeout(175);
  }
  if (report.terminal.kind === 'incomplete') {
    report.terminal = { kind: 'horizon', wave: report.samples.at(-1)?.wave ?? null };
  }
} catch (error) {
  remember(error);
  report.terminal = { kind: 'error', wave: report.samples.at(-1)?.wave ?? null };
} finally {
  for (const name of [...held]) await key(name, false).catch(remember);
  if (context) await context.close().catch(remember);
  if (video) {
    try {
      const original = await video.path();
      const { rm } = await import('node:fs/promises');
      await video.saveAs(join(out, 'play.webm'));
      if (original !== join(out, 'play.webm')) await rm(original, { force: true });
    } catch (error) {
      remember(error);
    }
  }
  if (browser) await browser.close().catch(remember);
  if (report.errors.length) report.terminal.kind = 'error';
  await persist();
}
if (report.terminal.kind === 'error') process.exitCode = 1;
