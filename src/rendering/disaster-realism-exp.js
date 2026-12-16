import * as THREE from 'three';

const QUALITY_PROFILES = Object.freeze({
  mobile: Object.freeze({
    tier: 'mobile',
    detail: 0,
    maxWakes: 24,
    maxRings: 8,
    maxStreaks: 48,
    maxPlumes: 84,
    maxAsh: 64,
    maxCraterGlows: 10,
    plumeSpawnRate: 0.48,
    fogScale: 0.55
  }),
  balanced: Object.freeze({
    tier: 'balanced',
    detail: 1,
    maxWakes: 40,
    maxRings: 14,
    maxStreaks: 96,
    maxPlumes: 150,
    maxAsh: 128,
    maxCraterGlows: 12,
    plumeSpawnRate: 0.78,
    fogScale: 0.82
  }),
  cinematic: Object.freeze({
    tier: 'cinematic',
    detail: 2,
    maxWakes: 56,
    maxRings: 20,
    maxStreaks: 144,
    maxPlumes: 220,
    maxAsh: 200,
    maxCraterGlows: 16,
    plumeSpawnRate: 1.0,
    fogScale: 1.0
  })
});

// Zero-GC frozen lookup palettes for airborne threat wakes & impact classes
const PALETTE_MEGA = Object.freeze([1.0, 0.92, 0.58, 1.0]);
const PALETTE_BLUE = Object.freeze([0.22, 0.74, 1.0, 0.92]);
const PALETTE_GREEN = Object.freeze([0.22, 0.96, 0.52, 0.92]);
const PALETTE_PURPLE = Object.freeze([0.78, 0.36, 1.0, 0.92]);
const PALETTE_STREAM = Object.freeze([1.0, 0.58, 0.18, 0.95]);
const PALETTE_MOLTEN = Object.freeze([1.0, 0.44, 0.08, 0.88]);
const PALETTE_FLAMING = Object.freeze([1.0, 0.52, 0.14, 0.78]);
const PALETTE_IRON = Object.freeze([0.95, 0.56, 0.28, 0.48]);
const PALETTE_STONE = Object.freeze([0.92, 0.54, 0.30, 0.36]);

const IMPACT_SPECS = Object.freeze({
  blue_plasma: Object.freeze({ colorHex: 0x55ccff, smokeRgb: [0.18, 0.24, 0.30], soot: 0.38, glow: 0.88 }),
  blue_fireball: Object.freeze({ colorHex: 0x55ccff, smokeRgb: [0.18, 0.24, 0.30], soot: 0.38, glow: 0.88 }),
  green_plasma: Object.freeze({ colorHex: 0x44ff88, smokeRgb: [0.16, 0.24, 0.20], soot: 0.42, glow: 0.85 }),
  green_breath: Object.freeze({ colorHex: 0x44ff88, smokeRgb: [0.16, 0.24, 0.20], soot: 0.42, glow: 0.85 }),
  purple_crystal: Object.freeze({ colorHex: 0xc070ff, smokeRgb: [0.24, 0.18, 0.28], soot: 0.48, glow: 0.82 }),
  purple_ram: Object.freeze({ colorHex: 0xc070ff, smokeRgb: [0.24, 0.18, 0.28], soot: 0.48, glow: 0.82 }),
  iron: Object.freeze({ colorHex: 0xffd28a, smokeRgb: [0.20, 0.20, 0.22], soot: 0.68, glow: 0.58 }),
  stone: Object.freeze({ colorHex: 0xd98a4a, smokeRgb: [0.30, 0.27, 0.24], soot: 0.55, glow: 0.36 }),
  flaming: Object.freeze({ colorHex: 0xff9438, smokeRgb: [0.18, 0.16, 0.16], soot: 0.84, glow: 0.72 }),
  molten: Object.freeze({ colorHex: 0xff9d48, smokeRgb: [0.20, 0.18, 0.17], soot: 0.82, glow: 0.78 })
});

function resolveProfile(preset) {
  return QUALITY_PROFILES[preset] || QUALITY_PROFILES.balanced;
}

export function fireEmissionPower(suppression) {
  const rawSup = Number.isFinite(suppression) ? suppression : 0;
  const clampedSup = Math.min(1, Math.max(0, rawSup));
  const power = 1 - clampedSup;
  return power <= 0.15 + 1e-9 ? 0 : power;
}

function uploadPrefix(attribute, instances, stride) {
  if (!attribute || instances <= 0) return;
  if (typeof attribute.addUpdateRange === 'function' && typeof attribute.clearUpdateRanges === 'function') {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, instances * stride);
  }
  attribute.needsUpdate = true;
}

function syncBatchSphere(mesh, minX, maxX, minY, maxY, minZ, maxZ, pad = 20) {
  if (!mesh.boundingSphere) mesh.boundingSphere = new THREE.Sphere();
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const r = Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + pad;
  mesh.boundingSphere.center.set(cx, cy, cz);
  mesh.boundingSphere.radius = Math.max(pad, r);
}

// Fast deterministic PRNG for zero-GC visual placement/shimmer
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Shared atmospheric entry wake geometry:
 * Local Y=0 sits at meteor center. Leading bow-shock wraps cleanly around +Y nose (+0.075 * len max)
 * while trailing ionized plasma/smoke wake streams along -Y [0 .. -1.0].
 */
