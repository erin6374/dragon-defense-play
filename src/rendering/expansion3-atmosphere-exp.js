/**
 * Expansion III Visual Realism & Isolated Atmospheric Depth System
 *
 * Self-contained procedural GLSL shader extensions applied ONLY to Expansion III
 * neighborhood materials (preserving C02 game shaders, visual-world.js (DD-11),
 * perf01/ (DD-13), meteor shaders, and T04.4 viewer-city-models.js untouched).
 *
 * Corrections (P13-D06-AG-VISUAL-CORRECTIONS / DD-11 #7385240467):
 *  1. Fixes reversed smoothstep(34, 18, z) -> 1.0 - smoothstep(18, 34, z).
 *  2. Composes prior customProgramCacheKey() and binds prevCompile.call(this, shader, renderer)
 *     with full material restoration via unpatchExpansion3Materials().
 *  3. Replaces fixed world-Z wedge with a true camera-quaternion, FOV, and aspect-aware
 *     frustum sightline aperture across continuous altitude, yaw, pitch, and aspect ratios.
 *  4. Strictly opt-in (`?exp3Atmos=1` or explicit enable) and avoids double atmospheric grading
 *     when T04 visualWorld lighting/fog grading is active.
 */

export function createExpansion3VisualUniforms(T) {
  return {
    uCamPos: { value: new T.Vector3(19, 34, 114) },
    uHazeColor: { value: new T.Color(0x9ab8cf) },
    uDarkness: { value: 0.0 },
    // Strictly opt-in by default (0.0 until enabled via ?exp3Atmos=1 / showcase / adapter option)
    uAtmosEnabled: { value: 0.0 },
    uT04Weight: { value: 0.0 },
    // xyzw = (camWorldX, camWorldY, camWorldZ, sightlineFadeActive)
    uCorridorEye: { value: new T.Vector4(19, 34, 114, 0.0) },
    uCorridorForward: { value: new T.Vector3(0, -0.09, -0.996) },
    uCorridorRight: { value: new T.Vector3(1, 0, 0) },
    uCorridorUp: { value: new T.Vector3(0, 0.996, -0.09) },
    // xyzw = (tanHalfH, tanHalfV, nearFadeStart, maxCutAlongRay)
    uCorridorProj: { value: new T.Vector4(0.86, 0.48, 2.0, 108.0) },
    // xy = projected Paulo position, z = depth, w = focus enabled
    uCorridorFocus: { value: new T.Vector4(0, 0, 0, 0) },
    uMinAlpha: { value: 0.15 },
    uApertureWeight: { value: 1.0 },
    uOutlineEnabled: { value: 1.0 },
    _patched: new Set()
  };
}

export function unpatchExpansion3Materials(uniforms) {
  if (!uniforms?._patched) return 0;
  let restored = 0;
  for (const mat of uniforms._patched) {
    const orig = mat?.userData?.exp3OriginalCompile;
    if (!orig) continue;
    mat.onBeforeCompile = orig.onBeforeCompile;
    if (orig.customProgramCacheKey) {
      mat.customProgramCacheKey = orig.customProgramCacheKey;
    } else {
      delete mat.customProgramCacheKey;
    }
    delete mat.userData.exp3OriginalCompile;
    delete mat.userData.exp3Patched;
    mat.needsUpdate = true;
    restored++;
  }
  uniforms._patched.clear();
  return restored;
}

