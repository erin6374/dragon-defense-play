import * as THREE from 'three';

const SHELTER_XS = [-218, -68, 29, 192];
const HYDRANT_XS = [-256, -116, -88, -22, 22, 64, 92, 242];
const MAILBOX_XS = [-198, -53, 60, 168];

function buildCurbFurniture(parent) {
  const group = new THREE.Group();
  group.name = 'philadelphia-urban-furniture';
  parent.add(group);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x222a32, roughness: 0.45, metalness: 0.68 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x6ba0b8, roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.56, clearcoat: 1.0, depthWrite: false });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb8221e, roughness: 0.36, metalness: 0.35 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d8, roughness: 0.28, metalness: 0.78 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1e4b8a, roughness: 0.42, metalness: 0.25 });
  const septaMat = new THREE.MeshStandardMaterial({ color: 0x163d72, emissive: 0x0b2244, emissiveIntensity: 0.35, roughness: 0.32 });
  const buckets = { steel: [], glass: [], red: [], silver: [], blue: [], totem: [] };
  const push = (arr, x, y, z, sx, sy, sz, ry = 0) => arr.push({ x, y, z, sx, sy, sz, ry });

  for (const sx of SHELTER_XS) {
    const zB = 5.65;
    push(buckets.steel, sx - 1.85, 1.15, zB, 0.11, 2.3, 0.11);
    push(buckets.steel, sx + 1.85, 1.15, zB, 0.11, 2.3, 0.11);
    push(buckets.steel, sx, 2.34, zB + 0.58, 4.15, 0.12, 1.68);
    push(buckets.steel, sx, 0.50, zB + 0.32, 2.8, 0.09, 0.46);
    push(buckets.steel, sx - 1.1, 0.26, zB + 0.32, 0.10, 0.46, 0.40);
    push(buckets.steel, sx + 1.1, 0.26, zB + 0.32, 0.10, 0.46, 0.40);
    push(buckets.glass, sx, 1.24, zB - 0.04, 3.6, 1.85, 0.05);
    push(buckets.glass, sx - 1.85, 1.24, zB + 0.55, 0.05, 1.85, 1.15);
    push(buckets.steel, sx + 2.55, 1.35, 6.25, 0.10, 2.7, 0.10);
    push(buckets.totem, sx + 2.55, 2.35, 6.25, 0.48, 0.72, 0.08);
    push(buckets.red, sx + 2.55, 2.60, 6.25, 0.50, 0.11, 0.10);
  }
  for (const hx of HYDRANT_XS) {
    push(buckets.red, hx, 0.34, 6.75, 0.16, 0.68, 0.16);
    push(buckets.silver, hx, 0.72, 6.75, 0.19, 0.12, 0.19);
    push(buckets.silver, hx, 0.48, 6.75, 0.34, 0.10, 0.10);
  }
  for (const mx of MAILBOX_XS) {
    push(buckets.blue, mx, 0.54, 5.95, 0.62, 1.08, 0.58);
    push(buckets.red, mx, 0.88, 5.95, 0.64, 0.12, 0.60);
    push(buckets.steel, mx + 1.4, 0.44, 6.15, 0.06, 0.88, 0.06);
    push(buckets.steel, mx + 2.1, 0.44, 6.15, 0.06, 0.88, 0.06);
    push(buckets.steel, mx + 1.75, 0.88, 6.15, 0.76, 0.06, 0.06);
  }
  const dummy = new THREE.Object3D();
  const specs = [
    ['furniture-steel', boxGeo, darkSteelMat, buckets.steel],
    ['furniture-glass', boxGeo, glassMat, buckets.glass],
    ['furniture-hydrants', cylGeo, redMat, buckets.red],
    ['furniture-silver', cylGeo, silverMat, buckets.silver],
    ['furniture-usps', boxGeo, blueMat, buckets.blue],
    ['furniture-septa', boxGeo, septaMat, buckets.totem]
  ];
  const meshes = [];
  for (const [name, geo, mat, list] of specs) {
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.name = name;
    list.forEach((it, idx) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.ry || 0, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
    meshes.push(im);
  }
  return {
    group,
    meshes,
    dispose() {
      group.removeFromParent();
      boxGeo.dispose();
      cylGeo.dispose();
      for (const m of [darkSteelMat, glassMat, redMat, silverMat, blueMat, septaMat]) m.dispose();
    }
  };
}