function createWakeConeGeometry() {
  const radSegs = 16;
  const heightSegs = 10;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    let r, y;
    if (v <= 0.14) {
      const k = v / 0.14;
      r = Math.sin(k * Math.PI * 0.5) * 1.08;
      y = 0.25 * Math.cos(k * Math.PI * 0.5);
    } else {
      const k = (v - 0.14) / 0.86;
      r = 1.08 - 0.22 * Math.sin(k * Math.PI * 0.65) + 0.50 * k * k;
      y = -k;
    }
    for (let ix = 0; ix <= radSegs; ix++) {
      const u = ix / radSegs;
      const th = u * Math.PI * 2;
      positions.push(Math.cos(th) * r, y, Math.sin(th) * r);
      uvs.push(u, v);
    }
  }
  const row = radSegs + 1;
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radSegs; ix++) {
      const a = iy * row + ix;
      const b = a + row;
      indices.push(a, b, a + 1);
      indices.push(a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

const NOISE_GLSL = `
float drHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float drNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(drHash(i),drHash(i+vec2(1.0,0.0)),u.x),mix(drHash(i+vec2(0.0,1.0)),drHash(i+vec2(1.0,1.0)),u.x),u.y);
}
float drFbm(vec2 p,float detail){
  float n=0.58*drNoise(p)+0.28*drNoise(p*2.13+vec2(1.7,3.1));
  if(detail>0.5) n+=0.14*drNoise(p*4.41-vec2(2.3,0.9));
  return n;
}
`;

export function createDisasterRealism(scene, { enabled = false, quality = 'balanced' } = {}) {
  let isEnabled = Boolean(enabled);
  let isDisposed = false;
  let profile = resolveProfile(quality);
  let clock = 0;
  let darkness = 0;
  let disasterLevel = 0;
  let plumeSpawnAccumulator = 0;
  let cityScarScore = 0;
  let dedupedEvents = 0;
  let lastSurfaceType = 'none';
  let lastCraterHaloCount = 0;
  const spawnCounts = {
    fire: 0,
    crater: 0,
    impact: 0,
    damageDust: 0,
    heatedDamage: 0
  };

  const group = new THREE.Group();
  group.name = 'disaster-realism-exp';
  group.visible = isEnabled;
  scene.add(group);

  const sharedUniforms = {
    uTime: { value: 0 },
    uDarkness: { value: 0 },
    uDisaster: { value: 0 },
    uDetail: { value: profile.detail }
  };

  // Scratch objects (zero runtime GC)
  const _dummy = new THREE.Object3D();
  const _upY = new THREE.Vector3(0, 1, 0);
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _col = new THREE.Color();
  const _q = new THREE.Quaternion();
  const _damagedCache = [];
  const _seenDamageOwners = new Set();
  const _viewerGeoById = new Map();
  const _lastOwnerDamage = new Map();
  const _pendingOwnerDust = new Map();
  let _rng = mulberry(0xD15A57E);

  // Sliding event deduplication buffer against double/triple impact & blast calls
  const seenEventIds = new Map();
  const recentSpatialEvents = [];

  function isDuplicateEvent(channel, x, y, z, eventId = null) {
    if (eventId !== null && eventId !== undefined) {
      const k = `${channel}:${eventId}`;
      const tPrev = seenEventIds.get(k);
      if (tPrev !== undefined && clock - tPrev < 0.25) {
        dedupedEvents++;
        return true;
      }
      if (seenEventIds.size > 48) {
        const firstKey = seenEventIds.keys().next().value;
        seenEventIds.delete(firstKey);
      }
      seenEventIds.set(k, clock);
      return false; // Distinct explicit contacts never use anonymous spatial dedup.
    }
    for (let i = recentSpatialEvents.length - 1; i >= 0; i--) {
      const ev = recentSpatialEvents[i];
      if (clock - ev.t > 0.065) {
        recentSpatialEvents.splice(0, i + 1);
        break;
      }
      if (ev.channel === channel && Math.hypot(ev.x - x, ev.y - y, ev.z - z) < 0.95) {
        dedupedEvents++;
        return true;
      }
    }
    recentSpatialEvents.push({ channel, x, y, z, t: clock });
    if (recentSpatialEvents.length > 24) recentSpatialEvents.shift();
    return false;
  }

  // -------------------------------------------------------------------------
  // 1. VOLUMETRIC METEOR BOW-SHOCK & ATMOSPHERIC ENTRY PLASMA WAKE POOL
  // -------------------------------------------------------------------------
  const MAX_WAKES = QUALITY_PROFILES.cinematic.maxWakes;
  const wakeGeo = createWakeConeGeometry();
  const wakeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uDarkness: sharedUniforms.uDarkness,
      uDetail: sharedUniforms.uDetail
    },
    vertexShader: `
      attribute vec3 instColor;
      attribute vec4 instParams; // x=alphaScale, y=hotCore, z=seed, w=stretch
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec4 vParams;
      varying float vViewRim;
      void main(){
        vUv=uv;
        vColor=instColor;
        vParams=instParams;
        vec4 mvPos=modelViewMatrix*instanceMatrix*vec4(position,1.0);
        vec3 nrm=normalize(normalMatrix*mat3(instanceMatrix)*normalize(vec3(position.x,0.35,position.z)));
        vViewRim=clamp(1.0-abs(dot(nrm,normalize(-mvPos.xyz))),0.0,1.0);
        gl_Position=projectionMatrix*mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDarkness;
      uniform float uDetail;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec4 vParams;
      varying float vViewRim;
      ${NOISE_GLSL}
      void main(){
        float t=uTime*(4.6+vParams.w*1.8)+vParams.z;
        float v=clamp(vUv.y,0.0,1.0);
        float n=drFbm(vec2(vUv.x*9.0+sin(v*7.0+t)*0.32, v*4.8-t*2.1),uDetail);
        float fine=drFbm(vec2(vUv.x*18.0-t*0.6, v*11.0-t*3.3),uDetail);
        float bow=exp(-pow((v-0.11)/0.075,2.0))*smoothstep(0.0,0.06,v);
        float tailMask=smoothstep(0.08,0.22,v)*pow(max(0.0,1.0-v),1.15);
        float filaments=smoothstep(0.20,0.78,n*0.68+fine*0.44);
        float edgeGlow=mix(0.32,0.92,pow(vViewRim,0.75));
        float alpha=(bow*0.44+tailMask*(0.22+filaments*0.62))*edgeGlow*vParams.x;
        alpha*=mix(0.95,0.78,uDarkness);
        if(alpha<0.008)discard;
        vec3 hotCore=mix(vColor,vec3(1.0,0.94,0.78),clamp(bow*0.62+vParams.y*0.32,0.0,0.85));
        vec3 tailColor=vColor*vec3(0.95,0.48,0.22);
        vec3 wakeTone=mix(tailColor,hotCore,clamp(bow*0.85+fine*0.45*(1.0-v),0.0,1.0));
        gl_FragColor=vec4(wakeTone,clamp(alpha,0.0,0.68));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const wakeMesh = new THREE.InstancedMesh(wakeGeo, wakeMat, MAX_WAKES);
  wakeMesh.name = 'disaster-meteor-wakes';
  wakeMesh.frustumCulled = true;
  wakeMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 60, 0), 400);
  wakeMesh.count = 0;
  wakeMesh.renderOrder = 3;
  wakeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const wakeColors = new THREE.InstancedBufferAttribute(new Float32Array(MAX_WAKES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const wakeParams = new THREE.InstancedBufferAttribute(new Float32Array(MAX_WAKES * 4), 4).setUsage(THREE.DynamicDrawUsage);
  wakeGeo.setAttribute('instColor', wakeColors);
  wakeGeo.setAttribute('instParams', wakeParams);
  group.add(wakeMesh);

  // -------------------------------------------------------------------------
  // 2. GROUND & AERIAL MACH SHOCKWAVE + THERMAL RIM RING POOL
  // -------------------------------------------------------------------------
  const MAX_RINGS = QUALITY_PROFILES.cinematic.maxRings + QUALITY_PROFILES.cinematic.maxCraterGlows;
  const ringPlaneGeo = new THREE.PlaneGeometry(1, 1);
  ringPlaneGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uDarkness: sharedUniforms.uDarkness
    },
    vertexShader: `
      attribute vec3 instColor;
      attribute vec4 instParams; // x=progress, y=alpha, z=mode(0=shock,1=craterGlow), w=thickness
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec4 vParams;
      void main(){
        vUv=uv;
        vColor=instColor;
        vParams=instParams;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDarkness;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec4 vParams;
      void main(){
        vec2 c=(vUv-0.5)*2.0;
        float r=length(c);
        if(r>1.0)discard;
        float prog=vParams.x;
        float mode=vParams.z;
        float alpha=0.0;
        vec3 col=vColor;
        if(mode<0.5){
          float ringPos=mix(0.28,0.92,prog);
          float th=max(0.04,vParams.w*(1.0-prog*0.4));
          float wave=exp(-pow((r-ringPos)/th,2.0));
          float innerGlow=exp(-r*r*5.5)*(1.0-prog)*(1.0-prog);
          alpha=(wave*0.85+innerGlow*0.62)*vParams.y*(1.0-prog);
          col=mix(vColor,vec3(1.0,0.95,0.82),clamp(wave*0.6+innerGlow*0.7,0.0,1.0));
        }else{
          float ang=atan(c.y,c.x);
          float pulse=0.78+0.22*sin(uTime*3.6+vParams.w+sin(ang*5.0));
          float rim=exp(-pow((r-0.36)/0.22,2.0));
          float core=exp(-r*r*7.0);
          alpha=(rim*0.42+core*0.48)*vParams.y*pulse*mix(0.68,1.25,uDarkness);
          col=mix(vec3(0.95,0.22,0.02),vec3(1.0,0.68,0.24),core);
        }
        if(alpha<0.008)discard;
        gl_FragColor=vec4(col,clamp(alpha,0.0,0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const ringMesh = new THREE.InstancedMesh(ringPlaneGeo, ringMat, MAX_RINGS);
  ringMesh.name = 'disaster-shock-and-rim-rings';
  ringMesh.frustumCulled = true;
  ringMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 8, 0), 320);
  ringMesh.count = 0;
  ringMesh.renderOrder = 2;
  ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const ringColors = new THREE.InstancedBufferAttribute(new Float32Array(MAX_RINGS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const ringParams = new THREE.InstancedBufferAttribute(new Float32Array(MAX_RINGS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  ringPlaneGeo.setAttribute('instColor', ringColors);
  ringPlaneGeo.setAttribute('instParams', ringParams);
  group.add(ringMesh);

  const ringsPool = Array.from({ length: QUALITY_PROFILES.cinematic.maxRings }, () => ({
    active: false, x: 0, y: 0, z: 0, maxR: 12, age: 0, life: 0.65, r: 1, g: 0.65, b: 0.3, alpha: 0.85, thickness: 0.14
  }));
  let ringHead = 0;

  // -------------------------------------------------------------------------
  // 3. BALLISTIC EJECTA & HOT SLAG STREAKS (VELOCITY-ALIGNED)
  // -------------------------------------------------------------------------
  const MAX_STREAKS = QUALITY_PROFILES.cinematic.maxStreaks;
  const streakGeo = new THREE.PlaneGeometry(1, 1);
  const streakMat = new THREE.ShaderMaterial({
    vertexShader: `
      attribute vec3 instColor;
      attribute float instAlpha;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main(){
        vUv=uv;
        vColor=instColor;
        vAlpha=instAlpha;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main(){
        float dx=abs(vUv.x-0.5)*2.0;
        float dy=abs(vUv.y-0.5)*2.0;
        float shape=smoothstep(1.0,0.0,dx)*smoothstep(1.0,0.08,dy);
        float a=shape*shape*vAlpha;
        if(a<0.01)discard;
        vec3 c=mix(vColor,vec3(1.0,0.97,0.88),smoothstep(0.4,1.0,shape)*0.6);
        gl_FragColor=vec4(c,a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, MAX_STREAKS);
  streakMesh.name = 'disaster-ejecta-streaks';
  streakMesh.frustumCulled = true;
  streakMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 0), 340);
  streakMesh.count = 0;
  streakMesh.renderOrder = 4;
  streakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const streakColors = new THREE.InstancedBufferAttribute(new Float32Array(MAX_STREAKS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const streakAlphas = new THREE.InstancedBufferAttribute(new Float32Array(MAX_STREAKS), 1).setUsage(THREE.DynamicDrawUsage);
  streakGeo.setAttribute('instColor', streakColors);
  streakGeo.setAttribute('instAlpha', streakAlphas);
  group.add(streakMesh);

  const streaksPool = Array.from({ length: MAX_STREAKS }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.7, width: 0.16, r: 1, g: 0.6, b: 0.18, gravity: 18
  }));
  let streakHead = 0;

  // -------------------------------------------------------------------------
  // 4. BUOYANT DISASTER SMOKE COLUMNS & EJECTA PLUMES (FBM BILLBOARDS)
  // -------------------------------------------------------------------------
  const MAX_PLUMES = QUALITY_PROFILES.cinematic.maxPlumes;
  const plumeGeo = new THREE.PlaneGeometry(1, 1);
  const plumeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uDarkness: sharedUniforms.uDarkness,
      uDetail: sharedUniforms.uDetail
    },
    vertexShader: `
      attribute vec3 instColor;
      attribute vec4 instParams; // x=alpha, y=fireUnderGlow, z=seed, w=sootDarkness
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec4 vParams;
      void main(){
        vUv=uv;
        vColor=instColor;
        vParams=instParams;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDarkness;
      uniform float uDetail;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec4 vParams;
      ${NOISE_GLSL}
      void main(){
        vec2 p=(vUv-0.5)*2.0;
        float dist=length(p);
        if(dist>1.0)discard;
        float t=uTime*0.38+vParams.z;
        float n=drFbm(p*2.4+vec2(vParams.z,-t*1.15),uDetail);
        float fine=drNoise(p*5.2+vec2(t*0.55,-t*1.9));
        float env=exp(-dist*dist*2.1)*smoothstep(1.0,0.18,dist);
        float cloud=smoothstep(0.12,0.68,n*0.75+fine*0.26+0.26*(1.0-dist));
        float a=clamp(env*cloud*vParams.x*1.55,0.0,0.88);
        if(a<0.01)discard;
        float topRim=clamp(vUv.y*0.72+n*0.45-0.08,0.0,1.0);
        vec3 coreSoot=mix(vColor*0.85,vec3(0.06,0.06,0.07),vParams.w);
        vec3 rimColor=mix(vec3(0.36,0.35,0.34),vec3(0.18,0.20,0.28),uDarkness);
        vec3 litPlume=mix(coreSoot,rimColor,topRim*0.78);
        float underHeat=smoothstep(0.82,0.04,vUv.y)*vParams.y*(0.55+n*0.45);
        vec3 fireBounce=vec3(1.0,0.44,0.08)*underHeat*(0.95+uDarkness*1.35);
        vec3 finalRgb=litPlume+fireBounce;
        gl_FragColor=vec4(finalRgb,a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending
  });
  const plumeMesh = new THREE.InstancedMesh(plumeGeo, plumeMat, MAX_PLUMES);
  plumeMesh.name = 'disaster-smoke-plumes';
  plumeMesh.frustumCulled = true;
  plumeMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40, 0), 360);
  plumeMesh.count = 0;
  plumeMesh.renderOrder = 2;
  plumeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const plumeColors = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PLUMES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const plumeParams = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PLUMES * 4), 4).setUsage(THREE.DynamicDrawUsage);
  plumeGeo.setAttribute('instColor', plumeColors);
  plumeGeo.setAttribute('instParams', plumeParams);
  group.add(plumeMesh);

  const plumesPool = Array.from({ length: MAX_PLUMES }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 5.5,
    size0: 2.5, size1: 9.0, rot: 0, rotVel: 0, maxAlpha: 0.5, underGlow: 0.35, soot: 0.65,
    r: 0.25, g: 0.24, b: 0.23
  }));
  let plumeHead = 0;
  let fireScanCursor = 0;

  // -------------------------------------------------------------------------
  // 5. AMBIENT DRIFTING ASH & WINDBLOWN CINDERS (PROGRESSION ATMOSPHERE)
  // -------------------------------------------------------------------------
  const MAX_ASH = QUALITY_PROFILES.cinematic.maxAsh;
  const ashGeo = new THREE.PlaneGeometry(1, 1);
  const ashMat = new THREE.ShaderMaterial({
    uniforms: { uDarkness: sharedUniforms.uDarkness },
    vertexShader: `
      attribute vec4 instParams; // x=alpha, y=emberGlow
      varying vec2 vUv;
      varying vec4 vParams;
      void main(){
        vUv=uv;
        vParams=instParams;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      uniform float uDarkness;
      varying vec2 vUv;
      varying vec4 vParams;
      void main(){
        float d=length((vUv-0.5)*2.0);
        if(d>1.0)discard;
        float soft=pow(1.0-d,1.8);
        vec3 ash=vec3(0.24,0.22,0.21);
        vec3 ember=vec3(1.0,0.44,0.08)*(1.1+uDarkness*0.9);
        vec3 c=mix(ash,ember,vParams.y);
        float a=soft*vParams.x;
        if(a<0.01)discard;
        gl_FragColor=vec4(c,a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending
  });
  const ashMesh = new THREE.InstancedMesh(ashGeo, ashMat, MAX_ASH);
  ashMesh.name = 'disaster-ash-cinders';
  ashMesh.frustumCulled = true;
  ashMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 26, 0), 220);
  ashMesh.count = 0;
  ashMesh.renderOrder = 3;
  ashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const ashParams = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ASH * 4), 4).setUsage(THREE.DynamicDrawUsage);
  ashGeo.setAttribute('instParams', ashParams);
  group.add(ashMesh);

  const ashPool = Array.from({ length: MAX_ASH }, (_, idx) => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, phase: idx * 0.618, size: 0.2, isEmber: idx % 3 === 0 ? 1 : 0
  }));

  function initAshPool() {
    for (let idx = 0; idx < MAX_ASH; idx++) {
      const a = ashPool[idx];
      a.x = (_rng() - 0.5) * 240;
      a.y = 1.5 + _rng() * 52;
      a.z = -35 + _rng() * 75;
      a.vx = 2.5 + _rng() * 5.0;
      a.vy = (_rng() - 0.3) * 1.4;
      a.phase = idx * 0.618;
      a.size = 0.14 + _rng() * 0.24;
      a.isEmber = idx % 3 === 0 ? 1 : 0;
    }
  }
  initAshPool();

  // -------------------------------------------------------------------------
  // SPAWN HELPERS
  // -------------------------------------------------------------------------
  function spawnRing(x, y, z, maxR, life = 0.6, colorHex = 0xffa854, thickness = 0.14, alpha = 0.88) {
    if (!isEnabled || isDisposed) return;
    const slot = ringsPool[ringHead];
    ringHead = (ringHead + 1) % profile.maxRings;
    _col.setHex(colorHex);
    slot.active = true;
    slot.x = x; slot.y = Math.max(0.08, y); slot.z = z;
    slot.maxR = Math.max(2.0, maxR);
    slot.age = 0; slot.life = Math.max(0.25, life);
    slot.r = _col.r; slot.g = _col.g; slot.b = _col.b;
    slot.thickness = thickness;
    slot.alpha = alpha;
  }

  function spawnStreaks(x, y, z, count, power = 1.0, colorHex = 0xff8b28, burning = false) {
    if (!isEnabled || isDisposed) return;
    const maxBudget = profile.maxStreaks;
    const num = Math.min(28, Math.max(2, Math.round(count)));
    _col.setHex(colorHex);
    for (let i = 0; i < num; i++) {
      const slot = streaksPool[streakHead];
      streakHead = (streakHead + 1) % maxBudget;
      const theta = _rng() * Math.PI * 2;
      const horiz = (4.5 + _rng() * 14.0) * power;
      const up = (3.5 + _rng() * 13.0) * power;
      slot.active = true;
      slot.x = x + (_rng() - 0.5) * 0.8;
      slot.y = Math.max(0.2, y + _rng() * 0.6);
      slot.z = z + (_rng() - 0.5) * 0.8;
      slot.vx = Math.cos(theta) * horiz;
      slot.vy = burning ? -up * 0.65 : up;
      slot.vz = Math.sin(theta) * horiz;
      slot.age = 0;
      slot.life = burning ? 0.9 + _rng() * 1.15 : 0.28 + _rng() * 0.45;
      slot.width = 0.10 + _rng() * 0.14 * Math.min(1.6, power);
      slot.r = _col.r; slot.g = _col.g; slot.b = _col.b;
      slot.gravity = 16 + _rng() * 6;
    }
  }

  function spawnPlume(x, y, z, vx, vy, vz, life, size0, size1, maxAlpha, underGlow, soot, rgb, source = null) {
    if (!isEnabled || isDisposed) return;
    const slot = plumesPool[plumeHead];
    plumeHead = (plumeHead + 1) % profile.maxPlumes;
    slot.active = true;
    slot.x = x; slot.y = y; slot.z = z;
    slot.vx = vx; slot.vy = vy; slot.vz = vz;
    slot.age = 0; slot.life = life;
    slot.size0 = size0; slot.size1 = size1;
    slot.rot = _rng() * Math.PI * 2;
    slot.rotVel = (_rng() - 0.5) * 0.35;
    slot.maxAlpha = maxAlpha;
    slot.underGlow = underGlow;
    slot.soot = soot;
    slot.r = rgb[0]; slot.g = rgb[1]; slot.b = rgb[2];
    if (source && Object.prototype.hasOwnProperty.call(spawnCounts, source)) {
      spawnCounts[source]++;
      if (source === 'damageDust' && underGlow > 0) {
        spawnCounts.heatedDamage++;
      }
    }
  }

  function resolveThreatPalette(m) {
    const kind = m.kind || '';
    const p = m.isPowerup || '';
    if (p === 'mega_fire_breath') return PALETTE_MEGA;
    if (p === 'blue_fireball' || kind === 'blue_plasma') return PALETTE_BLUE;
    if (p === 'green_breath' || kind === 'green_plasma') return PALETTE_GREEN;
    if (p === 'purple_ram' || kind === 'purple_crystal') return PALETTE_PURPLE;
    if (p === 'fire_stream' || kind === 'fizzing_flame') return PALETTE_STREAM;
    if (kind === 'molten' || m.boss || m.isMassive) return PALETTE_MOLTEN;
    if (kind === 'flaming' || m.fastImpact || m.burning) return PALETTE_FLAMING;
    if (kind === 'iron') return PALETTE_IRON;
    return PALETTE_STONE;
  }

  // -------------------------------------------------------------------------
  // PUBLIC EVENT HOOKS (SURFACE-ANCHORED, DEDUPLICATED, NON-INVASIVE)
  // -------------------------------------------------------------------------
  function onImpact(x, y, z, power = 1.0, kindOrMeta = 'molten', extraMeta = null) {
    if (!isEnabled || isDisposed) return;
    const meta = (typeof kindOrMeta === 'object' && kindOrMeta !== null)
      ? kindOrMeta
      : (extraMeta && typeof extraMeta === 'object' ? { ...extraMeta, kind: kindOrMeta } : { kind: kindOrMeta });

    if (![x, y, z, power].every(Number.isFinite)) return;
    power = Math.max(0, Math.min(4, power));
    const kind = meta.kind || 'molten';
    // Resolve explicit gameplay surface rather than relying blindly on a y < 3.2 cutoff
    const surfaceType = meta.surfaceType || (y <= 0.9 ? 'ground' : 'building');
    lastSurfaceType = surfaceType;
    const anchorY = Number.isFinite(meta.surfaceY)
      ? meta.surfaceY
      : (surfaceType === 'ground' || surfaceType === 'road' ? Math.max(0.12, Math.min(1.2, y)) : Math.max(0.25, y));

    if (isDuplicateEvent('impact', x, anchorY, z, meta.eventId)) return;

    const spec = IMPACT_SPECS[kind] || IMPACT_SPECS.molten;
    const isSurfaceStrike = surfaceType === 'ground' || surfaceType === 'road' || surfaceType === 'roof' || surfaceType === 'building' || surfaceType === 'expansion' || surfaceType === 'vehicle';
    if (isSurfaceStrike || (surfaceType !== 'air' && power >= 0.7)) {
      spawnRing(
        x,
        anchorY,
        z,
        Math.min(24, 5.5 + power * 6.5),
        0.52 + Math.min(0.35, power * 0.14),
        spec.colorHex,
        0.13,
        Math.min(0.92, 0.65 + power * 0.2)
      );
    }
    const streakCount = Math.round((6 + power * 11) * (profile.detail === 0 ? 0.55 : profile.detail === 1 ? 0.85 : 1.0));
    spawnStreaks(x, anchorY + 0.3, z, streakCount, Math.max(0.6, Math.min(1.8, power * 0.9)), spec.colorHex);

    // FC-G07: visual-only incandescent fragments, bounded by existing pools.
    const airborne = surfaceType === 'air' || surfaceType === 'intercept';
    const elevated = surfaceType === 'roof' || surfaceType === 'facade' || surfaceType === 'building' || surfaceType === 'expansion';
    const distant = surfaceType === 'skyline' || surfaceType === 'background';
    if (power >= 0.65 && (airborne || elevated || distant || isSurfaceStrike)) {
      spawnStreaks(x, anchorY, z, Math.round((5 + power * 5) * (profile.detail === 0 ? 0.5 : 1)), Math.min(1.8, power), 0xff8b28, true);
      const n = profile.detail === 0 ? 1 : 3;
      for (let i = 0; i < n; i++) {
        spawnPlume(x, anchorY + 0.4, z, (_rng() - 0.5) * power, 3 + power * 2, (_rng() - 0.5) * power,
          1.2 + power * 0.35, 0.8 + power, 3 + power * 3, 0.72, 1.0, 0.35, spec.smokeRgb, 'impact');
      }
      if (power >= 1.4 && !airborne) {
        spawnRing(x, anchorY, z, Math.min(48, 10 + power * 9), 1.05, spec.colorHex, 0.18, 0.82);
      }
    }
    if ((surfaceType === 'ground' || surfaceType === 'road' || elevated || distant) && power >= 0.65) {
      const sootCount = profile.detail === 0 ? 2 : 4;
      for (let i = 0; i < sootCount; i++) {
        const ang = (i / sootCount) * Math.PI * 2 + _rng() * 0.7;
        const spd = 1.2 + _rng() * 2.4 * power;
        spawnPlume(
          x + Math.cos(ang) * 0.7,
          Math.max(0.4, anchorY + 0.35),
          z + Math.sin(ang) * 0.7,
          Math.cos(ang) * spd + 0.8,
          2.2 + _rng() * 2.4 * power,
          Math.sin(ang) * spd * 0.6,
          3.4 + _rng() * 1.8,
          2.0 + power * 1.1,
          5.8 + power * 2.4,
          0.52,
          (power >= 1.1 ? 0.62 : 0.28) * spec.glow,
          spec.soot,
          spec.smokeRgb,
          'impact'
        );
      }
    }
  }

  // Presentation only: caller supplies an authoritative electrical outage event ID.
  function onElectricalArc(x, y, z, power, eventId) {
    if (!isEnabled || isDisposed || ![x,y,z,power].every(Number.isFinite) || power <= 0 || typeof eventId !== 'string' || !eventId) return false;
    if (isDuplicateEvent('electrical', x, y, z, eventId)) return false;
    const strength = Math.min(2, power);
    const count = Math.ceil((3 + strength * 5) * (profile.detail === 0 ? 0.5 : 1));
    spawnStreaks(x, y, z, count, strength, 0xb9ddff);
    return true;
  }

  function onBlast(x, y, z, radius = 4, playerFire = false, meta = null) {
    if (!isEnabled || isDisposed) return;
    const anchorY = Number.isFinite(meta?.surfaceY) ? meta.surfaceY : Math.max(0.15, y);
    if (isDuplicateEvent('blast', x, anchorY, z, meta?.eventId)) return;
    const spec = meta?.kind ? IMPACT_SPECS[meta.kind] : null;
    const col = playerFire ? 0xffbb55 : (spec?.colorHex ?? 0xff7728);
    if (meta?.surfaceType === 'air') {
      spawnStreaks(x, anchorY, z, profile.detail === 0 ? 4 : 8, Math.min(1.4, radius * 0.22), col);
      return;
    }
    spawnRing(x, anchorY, z, Math.max(4.5, radius * 1.25), 0.45, col, 0.11, 0.72);
    if (!playerFire) {
      spawnStreaks(x, anchorY, z, profile.detail === 0 ? 4 : 8, Math.min(1.4, radius * 0.22), col);
    }
  }

  // -------------------------------------------------------------------------
  // PER-FRAME UPDATE (BOUNDED POOLS, SINGLE-PASS DAMAGE SCAN, ZERO GC)
  // -------------------------------------------------------------------------
  function update(dt, state = {}) {
    if (isDisposed) return;
    group.visible = isEnabled;
    if (!isEnabled) {
      wakeMesh.count = ringMesh.count = streakMesh.count = plumeMesh.count = ashMesh.count = 0;
      return;
    }
    const clampedDt = Math.min(0.06, Math.max(0, dt || 0));
    clock += clampedDt;
    darkness = Number.isFinite(state.darkness) ? Math.max(0, Math.min(1, state.darkness)) : 0;
    const renderCamera = state.camera;
    const meteors = state.meteors || [];
    const fires = state.fires || [];
    const craters = state.craters || [];
    const buildings = state.buildings || [];
    const northBroadEntries = state.northBroadEntries || [];
    const schoolDamage = Number(state.schoolDamage || 0);
    const wave = Number(state.wave || 1);

    // Canonical damage-owner pass (sole damage authority = buildings; viewer entries = geometry lookup only)
    _damagedCache.length = 0;
    _seenDamageOwners.clear();
    _viewerGeoById.clear();
    for (let i = 0; i < northBroadEntries.length; i++) {
      const e = northBroadEntries[i];
      const id = e?.def?.id ?? e?.targetBuilding?.id ?? e?.id;
      if (id != null && !_viewerGeoById.has(String(id))) {
        _viewerGeoById.set(String(id), e);
      }
    }
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b) continue;
      const ownerKey = b.id != null
        ? String(b.id)
        : (b.targetBuilding?.id != null
            ? String(b.targetBuilding.id)
            : (b.def?.id != null ? String(b.def.id) : b));
      if (_seenDamageOwners.has(ownerKey)) continue;
      _seenDamageOwners.add(ownerKey);
      const dmg = Number.isFinite(b.damage) ? b.damage : 0;
      const previous = _lastOwnerDamage.get(ownerKey);
      _lastOwnerDamage.set(ownerKey, dmg);
      if (previous !== undefined && dmg < previous) _pendingOwnerDust.delete(ownerKey);
      if (previous !== undefined && dmg > 0.22 && dmg > previous + 0.02) _pendingOwnerDust.set(ownerKey, b);
      if (dmg > 0.22) _damagedCache.push(b);
    }
    for (const id of _lastOwnerDamage.keys()) if (!_seenDamageOwners.has(id)) { _lastOwnerDamage.delete(id); _pendingOwnerDust.delete(id); }
    const damagedBuildings = _damagedCache.length;

    let activeFireCount = 0;
    for (let i = 0; i < fires.length; i++) {
      const f = fires[i];
      if (f && f.root?.position && fireEmissionPower(f.suppression) > 0) activeFireCount++;
    }

    const rawDisaster = Math.max(
      schoolDamage * 0.95,
      Math.min(1, damagedBuildings * 0.12),
      Math.min(1, activeFireCount * 0.14 + craters.length * 0.16),
      wave >= 12 ? 0.35 : 0
    );
    disasterLevel = Math.max(0, Math.min(1, disasterLevel + (rawDisaster - disasterLevel) * Math.min(1, clampedDt * 1.5)));
    cityScarScore = damagedBuildings;

    sharedUniforms.uTime.value = clock;
    sharedUniforms.uDarkness.value = darkness;
    sharedUniforms.uDisaster.value = disasterLevel;
    sharedUniforms.uDetail.value = profile.detail;

    // 1. Update airborne meteor atmospheric entry bow-shocks & wakes
    let wakeIdx = 0;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const maxWakes = profile.maxWakes;
    for (let i = 0; i < meteors.length && wakeIdx < maxWakes; i++) {
      const m = meteors[i];
      if (!m || !m.mesh || m.grounded || m.crunched || m.flightPractice) continue;
      const spdSq = m.vel ? m.vel.lengthSq() : 0;
      if (spdSq < 1.5) continue;
      const spd = Math.sqrt(spdSq);
      _v1.copy(m.vel).divideScalar(spd);
      const sz = Math.max(0.8, m.size || 1.5);
      const inStrat = m.mesh.position.y > 58;
      const wakeLen = Math.min(28, sz * (inStrat ? 4.8 : 3.2) + spd * 0.16);
      const wakeRad = sz * (m.boss ? 1.28 : 1.15);

      const mp = m.mesh.position;
      if (mp.x < minX) minX = mp.x; if (mp.x > maxX) maxX = mp.x;
      if (mp.y < minY) minY = mp.y; if (mp.y > maxY) maxY = mp.y;
      if (mp.z < minZ) minZ = mp.z; if (mp.z > maxZ) maxZ = mp.z;

      _dummy.position.copy(mp);
      _q.setFromUnitVectors(_upY, _v1);
      _dummy.quaternion.copy(_q);
      _dummy.scale.set(wakeRad, wakeLen, wakeRad);
      _dummy.updateMatrix();
      wakeMesh.setMatrixAt(wakeIdx, _dummy.matrix);

      const pal = resolveThreatPalette(m);
      const r = pal[0], g = pal[1], b = pal[2], basePow = pal[3];
      const hotCore = (m.burning || m.isPowerup || m.boss || m.fastImpact) ? 0.95 : 0.35;
      wakeColors.setXYZ(wakeIdx, r, g, b);
      wakeParams.setXYZW(
        wakeIdx,
        basePow * (inStrat ? 1.15 : 0.95),
        hotCore,
        (i * 1.73 + sz * 3.1) % 31.4,
        Math.min(2.5, spd / 18)
      );

      if ((m.burning || m.isMassive || m.isPowerup || m.fastImpact) && _rng() < (profile.detail === 0 ? 0.18 : 0.36)) {
        const slot = streaksPool[streakHead];
        streakHead = (streakHead + 1) % profile.maxStreaks;
        slot.active = true;
        slot.x = mp.x + (_rng() - 0.5) * sz * 0.7;
        slot.y = mp.y + (_rng() - 0.5) * sz * 0.7;
        slot.z = mp.z + (_rng() - 0.5) * sz * 0.7;
        slot.vx = -_v1.x * spd * 0.28 + (_rng() - 0.5) * 4.0;
        slot.vy = -_v1.y * spd * 0.28 + (_rng() - 0.5) * 3.0;
        slot.vz = -_v1.z * spd * 0.28 + (_rng() - 0.5) * 3.0;
        slot.age = 0;
        slot.life = 0.22 + _rng() * 0.22;
        slot.width = 0.12 + sz * 0.03;
        slot.r = r; slot.g = g; slot.b = b;
        slot.gravity = 4.0;
      }
      wakeIdx++;
    }
    wakeMesh.count = wakeIdx;
    if (wakeIdx > 0) {
      syncBatchSphere(wakeMesh, minX, maxX, minY, maxY, minZ, maxZ, 32);
      uploadPrefix(wakeMesh.instanceMatrix, wakeIdx, 16);
      uploadPrefix(wakeColors, wakeIdx, 3);
      uploadPrefix(wakeParams, wakeIdx, 4);
    }

    // 2. Update ground shockwaves & active crater thermal rim halos
    let ringIdx = 0;
    minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity; minZ = Infinity; maxZ = -Infinity;
    for (let i = 0; i < profile.maxRings; i++) {
      const r = ringsPool[i];
      if (!r.active) continue;
      r.age += clampedDt;
      if (r.age >= r.life) {
        r.active = false;
        continue;
      }
      const prog = Math.min(1, r.age / r.life);
      const scale = r.maxR * (0.28 + 0.72 * Math.pow(prog, 0.48));
      if (r.x < minX) minX = r.x; if (r.x > maxX) maxX = r.x;
      if (r.y < minY) minY = r.y; if (r.y > maxY) maxY = r.y;
      if (r.z < minZ) minZ = r.z; if (r.z > maxZ) maxZ = r.z;
      _dummy.position.set(r.x, r.y, r.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(scale, 1, scale);
      _dummy.updateMatrix();
      ringMesh.setMatrixAt(ringIdx, _dummy.matrix);
      ringColors.setXYZ(ringIdx, r.r, r.g, r.b);
      ringParams.setXYZW(ringIdx, prog, r.alpha, 0.0, r.thickness);
      ringIdx++;
    }
    const activeShockRings = ringIdx;
    for (let i = 0; i < craters.length && i < profile.maxCraterGlows && ringIdx < MAX_RINGS; i++) {
      const c = craters[i];
      if (!c || c.waterOnly || c.life <= 0) continue;
      const rad = Math.max(2.4, (c.radius || 3.5) * 1.45);
      if (c.x < minX) minX = c.x; if (c.x > maxX) maxX = c.x;
      if (0.09 < minY) minY = 0.09; if (0.09 > maxY) maxY = 0.09;
      if (c.z < minZ) minZ = c.z; if (c.z > maxZ) maxZ = c.z;
      _dummy.position.set(c.x, 0.09, c.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(rad, 1, rad);
      _dummy.updateMatrix();
      ringMesh.setMatrixAt(ringIdx, _dummy.matrix);
      ringColors.setXYZ(ringIdx, 1.0, 0.38, 0.04);
      const lifeFade = Math.min(1, Math.max(0.25, c.life / 12));
      ringParams.setXYZW(ringIdx, 0, 0.65 * lifeFade, 1.0, i * 1.9);
      ringIdx++;
    }
    lastCraterHaloCount = ringIdx - activeShockRings;
    ringMesh.count = ringIdx;
    if (ringIdx > 0) {
      syncBatchSphere(ringMesh, minX, maxX, minY, maxY, minZ, maxZ, 28);
      uploadPrefix(ringMesh.instanceMatrix, ringIdx, 16);
      uploadPrefix(ringColors, ringIdx, 3);
      uploadPrefix(ringParams, ringIdx, 4);
    }

    // 3. Update ballistic ejecta & spark streaks (velocity-aligned quads)
    let streakIdx = 0;
    minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity; minZ = Infinity; maxZ = -Infinity;
    const camRight = _v2;
    const camUp = _v3;
    let rx = 1, ry = 0, rz = 0, ux = 0, uy = 1, uz = 0, fx = 0, fy = 0, fz = 1;
    let camYawAngle = 0;
    const camX = renderCamera ? renderCamera.position.x : 0;
    if (renderCamera) {
      camRight.set(1, 0, 0).applyQuaternion(renderCamera.quaternion);
      camUp.set(0, 1, 0).applyQuaternion(renderCamera.quaternion);
      rx = camRight.x; ry = camRight.y; rz = camRight.z;
      ux = camUp.x; uy = camUp.y; uz = camUp.z;
      fx = ry * uz - rz * uy; fy = rz * ux - rx * uz; fz = rx * uy - ry * ux;
    }
    const streakArr = streakMesh.instanceMatrix.array;
    for (let i = 0; i < profile.maxStreaks; i++) {
      const s = streaksPool[i];
      if (!s.active) continue;
      s.age += clampedDt;
      if (s.age >= s.life) {
        s.active = false;
        continue;
      }
      s.vy -= s.gravity * clampedDt;
      s.vx *= Math.max(0, 1 - clampedDt * 1.2);
      s.vz *= Math.max(0, 1 - clampedDt * 1.2);
      s.x += s.vx * clampedDt;
      s.y += s.vy * clampedDt;
      s.z += s.vz * clampedDt;
      if (s.y < 0.08) {
        s.y = 0.08;
        s.vy = Math.abs(s.vy) * 0.25;
      }
      if (renderCamera && Math.abs(s.x - camX) > 135) continue;

      if (s.x < minX) minX = s.x; if (s.x > maxX) maxX = s.x;
      if (s.y < minY) minY = s.y; if (s.y > maxY) maxY = s.y;
      if (s.z < minZ) minZ = s.z; if (s.z > maxZ) maxZ = s.z;

      const prog = s.age / s.life;
      const spd = Math.hypot(s.vx, s.vy, s.vz);
      const len = Math.max(s.width * 2.5, Math.min(4.2, spd * 0.14));
      const sw = s.width * (1 - prog * 0.45);
      if (renderCamera) {
        const vxR = s.vx * rx + s.vy * ry + s.vz * rz;
        const vyU = s.vx * ux + s.vy * uy + s.vz * uz;
        camYawAngle = Math.atan2(-vxR, vyU);
      } else {
        camYawAngle = Math.atan2(-s.vx, s.vy);
      }
      const c = Math.cos(camYawAngle), sn = Math.sin(camYawAngle);
      const off = streakIdx * 16;
      streakArr[off] = (rx * c + ux * sn) * sw; streakArr[off + 1] = (ry * c + uy * sn) * sw; streakArr[off + 2] = (rz * c + uz * sn) * sw; streakArr[off + 3] = 0;
      streakArr[off + 4] = (-rx * sn + ux * c) * len; streakArr[off + 5] = (-ry * sn + uy * c) * len; streakArr[off + 6] = (-rz * sn + uz * c) * len; streakArr[off + 7] = 0;
      streakArr[off + 8] = fx; streakArr[off + 9] = fy; streakArr[off + 10] = fz; streakArr[off + 11] = 0;
      streakArr[off + 12] = s.x; streakArr[off + 13] = s.y; streakArr[off + 14] = s.z; streakArr[off + 15] = 1;
      streakColors.setXYZ(streakIdx, s.r, s.g, s.b);
      streakAlphas.setX(streakIdx, (1 - prog) * 0.92);
      streakIdx++;
    }
    streakMesh.count = streakIdx;
    if (streakIdx > 0) {
      syncBatchSphere(streakMesh, minX, maxX, minY, maxY, minZ, maxZ, 12);
      uploadPrefix(streakMesh.instanceMatrix, streakIdx, 16);
      uploadPrefix(streakColors, streakIdx, 3);
      uploadPrefix(streakAlphas, streakIdx, 1);
    }

    // 4. Emit buoyant rising smoke columns over active fires, craters & finite cool damage-step dust
    plumeSpawnAccumulator += clampedDt * profile.plumeSpawnRate;
    if (plumeSpawnAccumulator >= 0.045) {
      plumeSpawnAccumulator = 0;
      const windX = 2.8 + Math.sin(clock * 0.17) * 0.7;
      const windZ = -0.5 + Math.cos(clock * 0.13) * 0.25;

      // Rotate the existing bounded emission window across all canonical fires.
      // No fire ownership, suppression or damage changes.
      const fireScanCount = Math.min(fires.length, profile.detail === 0 ? 6 : 12);
      const fireStart = fires.length ? fireScanCursor % fires.length : 0;
      fireScanCursor = fires.length ? (fireStart + fireScanCount) % fires.length : 0;
      for (let i = 0; i < fireScanCount; i++) {
        const f = fires[(fireStart + i) % fires.length];
        const pos = f?.root?.position;
        if (!pos) continue;
        const power = fireEmissionPower(f.suppression);
        if (power <= 0) continue;
        if (_rng() > 0.78) continue;
        const sz = (f.size || 1.3) * (0.9 + power * 0.65);
        spawnPlume(
          pos.x + (_rng() - 0.5) * 2.2,
          pos.y + 1.6,
          pos.z + (_rng() - 0.5) * 1.6,
          windX + (_rng() - 0.5) * 1.0,
          8.2 + _rng() * 4.8 * Math.max(0.85, sz * 0.65),
          windZ + (_rng() - 0.5) * 0.6,
          7.8 + _rng() * 3.0,
          3.2 * sz,
          16.5 * sz,
          0.78 * power,
          1.05 * power,
          0.90,
          [0.12, 0.11, 0.12],
          'fire'
        );
      }

      for (let i = 0; i < craters.length && i < 6; i++) {
        const c = craters[i];
        if (!c || c.waterOnly || c.suppressed || c.life <= 0 || _rng() > 0.65) continue;
        spawnPlume(
          c.x + (_rng() - 0.5) * 1.6,
          0.7,
          c.z + (_rng() - 0.5) * 1.6,
          windX * 0.85 + (_rng() - 0.5) * 0.7,
          5.2 + _rng() * 3.0,
          windZ * 0.6,
          6.5 + _rng() * 2.5,
          3.0,
          11.0,
          0.62,
          0.80,
          0.80,
          [0.16, 0.15, 0.14],
          'crater'
        );
      }

      // Finite cool dust ONLY on live canonical damage increase (never recurring heated plumes)
      for (const [ownerKey, entry] of _pendingOwnerDust) {
        _pendingOwnerDust.delete(ownerKey);
        const dmg = Number.isFinite(entry.damage) ? entry.damage : 0;
        if (dmg <= 0.22) continue;
        const geoEntry = typeof ownerKey === 'string' ? _viewerGeoById.get(ownerKey) : null;
        const pos = geoEntry?.anchor || geoEntry?.def || entry.def || entry;
        const bounds = geoEntry?.worldBounds;
        const cx = pos.x ?? entry.x ?? entry.centerX ?? 0;
        const cz = pos.z ?? entry.z ?? entry.centerZ ?? -12;
        const ch = bounds ? Math.max(4, bounds.maxY - bounds.minY) : (pos.h ?? entry.h ?? 14);
        const cw = bounds ? Math.max(4, bounds.maxX - bounds.minX) : (pos.w ?? entry.w ?? 10);
        const cd = bounds ? Math.max(4, bounds.maxZ - bounds.minZ) : (pos.d ?? entry.d ?? 10);
        spawnPlume(
          cx + (_rng() - 0.5) * cw * 0.35,
          Math.max(4, ch * (1 - dmg * 0.3)),
          cz + (_rng() - 0.5) * cd * 0.35,
          windX * 0.85,
          3.4 + _rng() * 2.0,
          windZ * 0.7,
          2.6 + _rng() * 1.1,
          3.4,
          9.5,
          0.42,
          0.0,
          0.25,
          [0.36, 0.34, 0.32],
          'damageDust'
        );
      }
    }

    // Advect and render active plumes
    let plumeIdx = 0;
    const plumeArr = plumeMesh.instanceMatrix.array;
    minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity; minZ = Infinity; maxZ = -Infinity;
    for (let i = 0; i < profile.maxPlumes; i++) {
      const p = plumesPool[i];
      if (!p.active) continue;
      p.age += clampedDt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      const prog = p.age / p.life;
      p.vx += clampedDt * 0.22;
      p.vy *= Math.max(0, 1 - clampedDt * 0.12);
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.z += p.vz * clampedDt;
      p.rot += p.rotVel * clampedDt;
      if (renderCamera && Math.abs(p.x - camX) > 135) continue;

      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
      if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;

      const size = p.size0 + (p.size1 - p.size0) * Math.pow(prog, 0.62);
      const fadeIn = Math.min(1, prog / 0.14);
      const fadeOut = Math.pow(Math.max(0, 1 - prog), 1.35);
      const alpha = p.maxAlpha * fadeIn * fadeOut;

      const c = Math.cos(p.rot), sn = Math.sin(p.rot);
      const sw = size, sh = size * 1.12;
      const off = plumeIdx * 16;
      plumeArr[off] = (rx * c + ux * sn) * sw; plumeArr[off + 1] = (ry * c + uy * sn) * sw; plumeArr[off + 2] = (rz * c + uz * sn) * sw; plumeArr[off + 3] = 0;
      plumeArr[off + 4] = (-rx * sn + ux * c) * sh; plumeArr[off + 5] = (-ry * sn + uy * c) * sh; plumeArr[off + 6] = (-rz * sn + uz * c) * sh; plumeArr[off + 7] = 0;
      plumeArr[off + 8] = fx; plumeArr[off + 9] = fy; plumeArr[off + 10] = fz; plumeArr[off + 11] = 0;
      plumeArr[off + 12] = p.x; plumeArr[off + 13] = p.y; plumeArr[off + 14] = p.z; plumeArr[off + 15] = 1;
      plumeColors.setXYZ(plumeIdx, p.r, p.g, p.b);
      const fireLightDecay = Math.max(0, 1.0 - prog * 1.65);
      plumeParams.setXYZW(plumeIdx, alpha, p.underGlow * fireLightDecay * fireLightDecay, (i * 1.37) % 19.0, p.soot);
      plumeIdx++;
    }
    plumeMesh.count = plumeIdx;
    if (plumeIdx > 0) {
      syncBatchSphere(plumeMesh, minX, maxX, minY, maxY, minZ, maxZ, 24);
      uploadPrefix(plumeMesh.instanceMatrix, plumeIdx, 16);
      uploadPrefix(plumeColors, plumeIdx, 3);
      uploadPrefix(plumeParams, plumeIdx, 4);
    }

    // 5. Update ambient drifting ash & windblown cinders scaling smoothly with disaster progression
    const targetAsh = Math.round(profile.maxAsh * Math.max(0.08, disasterLevel * 0.85 + Math.min(0.45, activeFireCount * 0.08)));
    let ashIdx = 0;
    const ashArr = ashMesh.instanceMatrix.array;
    minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity; minZ = Infinity; maxZ = -Infinity;
    for (let i = 0; i < targetAsh && i < profile.maxAsh; i++) {
      const a = ashPool[i];
      a.x += (a.vx + Math.sin(clock * 0.8 + a.phase) * 0.9) * clampedDt;
      a.y += (a.vy + Math.cos(clock * 1.1 + a.phase) * 0.6) * clampedDt;
      if (a.x > camX + 125) a.x = camX - 125;
      else if (a.x < camX - 125) a.x = camX + 125;
      if (a.y < 1.0) a.y = 46;
      else if (a.y > 54) a.y = 1.5;

      if (a.x < minX) minX = a.x; if (a.x > maxX) maxX = a.x;
      if (a.y < minY) minY = a.y; if (a.y > maxY) maxY = a.y;
      if (a.z < minZ) minZ = a.z; if (a.z > maxZ) maxZ = a.z;

      const s = a.size * (0.7 + 0.4 * disasterLevel);
      const sh = s * (a.isEmber ? 1.5 : 1.0);
      const off = ashIdx * 16;
      ashArr[off] = rx * s; ashArr[off + 1] = ry * s; ashArr[off + 2] = rz * s; ashArr[off + 3] = 0;
      ashArr[off + 4] = ux * sh; ashArr[off + 5] = uy * sh; ashArr[off + 6] = uz * sh; ashArr[off + 7] = 0;
      ashArr[off + 8] = fx; ashArr[off + 9] = fy; ashArr[off + 10] = fz; ashArr[off + 11] = 0;
      ashArr[off + 12] = a.x; ashArr[off + 13] = a.y; ashArr[off + 14] = a.z; ashArr[off + 15] = 1;
      const vis = Math.min(0.75, (0.14 + disasterLevel * 0.52) * (a.isEmber ? (0.45 + darkness * 0.55) : 0.72));
      ashParams.setXYZW(ashIdx, vis, a.isEmber ? 0.92 : 0.08, 0, 0);
      ashIdx++;
    }
    ashMesh.count = ashIdx;
    if (ashIdx > 0) {
      syncBatchSphere(ashMesh, minX, maxX, minY, maxY, minZ, maxZ, 12);
      uploadPrefix(ashMesh.instanceMatrix, ashIdx, 16);
      uploadPrefix(ashParams, ashIdx, 4);
    }
  }

  /**
   * Computes non-destructive fog/exposure harmony values synced with city disaster escalation & night.
   */
  function getAtmosphereAdjustment() {
    if (!isEnabled || isDisposed) return { fogMultiplier: 1.0, exposureOffset: 0.0, nightEmissiveClamp: 1.0 };
    const fogMultiplier = 1.0 + disasterLevel * 0.32 * profile.fogScale;
    const exposureOffset = darkness > 0.45 ? -0.05 * darkness * disasterLevel : -0.02 * disasterLevel;
    return {
      fogMultiplier,
      exposureOffset,
      nightEmissiveClamp: darkness > 0.5 ? 0.88 : 1.0
    };
  }

  // Track patched meteor materials for live toggling & full shader restoration in dispose()
  const rimPatches = new Map();

  /**
   * Enhances existing molten/flaming meteor materials with velocity/ram aerodynamic stagnation glow.
   * Preserves previous cache keys & callback receivers, updates uDrEnabled live, and unpatches on dispose().
   */
  function attachMeteorRimGlow(material, tintHex = 0xff7b28, strength = 1.15) {
    if (!material || isDisposed) return material;
    if (rimPatches.has(material)) {
      const rec = rimPatches.get(material);
      rec.strength = strength;
      rec.rimColor.setHex(tintHex);
      rec.enabledUniform.value = isEnabled ? strength : 0.0;
      return material;
    }

    material.userData = material.userData || {};
    const prevCompile = material.onBeforeCompile;
    const prevCacheKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey : null;
    const patchRec = {
      strength,
      rimColor: new THREE.Color(tintHex),
      enabledUniform: { value: isEnabled ? strength : 0.0 },
      origCompile: prevCompile,
      origCacheKey: prevCacheKey
    };
    rimPatches.set(material, patchRec);
    material.userData.disasterRimPatched = true;
    material.userData.drEnabledUniform = patchRec.enabledUniform;

    material.onBeforeCompile = function (shader, renderer) {
      if (typeof prevCompile === 'function') prevCompile.call(this, shader, renderer);
      shader.uniforms.uDrTime = sharedUniforms.uTime;
      shader.uniforms.uDrEnabled = patchRec.enabledUniform;
      shader.uniforms.uDrRimCol = { value: patchRec.rimColor };
      shader.vertexShader = 'varying vec3 drNormalView;\nvarying vec3 drViewDir;\nvarying vec3 drLocalPos;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ndrLocalPos=position;\ndrNormalView=normalize(normalMatrix*normal);\ndrViewDir=normalize(-((modelViewMatrix*vec4(position,1.0)).xyz));'
      );
      shader.fragmentShader = 'uniform float uDrTime;\nuniform float uDrEnabled;\nuniform vec3 uDrRimCol;\nvarying vec3 drNormalView;\nvarying vec3 drViewDir;\nvarying vec3 drLocalPos;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float drFresnel=pow(1.0-clamp(abs(dot(normalize(drNormalView),normalize(drViewDir))),0.0,1.0),2.4);
        float drPulse=0.85+0.15*sin(uDrTime*9.0+drLocalPos.y*3.2);
        totalEmissiveRadiance+=uDrRimCol*(drFresnel*drPulse*uDrEnabled);`
      );
    };
    material.customProgramCacheKey = () => {
      const prior = prevCacheKey ? prevCacheKey.call(material) : '';
      return prior ? `${prior}|dr-rim-v2` : 'dr-rim-v2';
    };
    material.needsUpdate = true;
    return material;
  }

  function setEnabled(on) {
    if (isDisposed) return;
    const next = Boolean(on);
    if (isEnabled && !next) reset();
    isEnabled = next;
    group.visible = isEnabled;
    for (const rec of rimPatches.values()) {
      rec.enabledUniform.value = isEnabled ? rec.strength : 0.0;
    }
    if (!isEnabled) {
      wakeMesh.count = ringMesh.count = streakMesh.count = plumeMesh.count = ashMesh.count = 0;
    }
  }

  function setQuality(nextPreset) {
    if (isDisposed) return;
    profile = resolveProfile(nextPreset);
    sharedUniforms.uDetail.value = profile.detail;
    // Clear excess/inactive tail slots so downgraded effects never reappear as stale bursts on re-upgrade
    for (let i = profile.maxRings; i < ringsPool.length; i++) ringsPool[i].active = false;
    for (let i = profile.maxStreaks; i < streaksPool.length; i++) streaksPool[i].active = false;
    for (let i = profile.maxPlumes; i < plumesPool.length; i++) plumesPool[i].active = false;
    ringHead = ringHead % profile.maxRings;
    streakHead = streakHead % profile.maxStreaks;
    plumeHead = plumeHead % profile.maxPlumes;
    let activeRings = 0;
    for (let i = 0; i < profile.maxRings; i++) if (ringsPool[i].active) activeRings++;
    let activeStreaks = 0;
    for (let i = 0; i < profile.maxStreaks; i++) if (streaksPool[i].active) activeStreaks++;
    let activePlumes = 0;
    for (let i = 0; i < profile.maxPlumes; i++) if (plumesPool[i].active) activePlumes++;
    wakeMesh.count = Math.min(wakeMesh.count, profile.maxWakes);
    ringMesh.count = Math.min(ringMesh.count, activeRings + Math.min(lastCraterHaloCount, profile.maxCraterGlows));
    streakMesh.count = Math.min(streakMesh.count, activeStreaks);
    plumeMesh.count = Math.min(plumeMesh.count, activePlumes);
    ashMesh.count = Math.min(ashMesh.count, profile.maxAsh);
  }

  function reset() {
    for (const r of ringsPool) r.active = false;
    for (const s of streaksPool) s.active = false;
    for (const p of plumesPool) p.active = false;
    ringHead = streakHead = plumeHead = 0;
    fireScanCursor = 0;
    clock = 0;
    darkness = 0;
    disasterLevel = 0;
    cityScarScore = 0;
    plumeSpawnAccumulator = 0;
    _damagedCache.length = 0;
    _seenDamageOwners.clear();
    _viewerGeoById.clear();
    _lastOwnerDamage.clear();
    _pendingOwnerDust.clear();
    dedupedEvents = 0;
    lastSurfaceType = 'none';
    lastCraterHaloCount = 0;
    seenEventIds.clear();
    recentSpatialEvents.length = 0;
    spawnCounts.fire = 0;
    spawnCounts.crater = 0;
    spawnCounts.impact = 0;
    spawnCounts.damageDust = 0;
    spawnCounts.heatedDamage = 0;
    _rng = mulberry(0xD15A57E);
    initAshPool();
    sharedUniforms.uTime.value = 0;
    sharedUniforms.uDarkness.value = 0;
    sharedUniforms.uDisaster.value = 0;
    wakeMesh.count = ringMesh.count = streakMesh.count = plumeMesh.count = ashMesh.count = 0;
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    reset();
    for (const [mat, rec] of rimPatches.entries()) {
      mat.onBeforeCompile = rec.origCompile;
      if (rec.origCacheKey) {
        mat.customProgramCacheKey = rec.origCacheKey;
      } else {
        delete mat.customProgramCacheKey;
      }
      delete mat.userData.disasterRimPatched;
      delete mat.userData.drEnabledUniform;
      mat.needsUpdate = true;
    }
    rimPatches.clear();
    group.parent?.remove(group);
    wakeGeo.dispose();
    wakeMat.dispose();
    ringPlaneGeo.dispose();
    ringMat.dispose();
    streakGeo.dispose();
    streakMat.dispose();
    plumeGeo.dispose();
    plumeMat.dispose();
    ashGeo.dispose();
    ashMat.dispose();
  }

  function warmupObjects() {
    if (!isEnabled || isDisposed) return [];
    return [wakeMesh, ringMesh, streakMesh, plumeMesh, ashMesh];
  }

  function warmupInputs() {
    return {
      objects: warmupObjects(),
      textures: [],
      readiness: []
    };
  }

  function stats() {
    return {
      enabled: isEnabled,
      disposed: isDisposed,
      quality: profile.tier,
      detail: profile.detail,
      clock: +clock.toFixed(3),
      disasterLevel: +disasterLevel.toFixed(3),
      damagedBuildingsTracked: cityScarScore,
      patchedMaterialsCount: rimPatches.size,
      dedupedEvents,
      lastSurfaceType,
      spawnCounts: { ...spawnCounts },
      drawBatches: isEnabled ? 5 : 0,
      wakes: wakeMesh.count,
      ringsAndCraterHalos: ringMesh.count,
      streaks: streakMesh.count,
      plumes: plumeMesh.count,
      ash: ashMesh.count
    };
  }

  return {
    group,
    onImpact,
    onBlast,
    onElectricalArc,
    update,
    getAtmosphereAdjustment,
    attachMeteorRimGlow,
    warmupObjects,
    warmupInputs,
    setEnabled,
    setQuality,
    reset,
    dispose,
    stats
  };
}
