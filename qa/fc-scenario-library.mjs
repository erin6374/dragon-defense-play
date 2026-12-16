import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TRACE_SCHEMA_VERSION = 'dd-fc-trace-1.0';
const VALID_DEVICE_MODES = new Set(['desktop', 'emulated-mobile']);
const ROUND_EPS = 1e-4;
const DEFAULT_CORPUS_URL = new URL('./scenarios/fc-rtx3060-scenarios.json', import.meta.url);

export function loadScenarioCorpus(filePath = fileURLToPath(DEFAULT_CORPUS_URL)) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function validateScenarioCorpus(corpus) {
  assert.equal(corpus?.schemaVersion, TRACE_SCHEMA_VERSION, 'invalid scenario corpus schemaVersion');
  assert.ok(Array.isArray(corpus.scenarios) && corpus.scenarios.length >= 6, 'expected >= 6 scenarios');
  const seen = new Set();
  const maxWave = Number.isInteger(corpus.maxWave) ? corpus.maxWave : (corpus.campaign === 'e08' ? 17 : 15);
  for (const s of corpus.scenarios) {
    assert.ok(s.id && !seen.has(s.id), `duplicate or empty scenario id: ${s.id}`);
    seen.add(s.id);
    assert.ok(VALID_DEVICE_MODES.has(s.deviceMode), `invalid deviceMode: ${s.deviceMode}`);
    if (s.deviceMode === 'emulated-mobile') {
      assert.equal(s.hasTouch, true, `emulated-mobile scenario ${s.id} must declare hasTouch=true`);
    }
    assert.ok(Number.isInteger(s.seed), `seed must be integer for ${s.id}`);
    assert.ok(Array.isArray(s.waves) && s.waves.length > 0, `waves required for ${s.id}`);
    for (const w of s.waves) {
      assert.ok(Number.isInteger(w) && w >= 1 && w <= maxWave, `wave out of 1..${maxWave} range: ${w}`);
    }
  }
  return { valid: true, count: corpus.scenarios.length, ids: [...seen] };
}

export function mulberry32ScriptSource(seed) {
  return `(() => {
    let s = ${Number(seed) >>> 0};
    Math.random = () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();`;
}

function diffValue(a, b, prefix = '') {
  if (a === b) return null;
  if (typeof a === 'number' && typeof b === 'number') {
    if (Number.isNaN(a) && Number.isNaN(b)) return null;
    if (Math.abs(a - b) <= ROUND_EPS) return null;
    return { field: prefix || 'value', expected: a, actual: b };
  }
  if (typeof a !== typeof b || a === null || b === null) {
    return { field: prefix || 'value', expected: a, actual: b };
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return { field: prefix || 'array', expected: a?.length, actual: b?.length };
    }
    for (let i = 0; i < a.length; i++) {
      const d = diffValue(a[i], b[i], `${prefix}[${i}]`);
      if (d) return d;
    }
    return null;
  }
  if (typeof a === 'object') {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
    for (const k of keys) {
      const next = prefix ? `${prefix}.${k}` : k;
      const d = diffValue(a[k], b[k], next);
      if (d) return d;
    }
    return null;
  }
  return { field: prefix || 'value', expected: a, actual: b };
}

export function compareReplayTraces(baselineFrames, candidateFrames) {
  assert.ok(Array.isArray(baselineFrames) && Array.isArray(candidateFrames), 'traces must be arrays');
  const limit = Math.min(baselineFrames.length, candidateFrames.length);
  for (let i = 0; i < limit; i++) {
    const mismatch = diffValue(baselineFrames[i], candidateFrames[i], '');
    if (mismatch) {
      return {
        identical: false,
        comparedSteps: i + 1,
        firstDivergenceStep: i,
        stepTick: candidateFrames[i]?.step ?? baselineFrames[i]?.step ?? i,
        field: mismatch.field,
        expected: mismatch.expected,
        actual: mismatch.actual,
        baselineLength: baselineFrames.length,
        candidateLength: candidateFrames.length,
      };
    }
  }
  if (baselineFrames.length !== candidateFrames.length) {
    return {
      identical: false,
      comparedSteps: limit,
      firstDivergenceStep: limit,
      stepTick: limit,
      field: 'trace.length',
      expected: baselineFrames.length,
      actual: candidateFrames.length,
      baselineLength: baselineFrames.length,
      candidateLength: candidateFrames.length,
    };
  }
  return {
    identical: true,
    comparedSteps: limit,
    firstDivergenceStep: null,
    field: null,
    expected: null,
    actual: null,
    baselineLength: baselineFrames.length,
    candidateLength: candidateFrames.length,
  };
}
