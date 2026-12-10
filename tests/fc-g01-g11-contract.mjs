import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';

const strictFc = process.env.FC_STRICT === '1' || process.argv.includes('--strict-fc');
const root = path.resolve(process.env.FC_ROOT || process.cwd());
const importFromRoot = (rel) => import(pathToFileURL(path.join(root, rel)).href);

const { traceMeteorCollision } = await importFromRoot('src/simulation/meteor-collision.js');
const { createMeteorEncounter, meteorBarrageWarning, encounterFragmentPlan } = await importFromRoot('src/simulation/meteor-encounters.js');
const { chooseMeteorTarget } = await importFromRoot('src/simulation/meteor-target.js');
const { selectMeteorWarning } = await importFromRoot('src/simulation/meteor-warning.js');
const { createEvacuationChapter } = await importFromRoot('src/simulation/evacuation-chapter.js');
const { createMilitaryOccupation } = await importFromRoot('src/simulation/military-occupation.js');
const urbanExpPath = path.join(root, 'src/rendering/urban-life-realism-exp.js');
const { getExtraParkedVehicleSpecs } = fs.existsSync(urbanExpPath)
  ? await importFromRoot('src/rendering/urban-life-realism-exp.js')
  : { getExtraParkedVehicleSpecs: () => [] };

const gameSrc = fs.readFileSync(path.join(root, 'src/game.js'), 'utf8');
const indexSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const report = { root, strictFc, items: {} };

function record(id, owner, status, evidence, gaps = []) {
  report.items[id] = { owner, status, evidence, gaps };
  if (strictFc && gaps.length > 0) {
    assert.fail(`${id} (${owner}) failed strict FC gate: ${gaps.join('; ')}`);
  }
}

test('FC-G01: geographic meteor warnings, target spread and radar lead contract', () => {
  const buildings = [
    { id: 'n1', x: -165, z: -20, front: -12, w: 12, d: 12, h: 16, damage: 0, background: false },
    { id: 'c1', x: -30, z: -18, front: -10, w: 12, d: 12, h: 16, damage: 0, background: false },
    { id: 's1', x: 165, z: -20, front: -12, w: 12, d: 12, h: 16, damage: 0, background: false },
    { id: 'b1', x: 95, z: -70, front: -60, w: 14, d: 14, h: 20, damage: 0, background: true },
  ];
  const school = { min: { x: -14, y: 0, z: -26 }, max: { x: 14, y: 18, z: -8 } };
  const farWestMeteor = {
    mesh: { position: { x: -165, y: 110, z: -12 } },
    target: { x: -165, y: 16, z: -12 },
    vel: { y: -18 },
    size: 8.5,
  };
  const warn = selectMeteorWarning([farWestMeteor], school, buildings);
  assert.ok(warn, 'warning produced within eta<=7s');
  assert.equal(warn.label, 'BLOCK');

  const farLeadMeteor = { ...farWestMeteor, vel: { y: -10 } }; // eta = 9.4s
  const farLeadWarn = selectMeteorWarning([farLeadMeteor], school, buildings);
  const enc = createMeteorEncounter(5, 'normal');
  const firstEntryRegions = [...new Set(enc.entries.filter((e) => e.stage === 'parent').map((e) => e.lane))];
  const gaps = [];
  if (farLeadWarn === null) gaps.push('selectMeteorWarning hard-caps eta > 7s (short traverse lead for far regions)');
  if (!['NORTH', 'SOUTH', 'UPTOWN', 'CENTER'].some((r) => warn.label.includes(r))) {
    gaps.push(`warning label "${warn.label}" lacks separated map region naming`);
  }
  if (!firstEntryRegions.includes('north') && !firstEntryRegions.includes('south')) {
    gaps.push(`encounter barrage lanes limited to ${firstEntryRegions.join(',')}`);
  }
  const tSample = chooseMeteorTarget(buildings, -8, () => 0.5, 'normal');
  assert.ok(Number.isFinite(tSample.x) && Number.isFinite(tSample.z));
  record('FC-G01', 'DD04', gaps.length ? 'partial_baseline' : 'implemented', {
    sampleWarningLabel: warn.label,
    etaCutoffSec: 7,
    encounterLanes: firstEntryRegions,
  }, gaps);
});

