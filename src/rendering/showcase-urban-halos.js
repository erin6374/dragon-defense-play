import * as THREE from 'three';

// Selected AG pooled halo presentation; geometry and traffic ownership remain with DD-10/H01.
export function createUrbanLifeRealism(scene, { enabled = false, quality = 'balanced' } = {}) {
  let isEnabled = Boolean(enabled);
  let qualityTier = quality || 'balanced';
  let clock = 0;

  const root = new THREE.Group();
  root.name = 'urban-life-realism-exp';
  root.visible = isEnabled;
  scene.add(root);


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

  function update(dt, { camera, darkness = 0, cars = [], parkedCars = [], helicopters = [], policeBlockades = [], blockadeVisible = false } = {}) {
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

    // 3. Helicopter anti-collision strobes & blurred rotor RPM sync
    for (let i = 0; i < helicopters.length; i++) {
      const h = helicopters[i];
      if (!h || !h.root || !h.root.visible) continue;
      if (!h.crashing && !h.retired && (!camPos||h.root.position.distanceToSquared(camPos)<=maxHaloDistSq) && (Math.floor(clock * 7.5 + i) % 2 === 0)) {
        const hp = h.root.position;
        pushHalo(camQuat, hp.x, hp.y + 1.15, hp.z, 1.9, 1.0, 0.18, 0.12, 0.75 * nightBoost);
      }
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
      furnitureDrawCalls:0,
      ...lastLodStats
    };
  }

  return {
    root,
    update,
    setEnabled,
    setQuality,
    reset,
    warmupObjects:()=>isEnabled?[haloMesh]:[],
    dispose(){root.removeFromParent();haloGeo.dispose();haloMat.dispose();},
    stats
  };
}