export function patchExpansion3Material(mat, role, uniforms, { corridorFade = false } = {}) {
  if (!mat || !uniforms) return mat;
  if (mat.userData?.exp3Patched) return mat;

  mat.userData = mat.userData || {};
  const cacheTag = `exp3-${role}-${corridorFade ? 'corridor' : 'std'}-v3`;
  const prevCompile = mat.onBeforeCompile;
  const prevCacheKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey : null;
  mat.userData.exp3OriginalCompile = {
    onBeforeCompile: prevCompile,
    customProgramCacheKey: prevCacheKey
  };
  mat.userData.exp3Patched = true;
  uniforms._patched?.add(mat);

  mat.onBeforeCompile = function (shader, renderer) {
    if (typeof prevCompile === 'function') prevCompile.call(this, shader, renderer);
    shader.uniforms.uExp3CamPos = uniforms.uCamPos;
    shader.uniforms.uExp3HazeColor = uniforms.uHazeColor;
    shader.uniforms.uExp3Darkness = uniforms.uDarkness;
    shader.uniforms.uExp3AtmosEnabled = uniforms.uAtmosEnabled;
    shader.uniforms.uExp3T04Weight = uniforms.uT04Weight;
    shader.uniforms.uExp3CorridorEye = uniforms.uCorridorEye;
    shader.uniforms.uExp3CorridorForward = uniforms.uCorridorForward;
    shader.uniforms.uExp3CorridorRight = uniforms.uCorridorRight;
    shader.uniforms.uExp3CorridorUp = uniforms.uCorridorUp;
    shader.uniforms.uExp3CorridorProj = uniforms.uCorridorProj;
    shader.uniforms.uExp3CorridorFocus = uniforms.uCorridorFocus;
    shader.uniforms.uExp3MinAlpha = uniforms.uMinAlpha;
    shader.uniforms.uExp3ApertureWeight = uniforms.uApertureWeight;

    // 1. World position + normal varyings (safe with instancing & merged BufferGeometry)
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 vExp3WorldPos;
      varying vec3 vExp3WorldNormal;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 exp3Wp = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        exp3Wp = instanceMatrix * exp3Wp;
      #endif
      exp3Wp = modelMatrix * exp3Wp;
      vExp3WorldPos = exp3Wp.xyz;
      vec3 exp3Wn = objectNormal;
      #ifdef USE_INSTANCING
        exp3Wn = mat3( instanceMatrix ) * exp3Wn;
      #endif
      vExp3WorldNormal = normalize( mat3( modelMatrix ) * exp3Wn );`
    );

    // 2. Fragment surface realism + camera-frustum-aware corridor aperture + distance contrast soften
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 vExp3WorldPos;
      varying vec3 vExp3WorldNormal;
      uniform vec3 uExp3CamPos;
      uniform vec3 uExp3HazeColor;
      uniform float uExp3Darkness;
      uniform float uExp3AtmosEnabled;
      uniform float uExp3T04Weight;
      uniform vec4 uExp3CorridorEye;
      uniform vec3 uExp3CorridorForward;
      uniform vec3 uExp3CorridorRight;
      uniform vec3 uExp3CorridorUp;
      uniform vec4 uExp3CorridorProj;
      uniform vec4 uExp3CorridorFocus;
      uniform float uExp3MinAlpha;
      uniform float uExp3ApertureWeight;

      float exp3Hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float apertureNoise(vec2 pixel) {
        return fract(52.9829189 * fract(dot(floor(pixel), vec2(0.06711056, 0.00583715))));
      }`
    );

    let roleLogic = '';
    if (role === 'masonry') {
      roleLogic = `
        // Multi-scale Philadelphia brick/stone weathering + base damp + cornice crease
        float blockMacro = sin(vExp3WorldPos.x * 0.42 + vExp3WorldPos.z * 0.37) * 0.035;
        float courseFine = sin(vExp3WorldPos.y * 14.0 + vExp3WorldPos.x * 2.2) * 0.022;
        float groundDamp = mix(0.84, 1.0, smoothstep(-0.3, 1.6, vExp3WorldPos.y));
        float upSlope = clamp(vExp3WorldNormal.y, 0.0, 1.0);
        float roofWeather = mix(1.0 + blockMacro + courseFine, 0.92 + blockMacro * 1.4, smoothstep(0.6, 0.9, upSlope));
        diffuseColor.rgb *= clamp(groundDamp * roofWeather, 0.72, 1.12);
      `;
    } else if (role === 'ground') {
      roleLogic = `
        // Organic urban turf/soil variation breaking flat green lawn rectangles
        float patchA = sin(vExp3WorldPos.x * 0.14) * cos(vExp3WorldPos.z * 0.16);
        float patchB = sin((vExp3WorldPos.x + vExp3WorldPos.z) * 0.55) * 0.06;
        float blade = (exp3Hash2(floor(vExp3WorldPos.xz * 2.0)) - 0.5) * 0.07;
        diffuseColor.rgb *= clamp(0.95 + patchA * 0.09 + patchB + blade, 0.74, 1.16);
      `;
    } else if (role === 'asphalt') {
      roleLogic = `
        float gran = (exp3Hash2(floor(vExp3WorldPos.xz * 3.5)) - 0.5) * 0.06;
        float wear = sin(vExp3WorldPos.x * 0.25) * 0.035;
        diffuseColor.rgb *= clamp(0.96 + gran + wear, 0.80, 1.10);
      `;
    } else if (role === 'concrete') {
      roleLogic = `
        float gridX = smoothstep(0.03, 0.09, abs(fract(vExp3WorldPos.x * 0.55) - 0.5));
        float gridZ = smoothstep(0.03, 0.09, abs(fract(vExp3WorldPos.z * 0.55) - 0.5));
        float slabTint = 0.91 + 0.09 * min(gridX, gridZ);
        float grit = (exp3Hash2(floor(vExp3WorldPos.xz * 2.5)) - 0.5) * 0.04;
        diffuseColor.rgb *= clamp(slabTint + grit, 0.80, 1.08);
      `;
    } else if (role === 'glass') {
      roleLogic = `
        vec3 exp3V = normalize(uExp3CamPos - vExp3WorldPos);
        float fresnel = pow(1.0 - max(dot(normalize(vExp3WorldNormal), exp3V), 0.0), 2.6);
        vec3 skyGlint = mix(vec3(0.48, 0.63, 0.76), vec3(0.11, 0.16, 0.26), uExp3Darkness);
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.82, skyGlint, clamp(0.18 + fresnel * 0.55, 0.0, 0.72));
      `;
    } else if (role === 'foliage') {
      roleLogic = `
        float leafSh = (exp3Hash2(floor(vExp3WorldPos.xz * 1.4)) - 0.5) * 0.10;
        float crownTop = smoothstep(1.8, 5.2, vExp3WorldPos.y);
        diffuseColor.rgb *= clamp(0.84 + crownTop * 0.22 + leafSh, 0.72, 1.15);
      `;
    }

    const corridorDitherBlock = corridorFade
      ? `
      if (uExp3CorridorEye.w > 0.5 && uExp3ApertureWeight > 0.005 && uExp3MinAlpha < 0.995) {
        // Quaternion-, FOV-, and aspect-aware sightline aperture in camera view space
        vec3 rel = vExp3WorldPos - uExp3CamPos;
        float along = dot(rel, uExp3CorridorForward);
        float maxCut = max(uExp3CorridorProj.z + 6.0, uExp3CorridorProj.w);
        float inFront = smoothstep(uExp3CorridorProj.z, uExp3CorridorProj.z + 10.0, along)
                      * (1.0 - smoothstep(maxCut - 10.0, maxCut + 2.0, along));
        float safeAlong = max(2.0, along);
        float halfSpanH = max(4.0, safeAlong * max(0.32, uExp3CorridorProj.x));
        float halfSpanV = max(3.5, safeAlong * max(0.28, uExp3CorridorProj.y));
        float horizNorm = abs(dot(rel, uExp3CorridorRight)) / halfSpanH;
        float vertNorm = abs(dot(rel, uExp3CorridorUp)) / halfSpanV;
        float radialNorm = length(vec2(horizNorm * 0.92, vertNorm * 1.08));
        float eyeWedge = (1.0 - smoothstep(0.60, 0.98, radialNorm)) * inFront;
        // Union the broad central aperture with a bounded local sightline.
        // Never fade parcels behind the player.
        if (uExp3CorridorFocus.w > 0.5 && along < uExp3CorridorFocus.z) {
          vec2 ndc = vec2(dot(rel, uExp3CorridorRight) / halfSpanH, dot(rel, uExp3CorridorUp) / halfSpanV);
          float localNorm = length((ndc - uExp3CorridorFocus.xy) * vec2(1.6, 1.2));
          float localWedge = (1.0 - smoothstep(0.18, 0.52, localNorm)) * inFront;
          eyeWedge = max(eyeWedge, localWedge);
        }

        // Valid monotonic smoothstep intervals across continuous altitude & Z sweeps
        float climbReveal = smoothstep(54.0, 92.0, uExp3CorridorEye.y);
        float eastReveal = 1.0 - smoothstep(18.0, 34.0, uExp3CorridorEye.z);
        // Yaw reveal: fade aperture out smoothly when camera turns along-Broad (+/-X) instead of facing across (-Z)
        float crossAxis = smoothstep(0.22, 0.72, -uExp3CorridorForward.z);
        float reveal = clamp(max(max(climbReveal, eastReveal), 1.0 - crossAxis), 0.0, 1.0);
        float revealClamped = max(reveal, clamp(uExp3MinAlpha, 0.0, 1.0));
        float alphaKeep = mix(1.0, mix(1.0, revealClamped, eyeWedge), clamp(uExp3ApertureWeight, 0.0, 1.0));
        float dither = apertureNoise(gl_FragCoord.xy);
        if (alphaKeep < 0.992 && alphaKeep <= clamp(dither, 0.02, 0.98)) {
          discard;
        }
      }
    `
      : '';

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      ${corridorDitherBlock}
      ${roleLogic}`
    );

    // 3. Opt-in Horizon Atmospheric Perspective (reduces strength when T04 visualWorld is active,
    //    and applies gentle long-range falloff to litGlass so far towers don't sparkle ungraded)
    const isLitGlass = role === 'litGlass';
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <fog_fragment>',
      `#include <fog_fragment>
      if (uExp3AtmosEnabled > 0.5) {
        float exp3Dist = length(vExp3WorldPos.xz - uExp3CamPos.xz);
        float t04Reduce = 1.0 - 0.55 * clamp(uExp3T04Weight, 0.0, 1.0);
        ${isLitGlass
          ? `float farSoft = smoothstep(560.0, 1380.0, exp3Dist) * 0.36 * t04Reduce;
             gl_FragColor.rgb = mix(gl_FragColor.rgb, uExp3HazeColor, farSoft);`
          : `float midBand = smoothstep(170.0, 520.0, exp3Dist);
             float farBand = smoothstep(520.0, 1280.0, exp3Dist);
             float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
             vec3 desaturated = mix(gl_FragColor.rgb, vec3(luma), (midBand * 0.28 + farBand * 0.26) * t04Reduce);
             vec3 compressed = mix(desaturated, uExp3HazeColor, (midBand * 0.14 + farBand * 0.34) * t04Reduce);
             gl_FragColor.rgb = compressed;`
        }
      }`
    );
  };

  mat.customProgramCacheKey = () => {
    const prevKey = prevCacheKey ? prevCacheKey.call(mat) : '';
    return prevKey ? `${prevKey}|${cacheTag}` : cacheTag;
  };
  mat.needsUpdate = true;
  return mat;
}

/**
 * Render-only bounded silhouette outline material for aperture-faded west foreground parcels.
 * Reuses the exact camera aperture uniforms and existing depth buffer (no full-screen pass, no X-ray).
 */
export function createCorridorOutlineMaterial(T, uniforms) {
  const mat = new T.LineBasicMaterial({
    color: 0x6f8499,
    transparent: true,
    opacity: 0.28,
    depthTest: true,
    depthWrite: false
  });
  mat.customProgramCacheKey = () => 'exp3-corridor-outline-v2';
  mat.onBeforeCompile = function (shader) {
    shader.uniforms.uExp3CamPos = uniforms.uCamPos;
    shader.uniforms.uExp3Darkness = uniforms.uDarkness;
    shader.uniforms.uExp3CorridorEye = uniforms.uCorridorEye;
    shader.uniforms.uExp3CorridorForward = uniforms.uCorridorForward;
    shader.uniforms.uExp3CorridorRight = uniforms.uCorridorRight;
    shader.uniforms.uExp3CorridorUp = uniforms.uCorridorUp;
    shader.uniforms.uExp3CorridorProj = uniforms.uCorridorProj;
    shader.uniforms.uExp3CorridorFocus = uniforms.uCorridorFocus;
    shader.uniforms.uExp3MinAlpha = uniforms.uMinAlpha;
    shader.uniforms.uExp3ApertureWeight = uniforms.uApertureWeight;
    shader.uniforms.uExp3OutlineEnabled = uniforms.uOutlineEnabled;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 vExp3WorldPos;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 exp3LineWp = modelMatrix * vec4( transformed, 1.0 );
      vExp3WorldPos = exp3LineWp.xyz;
      #include <project_vertex>`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 vExp3WorldPos;
      uniform vec3 uExp3CamPos;
      uniform float uExp3Darkness;
      uniform vec4 uExp3CorridorEye;
      uniform vec3 uExp3CorridorForward;
      uniform vec3 uExp3CorridorRight;
      uniform vec3 uExp3CorridorUp;
      uniform vec4 uExp3CorridorProj;
      uniform vec4 uExp3CorridorFocus;
      uniform float uExp3MinAlpha;
      uniform float uExp3ApertureWeight;
      uniform float uExp3OutlineEnabled;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
      `if (uExp3CorridorEye.w <= 0.5 || uExp3OutlineEnabled < 0.5 || uExp3ApertureWeight <= 0.005 || uExp3MinAlpha >= 0.98) {
        discard;
      }
      vec3 rel = vExp3WorldPos - uExp3CamPos;
      float along = dot(rel, uExp3CorridorForward);
      float maxCut = max(uExp3CorridorProj.z + 6.0, uExp3CorridorProj.w);
      float inFront = smoothstep(uExp3CorridorProj.z, uExp3CorridorProj.z + 10.0, along)
                    * (1.0 - smoothstep(maxCut - 10.0, maxCut + 2.0, along));
      float safeAlong = max(2.0, along);
      float halfSpanH = max(4.0, safeAlong * max(0.32, uExp3CorridorProj.x));
      float halfSpanV = max(3.5, safeAlong * max(0.28, uExp3CorridorProj.y));
      float horizNorm = abs(dot(rel, uExp3CorridorRight)) / halfSpanH;
      float vertNorm = abs(dot(rel, uExp3CorridorUp)) / halfSpanV;
      float radialNorm = length(vec2(horizNorm * 0.92, vertNorm * 1.08));
      float eyeWedge = (1.0 - smoothstep(0.60, 0.98, radialNorm)) * inFront;
        // Union the broad central aperture with a bounded local sightline.
        // Never fade parcels behind the player.
        if (uExp3CorridorFocus.w > 0.5 && along < uExp3CorridorFocus.z) {
          vec2 ndc = vec2(dot(rel, uExp3CorridorRight) / halfSpanH, dot(rel, uExp3CorridorUp) / halfSpanV);
          float localNorm = length((ndc - uExp3CorridorFocus.xy) * vec2(1.6, 1.2));
          float localWedge = (1.0 - smoothstep(0.18, 0.52, localNorm)) * inFront;
          eyeWedge = max(eyeWedge, localWedge);
        }
      float climbReveal = smoothstep(54.0, 92.0, uExp3CorridorEye.y);
      float eastReveal = 1.0 - smoothstep(18.0, 34.0, uExp3CorridorEye.z);
      float crossAxis = smoothstep(0.22, 0.72, -uExp3CorridorForward.z);
      float reveal = clamp(max(max(climbReveal, eastReveal), 1.0 - crossAxis), 0.0, 1.0);
      float fadeAmount = eyeWedge * (1.0 - reveal) * (1.0 - clamp(uExp3MinAlpha, 0.0, 1.0)) * clamp(uExp3ApertureWeight, 0.0, 1.0);
      if (fadeAmount < 0.04) discard;
      vec3 edgeCol = mix(vec3(0.30, 0.39, 0.48), vec3(0.42, 0.68, 0.96), uExp3Darkness);
      gl_FragColor = vec4(edgeCol, clamp(fadeAmount * 0.32, 0.0, 0.28));`
    );
  };
  return mat;
}