test('FC-G02: world-top meteor entry height vs encounter staging & parent fragmentation', () => {
  const m = gameSrc.match(/function\s+meteorEntryHeight\([^)]*\)\s*\{\s*[^}]*minimum=(\d+)/);
  const minMatch = gameSrc.match(/function\s+meteorEntryHeight\s*\(z\s*,\s*size\s*,\s*minimum=(\d+)\)/);
  assert.ok(minMatch, 'meteorEntryHeight symbol present in src/game.js');
  const worldEntryMin = Number(minMatch[1]);
  assert.ok(worldEntryMin >= 330);

  const enc1 = createMeteorEncounter(1, 'normal');
  const parentHeights = enc1.entries.filter((e) => e.stage === 'parent').map((e) => e.height);
  const maxEncParentH = Math.max(...parentHeights);
  const plan = encounterFragmentPlan({ encounterStage: 'parent', vel: { y: -8.2 } });
  assert.equal(plan.stage, 'shard');
  assert.deepEqual(plan.spread, [-1, 1]);

  const gaps = [];
  if (maxEncParentH < 250) {
    gaps.push(`createMeteorEncounter parent height=${Math.min(...parentHeights)}..${maxEncParentH} (< world-top ${worldEntryMin})`);
  }
  record('FC-G02', 'DD04', gaps.length ? 'partial_baseline' : 'implemented', {
    worldEntryMinimumY: worldEntryMin,
    encounterParentHeightRange: [Math.min(...parentHeights), maxEncParentH],
    shardPlanStage: plan.stage,
  }, gaps);
});

test('FC-G03: helicopter rescue escort climbing corridor & safe-exit vs crash accounting', () => {
  const scene = new THREE.Scene();
  let escaped = 0;
  let crashed = 0;
  const evac = createEvacuationChapter({
    scene,
    beginCrash: () => ({}),
    flyCrash: () => {},
    landCrash: () => {},
    message: () => {},
    sound: () => {},
    ignite: () => {},
    flashAt: () => {},
    emitImpact: () => {},
    onChopperEscaped: () => { escaped++; },
    onChopperCrashed: () => { crashed++; },
  });
  const s0 = evac.getStats();
  assert.equal(s0.TOTAL_RUNS, 6);
  assert.equal(typeof evac.getStats, 'function');
  const evacSrc = fs.readFileSync(path.join(root, 'src/simulation/evacuation-chapter.js'), 'utf8');
  const escapeXMatch = evacSrc.match(/Math\.abs\(foregroundRoot\.position\.x\)\s*>\s*(\d+)/);
  const escapeThreshold = escapeXMatch ? Number(escapeXMatch[1]) : null;
  const gaps = [];
  if (!evacSrc.includes('safeExitZone') && (escapeThreshold === null || escapeThreshold < 120)) {
    gaps.push(`escort escape threshold abs(x) > ${escapeThreshold} triggers near camera margin rather than far world safe-exit zone`);
  }
  record('FC-G03', 'DD08', gaps.length ? 'partial_baseline' : 'implemented', {
    TOTAL_RUNS: s0.TOTAL_RUNS,
    escapeThresholdX: escapeThreshold,
    autoShieldAtEscortStart: evacSrc.includes("active && !isSecondary && (phase === 'loading' || phase === 'escort')"),
    escapedCountInit: escaped,
    crashedCountInit: crashed,
  }, gaps);
});

