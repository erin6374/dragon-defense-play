/**
 * Automated Verification Suite for Neighborhood Expansion III
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { optimizeSchoolFBXGroup, optimizeStaticSubtree, prewarmViewerShaders } from '../broad-street/viewer-optimizer.mjs';
import { isLandmarkCandidateV2 } from '../broad-street/neighborhood-landmarks-v2.mjs';

test('Expansion III reconciles 626 vs 616 vs 628 Zone A counts and avoids inflated photo-verification', () => {
  const rec = JSON.parse(readFileSync(new URL('../docs/preview13/zone-a-reconciliation-v3.json', import.meta.url), 'utf8'));
  const catalog = JSON.parse(readFileSync(new URL('../docs/preview13/zone-a-evidence-catalog-v3.json', import.meta.url), 'utf8'));
  const dataset = JSON.parse(readFileSync(new URL('../broad-street/expanded-neighborhood-data.json', import.meta.url), 'utf8'));

  assert.equal(rec.zoneACountReconciliation.totalZoneABuildings, 628);
  assert.equal(rec.zoneACountReconciliation.checkpoint2Count_626.count, 626);
  assert.equal(rec.zoneACountReconciliation.finalExpansionIICount_616.count, 616);
  assert.equal(rec.zoneACountReconciliation.expansionIIIReconciledTotal_628.totalZoneARefined, 628);

  assert.ok(catalog.individuallyReviewedRefinedCount >= 200, `Expected >= 200 individually reviewed refinements, got ${catalog.individuallyReviewedRefinedCount}`);
  assert.equal(catalog.records.length, catalog.individuallyReviewedRefinedCount);

  for (const b of dataset.buildings) {
    assert.ok((b.pct ?? 0) < 100 || b.tier === 'final-reviewed-architectural-model', `${b.id} inflated to 100%`);
    if (b.tier === 'substantially-photo-verified-exterior') {
      assert.ok(b.name || /BROAD|DAUPHIN|SUSQUEHANNA|13TH/i.test(b.address), `Unbacked photo-verified claim on ${b.id}`);
    }
  }
});

test('Expansion III landmark filter covers Shusterman Hall, Alliance for Progress, Uptown, Station & PMA', () => {
  const dataset = JSON.parse(readFileSync(new URL('../broad-street/expanded-neighborhood-data.json', import.meta.url), 'utf8'));
  const landmarks = dataset.buildings.filter(isLandmarkCandidateV2);
  assert.ok(landmarks.length >= 120, `Expected >= 120 landmarks, got ${landmarks.length}`);
  assert.ok(landmarks.some((b) => b.id === 'li-1005625'), 'Shusterman Hall included in landmarks');
  assert.ok(landmarks.some((b) => b.id === 'li-1006863'), 'Alliance for Progress Charter School included');
  assert.ok(landmarks.some((b) => b.id === 'li-1000272'), 'Uptown Theater included');
  assert.ok(landmarks.some((b) => b.id === 'li-1067440'), 'North Broad Street Station included');
  assert.ok(landmarks.some((b) => b.id === 'li-1002344'), 'Philadelphia Military Academy included');
});

test('Expansion III portability manifests preserve [255.88, 0, 22.06] guard and damage ownership', () => {
  const port = JSON.parse(readFileSync(new URL('../broad-street/architecture-portability-manifest.json', import.meta.url), 'utf8'));
  const t044 = JSON.parse(readFileSync(new URL('../broad-street/expanded-t044-manifest.json', import.meta.url), 'utf8'));
  const diff = JSON.parse(readFileSync(new URL('../docs/preview13/dd09-reconciliation-diff.json', import.meta.url), 'utf8'));

  assert.equal(port.schemaVersion, '3.0.0');
  assert.equal(t044.schemaVersion, '3.0.0');
  assert.equal(t044.offsetApplied, true);
  assert.equal(port.records.length, t044.buildingsGameCoords.length);
  assert.equal(diff.zoneA626vs616Reconciliation.totalZoneABuildings, 628);

  const sample = port.records.find((r) => r.id === 'li-1000272');
  assert.ok(sample);
  assert.equal(sample.dimensionsMeters.foundationBaseY, -0.26);
  assert.equal(sample.viewerTransform.offsetApplied, false);
  assert.equal(sample.gameTransform.offsetApplied, true);
  assert.equal(sample.damageOwnership.preserveExistingContract, true);
  assert.equal(sample.damageOwnership.autoAssignDamageOwner, false);
});

test('Expansion III viewer-optimizer preserves exact roughness parity and calls initTexture during prewarm', () => {
  const scene = new T.Scene();
  const box = new T.BoxGeometry(1, 1, 1);
  const m1 = new T.Mesh(box, new T.MeshStandardMaterial({ color: 0xaa4433, roughness: 0.845, metalness: 0.05 }));
  const m2 = new T.Mesh(box, new T.MeshStandardMaterial({ color: 0xaa4433, roughness: 0.892, metalness: 0.05 }));
  scene.add(m1, m2);

  const opt = optimizeStaticSubtree(T, scene);
  assert.equal(opt.addedDraws, 2, 'Distinct roughness values 0.845 and 0.892 are NOT quantized together');

  const tex = new T.Texture();
  const texturedMesh = new T.Mesh(box, new T.MeshStandardMaterial({ map: tex }));
  scene.add(texturedMesh);

  let initCount = 0;
  let compileCount = 0;
  const mockRenderer = {
    initTexture: (t) => { if (t === tex) initCount++; },
    compile: () => { compileCount++; }
  };
  prewarmViewerShaders(T, mockRenderer, scene);
  assert.equal(initCount, 1, 'prewarmViewerShaders explicitly calls renderer.initTexture on scene textures');
  assert.equal(compileCount, 4, 'prewarmViewerShaders compiles across south, north, west-broad, and temple-south cameras');

  box.dispose();
  tex.dispose();
});
