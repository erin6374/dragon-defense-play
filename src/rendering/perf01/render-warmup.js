// The game owns this stage once per renderer. Adapters contribute objects and
// textures and can join the same readiness promise.
const stages = new WeakMap();
const yieldTask = () => new Promise(resolve=>setTimeout(resolve,0));
const MAX_TEXTURES = 160;
const MAX_UPLOAD_BYTES = 96 * 1024 * 1024;
const PREPARE_TIMEOUT_MS = 8000;

function textureBytes(texture) {
  const images = Array.isArray(texture.image) ? texture.image : [texture.image];
  if (!images.length || images.some(image=>!image || image.complete === false)) return 0;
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

function addProbes(T, objects, group, textures) {
  const seen = new Set();
  for (const object of objects) for (const material of [object.material].flat()) {
    if (!material) continue;
    collectTextures(material,textures);
    const geometry = object.geometry;
    const layout = Object.keys(geometry?.attributes ?? {}).sort().join(',');
    const key = [material.id,object.type,object.receiveShadow,Boolean(object.instanceColor),
      geometry?.attributes.color?.itemSize,layout].join('/');
    if (seen.has(key)) continue;
    let probe;
    if (object.isSprite) probe = new T.Sprite(material);
    else if (object.isInstancedMesh) {
      probe = new T.InstancedMesh(geometry,material,1);
      probe.setMatrixAt(0,new T.Matrix4());
      if (object.instanceColor) probe.setColorAt(0,new T.Color());
    } else if (object.isMesh && !object.isSkinnedMesh) probe = new T.Mesh(geometry,material);
    else if (object.isPoints) probe = new T.Points(geometry,material);
    else if (object.isLineSegments) probe = new T.LineSegments(geometry,material);
    else if (object.isLine) probe = new T.Line(geometry,material);
    if (!probe) continue;
    probe.layers.mask = object.layers.mask;
    probe.receiveShadow = object.receiveShadow;
    probe.frustumCulled = false;
    group.add(probe);
    seen.add(key);
  }
}

// Use the real framebuffer format, lighting and shadow targets at startup.
// The small scissor bounds fragment work. All mutations below are synchronous.
export function warmDraw(T, renderer, scene, view, probes, shadows) {
  const target = renderer.getRenderTarget();
  const cubeFace = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
  const viewport = renderer.getViewport(new T.Vector4());
  const scissor = renderer.getScissor(new T.Vector4());
  const scissorTest = renderer.getScissorTest();
  const gl = renderer.getContext();
  const boundState = target ? {
    viewport:renderer.getCurrentViewport(new T.Vector4()),
    scissor:new T.Vector4().fromArray(gl.getParameter(gl.SCISSOR_BOX)),
    scissorTest:gl.isEnabled(gl.SCISSOR_TEST)
  } : null;
  const shadowEnabled = renderer.shadowMap.enabled;
  const renderInfo = {...renderer.info.render};
  const visibility = renderer.domElement.style.visibility;
  const probePosition = view.getWorldDirection(new T.Vector3()).multiplyScalar(6).add(view.position);
  try {
    renderer.domElement.style.visibility = 'hidden';
    renderer.setRenderTarget(null);
    renderer.setViewport(0,0,32,32);
    renderer.setScissor(0,0,32,32);
    renderer.setScissorTest(true);
    renderer.shadowMap.enabled = shadows;
    if (probes) {
      probes.position.copy(probePosition);
      scene.add(probes);
    }
    renderer.render(scene,view);
  } finally {
    probes?.removeFromParent();
    renderer.shadowMap.enabled = shadowEnabled;
    renderer.setViewport(viewport);
    renderer.setScissor(scissor);
    renderer.setScissorTest(scissorTest);
    if (boundState) {
      // This target may already have had viewport/scissor overrides applied
      // after binding. Restore the bound GL state and keep its descriptor.
      const descriptors = [target.viewport,target.scissor,target.scissorTest];
      target.viewport = boundState.viewport;
      target.scissor = boundState.scissor;
      target.scissorTest = boundState.scissorTest;
      try {renderer.setRenderTarget(target,cubeFace,mip);}
      finally {[target.viewport,target.scissor,target.scissorTest]=descriptors;}
    } else renderer.setRenderTarget(null);
    renderer.domElement.style.visibility = visibility;
    const frame = renderer.info.render.frame;
    Object.assign(renderer.info.render,renderInfo,{frame});
  }
}

async function readyForAssets(readiness) {
  let timer;
  try {
    return await Promise.race([
      Promise.allSettled(readiness).then(()=>true),
      new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1200);})
    ]);
  } finally {clearTimeout(timer);}
}

