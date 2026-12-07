import * as THREE from 'three';

const CROSS_X = [-270, -102, 78, 256];
const SHELTER_XS = [-218, -68, 29, 192];
const HYDRANT_XS = [-256, -116, -88, -22, 22, 64, 92, 242];
const MAILBOX_XS = [-198, -53, 60, 168];

const EXTRA_PARKED_SPECS = Object.freeze([
  { x: -195, z: 7.3, style: 'crossover', length: 4.15, hex: 0x3b4e63 },
  { x: -148, z: 25.8, style: 'wagon', length: 4.2, hex: 0x7c362e },
  { x: -82, z: 7.3, style: 'sedan', length: 3.85, hex: 0xd4d2ca },
  { x: -64, z: 25.8, van: true, length: 4.75, hex: 0xebeae4 },
  { x: 46, z: 7.3, style: 'crossover', length: 4.2, hex: 0x26323a },
  { x: 50, z: 25.8, style: 'sedan', length: 3.9, hex: 0x5c6f65 },
  { x: 112, z: 7.3, van: true, length: 4.8, hex: 0x385778 },
  { x: 132, z: 25.8, style: 'crossover', length: 4.1, hex: 0x8a483a },
  { x: 176, z: 7.3, style: 'sedan', length: 3.95, hex: 0x454952 },
  { x: 214, z: 25.8, style: 'wagon', length: 4.25, hex: 0xb6ab96 }
]);

export function getExtraParkedVehicleSpecs() {
  return EXTRA_PARKED_SPECS;
}

/**
 * Builds instanced Philadelphia North Broad sidewalk furniture (SEPTA bus shelters,
 * red/silver fire hydrants, USPS blue mailboxes, honor news boxes & bike racks)
 * inside 6 static InstancedMesh draws with zero crosswalk overlap.
 */
