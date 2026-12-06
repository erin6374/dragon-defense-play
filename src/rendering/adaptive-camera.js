/**
 * Adaptive Camera Controller (P13-D06-AG-ADAPTIVE-CAMERA)
 *
 * Implements four selectable camera modes on top of the authoritative
 * streetView camera, reusing showcase-atmosphere and DD-10 roof bounds
 * without duplicating geometry or altering targeting/projection ownership.
 */

export const CAMERA_MODE_ORDER = Object.freeze(['adaptive', 'rooftop', 'close', 'architectural']);

export const CAMERA_MODES = Object.freeze({
  adaptive: {
    id: 'adaptive',
    code: 'A',
    label: 'Adaptive Combat',
    description: 'Selective foreground building transparency with retained silhouette outlines',
    fov: 52,
    yDelta: 0,
    zDelta: -4,
    roofClearance: 0,
    maxAddedLift: 0,
    apertureEnabled: true,
    foregroundOpacity: 0.15,
    outlinesVisible: true,
    allowProtectSideView: false
  },
  rooftop: {
    id: 'rooftop',
    code: 'B',
    label: 'Rooftop Perspective',
    description: 'Elevated sightline above local foreground west-corridor buildings',
    fov: 49,
    yDelta: 0,
    zDelta: 0,
    roofClearance: 4,
    maxAddedLift: 35,
    apertureEnabled: false,
    foregroundOpacity: 1.0,
    outlinesVisible: false,
    allowProtectSideView: false
  },
  close: {
    id: 'close',
    code: 'C',
    label: 'Close Combat',
    description: 'Closer to Broad Street with moderately wide projection',
    fov: 60,
    yDelta: 2,
    zDelta: -28,
    roofClearance: 0,
    maxAddedLift: 0,
    apertureEnabled: false,
    foregroundOpacity: 1.0,
    outlinesVisible: false,
    allowProtectSideView: false
  },
  architectural: {
    id: 'architectural',
    code: 'D',
    label: 'Full Architectural',
    description: 'Neutral street framing with full opaque foreground buildings',
    fov: 52,
    yDelta: 0,
    zDelta: 0,
    roofClearance: 0,
    maxAddedLift: 0,
    apertureEnabled: false,
    foregroundOpacity: 1.0,
    outlinesVisible: false,
    allowProtectSideView: false
  }
});

const MODE_ALIASES = Object.freeze({
  a: 'adaptive',
  adaptive: 'adaptive',
  b: 'rooftop',
  rooftop: 'rooftop',
  c: 'close',
  close: 'close',
  d: 'architectural',
  architectural: 'architectural'
});

const clamp = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

export function normalizeCameraMode(value, fallback = 'adaptive') {
  if (typeof value !== 'string') return fallback;
  return MODE_ALIASES[value.trim().toLowerCase()] || fallback;
}

function stepDampedBounded(current, target, k, dt, maxRatePerSec) {
  if (dt <= 0) return current;
  const factor = 1 - Math.exp(-k * dt);
  let delta = (target - current) * factor;
  const maxStep = maxRatePerSec * dt;
  if (Math.abs(delta) > maxStep) delta = Math.sign(delta) * maxStep;
  return current + delta;
}

