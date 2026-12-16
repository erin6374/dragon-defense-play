import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

import { createPersistentRubbleSystem, estimateStructuralVolume } from '../src/rendering/persistent-rubble.js';
import { createBuildingElectricalShorts } from '../src/rendering/building-electrical-shorts.js';
import { createStreetWaterRunoff } from '../src/rendering/street-water-runoff.js';

const root = new URL('../', import.meta.url);
const readSrc = p => readFileSync(new URL(p, root), 'utf8');

test('Persistent rubble system is owner-scoped, visually commensurate, bounded, and clean on repair/reset', () => {
  const scene = new THREE.Scene();
  const rubble = createPersistentRubbleSystem(THREE, scene, { capacity: 1800 });

  const rowhouse = { id: 'row-1', x: -30, z: -8, w: 6.2, d: 14, h: 10, damage: 0 };
  const largerBldg = { id: 'church-1', x: 35, z: -12, w: 18, d: 24, h: 19, damage: 0 };
  const school = { id: 'school', x: 0, z: -22, w: 28, d: 34, h: 18, school: true };

  // Below threshold -> no rubble yet
  rowhouse.damage = 0.20;
  rubble.syncBuildings([rowhouse, largerBldg], school, 0.5);
  assert.equal(rubble.stats().owners, 0);
  assert.equal(rubble.stats().pieces, 0);

  // Partial damage >= 0.35 starts growing rubble, full collapse creates full heap
  rowhouse.damage = 0.55;
  largerBldg.damage = 1.0;
  rubble.syncBuildings([rowhouse, largerBldg], school, 0.5);
  const partialRow = rubble.describeOwner('bldg:row-1');
  const fullLarger = rubble.describeOwner('bldg:church-1');
  assert.ok(partialRow && partialRow.pieceCount > 0);
  assert.ok(fullLarger && fullLarger.representedRubbleVolume > partialRow.representedRubbleVolume * 2.0,
    'Larger collapsed building produces noticeably greater rubble volume than partially damaged rowhouse');

  // Rowhouse collapses to 100%, adjacent collapses retain earlier owners without eviction
  rowhouse.damage = 1.0;
  const neighbors = [];
  for (let i = 0; i < 18; i++) {
    neighbors.push({ id: `adj-${i}`, x: -80 + i * 9, z: -12, w: 7, d: 12, h: 10, damage: 1.0 });
  }
  rubble.syncBuildings([rowhouse, largerBldg, ...neighbors], school, 1.0);
  const st = rubble.stats();
  assert.equal(st.owners, 21, 'All 20 buildings + collapsed school persist simultaneously with zero eviction');
  assert.ok(st.drawCalls > 0 && st.drawCalls <= 3, 'Bounded instanced draw calls');
  assert.ok(rubble.describeOwner('school:tech-freire').pieceCount >= 80);

  // Structural proportionality check
  assert.ok(estimateStructuralVolume(largerBldg) > estimateStructuralVolume(rowhouse) * 3);

  // Owner isolation: clearing one owner preserves others
  assert.equal(rubble.clearOwner('bldg:row-1'), true);
  assert.equal(rubble.describeOwner('bldg:row-1'), null);
  assert.ok(rubble.describeOwner('bldg:church-1'));

  // Diagnostic visibility toggle and full repair/reset clear
  rubble.setVisible(false);
  assert.equal(rubble.stats().drawCalls, 0);
  rubble.setVisible(true);
  assert.ok(rubble.stats().drawCalls > 0);

  rubble.clear();
  assert.equal(rubble.stats().owners, 0);
  assert.equal(rubble.stats().pieces, 0);
  assert.equal(rubble.stats().drawCalls, 0);
});

test('src/game.js gates building electrical shorts and water-main ruptures off in normal play while preserving unrelated VFX/audio', () => {
  const game = readSrc('src/game.js');

  assert.ok(game.includes("const utilityHazardsEnabled=cinematicVisualQuery.get('utilityHazards')==='1';"));
  assert.match(game, /if\(!utilityHazardsEnabled\|\|!performanceLab\.isEnabled\('particles'\)\)return;/);
  assert.match(game, /onElectricalShort:\(x,y,z,power=1\.0\)=>\{\s*if\(!utilityHazardsEnabled\)return;/);
  assert.match(game, /if\(utilityHazardsEnabled&&bldg&&bldg\.damage>0\.10/);
  assert.match(game, /if\(utilityHazardsEnabled&&onSchoolStructure&&schoolDamage>0\.10/);
  assert.match(game, /const hasWater=utilityHazardsEnabled\?/);
  assert.match(game, /streetWaterRunoff\?\.update\?\.\(dt, utilityHazardsEnabled&&craters\.some\(c=>c\.geyserGroup\)\)/);
  assert.match(game, /if\(utilityHazardsEnabled&&cinematicFX\.waterJet\)/);
  assert.match(game, /if\(utilityHazardsEnabled&&Math\.random\(\)<dt\*12\)/);

  // Preserve firefighting water spray, orbital/ICE/drone combat shock, and fire audio
  assert.ok(game.includes('cinematicFX.water(monitorSource'));
  assert.ok(game.includes("stunDragon('THREE-SECOND ICE ELECTRICAL SHOCK')"));
  assert.ok(game.includes('policeDrones.update('));
  assert.ok(game.includes('buildingElectricalShorts'), 'Optional switch still instantiated for explicit diagnostic testing');
});

test('Building electrical shorts and street water runoff remain idle until explicitly triggered', () => {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      width: 128,
      height: 128,
      getContext: () => ({
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: () => {}
      })
    })
  };
  try {
    const scene = new THREE.Scene();
    const shorts = createBuildingElectricalShorts(THREE, scene);
    assert.equal(shorts.getTotalShortsTriggered(), 0);
    assert.equal(shorts.getActiveArcsCount(), 0);

    const runoff = createStreetWaterRunoff(scene);
    runoff.update(0.1, false);
    assert.equal(runoff.getStats().runoffVolume, 0);
    assert.equal(runoff.getStats().isFlowing, false);
  } finally {
    globalThis.document = prevDoc;
  }
});
