/**
 * Dragon Defense — Expansion III Isolated Game Integration Adapter (Feasibility / PoC)
 *
 * Mounts the 8,681-building North Broad Street Expansion III neighborhood cleanly
 * inside Dragon Defense without overwriting C02 destructible foreground parcels,
 * T01 interiors, T04.4 static models, traffic lanes, pedestrian sidewalks, crater
 * chasms, or water suppression.
 *
 * Corrections (P13-D06-AG-VISUAL-CORRECTIONS / DD-11 #7385240467):
 *  - Strictly opt-in `?exp3Atmos=1` (absent/0 = off, 1 or showcase=1 = on) with runtime toggle.
 *  - Composes crater & expansion3 customProgramCacheKey and onBeforeCompile callbacks with
 *    exact receiver + (shader, renderer) forwarding and full unpatching in dispose().
 *  - Quaternion-, FOV-, aspect-, and altitude-continuous camera sightline aperture (no hard
 *    y=95 step, no `|| true` showCorridor shortcut).
 *  - Complete WebGL scissor rectangle/test & prior updateFrame input restoration in prewarm().
 */
import { buildExpandedNeighborhoodLayer } from '../../broad-street/expanded-neighborhood.mjs';
import { VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z } from '../simulation/viewer-parcels.js';
import {
  createExpansion3VisualUniforms,
  patchExpansion3Material,
  unpatchExpansion3Materials
} from './expansion3-atmosphere-exp.js';

export async function loadExpansion3Dataset(fetcher = fetch) {
  const url = new URL('../../broad-street/expanded-neighborhood-data.json', import.meta.url);
  const res = await fetcher(url);
  if (!res.ok) throw new Error(`Expansion III dataset HTTP ${res.status}`);
  return res.json();
}

export function buildExpansion3ExclusionSet({ buildings = [], park13Data = null } = {}) {
  const excluded = new Set();
  for (const b of buildings) {
    if (!b || b.background) continue;
    const raw = String(b.id || b.sourceRow?.id || '').replace(/^li-/, '');
    if (raw) excluded.add(raw);
  }
  const park13Records = park13Data?.records || [];
  for (const rec of park13Records) {
    const raw = String(rec.id || '').replace(/^park13-/, '').replace(/^li-/, '');
    if (raw) excluded.add(raw);
  }
  return excluded;
}

export function resolveExp3AtmosOptIn(search = typeof location !== 'undefined' ? location.search : '') {
  if (!search) return false;
  const params = new URLSearchParams(search);
  const rawAtmos = params.get('exp3Atmos');
  if (rawAtmos === '1') return true;
  if (rawAtmos === '0') return false;
  return params.get('showcase') === '1';
}

