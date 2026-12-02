/**
 * North Broad Street Surface Realism — Non-Repetitive World-Space Pavement Weathering
 *
 * Enhances existing Viewer road asphalt, parking lots, sidewalks, curbs, and
 * painted road markings using chained onBeforeCompile shaders. Preserves
 * patchCraterDiscardShader crater cutouts and avoids extra draw calls.
 */

const ASPHALT_HEX = new Set([0x5a5b58, 0x5e605d, 0x666863, 0x535759, 0x454a4c, 0x34373b, 0x35383f]);
const CONCRETE_HEX = new Set([0xbcb9ad, 0xc0bdb1, 0xb9b5a9, 0xadaaa0, 0xa9a8a0]);
const CURB_HEX = new Set([0xb6b3a8]);
const PAINT_HEX = new Set([0xd0b258, 0xdad9cd, 0xb9b8ab, 0xe0ded2, 0xdbd9cd, 0xd5d2c5, 0xb4a06a]);

export function classifySurfaceMaterial(mat) {
  if (!mat || mat.userData?.envSurfaceKind) return mat?.userData?.envSurfaceKind || null;
  if (mat.map && mat.name?.includes('paver')) return null;
  const hex = mat.color?.getHex?.();
  if (!Number.isFinite(hex)) return null;
  if (ASPHALT_HEX.has(hex)) return 'asphalt';
  if (CURB_HEX.has(hex)) return 'curb';
  if (CONCRETE_HEX.has(hex)) return 'concrete';
  if (PAINT_HEX.has(hex)) return 'paint';
  return null;
}

/**
 * Patches a surface MeshStandardMaterial with world-space weathering while
 * chaining any existing onBeforeCompile hook (e.g. crater discard shader).
 */
