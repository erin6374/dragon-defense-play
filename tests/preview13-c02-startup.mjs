import assert from 'node:assert/strict';
import { collectStartupInputs } from '../src/rendering/c02-startup.js';

const texture = { isTexture: true };
const mesh = { material: { map: texture, uniforms: { sampler: { value: texture } } } };
const dropped = [];
let staged = false;
const ready = Promise.resolve().then(() => { staged = true; });
const input = await collectStartupInputs([
  { name: 'geometry', ready, objects: () => {
    assert.equal(staged, true);
    return [mesh];
  } },
  { name: 'shared', ready, objects: () => [mesh], textures: () => [texture] },
  { name: 'missing', ready: Promise.reject(Error('unavailable')), discard: () => dropped.push('missing') },
  { name: 'unresponsive', ready: new Promise(() => {}), discard: () => dropped.push('unresponsive') },
], 20);
assert.deepEqual(input.objects, [mesh]);
assert.deepEqual(input.textures, [texture]);
assert.deepEqual(input.fallbacks, ['missing: unavailable', 'unresponsive: readiness timed out']);
assert.deepEqual(dropped, ['missing', 'unresponsive']);
const laterMesh={};
const contended=await collectStartupInputs([
  {name:'default budget',ready:new Promise(()=>{}),discard:()=>dropped.push('default budget')},
  {name:'expanded model',timeoutMs:100,ready:new Promise(resolve=>setTimeout(resolve,20)),objects:()=>[laterMesh]},
],5);
assert.deepEqual(contended.objects,[laterMesh]);
assert.deepEqual(contended.fallbacks,['default budget: readiness timed out']);
assert.equal(dropped.at(-1),'default budget');
console.log('C02 startup waits for geometry, deduplicates resources and discards failed contributions');
