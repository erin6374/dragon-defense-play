/**
 * Daytime & nighttime synchronization controller for the North Broad Street
 * environmental realism layer. Hooks into existing `updateNight`, `updateSignals`,
 * `setCitySceneVisible`, and render loop without replacing the global lighting rig.
 */

export function isEnvironmentalRealismEnabled(search = '') {
  try {
    const query = search || (typeof globalThis.location !== 'undefined' ? globalThis.location.search : '');
    const params = new URLSearchParams(query);
    return params.get('envRealism') !== '0';
  } catch {
    return true;
  }
}

export function createEnvironmentalDayNightController(envSystem, { manifest = null, validation = null } = {}) {
  let enabled = true;
  let lastDarkness = -1;
  let lastBrownout = -1;
  let lastSignalRed = null;
  let frameCounter = 0;

  return {
    get enabled() {
      return enabled;
    },

    setVisible(visible) {
      enabled = Boolean(visible);
      if (envSystem?.root) envSystem.root.visible = enabled;
    },

    setSignals(isRed) {
      const red = Boolean(isRed);
      if (red === lastSignalRed) return;
      lastSignalRed = red;
      envSystem?.setSignals(red);
    },

    setNight(darkness, brownout = 1) {
      const d = Math.max(0, Math.min(1, Number(darkness) || 0));
      const b = Math.max(0, Math.min(1, Number(brownout) ?? 1));
      if (Math.abs(d - lastDarkness) < 0.004 && Math.abs(b - lastBrownout) < 0.004) return;
      lastDarkness = d;
      lastBrownout = b;
      envSystem?.setNight(d, b);
    },

    updateFrame(camX, camY, buildings) {
      if (!envSystem || !enabled) return;
      envSystem.updateLOD(camX, camY);
      frameCounter = (frameCounter + 1) & 7;
      if (frameCounter === 0 && Array.isArray(buildings)) {
        envSystem.syncBuildingVisibility(buildings);
      }
    },

    reset(buildings) {
      lastDarkness = -1;
      lastBrownout = -1;
      lastSignalRed = null;
      if (Array.isArray(buildings)) envSystem?.syncBuildingVisibility(buildings);
    },

    stats() {
      if (!envSystem) return null;
      return {
        ...envSystem.stats(),
        enabled,
        validationOk: validation ? validation.ok : null,
        schemaVersion: manifest?.schemaVersion ?? null
      };
    },

    dispose() {
      envSystem?.dispose();
    }
  };
}