// Selected AG pooled halo presentation plus restored Broad Street sidewalk furniture.
export function createUrbanLifeRealism(scene, { enabled = false, quality = 'balanced', furniture = true } = {}) {
  let isEnabled = Boolean(enabled);
  let qualityTier = quality || 'balanced';
  let clock = 0;

  const root = new THREE.Group();
  root.name = 'urban-life-realism-exp';
  root.visible = isEnabled;
  scene.add(root);
  const curbFurniture = furniture ? buildCurbFurniture(root) : null;


  // Bounded pooled additive flare sprites (1 draw call handles emergency lightbars, headlights, brake glows, helicopter navs)
  const MAX_HALOS = 180;
  const haloGeo = new THREE.PlaneGeometry(1, 1);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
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
        float d=length((vUv-0.5)*2.0);
        if(d>1.0)discard;
        float core=exp(-d*d*6.0);
        float bloom=pow(1.0-d,2.2)*0.48;
        float a=(core*0.85+bloom)*vAlpha;
        if(a<0.01)discard;
        vec3 col=mix(vColor,vec3(1.0),core*0.42);
        gl_FragColor=vec4(col,clamp(a,0.0,0.95));
      }
    `
  });
  const haloMesh = new THREE.InstancedMesh(haloGeo, haloMat, MAX_HALOS);
  haloMesh.name = 'urban-vehicle-light-halos';
  haloMesh.frustumCulled = false;
  haloMesh.count = 0;
  haloMesh.renderOrder = 3;
  haloMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const haloColors = new THREE.InstancedBufferAttribute(new Float32Array(MAX_HALOS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const haloAlphas = new THREE.InstancedBufferAttribute(new Float32Array(MAX_HALOS), 1).setUsage(THREE.DynamicDrawUsage);
  haloGeo.setAttribute('instColor', haloColors);
  haloGeo.setAttribute('instAlpha', haloAlphas);
  root.add(haloMesh);

  const dummy = new THREE.Object3D();
  const _pos = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _fwd = new THREE.Vector3();

  let lastLodStats = { lod0: 0, lod1: 0, lod2: 0, activeHalos: 0, visibleParked: 0, totalParked: 0, visibleBlockades: 0 };

  function pushHalo(camQuat, x, y, z, scale, r, g, b, alpha) {
    if (haloMesh.count >= MAX_HALOS || alpha <= 0.01) return;
    const idx = haloMesh.count++;
    dummy.position.set(x, y, z);
    if (camQuat) dummy.quaternion.copy(camQuat);
    else dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    haloMesh.setMatrixAt(idx, dummy.matrix);
    haloColors.setXYZ(idx, r, g, b);
    haloAlphas.setX(idx, alpha);
  }

  function lodDistanceCap() {
    if (qualityTier === 'mobile') return 95;
    if (qualityTier === 'balanced') return 145;
    return 190;
  }

  function update(dt, { camera, darkness = 0, cars = [], parkedCars = [], helicopters = [], evacuationActors = [], policeBlockades = [], policeDrones = [], gunships = [], fighters = [], blockadeVisible = false } = {}) {
    root.visible = isEnabled;
    const camPos = camera ? camera.position : null;
    const camQuat = camera ? camera.quaternion : null;


    const visibleParked=parkedCars.filter(p=>p?.root?.visible&&!p.destroyed).length;
    if(!isEnabled){haloMesh.count=0;return;}
    clock += Math.min(0.05, Math.max(0, dt || 0));
    haloMesh.count = 0;
    const maxHaloDistSq = Math.pow(lodDistanceCap(), 2);
    const nightBoost = 0.55 + darkness * 0.75;
    let lod0 = 0, lod1 = 0, lod2 = 0;

    // 1. Update vehicles: alternating emergency lightbar pods, pooled strobe halos, headlight/taillight halos, distance LOD
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (!c || !c.root || !c.root.visible) continue;
      _pos.copy(c.root.position);
      const distSq = camPos ? _pos.distanceToSquared(camPos) : 0;
      if (distSq < 5625) lod0++;
      else if (distSq < 27225) lod1++;
      else lod2++;

      const withinDetail = distSq <= maxHaloDistSq;
      const yaw = c.root.rotation.y || 0;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      _fwd.set(cosY, 0, -sinY);
      _right.set(sinY, 0, cosY);

      if (c.emergency && !c.destroyed && !c.frozen) {
        const phase = Math.floor((clock + i * 0.17) * 9.5) % 2;
        if (withinDetail) {
          const barOffsetX = c.police ? -0.35 : (c.length ? c.length * 0.5 - 1.15 : 2.1);
          const barY = _pos.y + (c.fireTruck ? 2.66 : c.ambulance ? 2.58 : 1.56);
          const bx = _pos.x + _fwd.x * barOffsetX;
          const bz = _pos.z + _fwd.z * barOffsetX;
          if (c.police) {
            if (phase === 0) pushHalo(camQuat, bx - _right.x * 0.34, barY, bz - _right.z * 0.34, 2.25, 1.0, 0.14, 0.08, 0.85 * nightBoost);
            else pushHalo(camQuat, bx + _right.x * 0.34, barY, bz + _right.z * 0.34, 2.25, 0.14, 0.52, 1.0, 0.85 * nightBoost);
          } else {
            // Fire engine & Ambulance crimson/white lightbar pulse
            const sideShift = phase === 0 ? -0.35 : 0.35;
            pushHalo(camQuat, bx + _right.x * sideShift, barY, bz + _right.z * sideShift, 2.45, 1.0, 0.15, 0.08, 0.88 * nightBoost);
            if (phase === 1) pushHalo(camQuat, bx, barY, bz, 1.65, 1.0, 0.96, 0.88, 0.65 * nightBoost);
          }
        }
      }

      // Crisp night/dusk headlight & brake halos inside LOD radius
      if (withinDetail && darkness > 0.16 && !c.bike && !c.destroyed && !c.burning && c.root.userData?.headlightBeam?.visible) {
        const halfL = (c.length || 3.8) * 0.5 + 0.08;
        const lightY = _pos.y + ((c.bus || c.truck || c.fireTruck || c.ambulance) ? 0.92 : 0.80);
        const headAlpha = Math.min(0.82, (darkness - 0.12) * 0.72);
        for (const s of [-0.66, 0.66]) {
          pushHalo(
            camQuat,
            _pos.x + _fwd.x * halfL + _right.x * s,
            lightY,
            _pos.z + _fwd.z * halfL + _right.z * s,
            1.15,
            1.0, 0.94, 0.78, headAlpha
          );
          if (c.braking || c.hazardLights) {
            pushHalo(
              camQuat,
              _pos.x - _fwd.x * halfL + _right.x * s,
              lightY + 0.06,
              _pos.z - _fwd.z * halfL + _right.z * s,
              1.05,
              1.0, 0.14, 0.08, 0.78
            );
          }
        }
      }
    }

    // 2. Police Intersection Blockades emergency strobes & distance culling
    let visibleBlockades = 0;
    if (blockadeVisible && policeBlockades.length) {
      const pPhase = Math.floor(clock * 8.0) % 2;
      for (let i = 0; i < policeBlockades.length; i++) {
        const b = policeBlockades[i];
        if (!b?.cruiser) continue;
        const cp = b.cruiser.position;
        if(!b.cruiser.visible)continue;
        visibleBlockades++;
        if (camPos && cp.distanceToSquared(camPos) > maxHaloDistSq) continue;
        pushHalo(
          camQuat,
          cp.x, cp.y + 1.64, cp.z,
          2.2,
          pPhase === 0 ? 1.0 : 0.14,
          pPhase === 0 ? 0.14 : 0.52,
          pPhase === 0 ? 0.08 : 1.0,
          0.82 * nightBoost
        );
      }
    }

    // 3. Model-accurate helicopter nav/anti-collision strobes & evacuation rescue convoy strobes
    for (let i = 0; i < helicopters.length; i++) {
      const h = helicopters[i];
      if (!h || !h.root || !h.root.visible) continue;
      if (!h.crashing && !h.retired && (!camPos || h.root.position.distanceToSquared(camPos) <= maxHaloDistSq)) {
        const hp = h.root.position;
        const cy = Math.cos(h.root.rotation.y), sy = Math.sin(h.root.rotation.y);
        const phase = Math.floor(clock * 7.5 + i) % 2;
        const steadyBoost = Math.max(0.85, nightBoost);
        // Continuous alternating twin-beacon flash (high/low cadence so beacon never vanishes dark)
        pushHalo(camQuat, hp.x - 5.65 * cy, hp.y + 1.63, hp.z + 5.65 * sy, phase === 0 ? 2.4 : 1.5, 1.0, 0.16, 0.10, (phase === 0 ? 0.92 : 0.45) * steadyBoost);
        pushHalo(camQuat, hp.x - 1.65 * cy, hp.y - 0.46, hp.z + 1.65 * sy, phase === 1 ? 2.0 : 1.2, 1.0, 0.24, 0.12, (phase === 1 ? 0.80 : 0.35) * steadyBoost);
        // Horizontal-stabilizer wingtip navigation lights: red port (-4.85, .32, -1.04), green starboard (-4.85, .32, +1.04)
        pushHalo(camQuat, hp.x - 4.85 * cy - 1.04 * sy, hp.y + 0.32, hp.z + 4.85 * sy - 1.04 * cy, 0.95, 1.0, 0.15, 0.10, 0.62 * steadyBoost);
        pushHalo(camQuat, hp.x - 4.85 * cy + 1.04 * sy, hp.y + 0.32, hp.z + 4.85 * sy + 1.04 * cy, 0.95, 0.18, 1.0, 0.42, 0.62 * steadyBoost);
      }
    }
    for (let i = 0; i < evacuationActors.length; i++) {
      const a = evacuationActors[i];
      if (!a || !a.departure?.visible || !['approach', 'loading', 'ready', 'escort', 'complete'].includes(a.phase)) continue;
      const [ax, ay, az] = a.chopperPos || [];
      if (!Number.isFinite(ax)) continue;
      const dx = camPos ? ax - camPos.x : 0, dy = camPos ? ay - camPos.y : 0, dz = camPos ? az - camPos.z : 0;
      if (camPos && dx * dx + dy * dy + dz * dz > maxHaloDistSq * 2.5) continue;
      const pulse = Math.floor(clock * 9.5 + i * 0.7) % 2;
      const dayVis = Math.max(0.88, nightBoost);
      const yaw = Number.isFinite(a.yaw) ? a.yaw : (a.direction < 0 ? Math.PI : 0);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const isSupport = a.role === 'support';
      if (isSupport) {
        pushHalo(camQuat, ax - 5.65 * cy, ay + 1.63, az + 5.65 * sy, pulse === 0 ? 3.5 : 2.2, 1.0, 0.14, 0.09, (pulse === 0 ? 0.96 : 0.56) * dayVis);
        pushHalo(camQuat, ax - 1.65 * cy, ay - 0.46, az + 1.65 * sy, pulse === 1 ? 2.8 : 1.8, 1.0, 0.24, 0.12, (pulse === 1 ? 0.84 : 0.48) * dayVis);
        if (a.phase === 'approach' || a.phase === 'loading' || a.phase === 'ready') {
          pushHalo(camQuat, ax + 1.35 * cy, ay - 0.62, az - 1.35 * sy, 2.3, 1.0, 0.94, 0.72, 0.80 * dayVis);
        }
      } else {
        // Tandem Chinook: continuous twin dorsal beacons + ventral strobe + sponson navs visible day & night
        pushHalo(camQuat, ax + 2.85 * cy, ay + 2.54, az - 2.85 * sy, a.phase === 'loading' ? (pulse === 0 ? 4.4 : 2.9) : 3.6, 1.0, 0.14, 0.09, (pulse === 0 ? 0.96 : 0.58) * dayVis);
        pushHalo(camQuat, ax - 3.45 * cy, ay + 3.98, az + 3.45 * sy, pulse === 1 ? 3.8 : 2.5, 1.0, 0.18, 0.10, (pulse === 1 ? 0.92 : 0.54) * dayVis);
        pushHalo(camQuat, ax + 0.35 * cy, ay + 0.34, az - 0.35 * sy, 2.7, 1.0, 0.22, 0.10, (pulse === 1 ? 0.84 : 0.44) * dayVis);
        pushHalo(camQuat, ax + 5.38 * cy, ay + 1.02, az - 5.38 * sy, a.phase === 'approach' ? 3.1 : 2.3, 1.0, 0.92, 0.72, 0.78 * dayVis);
        pushHalo(camQuat, ax + 1.45 * cy - 1.52 * sy, ay + 0.96, az - 1.45 * sy - 1.52 * cy, 1.35, 1.0, 0.15, 0.10, 0.74 * dayVis);
        pushHalo(camQuat, ax + 1.45 * cy + 1.52 * sy, ay + 0.96, az - 1.45 * sy + 1.52 * cy, 1.35, 0.18, 1.0, 0.42, 0.74 * dayVis);
      }
      if (a.phase === 'approach' || a.phase === 'loading' || a.phase === 'ready') {
        pushHalo(camQuat, a.landingPoint[0], 0.8, a.landingPoint[2], 4.4, 1.0, 0.12, 0.08, (pulse === 0 ? 0.90 : 0.60) * dayVis);
      }
    }
    // 4. Police Drones, Military Gunships & Fighter Wingtip/Anti-collision Halos
    for (let i = 0; i < policeDrones.length; i++) {
      const d = policeDrones[i];
      if (!d?.model?.root?.visible || d.state === 'crashed') continue;
      const dp = d.model.root.position;
      const blink = Math.floor(clock * 11 + d.id) % 2 === 0;
      pushHalo(camQuat, dp.x, dp.y + 0.38, dp.z, 1.45, blink ? 1.0 : 0.18, blink ? 0.20 : 0.65, blink ? 0.16 : 1.0, 0.88 * Math.max(0.85, nightBoost));
      if (d.chargeTime > 0.08) {
        pushHalo(camQuat, dp.x, dp.y - 0.15, dp.z, 2.2, 0.45, 0.92, 1.0, 0.78);
      }
    }
    for (let i = 0; i < gunships.length; i++) {
      const g = gunships[i];
      if (!g?.root?.visible || g.crashed) continue;
      const gp = g.root.position;
      const cy = Math.cos(g.root.rotation.y), sy = Math.sin(g.root.rotation.y);
      const phase = Math.floor(clock * 8.5 + g.id) % 2;
      pushHalo(camQuat, gp.x - 6.38 * cy, gp.y + 1.88, gp.z + 6.38 * sy, phase === 0 ? 2.8 : 1.8, 1.0, 0.16, 0.10, 0.90 * Math.max(0.82, nightBoost));
      pushHalo(camQuat, gp.x - 0.12 * cy - 2.12 * sy, gp.y + 0.06, gp.z + 0.12 * sy - 2.12 * cy, 1.15, 1.0, 0.14, 0.10, 0.72 * Math.max(0.82, nightBoost));
      pushHalo(camQuat, gp.x - 0.12 * cy + 2.12 * sy, gp.y + 0.06, gp.z + 0.12 * sy + 2.12 * cy, 1.15, 0.18, 1.0, 0.42, 0.72 * Math.max(0.82, nightBoost));
    }
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (!f?.g?.visible) continue;
      const fp = f.g.position;
      const phase = Math.floor(clock * 9 + i) % 2;
      pushHalo(camQuat, fp.x, fp.y + 1.5, fp.z, phase === 0 ? 2.4 : 1.4, 1.0, 0.20, 0.12, 0.80 * Math.max(0.82, nightBoost));
    }

    if (haloMesh.count > 0) {
      haloMesh.instanceMatrix.clearUpdateRanges?.();
      haloMesh.instanceMatrix.addUpdateRange?.(0, haloMesh.count * 16);
      haloMesh.instanceMatrix.needsUpdate = true;
      haloColors.clearUpdateRanges?.();
      haloColors.addUpdateRange?.(0, haloMesh.count * 3);
      haloColors.needsUpdate = true;
      haloAlphas.clearUpdateRanges?.();
      haloAlphas.addUpdateRange?.(0, haloMesh.count);
      haloAlphas.needsUpdate = true;
    }
    lastLodStats = { lod0, lod1, lod2, activeHalos: haloMesh.count, visibleParked, totalParked: parkedCars.length, visibleBlockades };
  }

  function setEnabled(on) {
    if(isEnabled&&!on)reset();
    isEnabled = Boolean(on);
    root.visible = isEnabled;
    if (!isEnabled) haloMesh.count = 0;
  }

  function setQuality(q) {
    qualityTier = q || 'balanced';
  }

  function reset() {
    haloMesh.count = 0;clock=0;
    lastLodStats={lod0:0,lod1:0,lod2:0,activeHalos:0,visibleParked:0,totalParked:0,visibleBlockades:0};
  }

  function stats() {
    return {
      enabled: isEnabled,
      quality: qualityTier,
      furnitureDrawCalls: isEnabled ? (curbFurniture?.meshes?.length ?? 0) : 0,
      ...lastLodStats
    };
  }

  return {
    root,
    update,
    setEnabled,
    setQuality,
    reset,
    warmupObjects: () => isEnabled ? [haloMesh, ...(curbFurniture?.meshes ?? [])] : [],
    dispose() {
      curbFurniture?.dispose();
      root.removeFromParent();
      haloGeo.dispose();
      haloMat.dispose();
    },
    stats
  };
}
