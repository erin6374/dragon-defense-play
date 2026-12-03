/**
 * Expansion III Visual Realism & Isolated Atmospheric Depth System
 *
 * Self-contained procedural GLSL shader extensions applied ONLY to Expansion III
 * neighborhood materials (preserving C02 game shaders, visual-world.js (DD-11),
 * perf01/ (DD-13), meteor shaders, and T04.4 viewer-city-models.js untouched).
 *
 * Provides:
 *  1. World-space masonry/roof weathering, sidewalk joints, asphalt grain, organic turf
 *     mottling, and Fresnel architectural sky glazing (zero texture upload bloat).
 *  2. Smooth 4x4 Bayer screen-door sightline aperture for the West Broad camera corridor
 *     (eliminates hard 85m visibility pops AND keeps North/South flanking West blocks solid).
 *  3. Distance-banded horizon atmospheric perspective & selective background contrast softening
 *     gated behind opt-in `?exp3Atmos=1` (coordinated with DD-11 depth specification #7356007865).
 */

export function createExpansion3VisualUniforms(T) {
  return {
    uCamPos: { value: new T.Vector3(19, 34, 114) },
    uHazeColor: { value: new T.Color(0x9ab8cf) },
    uDarkness: { value: 0.0 },
    uAtmosEnabled: { value: 1.0 },
    // xyzw = (camWorldX, camWorldY, camWorldZ, sightlineFadeActive)
    uCorridorEye: { value: new T.Vector4(19, 34, 114, 1.0) }
  };
}

export function patchExpansion3Material(mat, role, uniforms, { corridorFade = false } = {}) {
  if (!mat || !uniforms) return mat;
  const cacheTag = `exp3-${role}-${corridorFade ? 'corridor' : 'std'}`;
  const prevCompile = mat.onBeforeCompile;

  mat.onBeforeCompile = (shader, renderer) => {
    if (typeof prevCompile === 'function') prevCompile(shader, renderer);
    shader.uniforms.uExp3CamPos = uniforms.uCamPos;
    shader.uniforms.uExp3HazeColor = uniforms.uHazeColor;
    shader.uniforms.uExp3Darkness = uniforms.uDarkness;
    shader.uniforms.uExp3AtmosEnabled = uniforms.uAtmosEnabled;
    shader.uniforms.uExp3CorridorEye = uniforms.uCorridorEye;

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

    // 2. Fragment surface realism + smooth corridor Bayer aperture + distance contrast soften
    const isCorridorShader = corridorFade ? '1' : '0';
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 vExp3WorldPos;
      varying vec3 vExp3WorldNormal;
      uniform vec3 uExp3CamPos;
      uniform vec3 uExp3HazeColor;
      uniform float uExp3Darkness;
      uniform float uExp3AtmosEnabled;
      uniform vec4 uExp3CorridorEye;

      float exp3Hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float exp3Bayer4(vec2 fragCoord) {
        int x = int(mod(fragCoord.x, 4.0));
        int y = int(mod(fragCoord.y, 4.0));
        int idx = y * 4 + x;
        if (idx == 0) return 0.0 / 16.0;  if (idx == 1) return 8.0 / 16.0;
        if (idx == 2) return 2.0 / 16.0;  if (idx == 3) return 10.0 / 16.0;
        if (idx == 4) return 12.0 / 16.0; if (idx == 5) return 4.0 / 16.0;
        if (idx == 6) return 14.0 / 16.0; if (idx == 7) return 6.0 / 16.0;
        if (idx == 8) return 3.0 / 16.0;  if (idx == 9) return 11.0 / 16.0;
        if (idx == 10) return 1.0 / 16.0; if (idx == 11) return 9.0 / 16.0;
        if (idx == 12) return 15.0 / 16.0;if (idx == 13) return 7.0 / 16.0;
        if (idx == 14) return 13.0 / 16.0;
        return 5.0 / 16.0;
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

    const corridorDitherBlock =
      isCorridorShader === '1'
        ? `
      if (uExp3CorridorEye.w > 0.5) {
        // Perspective-matched camera sightline wedge: expands outside camera frustum edges when
        // camera pulls back in Z (street play Z=114), while staying narrow along Broad St (Z=46).
        float dzToCam = max(0.0, uExp3CorridorEye.z - vExp3WorldPos.z);
        float backPull = smoothstep(52.0, 78.0, uExp3CorridorEye.z);
        float wedgeHalf = mix(20.0, clamp(dzToCam * 1.72 + 34.0, 40.0, 185.0), backPull);
        float latDx = abs(vExp3WorldPos.x - uExp3CorridorEye.x);
        float eyeWedge = 1.0 - smoothstep(wedgeHalf * 0.80, wedgeHalf * 1.04, latDx);
        float climbReveal = smoothstep(56.0, 92.0, uExp3CorridorEye.y);
        float eastReveal = smoothstep(34.0, 18.0, uExp3CorridorEye.z);
        float reveal = max(climbReveal, eastReveal);
        float alphaKeep = mix(1.0, reveal, eyeWedge);
        if (alphaKeep < 0.995 && alphaKeep <= exp3Bayer4(gl_FragCoord.xy)) {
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

    // 3. Isolated Horizon Atmospheric Perspective & Selective Background Softness
    if (role !== 'litGlass') {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
        if (uExp3AtmosEnabled > 0.5) {
          float exp3Dist = length(vExp3WorldPos.xz - uExp3CamPos.xz);
          float midBand = smoothstep(170.0, 520.0, exp3Dist);
          float farBand = smoothstep(520.0, 1280.0, exp3Dist);
          float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 desaturated = mix(gl_FragColor.rgb, vec3(luma), midBand * 0.28 + farBand * 0.26);
          vec3 compressed = mix(desaturated, uExp3HazeColor, midBand * 0.14 + farBand * 0.34);
          gl_FragColor.rgb = compressed;
        }`
      );
    }
  };

  mat.customProgramCacheKey = () => cacheTag;
  mat.needsUpdate = true;
  return mat;
}