export function startRenderWarmup(T, renderer, scene, camera, {
  objects=[],textures:extraTextures=[],readiness=[],views=[],residencyObjects=[],residency=true
} = {}) {
  const existing = stages.get(renderer);
  if (existing) return existing;
  const telemetry = {state:'preparing',textureUploads:0,estimatedUploadBytes:0,maxUploadMs:0,
    shaderVariants:0,worldPrograms:[],shadowConfigurations:[],linkMs:0,reflectionMs:0,
    reflectedPrograms:0,residencyDraws:[],assetsReady:true,elapsedMs:0,errors:[]};
  const gl = renderer.getContext();
  const start = performance.now();
  const textures = new Set(extraTextures);
  const probes = new T.Group();
  const drawProbes = new T.Group();
  let disposed = false;

  async function waitForLinks(programs) {
    let pending = programs.slice();
    const started = performance.now();
    while (pending.length && !disposed && !gl.isContextLost()) {
      pending = pending.filter(program=>program.isReady?.() === false);
      if (!pending.length) break;
      if (performance.now()-started > PREPARE_TIMEOUT_MS) throw Error('Shader warmup timed out');
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    telemetry.linkMs += performance.now()-started;
  }

  async function reflect(programs) {
    const reflectStart = performance.now();
    let sliceStart = reflectStart;
    for (const program of programs) {
      if (disposed || gl.isContextLost()) break;
      // r160 defers uniform/attribute reflection until first use even when
      // KHR_parallel_shader_compile says the link is ready.
      if (program.getUniforms) {
        program.getUniforms();
        telemetry.reflectedPrograms++;
      }
      if (performance.now()-sliceStart >= 5) {await yieldTask();sliceStart=performance.now();}
    }
    telemetry.reflectionMs = performance.now()-reflectStart;
  }

  async function run() {
    try {
      await yieldTask();
      telemetry.assetsReady = await readyForAssets(readiness);
      if (disposed || gl.isContextLost()) return;
      addProbes(T,objects,probes,textures);
      addProbes(T,residencyObjects,drawProbes,textures);
      telemetry.shaderVariants = probes.children.length;
      scene.traverseVisible(object=>{
        for (const material of [object.material].flat()) if (material) collectTextures(material,textures);
      });
      const originalShadows = renderer.shadowMap.enabled;
      function queuePrograms(shadows) {
        const priorPrograms = renderer.info.programs.length;
        const started = performance.now();
        try {
          renderer.shadowMap.enabled = shadows;
          renderer.compile(scene,camera);
          renderer.compile(probes,camera,scene);
        } finally {renderer.shadowMap.enabled = originalShadows;}
        telemetry.worldPrograms.push({shadows,added:renderer.info.programs.length-priorPrograms,elapsedMs:performance.now()-started});
        telemetry.shadowConfigurations.push(shadows);
        return renderer.info.programs.slice(priorPrograms);
      }
      const firstPrograms = queuePrograms(originalShadows);
      await yieldTask();

      // Submit texture uploads while the active preset links. Resolve that queue
      // before submitting alternate shadow variants to avoid driver backpressure.
      let sliceStart = performance.now();
      for (const texture of textures) {
        if (disposed || gl.isContextLost()) return;
        if (texture.isVideoTexture || texture.isRenderTargetTexture || texture.version <= 0) continue;
        const bytes = textureBytes(texture);
        if (!bytes || telemetry.textureUploads >= MAX_TEXTURES ||
            telemetry.estimatedUploadBytes+bytes > MAX_UPLOAD_BYTES) continue;
        const uploadStart = performance.now();
        renderer.initTexture(texture);
        telemetry.textureUploads++;
        telemetry.estimatedUploadBytes += bytes;
        telemetry.maxUploadMs = Math.max(telemetry.maxUploadMs,performance.now()-uploadStart);
        if (performance.now()-sliceStart >= 5) {await yieldTask();sliceStart = performance.now();}
      }
      await waitForLinks(firstPrograms);
      if (disposed || gl.isContextLost()) return;
      const alternatePrograms = queuePrograms(!originalShadows);
      await waitForLinks(alternatePrograms);
      await reflect(renderer.info.programs.slice());
      const glExt = gl.getExtension('WEBGL_debug_renderer_info');
      const glRenderer = String(glExt ? gl.getParameter(glExt.UNMASKED_RENDERER_WEBGL) || '' : '');
      const softwareRenderer = /SwiftShader|llvmpipe|Software/i.test(glRenderer);
      const shadowPasses = softwareRenderer ? [originalShadows] : [originalShadows, !originalShadows];
      if (residency) for (const view of views) for (const shadows of shadowPasses) {
        if (disposed || gl.isContextLost()) return;
        const drawStart = performance.now();
        warmDraw(T,renderer,scene,view,drawProbes,shadows);
        telemetry.residencyDraws.push({shadows,ms:performance.now()-drawStart});
        await yieldTask();
      }
    } catch (error) {
      telemetry.errors.push(String(error));
    } finally {
      for (const group of [probes,drawProbes]) {
        for (const probe of group.children) if (probe.isInstancedMesh) probe.dispose();
        group.clear();
      }
      telemetry.state = disposed ? 'disposed' : gl.isContextLost() ? 'context-lost' : telemetry.errors.length ? 'partial' : 'ready';
      telemetry.elapsedMs = performance.now()-start;
    }
  }

  const stage = {
    ready:run(),
    snapshot:()=>structuredClone(telemetry),
    dispose(){
      disposed = true;
      if (stages.get(renderer) === stage) stages.delete(renderer);
    }
  };
  stages.set(renderer,stage);
  return stage;
}
