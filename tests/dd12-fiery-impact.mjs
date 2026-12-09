import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDisasterRealism } from '../src/rendering/disaster-realism-exp.js';
test('typed impact effects remain bounded, deduplicated and resettable', () => {
  const camera = new THREE.PerspectiveCamera(52, 16/9, 1, 1600);
  camera.position.set(0, 26, 114);
  for (const surfaceType of ['air','roof','facade','ground','skyline']) {
    const dr = createDisasterRealism(new THREE.Scene(), {enabled:true,quality:'mobile'});
    const y = surfaceType === 'ground' ? 0.5 : 24;
    const meta = {surfaceType, surfaceY:y, kind:'molten', eventId:'fixture-'+surfaceType};
    dr.onImpact(6,y,17,2,meta);
    const count = dr.stats().spawnCounts.impact;
    assert.ok(count > 0);
    dr.onImpact(6,y,17,2,meta);
    assert.equal(dr.stats().spawnCounts.impact,count);
    for(let i=0;i<100;i++) dr.onImpact(6,y,17,2,{...meta,eventId:'burst-'+i});
    dr.update(0.1,{camera,meteors:[],fires:[],craters:[],buildings:[]});
    assert.ok(dr.stats().streaks <= 48);
    assert.ok(dr.stats().plumes <= 84);
    dr.reset();
    assert.equal(dr.stats().streaks,0);
    assert.equal(dr.stats().plumes,0);
    dr.dispose();
  }
});
