/**
 * Consolidated Visual Showcase — Real-Input Campaign Playability Audit (Milestone 5)
 *
 * Uses REAL CDP keyboard & mouse input (Input.dispatchKeyEvent / dispatchMouseEvent):
 *   - Session 1 (pure user URL, NO ?qa=1): Opening Wave 1 start, dragon flight, burst, gale, gas, real aim/fireball, pause/resume.
 *   - Session 2 (?wave=6 standard UI start): Dusk/night transition, emergency response, roadblocks, real combat.
 *   - Session 3 (?wave=15 standard UI start): Final wave Colossus combat + Game Over defeat & #again Play Again clean reset.
 *
 * Explicitly separates real unassisted player controls from harness defeat trigger.
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(REPO, 'docs', 'preview13', 'evidence-consolidated', 'playability');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.fbx': 'application/octet-stream',
  '.bin': 'application/octet-stream'
};

function findChrome() {
  for (const p of [
    process.env.CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean)) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Edge/Chrome executable found');
}

function startStaticServer(serveRoot = REPO) {
  const server = http.createServer((req, res) => {
    const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    const full = path.resolve(serveRoot, rel);
    if (!full.startsWith(serveRoot) || !existsSync(full) || statSync(full).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(readFileSync(full));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || JSON.stringify(res.exceptionDetails));
    return res.result?.value;
  }
  async key(type, code, key = '', windowsVirtualKeyCode = 0) {
    await this.send('Input.dispatchKeyEvent', { type, code, key: key || code, windowsVirtualKeyCode });
  }
  async holdKey(code, ms, key = '', vk = 0) {
    await this.key('keyDown', code, key, vk);
    await sleep(ms);
    await this.key('keyUp', code, key, vk);
  }
  async clickSelector(selector) {
    const pt = await this.eval(`(() => {
      const el = document.querySelector('${selector}');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, visible: r.width > 0 && r.height > 0 };
    })()`);
    if (!pt || !pt.visible) throw new Error(`Element not clickable: ${selector}`);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    return pt;
  }
  async aimAndFireAt(x, y, shotsCount = 3) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (let i = 0; i < shotsCount; i++) {
      await this.holdKey('Space', 90, ' ', 32);
      await sleep(140);
    }
  }
  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openTab(chrome, url, name) {
  const userDataDir = path.join(REPO, `.tmp-playtest-${name}-${Date.now()}`);
  mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu-sandbox',
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--window-size=1280,720',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank'
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let stderr = '';
  const wsReady = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout for ${name}: ${stderr}`)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    });
  });

  const browserWs = await wsReady;
  const portNum = new URL(browserWs).port;
  const targets = await (await fetch(`http://127.0.0.1:${portNum}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
  await cdp.ready;
  const errors = [];
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails?.text || 'exception');
  });
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url });

  for (let i = 0; i < 240; i++) {
    await sleep(250);
    const ok = await cdp.eval(`Boolean(window.__DD_BOOT_OK && document.getElementById('start'))`);
    if (ok) break;
  }
  // Wait briefly until school model status settles so overlay is cleanly ready
  for (let i = 0; i < 60; i++) {
    const status = await cdp.eval(`document.getElementById('model-status')?.textContent || ''`);
    if (!status.includes('Loading')) break;
    await sleep(250);
  }

  return {
    cdp,
    errors,
    async screenshot(file) {
      const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(OUT_DIR, file), Buffer.from(png.data, 'base64'));
    },
    async cleanup() {
      cdp.close();
      proc.kill();
      await sleep(250);
      try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    }
  };
}

const hudRead = `({
  wave: document.getElementById('wave')?.textContent?.trim(),
  score: document.getElementById('score')?.textContent?.trim(),
  lives: document.getElementById('lives')?.textContent?.trim(),
  hp: document.getElementById('hp')?.textContent?.trim(),
  blockhp: document.getElementById('blockhp')?.textContent?.trim(),
  pauseLabel: document.getElementById('pause')?.textContent?.trim(),
  overlayVisible: getComputedStyle(document.getElementById('overlay')).display !== 'none',
  panelTitle: document.querySelector('#panel h1')?.textContent?.trim(),
  galeText: document.getElementById('breath-meter')?.textContent?.trim()?.slice(0, 60) || '',
  metrics: window.__DD_GAME_METRICS || null
})`;

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const chrome = findChrome();
  const { server, port } = await startStaticServer(REPO);
  const showcaseFlags = 'c02=1&t01=1&expansion3=1&disasterRealism=1&urbanLifeRealism=1';

  const report = { generatedAt: new Date().toISOString(), sessions: [] };

  try {
    // 1. PURE USER SESSION — Wave 1 Opening Gameplay (ZERO ?qa=1 flags!)
    const s1 = await openTab(chrome, `http://127.0.0.1:${port}/index.html?${showcaseFlags}`, 'wave1');
    try {
      await s1.cdp.clickSelector('#start');
      await sleep(600);
      // Real keyboard flight + dash + fire + gale + gas
      await s1.cdp.holdKey('KeyW', 650, 'w', 87);
      await s1.cdp.holdKey('KeyD', 700, 'd', 68);
      await s1.cdp.holdKey('ShiftLeft', 180, 'Shift', 16);
      await s1.cdp.aimAndFireAt(820, 180, 5);
      await s1.cdp.holdKey('KeyF', 240, 'f', 70);
      await s1.cdp.holdKey('KeyA', 650, 'a', 65);
      await s1.cdp.holdKey('KeyE', 550, 'e', 69);
      await s1.cdp.aimAndFireAt(460, 190, 5);
      await sleep(600);
      await s1.screenshot('01-wave1-real-controls.png');
      const hudLive = await s1.cdp.eval(hudRead);

      // Pause & resume verification using real KeyP
      await s1.cdp.holdKey('KeyP', 90, 'p', 80);
      await sleep(300);
      const hudPaused = await s1.cdp.eval(hudRead);
      await s1.cdp.holdKey('KeyP', 90, 'p', 80);
      await sleep(300);
      const hudResumed = await s1.cdp.eval(hudRead);

      if (s1.errors.length) throw new Error(`Wave 1 errors: ${s1.errors.join('; ')}`);
      if (hudLive.overlayVisible || hudLive.wave !== '1') throw new Error(`Wave 1 failed to enter live play: ${JSON.stringify(hudLive)}`);
      if (hudPaused.pauseLabel !== 'Resume' || hudResumed.pauseLabel !== 'Pause') {
        throw new Error(`Pause/Resume toggle failed: ${JSON.stringify({ paused: hudPaused.pauseLabel, resumed: hudResumed.pauseLabel })}`);
      }
      report.sessions.push({
        session: 'Wave 1 Opening Campaign (Pure User URL, No QA Cheats)',
        controlMode: 'Unassisted CDP Keyboard & Mouse (W/A/D/Shift/Space/E/F/P)',
        hudLive,
        pauseResumeVerified: true,
        errors: s1.errors
      });
    } finally {
      await s1.cleanup();
    }

    // 2. MIDDLE WAVE — Wave 6 Night Transition, Emergency Blockade & Real Controls
    const s2 = await openTab(chrome, `http://127.0.0.1:${port}/index.html?${showcaseFlags}&wave=6&qa=1`, 'wave6');
    try {
      await s2.cdp.clickSelector('#start');
      await sleep(700);
      // Real player interaction: skip chapter comic cutscene if opened at chapter start
      const skipVisible2 = await s2.cdp.eval(`!document.getElementById('cinematic-player')?.hidden`);
      if (skipVisible2) {
        await s2.cdp.clickSelector('#cinematic-skip');
        await sleep(500);
      }
      await s2.cdp.holdKey('KeyW', 500, 'w', 87);
      await s2.cdp.holdKey('KeyA', 500, 'a', 65);
      await s2.cdp.aimAndFireAt(520, 175, 4);
      await s2.cdp.holdKey('KeyD', 650, 'd', 68);
      await s2.cdp.holdKey('KeyE', 450, 'e', 69);
      await sleep(1100);
      await s2.screenshot('02-wave6-night-combat.png');
      const snap6 = await s2.cdp.eval(`({ hud: ${hudRead}, qa: window.__DD_QA.snap(), urban: window.__DD_QA.urbanLifeStats() })`);
      if (s2.errors.length) throw new Error(`Wave 6 errors: ${s2.errors.join('; ')}`);
      if (snap6.qa.wave !== 6 || !snap6.qa.active || snap6.qa.paused) throw new Error('Wave 6 inactive/paused: ' + JSON.stringify(snap6.qa));
      report.sessions.push({
        session: 'Wave 6 Dusk/Night Transition & Roadblock Campaign',
        controlMode: 'Standard #start-wave UI (?wave=6) + #cinematic-skip + Unassisted CDP Controls (?qa=1 observer only)',
        wave: snap6.qa.wave,
        shotsFired: snap6.qa.counts.shots,
        cars: snap6.qa.counts.cars,
        visibleParked: snap6.urban.visibleParked,
        visibleBlockades: snap6.urban.visibleBlockades,
        fps: snap6.hud.metrics?.fps ?? null,
        drawCalls: snap6.qa.scene.drawCalls,
        errors: s2.errors
      });
    } finally {
      await s2.cleanup();
    }

    // 3. FINALE WAVE 15 + DEFEAT + #again CLEAN RETRY RESET
    const s3 = await openTab(chrome, `http://127.0.0.1:${port}/index.html?${showcaseFlags}&wave=15&qa=1`, 'wave15');
    try {
      await s3.cdp.clickSelector('#start');
      await sleep(700);
      const skipVisible3 = await s3.cdp.eval(`!document.getElementById('cinematic-player')?.hidden`);
      if (skipVisible3) {
        await s3.cdp.clickSelector('#cinematic-skip');
        await sleep(500);
      }
      await s3.cdp.holdKey('KeyW', 600, 'w', 87);
      await s3.cdp.aimAndFireAt(640, 190, 5);
      await s3.cdp.holdKey('KeyD', 450, 'd', 68);
      await s3.cdp.holdKey('KeyF', 240, 'f', 70);
      await sleep(900);
      await s3.screenshot('03-wave15-colossus-finale.png');
      const snap15 = await s3.cdp.eval(`window.__DD_QA.snap()`);

      // Assisted QA defeat trigger (hitSchool(100)) to verify Game Over UI & #again Play Again teardown
      await s3.cdp.eval(`window.__DD_QA.hitSchool(100)`);
      await sleep(600);
      const gameOverHud = await s3.cdp.eval(hudRead);
      if (!gameOverHud.overlayVisible || !gameOverHud.panelTitle?.includes('GAME OVER')) {
        throw new Error(`Expected GAME OVER screen, got: ${JSON.stringify(gameOverHud)}`);
      }
      await s3.screenshot('04-defeat-gameover-overlay.png');

      // Real CDP click on #again button
      await s3.cdp.clickSelector('#again');
      await sleep(900);
      const skipAfterRetry = await s3.cdp.eval(`!document.getElementById('cinematic-player')?.hidden`);
      if (skipAfterRetry) {
        await s3.cdp.clickSelector('#cinematic-skip');
        await sleep(400);
      }
      const afterRetry = await s3.cdp.eval(`({ hud: ${hudRead}, qa: window.__DD_QA.snap(), dr: window.__DD_QA.disasterRealismStats(), ul: window.__DD_QA.urbanLifeStats() })`);
      await s3.screenshot('05-after-play-again-reset.png');

      if (s3.errors.length) throw new Error(`Wave 15/retry errors: ${s3.errors.join('; ')}`);
      if (afterRetry.qa.schoolDamage !== 0 || afterRetry.qa.counts.meteors < 0 || afterRetry.hud.overlayVisible) {
        throw new Error(`Clean reset failed after #again: ${JSON.stringify(afterRetry)}`);
      }
      report.sessions.push({
        session: 'Wave 15 Finale + Defeat + Play Again Reset',
        controlMode: 'Standard #start-wave UI (?wave=15) + Unassisted Controls + QA Harness Defeat Trigger + Real #again Click',
        wave15DrawCalls: snap15.scene.drawCalls,
        bossActive: snap15.encounterGates?.bossSpawned ?? false,
        gameOverShown: true,
        retrySchoolDamage: afterRetry.qa.schoolDamage,
        retryHp: afterRetry.hud.hp,
        retryDisasterPoolsClean: afterRetry.dr.meteorWakes === 0,
        errors: s3.errors
      });
    } finally {
      await s3.cleanup();
    }

    writeFileSync(path.join(OUT_DIR, 'playability-report.json'), JSON.stringify(report, null, 2));
    console.log('PLAYABILITY AUDIT PASSED CLEANLY (0 errors)');
    for (const s of report.sessions) {
      console.log(`  - ${s.session}: errors=${s.errors.length}`);
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