export function createAdaptiveCameraController({
  enabled = false,
  initialMode = 'adaptive',
  baseFov = 52
} = {}) {
  let isEnabled = Boolean(enabled);
  let modeId = normalizeCameraMode(initialMode, 'adaptive');
  let preset = CAMERA_MODES[modeId];

  // Target user-adjustable parameters (bounded per DD-11)
  let targetFov = preset.fov;
  let targetHeightOffset = preset.yDelta;
  let targetDistanceOffset = preset.zDelta;
  let foregroundOpacity = preset.foregroundOpacity;
  let outlinesVisible = preset.outlinesVisible;
  let roofClearance = preset.roofClearance || 4;
  let rooftopFallbackToAdaptive = false;
  let rooftopFallbackOpacity = 0.20;
  let transitionSpeed = 0.75; // seconds to 95% convergence (0.4..1.2s)
  let fadeTime = 0.24;        // seconds for aperture fade-in
  let restoreTime = 0.35;     // seconds for aperture restore
  let hysteresisTime = 0.12;  // seconds dwell before aperture change

  // Smoothed runtime state
  let currentFov = isEnabled ? targetFov : baseFov;
  let currentYOffset = isEnabled ? targetHeightOffset : 0;
  let currentZOffset = isEnabled ? targetDistanceOffset : 0;
  let currentLookYOffset = 0;
  let currentApertureWeight = isEnabled && preset.apertureEnabled ? 1 : 0;
  let currentMinAlpha = isEnabled && preset.apertureEnabled ? foregroundOpacity : 1;
  let apertureHoldTimer = 0;
  let lastDesiredAperture = isEnabled && preset.apertureEnabled;
  let poseSeq = 0;

  // Diagnostic telemetry
  let lastRoofQuery = { maxTopY: 0, buildingId: null, count: 0 };
  let lastAppliedRoofLift = 0;
  let occludedByTallRoof = false;
  let lastBypassed = false;

  function applyModeDefaults(nextMode) {
    modeId = normalizeCameraMode(nextMode, modeId);
    preset = CAMERA_MODES[modeId];
    targetFov = preset.fov;
    targetHeightOffset = preset.yDelta;
    targetDistanceOffset = preset.zDelta;
    foregroundOpacity = preset.foregroundOpacity;
    outlinesVisible = preset.outlinesVisible;
    if (preset.roofClearance > 0) roofClearance = preset.roofClearance;
  }

  function setMode(nextMode, { immediate = false } = {}) {
    applyModeDefaults(nextMode);
    if (immediate) snapToTarget();
    return snapshot();
  }

  function configure(opts = {}) {
    if (!opts || typeof opts !== 'object') return snapshot();
    if (opts.enabled !== undefined) setEnabled(opts.enabled, { immediate: Boolean(opts.immediate) });
    if (opts.mode !== undefined) applyModeDefaults(opts.mode);
    if (opts.fov !== undefined) targetFov = clamp(Number(opts.fov), 46, 64);
    if (opts.heightOffset !== undefined) targetHeightOffset = clamp(Number(opts.heightOffset), -8, 35);
    if (opts.distanceOffset !== undefined) targetDistanceOffset = clamp(Number(opts.distanceOffset), -32, 20);
    if (opts.foregroundOpacity !== undefined) foregroundOpacity = clamp(Number(opts.foregroundOpacity), 0.05, 1.0);
    if (opts.outlinesVisible !== undefined) outlinesVisible = Boolean(opts.outlinesVisible);
    if (opts.transitionSpeed !== undefined) transitionSpeed = clamp(Number(opts.transitionSpeed), 0.4, 1.2);
    if (opts.roofClearance !== undefined) roofClearance = clamp(Number(opts.roofClearance), 3, 6);
    if (opts.rooftopFallbackToAdaptive !== undefined) rooftopFallbackToAdaptive = Boolean(opts.rooftopFallbackToAdaptive);
    if (opts.immediate) snapToTarget();
    return snapshot();
  }

  function setEnabled(on, { immediate = false } = {}) {
    const next = Boolean(on);
    if (next === isEnabled && !immediate) return snapshot();
    isEnabled = next;
    if (!isEnabled || immediate) snapToTarget();
    return snapshot();
  }

  function snapToTarget() {
    if (!isEnabled) {
      currentFov = baseFov;
      currentYOffset = 0;
      currentZOffset = 0;
      currentLookYOffset = 0;
      currentApertureWeight = 0;
      currentMinAlpha = 1;
      lastAppliedRoofLift = 0;
      occludedByTallRoof = false;
      return;
    }
    currentFov = targetFov;
    currentYOffset = targetHeightOffset;
    currentZOffset = targetDistanceOffset;
    currentLookYOffset = 0;
    const wantAp = preset.apertureEnabled && foregroundOpacity < 0.995;
    currentApertureWeight = wantAp ? 1 : 0;
    currentMinAlpha = wantAp ? foregroundOpacity : 1;
    lastDesiredAperture = wantAp;
    apertureHoldTimer = 0;
  }

  function reset({ immediate = true } = {}) {
    applyModeDefaults('adaptive');
    transitionSpeed = 0.75;
    if (immediate) snapToTarget();
    return snapshot();
  }

  function cycleMode() {
    const idx = CAMERA_MODE_ORDER.indexOf(modeId);
    const next = CAMERA_MODE_ORDER[(idx + 1) % CAMERA_MODE_ORDER.length];
    setMode(next);
    return snapshot();
  }

  /**
   * Computes camera pose adjustments and atmosphere visual parameters for the current frame.
   * Must be invoked once per frame BEFORE fixedStep/aim so gameplay and rendering share one pose.
   */
  function step(dt, {
    baseEyeX = 19,
    baseEyeY = 34,
    baseEyeZ = 114,
    baseLookX = 0,
    baseLookY = 24,
    baseLookZ = -8,
    bypass = false,
    queryWestRoofTop = null
  } = {}) {
    const safeDt = clamp(dt, 0, 0.05);
    lastBypassed = Boolean(bypass);
    poseSeq++;

    if (!isEnabled || bypass) {
      if (!isEnabled) {
        currentFov = baseFov;
        currentYOffset = 0;
        currentZOffset = 0;
        currentLookYOffset = 0;
        currentApertureWeight = 0;
        currentMinAlpha = 1;
      }
      lastAppliedRoofLift = 0;
      occludedByTallRoof = false;
      return {
        active: false,
        poseId: poseSeq,
        fov: baseFov,
        eyeX: baseEyeX,
        eyeY: baseEyeY,
        eyeZ: baseEyeZ,
        lookX: baseLookX,
        lookY: baseLookY,
        lookZ: baseLookZ,
        apertureEnabled: false,
        minAlpha: 1.0,
        apertureWeight: 0.0,
        outlinesVisible: false,
        allowProtectSideView: true
      };
    }

    const k = -Math.log(0.05) / transitionSpeed;

    // Mode B: bounded spatial roof clearance query over DD-10 nearWest parcels
    let desiredRoofLift = 0;
    let desiredLookYDelta = 0;
    if (modeId === 'rooftop' && typeof queryWestRoofTop === 'function') {
      const spanMinX = Math.min(baseEyeX, baseLookX) - 26;
      const spanMaxX = Math.max(baseEyeX, baseLookX) + 26;
      const searchEyeZ = Math.max(52, baseEyeZ + targetDistanceOffset);
      const maxSearchZ = Math.max(42, searchEyeZ - 2);
      lastRoofQuery = queryWestRoofTop(spanMinX, spanMaxX, 32, maxSearchZ, searchEyeZ, roofClearance) || { maxTopY: 0, buildingId: null, count: 0, maxRequiredEyeY: 0 };
      const targetClearEyeY = lastRoofQuery.maxRequiredEyeY > 0
        ? lastRoofQuery.maxRequiredEyeY
        : (lastRoofQuery.maxTopY + roofClearance);
      const neededLift = lastRoofQuery.count > 0
        ? Math.max(0, targetClearEyeY - (baseEyeY + targetHeightOffset))
        : 0;
      desiredRoofLift = Math.min(preset.maxAddedLift, neededLift);
      occludedByTallRoof = neededLift > preset.maxAddedLift;
      desiredLookYDelta = -Math.min(10.0, desiredRoofLift * 0.35);
    } else {
      lastRoofQuery = { maxTopY: 0, buildingId: null, count: 0, maxRequiredEyeY: 0 };
      occludedByTallRoof = false;
    }

    const desiredY = targetHeightOffset + desiredRoofLift;
    const desiredZ = targetDistanceOffset;
    // Clamp camera Z to stay safely in front of Broad Street (z >= 52) so projection never nears z=0..34
    const clampedZ = Math.max(52 - baseEyeZ, desiredZ);

    // Rate-limit per-frame mode shifts to satisfy <=2 units (Euclidean) / <=1 deg at 60Hz
    currentFov = stepDampedBounded(currentFov, targetFov, k, safeDt, 56);
    const nextY = stepDampedBounded(currentYOffset, desiredY, k, safeDt, 114);
    const nextZ = stepDampedBounded(currentZOffset, clampedZ, k, safeDt, 114);
    const dy = nextY - currentYOffset;
    const dz = nextZ - currentZOffset;
    const stepLen = Math.hypot(dy, dz);
    const maxTransStep = 114 * safeDt;
    if (stepLen > maxTransStep && stepLen > 1e-6) {
      const s = maxTransStep / stepLen;
      currentYOffset += dy * s;
      currentZOffset += dz * s;
    } else {
      currentYOffset = nextY;
      currentZOffset = nextZ;
    }
    currentLookYOffset = stepDampedBounded(currentLookYOffset, desiredLookYDelta, k, safeDt, 40);
    lastAppliedRoofLift = Math.max(0, currentYOffset - targetHeightOffset);

    // Hysteresis + smooth fade/restore for foreground aperture (or explicit Mode B tall-roof fallback)
    const fallbackActive = modeId === 'rooftop' && occludedByTallRoof && rooftopFallbackToAdaptive;
    const effectiveOpacity = fallbackActive ? rooftopFallbackOpacity : foregroundOpacity;
    const wantApertureNow = (preset.apertureEnabled && foregroundOpacity < 0.995) || fallbackActive;
    if (wantApertureNow !== lastDesiredAperture) {
      apertureHoldTimer += safeDt;
      if (apertureHoldTimer >= hysteresisTime) {
        lastDesiredAperture = wantApertureNow;
        apertureHoldTimer = 0;
      }
    } else {
      apertureHoldTimer = 0;
    }

    const apRate = lastDesiredAperture ? (3.5 / fadeTime) : (4.5 / restoreTime);
    currentApertureWeight = clamp(
      currentApertureWeight + ((lastDesiredAperture ? 1 : 0) - currentApertureWeight) * (1 - Math.exp(-apRate * safeDt)),
      0,
      1
    );
    const targetAlpha = (preset.apertureEnabled || fallbackActive) ? effectiveOpacity : 1.0;
    currentMinAlpha = clamp(
      currentMinAlpha + (targetAlpha - currentMinAlpha) * (1 - Math.exp(-apRate * safeDt)),
      0.05,
      1.0
    );

    const eyeZ = Math.max(52, baseEyeZ + currentZOffset);
    const eyeY = Math.max(4, baseEyeY + currentYOffset);

    return {
      active: true,
      poseId: poseSeq,
      mode: modeId,
      modeCode: preset.code,
      fov: clamp(currentFov, 46, 64),
      eyeX: baseEyeX,
      eyeY,
      eyeZ,
      lookX: baseLookX,
      lookY: baseLookY + currentLookYOffset,
      lookZ: baseLookZ,
      apertureEnabled: currentApertureWeight > 0.005 && currentMinAlpha < 0.995,
      minAlpha: currentMinAlpha,
      apertureWeight: currentApertureWeight,
      outlinesVisible: Boolean((preset.apertureEnabled && outlinesVisible) || fallbackActive),
      fallbackActive,
      allowProtectSideView: preset.allowProtectSideView
    };
  }

  function snapshot() {
    return {
      enabled: isEnabled,
      bypassed: lastBypassed,
      poseId: poseSeq,
      mode: modeId,
      modeCode: preset.code,
      label: preset.label,
      fov: +currentFov.toFixed(3),
      targetFov,
      heightOffset: +currentYOffset.toFixed(3),
      targetHeightOffset,
      distanceOffset: +currentZOffset.toFixed(3),
      targetDistanceOffset,
      foregroundOpacity,
      outlinesVisible,
      transitionSpeed,
      roofClearance,
      rooftopFallbackToAdaptive,
      rooftopLift: +lastAppliedRoofLift.toFixed(3),
      occludedByTallRoof,
      localMaxRoofY: +lastRoofQuery.maxTopY.toFixed(3),
      localRoofId: lastRoofQuery.buildingId,
      apertureWeight: +currentApertureWeight.toFixed(4),
      minAlpha: +currentMinAlpha.toFixed(4)
    };
  }

  return {
    step,
    setMode,
    cycleMode,
    configure,
    setEnabled,
    reset,
    snapshot,
    get enabled() { return isEnabled; },
    get mode() { return modeId; }
  };
}
