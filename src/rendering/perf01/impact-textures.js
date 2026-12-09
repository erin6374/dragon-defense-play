export const STRUCTURAL_ROOTS = new Set([
  'structural-front','structural-backNear','structural-backMid','structural-backFar','structural-school'
]);
export const IMPACT_COUNT = 8;
export const IMPACT_BYTES = 8 * 1024 * 1024;
// The conservative mip estimate puts six RGBA8 512² maps four bytes
// over 8 MiB. Keep the estimator and allow only one bounded increment.
export const IMPACT_BYTES_WITH_ALLOWANCE = IMPACT_BYTES + 4096;

export function textureBytes(texture) {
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

export function collectTextures(material,textures) {
  for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
  for (const uniform of Object.values(material.uniforms ?? {})) if (uniform?.value?.isTexture) textures.add(uniform.value);
}

function hiddenUnder(object,root) {
  for (let node=object;node;node=node.parent) {
    if (node.visible===false) return true;
    if (node===root) break;
  }
  return false;
}

export function selectImpactTextures(scene,{byteLimit=IMPACT_BYTES,includeSmallImpactMap=false}={}) {
  const eligible = new Set(), small = new Set();
  for (const root of scene.children) {
    if (!STRUCTURAL_ROOTS.has(root.name)) continue;
    root.traverse(object=>{
      if (!object.isInstancedMesh || (object.count!==0&&!hiddenUnder(object,root))) return;
      const maps = new Set();
      for (const material of [object.material].flat()) if(material)collectTextures(material,maps);
      for (const texture of maps) {
        if (texture.isVideoTexture || texture.isRenderTargetTexture || texture.isData3DTexture ||
            texture.isDataArrayTexture || texture.isCompressedTexture || texture.isCubeTexture ||
            Array.isArray(texture.image) || texture.version<=0) continue;
        const image=texture.image;
        if (!image || !textureBytes(texture)) continue;
        const w=image.naturalWidth??image.width,h=image.naturalHeight??image.height;
        if(w===512&&h===512) eligible.add(texture);
        else if(includeSmallImpactMap&&w===128&&h===320) small.add(texture);
      }
    });
  }
  const selected = new Set();
  let bytes=0;
  for (const texture of eligible) {
    const cost=textureBytes(texture);
    if (selected.size>=IMPACT_COUNT || bytes+cost>byteLimit) continue;
    selected.add(texture);
    bytes+=cost;
  }
  // Separate bounded allowance; never displace the original structural maps.
  // This is an existing-object candidate, not proof of the traced texture's identity.
  const baseBytes=bytes;
  for(const texture of small){
    const cost=textureBytes(texture);
    if(selected.size>=IMPACT_COUNT||bytes+cost>baseBytes+256*1024) continue;
    selected.add(texture);bytes+=cost;break;
  }
  return {selected,eligible:eligible.size+small.size,bytes};
}