function buildPhiladelphiaStreetFurniture(parent) {
  const furnitureGroup = new THREE.Group();
  furnitureGroup.name = 'philadelphia-urban-furniture';
  parent.add(furnitureGroup);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);

  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x222a32, roughness: 0.45, metalness: 0.68 });
  const shelterGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x6ba0b8, roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.56, clearcoat: 1.0, depthWrite: false
  });
  const hydrantRedMat = new THREE.MeshStandardMaterial({ color: 0xb8221e, roughness: 0.36, metalness: 0.35 });
  const silverCapMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d8, roughness: 0.28, metalness: 0.78 });
  const uspsBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e4b8a, roughness: 0.42, metalness: 0.25 });
  const septaSignMat = new THREE.MeshStandardMaterial({ color: 0x163d72, emissive: 0x0b2244, emissiveIntensity: 0.35, roughness: 0.32 });

  const steelItems = [];
  const glassItems = [];
  const redItems = [];
  const silverItems = [];
  const blueItems = [];
  const totemItems = [];

  const pushBox = (list, x, y, z, sx, sy, sz, ry = 0) => list.push({ x, y, z, sx, sy, sz, ry });

  // 1. SEPTA Bus Shelters along North Broad sidewalk bays (z = 5.65..6.23, clear of building stoops & crosswalks)
  for (const sx of SHELTER_XS) {
    const zBase = 5.65;
    // Left & right support posts + roof fascia + bench seat
    pushBox(steelItems, sx - 1.85, 1.15, zBase, 0.11, 2.3, 0.11);
    pushBox(steelItems, sx + 1.85, 1.15, zBase, 0.11, 2.3, 0.11);
    pushBox(steelItems, sx, 2.34, zBase + 0.58, 4.15, 0.12, 1.68); // cantilever roof
    pushBox(steelItems, sx, 0.50, zBase + 0.32, 2.8, 0.09, 0.46); // transit bench seat
    pushBox(steelItems, sx - 1.1, 0.26, zBase + 0.32, 0.10, 0.46, 0.40);
    pushBox(steelItems, sx + 1.1, 0.26, zBase + 0.32, 0.10, 0.46, 0.40);
    // Smoked windscreen back glass + side glass
    pushBox(glassItems, sx, 1.24, zBase - 0.04, 3.6, 1.85, 0.05);
    pushBox(glassItems, sx - 1.85, 1.24, zBase + 0.55, 0.05, 1.85, 1.15);
    // SEPTA Blue/Red Transit Stop Totem Pole
    pushBox(steelItems, sx + 2.55, 1.35, 6.25, 0.10, 2.7, 0.10);
    pushBox(totemItems, sx + 2.55, 2.35, 6.25, 0.48, 0.72, 0.08);
    pushBox(redItems, sx + 2.55, 2.60, 6.25, 0.50, 0.11, 0.10);
  }

  // 2. Philadelphia Red & Silver Curb Fire Hydrants near cross streets & midblock aprons
  for (const hx of HYDRANT_XS) {
    const zCurb = 6.75;
    pushBox(redItems, hx, 0.34, zCurb, 0.16, 0.68, 0.16);
    pushBox(silverItems, hx, 0.72, zCurb, 0.19, 0.12, 0.19);
    pushBox(silverItems, hx, 0.48, zCurb, 0.34, 0.10, 0.10); // side nozzles
  }

  // 3. USPS Blue Collection Mailboxes & Bike Racks
  for (const mx of MAILBOX_XS) {
    const zWalk = 5.95;
    pushBox(blueItems, mx, 0.54, zWalk, 0.62, 1.08, 0.58);
    pushBox(redItems, mx, 0.88, zWalk, 0.64, 0.12, 0.60);
    // Adjacent steel bike rack hoop
    pushBox(steelItems, mx + 1.6, 0.42, zWalk, 0.07, 0.84, 0.07);
    pushBox(steelItems, mx + 2.3, 0.42, zWalk, 0.07, 0.84, 0.07);
    pushBox(steelItems, mx + 1.95, 0.82, zWalk, 0.77, 0.07, 0.07);
  }

  const dummy = new THREE.Object3D();
  const makeBatch = (name, geo, mat, items) => {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    mesh.name = name;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.ry || 0, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    furnitureGroup.add(mesh);
    return mesh;
  };

  makeBatch('urban-furniture-steel', boxGeo, darkSteelMat, steelItems);
  makeBatch('urban-furniture-glass', boxGeo, shelterGlassMat, glassItems);
  makeBatch('urban-furniture-hydrants', cylGeo, hydrantRedMat, redItems);
  makeBatch('urban-furniture-silver', cylGeo, silverCapMat, silverItems);
  makeBatch('urban-furniture-usps', boxGeo, uspsBlueMat, blueItems);
  makeBatch('urban-furniture-totems', boxGeo, septaSignMat, totemItems);

  return {
    group: furnitureGroup,
    drawCalls: 6,
    shelters: SHELTER_XS.length,
    hydrants: HYDRANT_XS.length,
    mailboxes: MAILBOX_XS.length
  };
}

/**
 * Coordinates enhanced Philadelphia vehicle/pedestrian visual lighting, pooled emergency strobe flares,
 * distance LOD culling, and sidewalk street furniture without adding individual PointLights or modifying DD-08 logic.
 */