test('FC-G04: dragon health gauge & continuous regeneration vs discrete dragonLives', () => {
  const hasHealthGauge = /dragon-health|dragonHealthBar|id=["']dragon-hp/i.test(indexSrc) || /dragonHealth\b/.test(gameSrc);
  const hasRegen = /dragonRegen|regenerateDragonHealth/i.test(gameSrc);
  const resetsHealth = gameSrc.includes('dragonHealth=100;dragonRegenDelay=0');
  const hasRamCost = /PHYSICAL METEOR CONTACT/.test(gameSrc);
  assert.ok(gameSrc.includes('let ambulanceTimer=10;let helicopterTimer=8,crowdTimer=0,gasCooldown=0,dragonLives=3'));
  const gaps = [];
  if (!hasHealthGauge) gaps.push('no dedicated dragon-health gauge in HUD (uses discrete #lives = 3)');
  if (!hasRegen) gaps.push('no continuous bounded dragon-health regeneration implemented');
  record('FC-G04', 'DD04', gaps.length ? 'absent_pending_fc_owner' : 'implemented', {
    discreteLivesHudPresent: indexSrc.includes('id="lives"'),
    hasHealthGauge,
    hasRegen,
    resetsHealth,
    hasRamCost,
  }, gaps);
});

test('FC-G05: earned decaying school shield gauge vs fixed-timer cooldown', () => {
  const hasShieldGauge = /school-shield|shieldGauge|shield-bar/i.test(indexSrc);
  const hasShieldDecay = /schoolShieldEnergy|shieldEnergy\s*-=/.test(gameSrc);
  const hasTimedShield = /function\s+activateShield\(\)\{schoolShieldUntil=elapsed\+9/.test(gameSrc);
  assert.equal(typeof hasTimedShield, 'boolean');
  const gaps = [];
  if (!hasShieldGauge) gaps.push('no dedicated school shield energy gauge distinct from #power-status text');
  if (!hasShieldDecay) gaps.push('uses fixed-duration schoolShieldUntil timer rather than decaying continuous shield energy');
  record('FC-G05', 'DD04', gaps.length ? 'partial_baseline' : 'implemented', {
    hasShieldGauge,
    hasShieldDecay,
    fixedTimerBaseline: hasTimedShield,
  }, gaps);
});

test('FC-G06: surface-specific meteor collision metadata (roof/facade/ground/breach)', () => {
  const school = { min: { x: 100, y: 0, z: 100 }, max: { x: 110, y: 20, z: 110 } };
  const bldg = { id: 'A', x: 0, z: 0, w: 4, d: 4, h: 10, damage: 0, viewerParcel: true };
  const roofHit = traceMeteorCollision({ x: 0, y: 20, z: 0 }, { x: 0, y: 0, z: 0 }, [bldg], school, true, []);
  const sideHit = traceMeteorCollision({ x: -5, y: 9, z: 0 }, { x: 0, y: 4, z: 0 }, [bldg], school, true, []);
  const groundHit = traceMeteorCollision({ x: 40, y: 20, z: 40 }, { x: 40, y: 0, z: 40 }, [bldg], school, true, []);
  assert.equal(roofHit.kind, 'building');
  assert.equal(sideHit.kind, 'building');
  assert.equal(groundHit.kind, 'ground');
  const hasSurfaceMeta = 'surface' in roofHit && roofHit.surface === 'roof' && sideHit.surface === 'facade' && groundHit.surface === 'ground';
  const hasContactOutcomeModule = fs.existsSync(path.join(root, 'src/simulation/contact-outcome.js'));
  const hasHostCrumbleWiring = hasContactOutcomeModule && /contactOutcome/.test(gameSrc);
  const gaps = [];
  if (!hasSurfaceMeta) gaps.push('contact.surface metadata not present on this branch yet (awaiting DD06 be556db0 intake)');
  if (!hasHostCrumbleWiring) gaps.push('physical falling contact rubble/crumble pieces not wired in host game.js yet (pending DD06 99255c44 intake)');
  const status = gaps.length === 0 ? 'implemented' : (hasSurfaceMeta || hasContactOutcomeModule ? 'partial_baseline' : 'absent_pending_fc_owner');
  record('FC-G06', 'DD06', status, {
    roofKind: roofHit.kind,
    hasSurfaceMeta,
    hasContactOutcomeModule,
    hasHostCrumbleWiring,
    roofSurface: roofHit.surface ?? null,
    sideSurface: sideHit.surface ?? null,
    groundSurface: groundHit.surface ?? null,
  }, gaps);
});

test('FC-G07: fiery meteor breakup & falling embers vs particle-budget baseline', () => {
  const hasEmbers = /emberBreakup|fallingEmber|spawnMeteorBreakupEmbers/i.test(gameSrc);
  const hasTrailEmberPool = gameSrc.includes('trailEmberPool');
  assert.equal(hasTrailEmberPool, true);
  const gaps = [];
  if (!hasEmbers) gaps.push('violent non-firework fiery breakup + multi-tier ember cascade pending DD12 FC-G07');
  record('FC-G07', 'DD12', gaps.length ? 'partial_baseline' : 'implemented', {
    hasTrailEmberPool,
    hasEmbers,
  }, gaps);
});

test('FC-G08 & FC-G09: military dual-target defense & wide cityscape jet passes', () => {
  const scene = new THREE.Scene();
  const dragon = new THREE.Object3D();
  dragon.position.set(0, 22, 16);
  const milSrc = fs.readFileSync(path.join(root, 'src/simulation/military-occupation.js'), 'utf8');
  const mil = createMilitaryOccupation({
    scene,
    dragon,
    getWave: () => 12,
    onDragonHit: () => {},
    onMeteorHit: () => {},
    onBlast: () => {},
    onMessage: () => {},
  });
  const s = mil.counts();
  assert.equal(s.batteries, 0);
  const aimsAtMeteors = /closestMeteor|selectMilitaryTarget|aimAtMeteor/i.test(milSrc);
  const hasJets = /fighterJet|jetSquadron|spawnMilitaryJet/i.test(gameSrc + '\n' + milSrc);
  const g08Gaps = [];
  const g09Gaps = [];
  if (!aimsAtMeteors) g08Gaps.push('ground batteries aim strictly at dragon.position (missiles hit meteors only opportunistically)');
  if (!hasJets) g09Gaps.push('citywide multi-depth jet passes not implemented yet');
  record('FC-G08', 'DD08', g08Gaps.length ? 'partial_baseline' : 'implemented', {
    missilesCheckMeteorsAlongFlight: milSrc.includes('nearestSegmentSphereHit(previousPosition,m.mesh.position,meteors'),
    aimsAtMeteors,
  }, g08Gaps);
  record('FC-G09', 'DD08', g09Gaps.length ? 'absent_pending_fc_owner' : 'implemented', { hasJets }, g09Gaps);
});

test('FC-G10 & FC-G11: full-corridor moving traffic/pedestrians & dense static parking', () => {
  const seedMatch = gameSrc.match(/spawnCar\([^)]*\)/g);
  assert.ok(seedMatch && seedMatch.length >= 1);
  const carSpanMatch = gameSrc.match(/CROSS_STREET_X\[Math\.floor\(Math\.random\(\)\*CROSS_STREET_X\.length\)\]:\(Math\.random\(\)-\.5\)\*(\d+)/);
  const carSpanWidth = carSpanMatch ? Number(carSpanMatch[1]) : null;
  const crowdSpanMatch = gameSrc.match(/crowd\.length<crowdTarget[\s\S]{0,200}\(Math\.random\(\)-\.5\)\*(\d+)/);
  const crowdSpanWidth = crowdSpanMatch ? Number(crowdSpanMatch[1]) : null;
  const extraParked = getExtraParkedVehicleSpecs();
  const hasUrbanParkedFile = fs.existsSync(urbanExpPath);
  if (hasUrbanParkedFile) assert.equal(extraParked.length, 10);
  const totalParkedBaseline = 6 + extraParked.length;
  const hasDistantMovingTraffic = /distantTraffic|ambientMovingTraffic/i.test(gameSrc);

  const g10Gaps = [];
  const g11Gaps = [];
  if (carSpanWidth !== null && carSpanWidth < 400) {
    g10Gaps.push(`seedChapterTrafficAndCrowd spawns moving cars in +- ${carSpanWidth / 2}m vs full Broad corridor (+-260m+)`);
  }
  if (crowdSpanWidth !== null && crowdSpanWidth < 400) {
    g10Gaps.push(`pedestrian seed span +- ${crowdSpanWidth / 2}m leaves outer ends sparse`);
  }
  if (totalParkedBaseline < 30) {
    g11Gaps.push(`baseline static parked car inventory=${totalParkedBaseline} (6 base + 10 urbanLifeRealism); dense lots/side-street rows pending DD10`);
  }
  if (!hasDistantMovingTraffic) {
    g11Gaps.push('distant parallel/perpendicular street moving traffic day/night stream absent');
  }
  record('FC-G10', 'DD08', g10Gaps.length ? 'partial_baseline' : 'implemented', {
    carSpanWidth,
    crowdSpanWidth,
  }, g10Gaps);
  record('FC-G11', 'DD10', g11Gaps.length ? 'partial_baseline' : 'implemented', {
    baseParkedCount: 6,
    showcaseExtraParkedCount: extraParked.length,
    totalParkedBaseline,
    hasDistantMovingTraffic,
  }, g11Gaps);

  if (process.env.FC_REPORT_OUT) {
    fs.mkdirSync(path.dirname(process.env.FC_REPORT_OUT), { recursive: true });
    fs.writeFileSync(process.env.FC_REPORT_OUT, JSON.stringify(report, null, 2));
  }
});
