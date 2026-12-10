import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRACE_SCHEMA_VERSION,
  loadScenarioCorpus,
  validateScenarioCorpus,
  mulberry32ScriptSource,
  compareReplayTraces,
} from '../qa/fc-scenario-library.mjs';

test('scenario corpus validates cleanly against Gemini-compatible portable schema', () => {
  const corpus = loadScenarioCorpus();
  const res = validateScenarioCorpus(corpus);
  assert.equal(res.valid, true);
  assert.equal(corpus.schemaVersion, TRACE_SCHEMA_VERSION);
  assert.ok(res.ids.includes('ordinary-15-wave-sweep'));
  assert.ok(res.ids.includes('emulated-mobile-touch-gameplay'));
  const waveSweep = corpus.scenarios.find((s) => s.id === 'ordinary-15-wave-sweep');
  assert.deepEqual(waveSweep.waves, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
});

test('mulberry32 deterministic PRNG script produces identical repeatable sequences', () => {
  const fnA = new Function(`${mulberry32ScriptSource(424242)} return [Math.random(), Math.random(), Math.random()];`);
  const fnB = new Function(`${mulberry32ScriptSource(424242)} return [Math.random(), Math.random(), Math.random()];`);
  const fnC = new Function(`${mulberry32ScriptSource(999999)} return [Math.random(), Math.random(), Math.random()];`);
  assert.deepEqual(fnA(), fnB());
  assert.notDeepEqual(fnA(), fnC());
});

test('compareReplayTraces returns identical=true on matching runs and pinpoints first divergence step/field', () => {
  const traceA = [
    { step: 0, wave: 1, dragon: [0, 16, 15], shots: 0, intercepts: 0, hp: 100 },
    { step: 1, wave: 1, dragon: [4.25, 18.1, 15], shots: 1, intercepts: 0, hp: 100 },
    { step: 2, wave: 1, dragon: [8.5, 20.2, 15], shots: 1, intercepts: 1, hp: 100 },
  ];
  const traceB = structuredClone(traceA);
  const ok = compareReplayTraces(traceA, traceB);
  assert.equal(ok.identical, true);
  assert.equal(ok.firstDivergenceStep, null);

  const traceDiverged = structuredClone(traceA);
  traceDiverged[1].dragon[0] = 6.75;
  traceDiverged[2].shots = 99;
  const div = compareReplayTraces(traceA, traceDiverged);
  assert.equal(div.identical, false);
  assert.equal(div.firstDivergenceStep, 1);
  assert.equal(div.field, 'dragon[0]');
  assert.equal(div.expected, 4.25);
  assert.equal(div.actual, 6.75);
});