export function createUrbanLifeRealism(scene, { enabled = true, quality = 'balanced' } = {}) {
  let isEnabled = Boolean(enabled);
  let qualityTier = quality || 'balanced';
  let clock = 0;

  const root = new THREE.Group();
  root.name = 'urban-life-realism-exp';
  root.visible = isEnabled;
  scene.add(root);

  const furniture = buildPhiladelphiaStreetFurniture(root);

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

  function propCullDistance() {
    if (qualityTier === 'mobile') return 75;
    if (qualityTier === 'balanced') return 105;
    return 150;
  }

  function update(dt, { camera, darkness = 0, cars = [], parkedCars = [], helicopters = [], policeBlockades = [], blockadeVisible = false } = {}) {
    root.visible = isEnabled;
    const camPos = camera ? camera.position : null;
    const camQuat = camera ? camera.quaternion : null;
    const propCullDist = propCullDistance();

    // Update static parked car distance culling (restores non-destroyed visibility cleanly when disabled)
    let visibleParked = 0;
    for (let i = 0; i < parkedCars.length; i++) {
      const p = parkedCars[i];
      if (!p?.root) continue;
      if (p.destroyed) {
        p.root.visible = false;
        continue;
      }
      const show = !isEnabled || !camPos || Math.abs(p.root.position.x - camPos.x) <= propCullDist;
      p.root.visible = show;
      if (show) visibleParked++;
    }

    if (!isEnabled) {
      haloMesh.count = 0;
      for (let i = 0; i < policeBlockades.length; i++) {
        const b = policeBlockades[i];
        if (b?.cruiser) b.cruiser.visible = true;
        if (b?.barrier) b.barrier.visible = true;
      }
      lastLodStats = { lod0: 0, lod1: 0, lod2: 0, activeHalos: 0, visibleParked, totalParked: parkedCars.length, visibleBlockades: blockadeVisible ? policeBlockades.length : 0 };
      return;
    }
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
      if (!withinDetail && c.root.userData?.headlightBeam?.visible) {
        c.root.userData.headlightBeam.visible = false;
      }
      const yaw = c.root.rotation.y || 0;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      _fwd.set(cosY, 0, -sinY);
      _right.set(sinY, 0, cosY);

      if (c.emergency && !c.destroyed && !c.frozen) {
        // Animate individual physical lightbar pods if present
        const phase = Math.floor((clock + i * 0.17) * 9.5) % 2;
        const pods = c.root.userData?.beacons;
        if (pods && pods.length >= 2) {
          if (c.police) {
            if (pods[0]?.material) pods[0].material.emissiveIntensity = phase === 0 ? 3.2 : 0.35;
            if (pods[1]?.material) pods[1].material.emissiveIntensity = phase === 1 ? 3.2 : 0.35;
            if (pods[2]?.material) pods[2].material.emissiveIntensity = (Math.floor(clock * 14) % 3 === 0) ? 2.4 : 0.4;
          } else {
            if (pods[0]?.material) pods[0].material.emissiveIntensity = phase === 0 ? 3.2 : 0.4;
            if (pods[1]?.material) pods[1].material.emissiveIntensity = phase === 1 ? 3.2 : 0.4;
            if (pods[2]?.material) pods[2].material.emissiveIntensity = phase === 0 ? 0.5 : 2.8;
          }
        }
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
      if (withinDetail && darkness > 0.16 && !c.bike) {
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
        const inRange = !camPos || Math.abs(cp.x - camPos.x) <= propCullDist;
        b.cruiser.visible = inRange;
        if (b.barrier) b.barrier.visible = inRange;
        if (!inRange) continue;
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
      if (h.root.userData?.rotorBlurDisc) {
        const rpmScale = h.crashing ? 0.08 : 0.24;
        h.root.userData.rotorBlurDisc.material.uniforms.uOpacity.value = rpmScale;
      }
      if (!h.crashing && (Math.floor(clock * 7.5 + i) % 2 === 0)) {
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
    isEnabled = Boolean(on);
    root.visible = isEnabled;
    if (!isEnabled) haloMesh.count = 0;
  }

  function setQuality(q) {
    qualityTier = q || 'balanced';
  }

  function reset() {
    haloMesh.count = 0;
  }

  function stats() {
    return {
      enabled: isEnabled,
      quality: qualityTier,
      furnitureDrawCalls: isEnabled ? furniture.drawCalls : 0,
      shelters: furniture.shelters,
      hydrants: furniture.hydrants,
      mailboxes: furniture.mailboxes,
      ...lastLodStats
    };
  }

  return {
    root,
    update,
    setEnabled,
    setQuality,
    reset,
    stats
  };
}
