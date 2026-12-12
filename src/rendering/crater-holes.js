import * as THREE from 'three';
import {stormSurfaceWetness} from './world-storm.js';

export const craterHolesUniform = {
  value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0))
};

export const craterAspectsUniform={value:new Float32Array(8).fill(1)};

export function patchCraterDiscardShader(mat, id = 'crater-discard', {wetRoad=false} = {}) {
  if (!mat) return mat;
  mat.customProgramCacheKey = () => wetRoad ? id+'-wet' : id;
  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader) => {
    if (prevCompile) prevCompile(shader);
    shader.uniforms.uCraterHoles = craterHolesUniform;
    shader.uniforms.uCraterAspects = craterAspectsUniform;
    shader.vertexShader = 'varying vec3 vCraterWorldPos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 craterLocal = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      craterLocal = instanceMatrix * craterLocal;
      #endif
      vCraterWorldPos = (modelMatrix * craterLocal).xyz;`
    );
    shader.fragmentShader = 'uniform vec4 uCraterHoles[8];\nuniform float uCraterAspects[8];\nvarying vec3 vCraterWorldPos;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      for (int i = 0; i < 8; i++) {
        if (uCraterHoles[i].z > 0.01) {
          float dx = vCraterWorldPos.x - uCraterHoles[i].x;
          float dz = (vCraterWorldPos.z - uCraterHoles[i].y) / max(0.1,uCraterAspects[i]);
          if (dx * dx + dz * dz < uCraterHoles[i].z) {
            discard;
          }
        }
      }`
    );
    if (wetRoad) {
      shader.uniforms.uStormWetness = stormSurfaceWetness;
      shader.fragmentShader = 'uniform float uStormWetness;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
        `#include <color_fragment>
        float puddle = 0.0;
        if (uStormWetness > .005) {
          vec2 cell = fract(vCraterWorldPos.xz * vec2(.31,.49)) - .5;
          float fleck = fract(dot(floor(vCraterWorldPos.xz * 7.), vec2(.131,.327))) - .5;
          puddle = (1. - smoothstep(.11,.28,length(cell*vec2(.79,1.28)+fleck*.07))) * uStormWetness;
          diffuseColor.rgb *= 1. - .19*uStormWetness - .24*puddle;
          diffuseColor.rgb += vec3(.025,.041,.057)*puddle;
        }`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor *= 1. - .22*uStormWetness - .42*puddle;');
    }
  };
  return mat;
}
