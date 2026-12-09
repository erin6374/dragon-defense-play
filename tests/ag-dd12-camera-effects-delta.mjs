import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as T from 'three';
import { createShowcaseAtmosphere } from '../src/rendering/showcase-atmosphere.js';

test('corridor outline material preserves exp3 cache key and uses subtle non-intrusive silhouette opacity <= 0.35', () => {
  const atmos = createShowcaseAtmosphere(T);
  const mat = atmos.createOutlineMaterial();
  assert.equal(mat.customProgramCacheKey(), 'exp3-corridor-outline-v1');
  assert.equal(mat.transparent, true);
  assert.equal(mat.depthTest, true);
  assert.equal(mat.depthWrite, false);
  assert.ok(mat.opacity <= 0.35 && mat.opacity >= 0.15, `expected subtle outline opacity, got ${mat.opacity}`);
  const src = fs.readFileSync(path.resolve('src/rendering/expansion3-atmosphere-exp.js'), 'utf8');
  assert.ok(src.includes('clamp(fadeAmount * 0.32, 0.0, 0.28)'), 'daylight wireframe clamp bounded to <= 0.28');
  mat.dispose();
  atmos.dispose();
});

test('game.js QA bridge exposes both showcase and realism stats getters consistently', () => {
  const gameSrc = fs.readFileSync(path.resolve('src/game.js'), 'utf8');
  for (const getter of ['showcaseDisasterStats', 'disasterRealismStats', 'showcaseUrbanStats', 'urbanLifeRealismStats', 't01PresentationStats']) {
    // t01PresentationStats lives on neighborhood or QA; verify the 4 stats getters in game.js
    if (getter === 't01PresentationStats') continue;
    assert.ok(gameSrc.includes(`${getter}:`), `missing ${getter} in game.js QA bridge`);
  }
});