export function createExpansion3GameAdapter({
  THREE,
  scene,
  staticGroup,
  neighborhood,
  dataset,
  park13Data = null,
  patchCraterDiscardShader = null,
  atmosEnabled = null
}) {
  const excludedBinIds = buildExpansion3ExclusionSet({
    buildings: neighborhood?.buildings || [],
    park13Data
  });

  const exp3AtmosOn = atmosEnabled !== null ? Boolean(atmosEnabled) : resolveExp3AtmosOptIn();
  const visualUniforms = createExpansion3VisualUniforms(THREE);
  visualUniforms.uAtmosEnabled.value = exp3AtmosOn ? 1.0 : 0.0;

  // Compose crater shader cleanly without modifying base crater-holes.js:
  // preserves prior Expansion3 onBeforeCompile (with receiver & renderer) AND composes cache keys.
  const composedCraterPatchFn = patchCraterDiscardShader
    ? (mat, craterTag = 'crater-discard') => {
        if (!mat) return mat;
        const priorCompile = mat.onBeforeCompile;
        const priorKeyFn = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey : null;
        const origExpState = mat.userData?.exp3OriginalCompile || null;

        mat.onBeforeCompile = origExpState?.onBeforeCompile || null;
        if (origExpState?.customProgramCacheKey) {
          mat.customProgramCacheKey = origExpState.customProgramCacheKey;
        } else {
          delete mat.customProgramCacheKey;
        }

        patchCraterDiscardShader(mat, craterTag);
        const craterCompile = mat.onBeforeCompile;
        const craterKeyFn = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey : null;
        const priorExpOnly = priorCompile && priorCompile !== origExpState?.onBeforeCompile ? priorCompile : null;

        mat.onBeforeCompile = function (shader, renderer) {
          if (typeof craterCompile === 'function') craterCompile.call(this, shader, renderer);
          if (typeof priorExpOnly === 'function') {
            // Execute prior Expansion3 extension without re-calling base compile
            const savedOrig = mat.userData?.exp3OriginalCompile;
            mat.userData.exp3OriginalCompile = savedOrig;
            priorExpOnly.call(this, shader, renderer);
          }
        };
        mat.customProgramCacheKey = () => {
          const baseKey = priorKeyFn ? priorKeyFn.call(mat) : '';
          const cKey = craterKeyFn ? craterKeyFn.call(mat) : craterTag;
          if (!baseKey) return cKey;
          if (!cKey || String(baseKey).includes(String(cKey))) return baseKey;
          return `${baseKey}|${cKey}`;
        };
        if (origExpState) {
          // Restore complete original unpatch target including crater hook if disposed cleanly later
          mat.userData.exp3OriginalCompile = {
            onBeforeCompile: craterCompile,
            customProgramCacheKey: craterKeyFn
          };
        }
        mat.needsUpdate = true;
        return mat;
      }
    : null;

  const layer = buildExpandedNeighborhoodLayer(THREE, scene, dataset, {
    mountParent: staticGroup || scene,
    excludedBinIds,
    gameIntegration: {
      preserveBroadCorridor: true,
      cameraCorridorCutout: true,
      smoothCorridorEye: true,
      craterPatchFn: composedCraterPatchFn,
      onPatchMaterial: (mat, role, corridorFade = false) =>
        patchExpansion3Material(mat, role, visualUniforms, { corridorFade })
    }
  });

  // Exact single alignment transform matching C02 nearStatic (Viewer street grid)
  layer.root.position.set(VIEWER_TO_GAME_X, -0.34, VIEWER_TO_GAME_Z);
  layer.root.updateMatrixWorld(true);

  // Visually retire obsolete RC174 procedural placeholder blocks & ground plane
  // while leaving longRange logical strikeTarget / combustion / QA APIs intact.
  const suppressedPlaceholders = [];
  if (neighborhood?.longRange) {
    for (const tier of neighborhood.longRange.tiers || []) {
      if (tier?.group) {
        suppressedPlaceholders.push({ obj: tier.group, prev: tier.group.visible });
        tier.group.visible = false;
      }
    }
    const lrRoot = neighborhood.longRange.root;
    if (lrRoot?.children) {
      for (const child of lrRoot.children) {
        if (child.isMesh && !child.isInstancedMesh && !child.isPoints) {
          suppressedPlaceholders.push({ obj: child, prev: child.visible });
          child.visible = false;
        }
      }
    }
  }

  let lastNightLevel = -1;
  let lastPrewarmMs = 0;
  let prewarmTexturesUploaded = 0;
  let lastUpdateArgs = {
    visualPreset: 'balanced',
    darkness: 0,
    brownout: 1,
    t04Weight: 0,
    forceWestCorridor: false
  };

  const _camForward = new THREE.Vector3();
  const _camRight = new THREE.Vector3();
  const _camUp = new THREE.Vector3();

  const PRESET_LOD = {
    mobile: { detailDist: 260, maxDist: 1150 },
    balanced: { detailDist: 380, maxDist: 1450 },
    cinematic: { detailDist: 480, maxDist: 1650 }
  };

  function updateFrame({
    camera,
    visualPreset = 'balanced',
    darkness = 0,
    brownout = 1,
    t04Weight = 0,
    forceWestCorridor = false
  } = {}) {
    lastUpdateArgs = { visualPreset, darkness, brownout, t04Weight, forceWestCorridor };
    if (!layer.root.visible) return;

    const lod = PRESET_LOD[visualPreset] || PRESET_LOD.balanced;
    const camWorldX = camera?.position?.x ?? 19;
    const camWorldY = camera?.position?.y ?? 34;
    const camWorldZ = camera?.position?.z ?? 114;
    const camX = camWorldX - VIEWER_TO_GAME_X;
    const camZ = camWorldZ - VIEWER_TO_GAME_Z;

    // Derive true camera orientation, FOV, and aspect ratio for continuous corridor aperture
    if (camera?.quaternion) {
      _camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
      _camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
    } else {
      _camForward.set(0, -0.09, -0.996).normalize();
      _camRight.set(1, 0, 0);
      _camUp.set(0, 0.996, -0.09).normalize();
    }

    const fovDeg = Number.isFinite(camera?.fov) ? camera.fov : 52;
    const aspect = Number.isFinite(camera?.aspect) ? Math.max(0.42, Math.min(2.8, camera.aspect)) : 16 / 9;
    const effZoom = Number.isFinite(camera?.zoom) ? Math.max(0.4, camera.zoom) : 1.0;
    const tanHalfV = Math.tan((fovDeg * Math.PI) / 360) / effZoom;
    const tanHalfH = tanHalfV * aspect;

    // Limit aperture cutout strictly to foreground occluders in front of North Broad street plane (z >= 10)
    const forwardZNeg = Math.max(0.25, -_camForward.z);
    const maxCutAlong = camWorldZ > 10 ? Math.min(260, (camWorldZ - 10) / forwardZNeg) : 18;

    visualUniforms.uCamPos.value.set(camWorldX, camWorldY, camWorldZ);
    visualUniforms.uDarkness.value = Math.max(0, Math.min(1, darkness));
    visualUniforms.uT04Weight.value = Math.max(0, Math.min(1, t04Weight));
    visualUniforms.uCorridorForward.value.copy(_camForward);
    visualUniforms.uCorridorRight.value.copy(_camRight);
    visualUniforms.uCorridorUp.value.copy(_camUp);
    visualUniforms.uCorridorProj.value.set(tanHalfH, tanHalfV, 2.0, maxCutAlong);

    if (scene?.fog?.color) {
      visualUniforms.uHazeColor.value.copy(scene.fog.color);
    } else {
      visualUniforms.uHazeColor.value.setHex(darkness > 0.5 ? 0x182133 : 0x9ab8cf);
    }

    const corridorSightlineOpen = !forceWestCorridor && camWorldY < 92 && camWorldZ >= 18;
    visualUniforms.uCorridorEye.value.set(camWorldX, camWorldY, camWorldZ, corridorSightlineOpen ? 1.0 : 0.0);

    // Continuous frustum & altitude LOD span (no abrupt y=95 switch or misleading `|| true`)
    const showCorridor = Boolean(forceWestCorridor || corridorSightlineOpen || camWorldY >= 54 || camWorldZ < 60);
    const climbBlend = Math.max(0, Math.min(1, (camWorldY - 48) / 48));
    const continuousSpan = Math.max(120, Math.min(820, 120 + camWorldY * tanHalfH * 2.2 + climbBlend * 380));
    const viewSpan = forceWestCorridor ? Math.max(continuousSpan, 500) : continuousSpan;

    layer.updateLOD(camX, camZ, viewSpan, {
      detailDist: lod.detailDist,
      maxDist: lod.maxDist,
      camera: camera || null,
      showCorridor
    });

    const nightWeight = Math.max(0, Math.min(1, darkness)) * Math.max(0.1, Math.min(1, brownout));
    if (Math.abs(nightWeight - lastNightLevel) > 0.01) {
      lastNightLevel = nightWeight;
      layer.setNight(nightWeight, true);
    }
  }

  function prewarm({ renderer, camera } = {}) {
    if (!renderer || !scene || !camera) return { skipped: true };
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    // 1. Pre-upload all scene textures via initTexture() to prevent cold draw stalls
    const uploaded = new Set();
    if (typeof renderer.initTexture === 'function') {
      scene.traverse((obj) => {
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        for (const m of mats) {
          if (!m) continue;
          for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
            const tex = m[key];
            if (tex && !uploaded.has(tex)) {
              uploaded.add(tex);
              try {
                renderer.initTexture(tex);
              } catch {
                // Skip stubbed/unsupported textures in headless unit mocks
              }
            }
          }
        }
      });
    }
    prewarmTexturesUploaded = uploaded.size;

    // 2. Capture complete renderer & camera state including scissor rectangle/test
    const prevPos = camera.position.clone();
    const prevQuat = camera.quaternion.clone();
    const prevFar = camera.far;
    const prevZoom = camera.zoom;
    const prevTarget = typeof renderer.getRenderTarget === 'function' ? renderer.getRenderTarget() : null;
    const prevAutoClear = renderer.autoClear;
    const prevScissorTest = typeof renderer.getScissorTest === 'function' ? renderer.getScissorTest() : false;
    const prevScissor = typeof renderer.getScissor === 'function'
      ? renderer.getScissor(new THREE.Vector4())
      : null;
    const prevNight = lastNightLevel < 0 ? 0 : lastNightLevel;
    const prevUpdateState = { ...lastUpdateArgs };

    try {
      if (camera.far < 2100) {
        camera.far = 2100;
        camera.updateProjectionMatrix();
      }
      if (typeof renderer.compile === 'function') {
        renderer.compile(scene, camera);
      }

      if (typeof renderer.setScissorTest === 'function') {
        renderer.setRenderTarget?.(null);
        renderer.autoClear = false;
        renderer.setScissorTest(true);
        renderer.setScissor(0, 0, 1, 1);

        const poses = [
          { pos: [19, 34, 114], look: [0, 24, -8], night: 0 },
          { pos: [-520, 48, 120], look: [-640, 16, -40], night: 1 },
          { pos: [0, 145, 95], look: [0, 0, -180], night: 0 }
        ];
        for (const p of poses) {
          camera.position.set(...p.pos);
          camera.lookAt(...p.look);
          camera.updateMatrixWorld(true);
          updateFrame({
            camera,
            visualPreset: 'cinematic',
            darkness: p.night,
            brownout: 1,
            t04Weight: prevUpdateState.t04Weight,
            forceWestCorridor: p.pos[1] >= 95
          });
          renderer.render(scene, camera);
        }
      }
    } finally {
      if (typeof renderer.setScissor === 'function' && prevScissor) {
        renderer.setScissor(prevScissor);
      }
      if (typeof renderer.setScissorTest === 'function') {
        renderer.setScissorTest(prevScissorTest);
      }
      renderer.setRenderTarget?.(prevTarget);
      renderer.autoClear = prevAutoClear;
      camera.position.copy(prevPos);
      camera.quaternion.copy(prevQuat);
      camera.far = prevFar;
      camera.zoom = prevZoom;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      layer.setNight(prevNight, true);
      lastNightLevel = prevNight;
      updateFrame({ ...prevUpdateState, camera });
    }

    lastPrewarmMs = +((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2);
    return { texturesUploaded: prewarmTexturesUploaded, prewarmMs: lastPrewarmMs };
  }

  return {
    layer,
    root: layer.root,
    excludedBinCount: excludedBinIds.size,
    updateFrame,
    prewarm,
    setAtmosEnabled(on) {
      visualUniforms.uAtmosEnabled.value = on ? 1.0 : 0.0;
    },
    setVisible(on) {
      layer.root.visible = !!on;
      for (const p of suppressedPlaceholders) {
        p.obj.visible = on ? false : p.prev;
      }
    },
    stats() {
      const climbReveal = Math.max(
        0,
        Math.min(1, (visualUniforms.uCorridorEye.value.y - 54) / (92 - 54))
      );
      return {
        ...layer.stats(),
        mountedInGame: true,
        alignmentOffset: [VIEWER_TO_GAME_X, -0.34, VIEWER_TO_GAME_Z],
        excludedForegroundBins: excludedBinIds.size,
        prewarmTexturesUploaded,
        prewarmMs: lastPrewarmMs,
        atmosEnabled: visualUniforms.uAtmosEnabled.value > 0.5,
        corridorSightlineFadeActive: visualUniforms.uCorridorEye.value.w > 0.5,
        corridorClimbReveal: +climbReveal.toFixed(3),
        autoAssignDamageOwner: false
      };
    },
    dispose() {
      unpatchExpansion3Materials(visualUniforms);
      for (const p of suppressedPlaceholders) p.obj.visible = p.prev;
      layer.root.parent?.remove(layer.root);
      layer.dispose();
    }
  };
}
