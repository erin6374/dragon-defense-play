/**
 * Automated Verification Suite for Neighborhood Expansion II (Milestones 1–8)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { optimizeSchoolFBXGroup, optimizeStaticSubtree } from '../broad-street/viewer-optimizer.mjs';

test('Milestone 1 & 5 architectural audit and expanded inventory invariants hold', () => {
  const audit = JSON.parse(readFileSync(new URL('../docs/preview13/architectural-audit-v2.json', import.meta.url), 'utf8'));
  const inv = JSON.parse(readFileSync(new URL('../docs/preview13/neighborhood-geographic-inventory.json', import.meta.url), 'utf8'));

  assert.equal(audit.auditedExistingCount, 2972);
  assert.ok(audit.expandedCount >= 4972, `Expected >= 4972 buildings, got ${audit.expandedCount}`);
  assert.ok(audit.anomaliesDetected.vacantLandDemolishedRemovedCount > 0);
  assert.ok(audit.priorityQueueCount >= 100);

  // Never inflate unreviewed surveyed/typological buildings to 100%
  for (const b of inv.addedBuildings) {
    assert.ok(b.completionPct < 100 || b.completenessTier === 'final-reviewed-architectural-model', `${b.id} inflated completion`);
  }
});

test('Milestone 8 portability manifest explicitly prevents double [255.88, 0, 22.06] translation', () => {
  const port = JSON.parse(readFileSync(new URL('../broad-street/architecture-portability-manifest.json', import.meta.url), 'utf8'));
  const t044 = JSON.parse(readFileSync(new URL('../broad-street/expanded-t044-manifest.json', import.meta.url), 'utf8'));
  const diff = JSON.parse(readFileSync(new URL('../docs/preview13/dd09-reconciliation-diff.json', import.meta.url), 'utf8'));

  assert.equal(t044.coordinateSpace, 'game-offset-applied');
  assert.equal(t044.offsetApplied, true);
  assert.equal(port.records.length, t044.buildingsGameCoords.length);
  assert.equal(diff.preservedViewerRecords.overlapsWithExpanded, 0);
  assert.equal(diff.preservedViewerRecords.modifiedExistingRecords, 0);

  const sample = port.records[0];
  assert.equal(sample.viewerTransform.offsetApplied, false);
  assert.equal(sample.gameTransform.offsetApplied, true);
  assert.ok(Math.abs((sample.gameTransform.x - sample.viewerTransform.x) - 255.88) < 0.02);
  assert.ok(Math.abs((sample.gameTransform.z - sample.viewerTransform.z) - 22.06) < 0.02);
  assert.equal(sample.damageOwnership.preserveExistingContract, true);
  assert.equal(sample.damageOwnership.autoAssignDamageOwner, false);
});

test('Milestone 7 viewer-optimizer consolidates FBX and static meshes cleanly', () => {
  const scene = new T.Scene();
  const fbx = new T.Group();
  fbx.name = 'tech-freire-original-FBX-2221-broad';
  const matA = new T.MeshStandardMaterial({ color: 0x957965 });
  const box = new T.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 40; i++) {
    const m = new T.Mesh(box, matA);
    m.position.set(i * 2, 0, 0);
    fbx.add(m);
  }
  scene.add(fbx);
  const fbxRes = optimizeSchoolFBXGroup(T, fbx);
  assert.equal(fbxRes.before, 40);
  assert.equal(fbxRes.after, 1);

  for (let i = 0; i < 30; i++) {
    const m = new T.Mesh(box, new T.MeshStandardMaterial({ color: 0x808080 + i, roughness: 0.9 }));
    m.position.set(i * 3, 1, 10);
    scene.add(m);
  }
  const optRes = optimizeStaticSubtree(T, scene);
  assert.equal(optRes.removedDraws, 30);
  assert.ok(optRes.addedDraws >= 1 && optRes.addedDraws <= 4);

  box.dispose();
  matA.dispose();
});
