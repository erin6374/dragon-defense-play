// Prepares the actual production material and vertex-layout variants without
// spawning simulation entities or rendering probes into the visible canvas.
const yieldTask = () => new Promise(resolve=>setTimeout(resolve,0));
const MAX_TEXTURES = 160;
const MAX_UPLOAD_BYTES = 96 * 1024 * 1024;

function textureBytes(texture) {
  const images = Array.isArray(texture.image) ? texture.image : [texture.image];
  if (!images.length || images.some(image=>!image || (image.complete === false))) return 0;
  let bytes = 0;
  for (const image of images) {
    const width = image.naturalWidth ?? image.width;
    const height = image.naturalHeight ?? image.height;
    if (!width || !height) return 0;
    bytes += image.data?.byteLength ?? width*height*(image.depth||1)*4;
  }
  return Math.ceil(bytes*(texture.generateMipmaps ? 4/3 : 1));
}

function collectTextures(material,textures) {
  for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
  for (const uniform of Object.values(material.uniforms ?? {})) if (uniform?.value?.isTexture) textures.add(uniform.value);
}

function probeFor(T, object, material) {
  let probe;
  if (object.isSprite) probe = new T.Sprite(material);
  else if (object.isInstancedMesh) {
    probe = new T.InstancedMesh(object.geometry,material,1);
    if (object.instanceColor) probe.setColorAt(0,new T.Color());
  } else if (object.isMesh && !object.isSkinnedMesh) probe = new T.Mesh(object.geometry,material);
  else if (object.isPoints) probe = new T.Points(object.geometry,material);
  else if (object.isLine) probe = new T.LineSegments(object.geometry,material);
  if (probe) probe.receiveShadow = object.receiveShadow;
  return probe;
}

export function startRenderWarmup(T, renderer, scene, camera, {objects,textures:extraTextures=[]}) {
  const telemetry = {state:'preparing',textureUploads:0,estimatedUploadBytes:0,maxUploadMs:0,
    shaderVariants:0,worldPrograms:[],shadowConfigurations:[],elapsedMs:0,errors:[]};
  const gl = renderer.getContext();
  const start = performance.now();
  const uploaded = new WeakSet();
  const textures = new Set(extraTextures);
  const probes = [];
  const seen = new Set();
  for (const object of objects) for (const material of [object.material].flat()) {
    if (!material) continue;
    collectTextures(material,textures);
    const geometry = object.geometry;
    const layout = Object.keys(geometry?.attributes ?? {}).sort().join(',');
    const key = [material.id,object.type,object.receiveShadow,Boolean(object.instanceColor),
      geometry?.attributes.color?.itemSize,layout].join('/');
    if (seen.has(key)) continue;
    const probe = probeFor(T,object,material);
    if (probe) {probes.push(probe);seen.add(key);}
  }

  async function compile(target, shadows) {
    const prior = renderer.shadowMap.enabled;
    let pending;
    try {
      renderer.shadowMap.enabled = shadows;
      pending = renderer.compileAsync(target,camera,scene);
    } finally {
      renderer.shadowMap.enabled = prior;
    }
    let timer;
    try {
      await Promise.race([pending,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Shader warmup timed out')),8000);
      })]);
    } finally {clearTimeout(timer);}
  }

  async function run() {
    try {
      // Deferred so module initialization, UI wiring and image decode can progress.
      await yieldTask();
      // Include the scene already assembled when the optional loading stage
      // starts. This covers textured world materials and damage-mask samplers
      // that are first seen after a camera/graphics change.
      scene.traverseVisible(object=>{
        for (const material of [object.material].flat()) if (material) collectTextures(material,textures);
      });
      let sliceStart = performance.now();
      for (const texture of textures) {
        if (gl.isContextLost()) return;
        if (texture.isVideoTexture || texture.isRenderTargetTexture || texture.version <= 0 ||
            uploaded.has(texture)) continue;
        const bytes = textureBytes(texture);
        if (!bytes || telemetry.textureUploads >= MAX_TEXTURES ||
            telemetry.estimatedUploadBytes+bytes > MAX_UPLOAD_BYTES) continue;
        const uploadStart = performance.now();
        renderer.initTexture(texture);
        uploaded.add(texture);
        telemetry.textureUploads++;
        telemetry.estimatedUploadBytes += bytes;
        telemetry.maxUploadMs = Math.max(telemetry.maxUploadMs,performance.now()-uploadStart);
        if (performance.now()-sliceStart >= 5) {await yieldTask();sliceStart = performance.now();}
      }

      telemetry.shaderVariants = probes.length;
      // Shadow count, fog and lighting come from the real target scene. Each
      // kickoff is synchronous in the vendored Three renderer. Restore the
      // active setting before yielding to a draw or input event.
      for (const shadows of [renderer.shadowMap.enabled,!renderer.shadowMap.enabled]) {
        if (gl.isContextLost()) return;
        const priorPrograms = renderer.info.programs.length;
        const started = performance.now();
        await compile(scene,shadows);
        telemetry.worldPrograms.push({shadows,added:renderer.info.programs.length-priorPrograms,elapsedMs:performance.now()-started});
        await yieldTask();
        for (let first=0;first<probes.length;first+=20) {
          if (gl.isContextLost()) return;
          const group = new T.Group();
          group.add(...probes.slice(first,first+20));
          try {await compile(group,shadows);}
          finally {group.clear();}
          await yieldTask();
        }
        telemetry.shadowConfigurations.push(shadows);
      }
    } catch (error) {
      telemetry.errors.push(String(error));
    } finally {
      for (const probe of probes) if (probe.isInstancedMesh) probe.dispose();
      telemetry.state = gl.isContextLost() ? 'context-lost' : telemetry.errors.length ? 'partial' : 'ready';
      telemetry.elapsedMs = performance.now()-start;
    }
  }

  return {ready:run(),snapshot:()=>({...telemetry,worldPrograms:telemetry.worldPrograms.map(pass=>({...pass})),shadowConfigurations:[...telemetry.shadowConfigurations],errors:[...telemetry.errors]})};
}