export function patchSurfaceRealismMaterial(mat, kind) {
  if (!mat || !kind || mat.userData?.envSurfacePatched) return false;
  mat.userData.envSurfacePatched = true;
  mat.userData.envSurfaceKind = kind;

  // Slightly enrich base material contrast & response to night streetlamps
  if (kind === 'asphalt') {
    mat.color.multiplyScalar(0.84);
    mat.roughness = 0.88;
    mat.metalness = 0.04;
    mat.envMapIntensity = 0.32;
  } else if (kind === 'curb') {
    mat.color.multiplyScalar(0.92);
    mat.roughness = 0.90;
    mat.metalness = 0.02;
  } else if (kind === 'concrete') {
    mat.color.multiplyScalar(0.95);
    mat.roughness = 0.92;
    mat.metalness = 0.01;
  } else if (kind === 'paint') {
    mat.roughness = 0.78;
    mat.metalness = 0.02;
  }

  const prevCompile = mat.onBeforeCompile;
  const prevCacheKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
  mat.customProgramCacheKey = () => `${prevCacheKey}|env-surface-v1-${kind}`;

  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.vertexShader = 'varying vec3 vEnvSurfWorld;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 envSurfLocal = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      envSurfLocal = instanceMatrix * envSurfLocal;
      #endif
      vEnvSurfWorld = (modelMatrix * envSurfLocal).xyz;`
    );

    shader.fragmentShader =
      `varying vec3 vEnvSurfWorld;
      float envHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float envNoise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(envHash(i), envHash(i + vec2(1.0, 0.0)), f.x),
          mix(envHash(i + vec2(0.0, 1.0)), envHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      ` + shader.fragmentShader;

    let colorInject = '';
    let roughInject = '';

    if (kind === 'asphalt') {
      colorInject = `
        vec2 ap = vEnvSurfWorld.xz;
        float coarse = envNoise(ap * 0.14) - 0.5;
        float med = envNoise(ap * 0.85) - 0.5;
        float fine = envNoise(ap * 14.0) - 0.5;
        // Subtle tire-track polishing / darkening along Broad St driving lanes (z ~ 10, 13.5, 19, 23)
        float laneTrack = exp(-pow((ap.y - 10.0) * 1.1, 2.0)) + exp(-pow((ap.y - 13.5) * 1.1, 2.0))
                        + exp(-pow((ap.y - 19.0) * 1.1, 2.0)) + exp(-pow((ap.y - 23.0) * 1.1, 2.0));
        float roadMask = smoothstep(5.5, 7.2, ap.y) * (1.0 - smoothstep(26.5, 28.5, ap.y));
        // Tar crack seal veins
        float crackWave = envNoise(ap * vec2(0.28, 0.52));
        float crack = smoothstep(0.018, 0.0, abs(crackWave - 0.5) - 0.004) * 0.24;
        // Oil & parking grime near curbs
        float gutterGrime = (exp(-pow((ap.y - 6.3) * 1.8, 2.0)) + exp(-pow((ap.y - 27.5) * 1.8, 2.0))) * 0.14;
        diffuseColor.rgb *= 1.0 + coarse * 0.20 + med * 0.11 + fine * 0.07 - laneTrack * roadMask * 0.08 - gutterGrime - crack;
      `;
      roughInject = `
        vec2 rp = vEnvSurfWorld.xz;
        float oilSpot = smoothstep(0.62, 0.88, envNoise(rp * 0.42));
        float wheelSheen = (exp(-pow((rp.y - 10.0) * 1.2, 2.0)) + exp(-pow((rp.y - 13.5) * 1.2, 2.0))
                         + exp(-pow((rp.y - 19.0) * 1.2, 2.0)) + exp(-pow((rp.y - 23.0) * 1.2, 2.0)))
                         * smoothstep(5.5, 7.2, rp.y) * (1.0 - smoothstep(26.5, 28.5, rp.y));
        roughnessFactor = clamp(roughnessFactor - oilSpot * 0.24 - wheelSheen * 0.14, 0.36, 0.98);
      `;
    } else if (kind === 'concrete') {
      colorInject = `
        vec2 cp = vEnvSurfWorld.xz;
        vec2 slabId = floor(cp / vec2(1.5, 1.7));
        float slabTint = (envHash(slabId) - 0.5) * 0.09;
        float stain = (envNoise(cp * 0.32) - 0.5) * 0.11;
        float grain = (envNoise(cp * 11.5) - 0.5) * 0.055;
        vec2 seamUv = fract(cp / vec2(1.5, 1.7));
        float seam = max(step(seamUv.x, 0.018), step(seamUv.y, 0.018));
        diffuseColor.rgb *= 1.0 + slabTint + stain + grain;
        diffuseColor.rgb *= mix(1.0, 0.72, seam * 0.65);
      `;
    } else if (kind === 'curb') {
      colorInject = `
        vec2 kp = vEnvSurfWorld.xz;
        float blockTint = (envHash(vec2(floor(kp.x * 0.65), floor(kp.y * 0.5))) - 0.5) * 0.11;
        float joint = step(fract(kp.x * 0.65), 0.024);
        float grime = (1.0 - smoothstep(-0.20, 0.0, vEnvSurfWorld.y)) * 0.18;
        diffuseColor.rgb *= 1.0 + blockTint - grime;
        diffuseColor.rgb *= mix(1.0, 0.66, joint);
      `;
    } else if (kind === 'paint') {
      colorInject = `
        vec2 mp = vEnvSurfWorld.xz;
        float scuff = envNoise(mp * 2.3);
        float chip = envNoise(mp * 9.5);
        float wear = smoothstep(0.32, 0.78, scuff) * 0.24 + smoothstep(0.55, 0.85, chip) * 0.16;
        diffuseColor.rgb *= (1.0 - wear * 0.68);
      `;
    }

    if (colorInject) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${colorInject}`
      );
    }
    if (roughInject) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\n${roughInject}`
      );
    }
  };
  mat.needsUpdate = true;
  return true;
}

/**
 * Traverses one or more scene roots (e.g. nearStatic, park13.root) and applies
 * world-space surface weathering to road, lot, sidewalk, curb, and paint meshes.
 */
export function applyEnvironmentalSurfaceRealism(...roots) {
  const counts = { asphalt: 0, concrete: 0, curb: 0, paint: 0 };
  for (const root of roots) {
    if (!root) continue;
    root.traverse(obj => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        const kind = classifySurfaceMaterial(mat);
        if (!kind) continue;
        if (patchSurfaceRealismMaterial(mat, kind)) counts[kind]++;
      }
    });
  }
  return counts;
}
