// Render layers contribute readiness and draw resources to the host's single
// PERF01 stage. A rejected layer is discarded without blocking startup.
export async function collectStartupInputs(sources, timeoutMs = 15000) {
  const contributions = await Promise.all(sources.map(async source => {
    let timer;
    try {
      await Promise.race([source.ready, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('readiness timed out')), timeoutMs);
      })]);
      return { objects: source.objects?.() ?? [], textures: source.textures?.() ?? [] };
    } catch (error) {
      source.discard?.();
      return { fallback: `${source.name}: ${error.message ?? error}` };
    } finally {
      clearTimeout(timer);
    }
  }));
  const objects = new Set(contributions.flatMap(item => item.objects ?? []));
  const textures = new Set(contributions.flatMap(item => item.textures ?? []));
  for (const object of objects) for (const material of [object.material].flat().filter(Boolean)) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    for (const uniform of Object.values(material.uniforms ?? {})) {
      if (uniform?.value?.isTexture) textures.add(uniform.value);
    }
  }
  return { objects: [...objects], textures: [...textures], fallbacks: contributions.flatMap(item =>
    item.fallback ? [item.fallback] : []) };
}
