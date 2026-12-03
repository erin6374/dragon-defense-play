/**
 * Dragon Defense — Expansion III Isolated Game Integration Adapter (Feasibility / PoC)
 *
 * Mounts the 8,681-building North Broad Street Expansion III neighborhood cleanly
 * inside Dragon Defense without overwriting C02 destructible foreground parcels,
 * T01 interiors, T04.4 static models, traffic lanes, pedestrian sidewalks, crater
 * chasms, or water suppression.
 *
 * Design boundaries verified against live Director manifest (P13-D05) & DD-09/DD-10/DD-13:
 *  - autoAssignDamageOwner: false (interactive damage/collision stays exclusively on
 *    existing C02 city + school + park13 foreground parcels; static expanded sectors are
 *    instanced/merged non-destructible architecture).
 *  - Exact single coordinate transform: +[VIEWER_TO_GAME_X, -0.34, VIEWER_TO_GAME_Z].
 *  - Replaces obsolete procedural RC174 placeholder boxes visually while keeping logical
 *    longRange combustion/telemetry hooks intact.
 */
import { buildExpandedNeighborhoodLayer } from '../../broad-street/expanded-neighborhood.mjs';
import { VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z } from '../simulation/viewer-parcels.js';
import { createExpansion3VisualUniforms, patchExpansion3Material } from './expansion3-atmosphere-exp.js';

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

  const queryAtmos = typeof location !== 'undefined'
    ? new URLSearchParams(location.search).get('exp3Atmos') !== '0'
    : true;
  const exp3AtmosOn = atmosEnabled !== null ? !!atmosEnabled : queryAtmos;
  const visualUniforms = createExpansion3VisualUniforms(THREE);
  visualUniforms.uAtmosEnabled.value = exp3AtmosOn ? 1.0 : 0.0;

  const layer = buildExpandedNeighborhoodLayer(THREE, scene, dataset, {
    mountParent: staticGroup || scene,
    excludedBinIds,
    gameIntegration: {
      preserveBroadCorridor: true,
      cameraCorridorCutout: true,
      smoothCorridorEye: true,
      craterPatchFn: patchCraterDiscardShader || null,
      onPatchMaterial: (mat, role, corridorFade = false) => patchExpansion3Material(mat, role, visualUniforms, { corridorFade })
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
    forceWestCorridor = false
  } = {}) {
    if (!layer.root.visible) return;

    const lod = PRESET_LOD[visualPreset] || PRESET_LOD.balanced;
    const camWorldX = camera?.position?.x ?? 19;
    const camWorldY = camera?.position?.y ?? 34;
    const camWorldZ = camera?.position?.z ?? 114;
    const camX = camWorldX - VIEWER_TO_GAME_X;
    const camZ = camWorldZ - VIEWER_TO_GAME_Z;

    // Update smooth sightline aperture + atmospheric horizon uniforms in game world space
    visualUniforms.uCamPos.value.set(camWorldX, camWorldY, camWorldZ);
    visualUniforms.uDarkness.value = Math.max(0, Math.min(1, darkness));
    if (scene?.fog?.color) {
      visualUniforms.uHazeColor.value.copy(scene.fog.color);
    } else {
      visualUniforms.uHazeColor.value.setHex(darkness > 0.5 ? 0x182133 : 0x9ab8cf);
    }
    const corridorSightlineOpen = !forceWestCorridor && camWorldY < 92 && camWorldZ >= 22;
    visualUniforms.uCorridorEye.value.set(camWorldX, camWorldY, camWorldZ, corridorSightlineOpen ? 1.0 : 0.0);

    // Keep West corridor group mounted for smooth wedge reveal, while updating frustum + distance LOD
    const showCorridor = Boolean(forceWestCorridor || camWorldY >= 56 || camWorldZ < 60 || true);
    const viewSpan = camWorldY >= 95 ? 700 : 120;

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

    // 2. Compile and execute 1x1 scissor passes on the default framebuffer across
    // daytime + nighttime emissive states and corridor + aerial frustums.
    const prevPos = camera.position.clone();
    const prevQuat = camera.quaternion.clone();
    const prevFar = camera.far;
    const prevZoom = camera.zoom;
    const prevTarget = typeof renderer.getRenderTarget === 'function' ? renderer.getRenderTarget() : null;
    const prevAutoClear = renderer.autoClear;
    const prevNight = lastNightLevel < 0 ? 0 : lastNightLevel;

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
          layer.setNight(p.night, true);
          layer.updateLOD(
            p.pos[0] - VIEWER_TO_GAME_X,
            p.pos[2] - VIEWER_TO_GAME_Z,
            p.pos[1] >= 95 ? 700 : 120,
            { detailDist: 480, maxDist: 1650, camera, showCorridor: p.pos[1] >= 95 }
          );
          renderer.render(scene, camera);
        }
      }
    } finally {
      if (typeof renderer.setScissorTest === 'function') renderer.setScissorTest(false);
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
      updateFrame({ camera, darkness: prevNight });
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
    setVisible(on) {
      layer.root.visible = !!on;
      for (const p of suppressedPlaceholders) {
        p.obj.visible = on ? false : p.prev;
      }
    },
    stats() {
      const climbReveal = Math.max(
        0,
        Math.min(1, (visualUniforms.uCorridorEye.value.y - 56) / (92 - 56))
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
      for (const p of suppressedPlaceholders) p.obj.visible = p.prev;
      layer.root.parent?.remove(layer.root);
      layer.dispose();
    }
  };
}
