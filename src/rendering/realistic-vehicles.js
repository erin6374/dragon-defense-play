// Original procedural assets: proportioned Philadelphia vehicles, aircraft, and pedestrians.
// Shared cached geometries & PBR materials preserve instancing and batchVehicleVisuals compatibility.
const caches = new WeakMap();

const HEADLIGHT_BEAM_VERT = 'varying vec2 beamUV;void main(){beamUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const HEADLIGHT_BEAM_FRAG = `varying vec2 beamUV;uniform float strength;
     void main(){float reach=beamUV.x;float lateral=abs(beamUV.y-.5);
      float width=mix(.14,.48,reach);float edge=1.-smoothstep(width*.35,width,lateral);
      float fade=smoothstep(0.,.06,reach)*pow(1.-reach,1.55);
      gl_FragColor=vec4(1.,.88,.64,edge*fade*strength);}`;
const ROTOR_DISC_VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const ROTOR_DISC_FRAG = `varying vec2 vUv;uniform float uOpacity;
      void main(){float r=length((vUv-0.5)*2.0);if(r>1.0||r<0.12)discard;
      float ring=smoothstep(0.12,0.45,r)*smoothstep(1.0,0.72,r);
      float tipRing=exp(-pow((r-0.94)/0.05,2.0))*0.45;
      gl_FragColor=vec4(0.76,0.80,0.84,(ring*0.42+tipRing)*uOpacity);}`;
const SEARCHLIGHT_CONE_VERT = `varying vec2 vUv;
      varying float vFresnel;
      void main(){
        vUv=uv;
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        vec3 n=normalize(normalMatrix*normal);
        vFresnel=pow(clamp(abs(dot(n,normalize(-mv.xyz))),0.0,1.0),1.35);
        gl_Position=projectionMatrix*mv;
      }`;
const SEARCHLIGHT_CONE_FRAG = `varying vec2 vUv;
      varying float vFresnel;
      uniform float uOpacity;
      void main(){
        float axial=smoothstep(0.0,0.72,vUv.y)*smoothstep(1.0,0.88,vUv.y);
        float a=axial*vFresnel*uOpacity;
        if(a<0.005)discard;
        gl_FragColor=vec4(0.86,0.95,1.0,a);
      }`;

function kit(T) {
  if (caches.has(T)) return caches.get(T);
  const mats = new Map();
  const geo = new Map();
  const mat = (c, metal = 0.15, rough = 0.55, emissive = 0, emissiveIntensity = 1) => {
    const k = [c, metal, rough, emissive, emissiveIntensity].join();
    if (!mats.has(k)) {
      mats.set(k, new T.MeshStandardMaterial({
        color: c,
        metalness: metal,
        roughness: rough,
        ...(emissive ? { emissive, emissiveIntensity } : {})
      }));
    }
    return mats.get(k);
  };
  const basicMat = (c, opacity = 1, doubleSide = false) => {
    const k = `basic:${c}:${opacity}:${doubleSide ? 1 : 0}`;
    if (!mats.has(k)) {
      mats.set(k, new T.MeshBasicMaterial({
        color: c,
        ...(doubleSide ? { side: T.DoubleSide } : {}),
        ...(opacity < 1 ? { transparent: true, opacity, depthWrite: false } : {})
      }));
    }
    return mats.get(k);
  };
  const carPaint = (c) => {
    const k = 'paint:' + c;
    if (!mats.has(k)) {
      const m = new T.MeshStandardMaterial({
        color: c,
        metalness: 0.26,
        roughness: 0.36,
        envMapIntensity: 0.45
      });
      mats.set(k, m);
    }
    return mats.get(k);
  };
  const glassMat = (c = 0x162632, opacity = 0.92) => {
    const k = `glass:${c}:${opacity}`;
    if (!mats.has(k)) {
      mats.set(k, new T.MeshStandardMaterial({
        color: c,
        metalness: 0.52,
        roughness: 0.12,
        envMapIntensity: 0.85,
        transparent: opacity < 1,
        opacity
      }));
    }
    return mats.get(k);
  };
  const sphere = new T.SphereGeometry(1, 20, 14);
  const box = new T.BoxGeometry(1, 1, 1);
  geo.set('beamPlane', new T.PlaneGeometry(10.5, 4.1));
  const blurDiscGeo = new T.CircleGeometry(4.45, 28);
  blurDiscGeo.rotateX(-Math.PI / 2);
  geo.set('rotorBlurDisc', blurDiscGeo);
  const searchConeGeo = new T.CylinderGeometry(0.22, 5.4, 36, 20, 1, true);
  searchConeGeo.translate(0, -18, 0);
  geo.set('searchlightCone', searchConeGeo);

  function part(g, geometry, m, x, y, z, sx = 1, sy = 1, sz = 1) {
    const o = new T.Mesh(geometry, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    g.add(o);
    return o;
  }
  const block = (g, m, x, y, z, w, h, d) => part(g, box, m, x, y, z, w, h, d);
  const oval = (g, m, x, y, z, w, h, d) => part(g, sphere, m, x, y, z, w, h, d);
  function rod(g, m, a, b, r = 0.05) {
    const av = new T.Vector3(...a);
    const bv = new T.Vector3(...b);
    const v = bv.clone().sub(av);
    const len = Math.max(0.001, v.length());
    const key = r + ':c';
    if (!geo.has(key)) geo.set(key, new T.CylinderGeometry(r, r, 1, 12));
    const o = part(g, geo.get(key), m, ...av.clone().add(bv).multiplyScalar(0.5).toArray(), 1, len, 1);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    return o;
  }
  function profile(g, m, points, width, bevel = 0.055) {
    const key = JSON.stringify([points, width, bevel]);
    if (!geo.has(key)) {
      const shape = new T.Shape();
      points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
      shape.closePath();
      const e = new T.ExtrudeGeometry(shape, {
        depth: width,
        bevelEnabled: bevel > 0,
        bevelSegments: 3,
        steps: 1,
        bevelSize: bevel,
        bevelThickness: bevel,
        curveSegments: 10
      });
      e.translate(0, 0, -width / 2);
      geo.set(key, e);
    }
    return part(g, geo.get(key), m, 0, 0, 0);
  }
  const result = { mat, basicMat, carPaint, glassMat, part, block, oval, rod, profile, geo, mats, sphere, box };
  caches.set(T, result);
  return result;
}

const modelResources = new WeakMap();
export function captureVehicleResources(T, root) {
  const k = kit(T);
  const shared = new Set([k.sphere, k.box, ...k.geo.values(), ...k.mats.values()]);
  let owned = modelResources.get(root);
  if (!owned) {
    owned = new Set();
    modelResources.set(root, owned);
  }
  root.traverse((node) => {
    if (!node.isMesh && !node.isLine && !node.isSprite) return;
    if (node.geometry && !shared.has(node.geometry)) owned.add(node.geometry);
    for (const m of [node.material].flat()) if (m && !shared.has(m)) owned.add(m);
  });
  return owned.size;
}

export function releaseVehicleResources(root) {
  const owned = modelResources.get(root);
  if (!owned) return 0;
  modelResources.delete(root);
  for (const resource of owned) resource.dispose?.();
  return owned.size;
}

export function buildRoadVehicle(T, root, o) {
  const k = kit(T);
  const { mat, basicMat, carPaint, glassMat, block, oval, rod, profile, part, geo } = k;
  const L = o.length;
  const isEmergency = Boolean(o.police || o.fireTruck || o.ambulance || o.emergency);
  const body = o.military || o.garbage ? mat(o.bodyHex, 0.18, 0.62) : carPaint(o.bodyHex);
  const chrome = mat(0xc2c8cc, 0.85, 0.22);
  const alloy = mat(0x9ca4ac, 0.78, 0.28);
  const rubber = mat(0x16181c, 0.04, 0.94);
  const darkTrim = mat(0x1e2329, 0.14, 0.72);
  const ppdNavy = carPaint(0x132c58);
  const ppdGold = mat(0xd4a438, 0.55, 0.32);
  const pfdRed = carPaint(0xb61e1c);
  const septaBlue = carPaint(0x174172);
  const septaRed = carPaint(0xbe2628);
  const white = carPaint(0xf0f0ea);
  const cargoGrey = mat(0xdedcd5, 0.18, 0.58);
  const glass = glassMat(0x182a38, 0.94);
  const interiorDark = mat(0x14171c, 0.05, 0.92);
  const plateMat = mat(0xf3f2e8, 0.08, 0.5);
  const busGlass = mat(0x283e4d, 0.35, 0.16, 0xe8be72, 0.14);

  const brakes = [];
  const tailDim = mat(0x781414, 0.1, 0.32);
  const tailBright = mat(0xff3426, 0.08, 0.18, 0xff2214, 2.4);
  const amberLamp = mat(0xffaa22, 0.08, 0.22, 0xff8c10, 0.55);
  const frontSteer = [];
  const beacons = [];

  const wheel = (x, z, r = 0.42, dual = false) => {
    const tireWidth = dual ? 0.36 : 0.24;
    const wKey = `wheel:${r}:${tireWidth}`;
    const rimKey = `rim:${r}:${tireWidth}`;
    const capKey = `cap:${r}:${tireWidth}`;
    if (!geo.has(wKey)) geo.set(wKey, new T.CylinderGeometry(r, r, tireWidth, 20));
    if (!geo.has(rimKey)) geo.set(rimKey, new T.CylinderGeometry(r * 0.58, r * 0.58, tireWidth + 0.015, 16));
    if (!geo.has(capKey)) geo.set(capKey, new T.CylinderGeometry(r * 0.24, r * 0.24, tireWidth + 0.03, 12));
    const front = x > 0 && !o.bike && !o.staticParked;
    const pivot = front ? new T.Group() : root;
    if (front) {
      pivot.position.set(x, 0, z);
      root.add(pivot);
      frontSteer.push(pivot);
    }
    const px = front ? 0 : x;
    const pz = front ? 0 : z;
    const w = part(pivot, geo.get(wKey), rubber, px, r, pz);
    w.rotation.x = Math.PI / 2;
    const hub = part(pivot, geo.get(rimKey), alloy, px, r, pz);
    hub.rotation.x = Math.PI / 2;
    const cap = part(pivot, geo.get(capKey), darkTrim, px, r, pz);
    cap.rotation.x = Math.PI / 2;
  };

  if (o.bike) {
    for (const x of [-1, 1]) wheel(x, 0, 0.42);
    rod(root, chrome, [-1, 0.44, 0], [0.1, 1.05, 0], 0.055);
    rod(root, chrome, [0.1, 1.05, 0], [0.95, 0.44, 0], 0.055);
    oval(root, body, 0.05, 0.86, 0, 0.65, 0.24, 0.24);
    block(root, darkTrim, -0.45, 1.02, 0, 0.58, 0.14, 0.38);
    rod(root, chrome, [0.75, 0.55, 0], [0.82, 1.45, 0], 0.055);
    rod(root, chrome, [0.82, 1.45, -0.32], [0.82, 1.45, 0.32], 0.035);
    const rider = buildPerson(T, 2);
    rider.position.set(-0.18, 0.36, 0);
    rider.scale.setScalar(0.84);
    root.add(rider);
    return { brakes, tailDim, tailBright, beacon: null, beacons };
  }

  const heavy = o.bus || o.truck || o.fireTruck || o.ambulance;
  const top = o.fireTruck ? 2.48 : o.bus ? 2.68 : heavy ? 2.38 : o.van ? 1.98 : 1.46;

  if (o.fireTruck) {
    // Philadelphia Fire Department Engine / Aerial Ladder
    profile(root, pfdRed, [[-L / 2, 0.54], [L / 2, 0.54], [L / 2, 1.88], [L / 2 - 0.32, 2.46], [L / 2 - 2.35, 2.46], [L / 2 - 2.6, 1.98], [-L / 2, 1.98]], 1.82, 0.045);
    block(root, white, L / 2 - 1.32, 2.46, 0, 2.1, 0.14, 1.88);
    block(root, chrome, L / 2 + 0.07, 0.58, 0, 0.24, 0.22, 1.94); // extended pump front bumper
    block(root, darkTrim, 0, 0.48, 0, L * 0.94, 0.14, 1.72);
    for (const z of [-0.97, 0.97]) {
      block(root, white, 0, 1.08, z, L - 0.35, 0.14, 0.03);
      block(root, ppdGold, 0, 0.99, z * 1.005, L - 0.35, 0.05, 0.03); // PFD gold stripe
      block(root, glass, L / 2 - 1.24, 2.02, z, 1.85, 0.50, 0.03);
      for (let bay = 0; bay < 4; bay++) {
        const bx = -L / 2 + 0.65 + bay * 0.92;
        block(root, chrome, bx, 1.34, z, 0.78, 0.88, 0.035);
        for (let slat = 0; slat < 5; slat++) block(root, darkTrim, bx, 1.02 + slat * 0.13, z * 1.02, 0.72, 0.015, 0.02);
      }
      for (let outlet = 0; outlet < 3; outlet++) oval(root, chrome, 0.75, 1.15 + outlet * 0.19, z * 1.03, 0.08, 0.08, 0.04);
    }
    for (const z of [-0.62, 0.62]) rod(root, chrome, [-L / 2 + 0.4, 2.18, z], [0.2, 2.18, z], 0.085);
    if (o.ladder) {
      const ladder = new T.Group();
      ladder.position.set(-1.2, 2.38, 0);
      root.add(ladder);
      for (let stage = 0; stage < 3; stage++) {
        const half = 0.48 - stage * 0.09;
        for (const z of [-half, half]) {
          rod(ladder, chrome, [-2, stage * 0.14, z], [4.5 - stage * 0.5, stage * 0.14, z], 0.05);
          rod(ladder, chrome, [-2, 0.34 + stage * 0.14, z], [4.5 - stage * 0.5, 0.34 + stage * 0.14, z], 0.04);
        }
        for (let rung = -2; rung < 4.5 - stage * 0.5; rung += 0.42) {
          rod(ladder, chrome, [rung, stage * 0.14, -half], [rung, stage * 0.14, half], 0.03);
        }
      }
      root.userData.ladder = ladder;
    } else {
      for (let hose = 0; hose < 5; hose++) rod(root, mat(0xc8b58c), [-L / 2 + 0.5, 2.14, -0.6 + hose * 0.27], [0.1, 2.14, -0.6 + hose * 0.27], 0.10);
      rod(root, chrome, [1, 2.12, 0], [1, 2.66, 0], 0.12);
      rod(root, chrome, [1, 2.66, 0], [1.7, 2.82, 0], 0.11);
    }
  } else if (o.ambulance) {
    // Type I Modular PFD Medic Ambulance: Distinct Forward Truck Cab + Taller Square EMS Box
    const cabFront = L / 2;
    const cabBack = L / 2 - 2.35;
    profile(root, white, [[cabBack, 0.52], [cabFront, 0.52], [cabFront, 1.05], [cabFront - 0.52, 1.18], [cabFront - 0.85, 1.98], [cabBack, 1.98]], 1.72, 0.04);
    // Modular Rear EMS Patient Box (wider 1.98m, cleanly visible outside shell)
    block(root, white, (cabBack - L / 2) / 2, 1.48, 0, L - 2.48, 1.88, 1.96);
    block(root, darkTrim, 0, 0.48, 0, L * 0.94, 0.15, 1.86);
    for (const z of [-1.00, 1.00]) {
      // PFD Red & Gold EMS Striping + Exposed Medical Cross Emblem
      block(root, pfdRed, (cabBack - L / 2) / 2, 0.96, z, L - 2.52, 0.18, 0.03);
      block(root, ppdGold, (cabBack - L / 2) / 2, 1.08, z, L - 2.52, 0.055, 0.03);
      block(root, pfdRed, -0.85, 1.56, z * 1.01, 0.18, 0.62, 0.03);
      block(root, pfdRed, -0.85, 1.56, z * 1.01, 0.62, 0.18, 0.03);
      // Cab side window & door trim (clear outside 0.86+0.04=0.90 bevel)
      block(root, glass, L / 2 - 1.38, 1.52, z * 0.925, 0.86, 0.52, 0.035);
    }
    // Box rear doors & amber/red warning flashers
    block(root, darkTrim, -L / 2 - 0.02, 1.42, 0, 0.035, 1.54, 1.32);
    block(root, pfdRed, -L / 2 - 0.025, 0.82, 0, 0.035, 0.22, 1.88);
    // Front EMS Windshield (clear outside beveled nose slope)
    const cabScreen = block(root, glass, cabFront - 0.62, 1.58, 0, 0.045, 0.68, 1.56);
    cabScreen.rotation.z = 0.50;
  } else if (o.bus) {
    // SEPTA 40ft Urban Transit Bus: authentic white upper, navy skirt, crimson stripe, amber route sign, roof HVAC
    profile(root, septaBlue, [[-L / 2, 0.48], [L / 2, 0.48], [L / 2, 1.38], [L / 2 - 0.14, top], [-L / 2 + 0.1, top], [-L / 2, top - 0.18]], 1.82, 0.04);
    block(root, white, 0, 1.98, 0, L - 0.22, 1.18, 1.86); // clean white upper transit body
    block(root, darkTrim, 0, 0.44, 0, L * 0.96, 0.14, 1.80);
    // Amber LED route header above panoramic front windscreen
    const destSign = new T.Mesh(k.box, basicMat(0xffcc44));
    destSign.position.set(L / 2 - 0.02, top - 0.20, 0);
    destSign.scale.set(0.05, 0.19, 1.18);
    root.add(destSign);
    const busScreen = block(root, glass, L / 2 + 0.06, top - 0.82, 0, 0.055, 0.92, 1.66);
    busScreen.rotation.z = 0.14;
    block(root, darkTrim, L / 2 + 0.09, top - 0.82, 0, 0.025, 0.94, 0.045); // center mullion
    for (const z of [-0.97, 0.97]) {
      block(root, septaRed, 0, 1.36, z, L - 0.14, 0.11, 0.035);
      block(root, septaBlue, 0, 1.24, z, L - 0.14, 0.12, 0.035);
      for (let x = -L / 2 + 0.72; x < L / 2 - 0.48; x += 0.92) {
        block(root, busGlass, x, 2.02, z, 0.78, 0.74, 0.028);
        block(root, darkTrim, x + 0.44, 2.02, z * 1.01, 0.06, 0.78, 0.035);
      }
    }
    // Roof HVAC pods
    block(root, cargoGrey, -0.5, top + 0.13, 0, 2.4, 0.22, 1.08);
    block(root, darkTrim, 1.8, top + 0.10, 0, 0.9, 0.16, 0.86);
  } else if (o.truck || o.garbage) {
    // Two-piece Cab + Box Cargo / Municipal Sanitation Body
    const cabFront = L / 2;
    const cabBack = L / 2 - 2.05;
    const cabCol = o.garbage ? carPaint(0x3a6e4c) : white;
    const boxCol = o.garbage ? mat(0x467c5a, 0.15, 0.65) : cargoGrey;
    profile(root, cabCol, [[cabBack, 0.50], [cabFront, 0.50], [cabFront, 1.30], [cabFront - 0.35, 2.18], [cabBack, 2.18]], 1.72, 0.04);
    block(root, boxCol, (cabBack - L / 2) / 2 - 0.04, 1.54, 0, L - 2.16, 1.98, 1.92);
    block(root, darkTrim, 0, 0.48, 0, L * 0.94, 0.14, 1.78);
    if (!o.garbage) {
      // Delivery stripe & clearance amber markers
      for (const z of [-0.97, 0.97]) {
        block(root, carPaint(o.bodyHex), (cabBack - L / 2) / 2, 1.48, z, L - 2.35, 0.34, 0.025);
        block(root, glass, cabFront - 1.10, 1.68, z * 0.95, 0.76, 0.50, 0.035);
      }
      for (const z of [-0.72, 0.72]) block(root, amberLamp, cabBack - 0.2, 2.54, z, 0.12, 0.08, 0.14);
    }
    const tScreen = block(root, glass, cabFront - 0.06, 1.70, 0, 0.05, 0.68, 1.52);
    tScreen.rotation.z = 0.24;
  } else if (o.van) {
    // Delivery Sprinter / Cargo Van with sloped hood
    profile(root, body, [[-L / 2, 0.46], [L / 2, 0.46], [L / 2, 1.02], [L / 2 - 0.78, 1.15], [L / 2 - 1.32, top], [-L / 2 + 0.12, top], [-L / 2, top - 0.18]], 1.74, 0.05);
    block(root, darkTrim, 0, 0.44, 0, L * 0.94, 0.13, 1.72);
    for (const z of [-0.94, 0.94]) {
      block(root, glass, L / 2 - 1.54, top - 0.42, z, 0.98, 0.52, 0.035);
      block(root, darkTrim, -0.45, 0.98, z * 1.005, L * 0.48, 0.06, 0.03);
    }
    const vScreen = block(root, glass, L / 2 - 0.96, 1.56, 0, 0.05, 0.70, 1.50);
    vScreen.rotation.z = 0.54;
  } else {
    // Refined Civilian Sedans, SUVs/Crossovers, Station Wagons & Philadelphia Police Cruisers
    const isCrossover = o.style === 'crossover';
    const isWagon = o.style === 'wagon';
    const cabin = isCrossover ? 1.74 : 1.45;
    const hoodX = L * 0.17;
    const rearRoofX = isWagon || isCrossover ? -L / 2 + 0.34 : -L * 0.27;
    const paintBody = o.police ? white : body;

    profile(root, paintBody, [[-L / 2, 0.44], [L / 2, 0.44], [L / 2, 0.84], [L / 2 - 0.48, 0.98], [hoodX + 0.48, 1.04], [hoodX, cabin], [rearRoofX, cabin], [-L / 2 + 0.05, 1.00], [-L / 2, 0.84]], 1.66, 0.055);
    // Dark lower rockers & bumper aprons
    block(root, darkTrim, 0, 0.42, 0, L * 0.94, 0.11, 1.68);
    // Subtle dark interior cabin core behind glass
    block(root, interiorDark, -0.18, cabin - 0.24, 0, 1.25, 0.38, 1.38);

    if (o.police) {
      // Philadelphia Police Cruiser: Navy hood/doors/trunk accents + Gold beltline + Push bumper
      block(root, ppdNavy, L / 2 - 0.65, 0.96, 0, 1.15, 0.14, 1.62); // navy hood
      for (const z of [-0.898, 0.898]) {
        block(root, ppdNavy, 0.0, 0.72, z, L * 0.62, 0.36, 0.025);
        block(root, ppdGold, -0.02, 0.91, z * 1.005, L * 0.68, 0.055, 0.025);
        // A-pillar patrol spotlight
        oval(root, darkTrim, L / 2 - 1.22, 1.20, z * 1.05, 0.14, 0.12, 0.12);
      }
      // Heavy steel push bumper
      block(root, darkTrim, L / 2 + 0.14, 0.62, 0, 0.18, 0.36, 0.92);
    }

    if (isWagon || isCrossover) {
      for (const z of [-0.58, 0.58]) rod(root, chrome, [-1.28, cabin + 0.09, z], [0.15, cabin + 0.09, z], 0.024);
    }
    for (const z of [-0.896, 0.896]) {
      profile(root, glass, [[rearRoofX - 0.20, 1.04], [rearRoofX + 0.10, cabin - 0.07], [hoodX - 0.04, cabin - 0.07], [hoodX + 0.42, 1.04]], 0.020, 0.0).position.z = z;
      block(root, darkTrim, -0.32, (1.04 + cabin) * 0.5, z * 1.012, 0.075, cabin - 1.06, 0.03); // B-pillar
      block(root, chrome, -0.46, 0.93, z * 1.015, 0.18, 0.032, 0.025); // door handle
    }
    const tall = isCrossover;
    const screen = block(root, glass, hoodX + 0.30, tall ? 1.38 : 1.28, 0, 0.045, tall ? 0.68 : 0.54, 1.48);
    screen.rotation.z = tall ? 0.62 : 0.82;
    const rearGlass = block(root, glass, isWagon || tall ? -L / 2 + 0.15 : rearRoofX - 0.26, tall ? 1.38 : 1.26, 0, 0.035, tall ? 0.66 : 0.52, 1.44);
    rearGlass.rotation.z = isWagon || tall ? -0.28 : -0.90;
  }

  // Wing mirrors
  if (!o.bus) {
    for (const z of [-0.95, 0.95]) {
      oval(root, isEmergency ? darkTrim : body, L / 2 - 1.18, heavy ? 1.82 : 1.12, z, 0.18, 0.11, 0.15);
      rod(root, darkTrim, [L / 2 - 1.22, heavy ? 1.74 : 1.06, z * 0.85], [L / 2 - 1.18, heavy ? 1.82 : 1.12, z], 0.024);
    }
  }

  // Articulated Wheels
  const wheelR = heavy ? 0.48 : o.style === 'crossover' ? 0.42 : 0.39;
  for (const x of [-L * 0.31, L * 0.31]) {
    for (const z of [-0.90, 0.90]) wheel(x, z, wheelR, heavy && x < 0);
  }
  if (o.ladder || o.bus || o.garbage) {
    for (const z of [-0.90, 0.90]) wheel(-L * 0.31 + 1.02, z, wheelR, true);
  }

  // Chrome/Trim Bumpers, Grille, License Plate & Lights
  if (!o.fireTruck) {
    block(root, o.police || o.bus || o.van ? darkTrim : chrome, L / 2 + 0.07, 0.54, 0, 0.14, 0.17, 1.78);
    block(root, o.police || o.bus || o.van ? darkTrim : chrome, -L / 2 - 0.07, 0.54, 0, 0.14, 0.17, 1.78);
  }
  for (let i = 0; i < 4; i++) block(root, darkTrim, L / 2 + 0.08, 0.74 + i * 0.06, 0, 0.035, 0.028, 0.78);
  block(root, plateMat, -L / 2 - 0.09, 0.72, 0, 0.03, 0.18, 0.36);

  const head = mat(0xfff6d8, 0.10, 0.10, 0xffedb8, 0.22);

  let beam = null;
  if (!o.staticParked) {
    const beamMaterial = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { strength: { value: 0 } },
      vertexShader: HEADLIGHT_BEAM_VERT,
      fragmentShader: HEADLIGHT_BEAM_FRAG
    });
    beamMaterial.customProgramCacheKey = () => 'dd-vehicle-headlight-beam-v1';
    beam = new T.Mesh(geo.get('beamPlane'), beamMaterial);
    beam.name = 'vehicle-headlight-road-pool';
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(L / 2 + 5.2, 0.045, 0);
    beam.visible = false;
    root.add(beam);
  }
  root.userData.headlightBeam = beam;
  root.userData.headlightMaterial = head;

  const lightY = heavy ? 0.88 : 0.80;
  for (const z of [-0.66, 0.66]) {
    block(root, head, L / 2 + 0.08, lightY, z, 0.06, 0.16, 0.34);
    block(root, amberLamp, L / 2 + 0.07, lightY, z * 1.24, 0.07, 0.13, 0.10);
    brakes.push(block(root, tailDim, -L / 2 - 0.09, lightY + 0.05, z, 0.06, 0.16, 0.34));
  }
  if (o.taxi) {
    block(root, mat(0xffe978, 0.1, 0.25, 0xffd244, 0.65), -0.25, top + 0.10, 0, 0.42, 0.18, 0.48);
  }

  let beacon = null;
  if (o.emergency) {
    const barZ = o.police ? -0.35 : (L / 2 - 1.15);
    const barY = o.fireTruck ? 2.58 : o.ambulance ? 2.50 : top + 0.08;
    const bar = new T.Group();
    bar.position.set(barZ, barY, 0);
    root.add(bar);
    block(bar, darkTrim, 0, -0.02, 0, 0.36, 0.06, 1.08);
    if (o.police) {
      const rPodMat = o.staticBeacon ? mat(0xff2218, 0.1, 0.3, 0xff1100, 1.4) : new T.MeshStandardMaterial({ color: 0xff2218, emissive: 0xff1100, emissiveIntensity: 1.4 });
      const bPodMat = o.staticBeacon ? mat(0x1888ff, 0.1, 0.3, 0x0066ff, 1.4) : new T.MeshStandardMaterial({ color: 0x1888ff, emissive: 0x0066ff, emissiveIntensity: 1.4 });
      const wPodMat = o.staticBeacon ? mat(0xffffff, 0.1, 0.3, 0xdff2ff, 1.2) : new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff2ff, emissiveIntensity: 1.2 });
      const rPod = block(bar, rPodMat, 0, 0.03, -0.32, 0.32, 0.11, 0.38);
      const bPod = block(bar, bPodMat, 0, 0.03, 0.32, 0.32, 0.11, 0.38);
      beacon = block(bar, wPodMat, 0, 0.03, 0, 0.30, 0.11, 0.22);
      beacons.push(rPod, bPod, beacon);
    } else {
      // PFD Fire Engine & Medic Ambulance: Crimson Red & Bright White Aero Lightbar
      const rPodLMat = o.staticBeacon ? mat(0xff1f14, 0.1, 0.3, 0xff1500, 1.5) : new T.MeshStandardMaterial({ color: 0xff1f14, emissive: 0xff1500, emissiveIntensity: 1.5 });
      const rPodRMat = o.staticBeacon ? mat(0xff1f14, 0.1, 0.3, 0xff1500, 1.5) : new T.MeshStandardMaterial({ color: 0xff1f14, emissive: 0xff1500, emissiveIntensity: 1.5 });
      const wPodMat = o.staticBeacon ? mat(0xffffff, 0.1, 0.3, 0xffffff, 1.3) : new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.3 });
      const rPodL = block(bar, rPodLMat, 0, 0.03, -0.34, 0.34, 0.12, 0.36);
      const rPodR = block(bar, rPodRMat, 0, 0.03, 0.34, 0.34, 0.12, 0.36);
      beacon = block(bar, wPodMat, 0, 0.03, 0, 0.32, 0.12, 0.24);
      beacons.push(rPodL, rPodR, beacon);
    }
    root.userData.beaconBar = bar;
  }

  root.userData.frontSteer = frontSteer;
  root.userData.brakes = brakes;
  root.userData.tailDim = tailDim;
  root.userData.tailBright = tailBright;
  root.userData.beacons = beacons;
  return { beacon, brakes, tailDim, tailBright, beacons };
}

export function setRoadVehicleNight(root, darkness, moving = true) {
  const strength = Math.max(0, Math.min(1, (darkness - 0.15) / 0.62));
  const beam = root.userData.headlightBeam;
  if (beam) {
    beam.visible = moving && strength > 0.001;
    beam.material.uniforms.strength.value = strength * 0.32;
  }
  if (root.userData.headlightMaterial) root.userData.headlightMaterial.emissiveIntensity = 0.22 + strength * 2.4;
}

export function buildHelicopter(T, root, variant = 0) {
  const { mat, basicMat, carPaint, glassMat, block, oval, rod, part, geo } = kit(T);
  const fire = variant === 2;
  const heavy = variant > 0;
  // Role liveries: 0 = Philly Broadcast News (Cobalt/White/Gold), 1 = PPD Aviation (Navy/White/Gold), 2 = PFD Aerial Tanker (Crimson/White)
  const hullColor = fire ? carPaint(0xb6231e) : variant === 1 ? carPaint(0x1b335c) : carPaint(0x285680);
  const accentStripe = fire ? mat(0xf4f2ea) : mat(0xe2b444, 0.45, 0.35);
  const glass = glassMat(0x1f3a48, 0.85);
  const metal = mat(0x687078, 0.72, 0.32);
  const dark = mat(0x1c2126, 0.22, 0.68);
  const white = carPaint(0xeeede6);

  // Sculpted fuselage + belly keel + side sponsons
  oval(root, hullColor, -0.25, 0.02, 0, heavy ? 2.25 : 1.88, 0.84, 0.94);
  oval(root, glass, 1.16, 0.06, 0, 1.05, 0.70, 0.84);
  oval(root, hullColor, 1.24, -0.42, 0, 0.92, 0.26, 0.80);
  rod(root, hullColor, [2.14, -0.10, 0], [1.56, 0.65, 0], 0.045);
  rod(root, hullColor, [1.56, 0.65, 0], [0.72, 0.74, 0], 0.045);
  for (const z of [-0.78, 0.78]) {
    rod(root, hullColor, [1.86, -0.2, z * 0.55], [1.45, 0.62, z * 0.6], 0.045);
    rod(root, hullColor, [1.45, 0.62, z * 0.6], [0.6, 0.68, z], 0.045);
    for (const x of [-1.12, -0.22]) {
      oval(root, glass, x, 0.16, z, 0.40, 0.38, 0.10);
      rod(root, metal, [x - 0.43, -0.45, z], [x - 0.43, 0.64, z], 0.02);
    }
    block(root, accentStripe, -0.68, -0.30, z * 1.05, 1.95, 0.13, 0.03);
  }
  const tailBoom = part(root, new T.CylinderGeometry(0.11, 0.37, 4.5, 20), hullColor, -3.75, 0.28, 0);
  tailBoom.rotation.z = -Math.PI / 2;
  const fin = block(root, hullColor, -5.7, 0.88, 0, 0.68, 1.45, 0.13);
  fin.rotation.z = -0.25;
  block(root, hullColor, -4.9, 0.30, 0, 1.05, 0.10, 2.15);
  for (const s of [-1, 1]) block(root, accentStripe, -4.9, 0.30, s * 1.06, 0.92, 0.38, 0.06); // endplate fins

  if (!heavy) {
    for (const z of [-0.96, 0.96]) {
      rod(root, metal, [-1.7, -1, z], [1.85, -1, z], 0.068);
      rod(root, metal, [1.85, -1, z], [2.08, -0.78, z], 0.068);
      for (const x of [-1, 1]) rod(root, metal, [x, -0.48, z * 0.6], [x, -1, z], 0.055);
    }
    // Broadcast gyro-stabilized camera ball on News chopper nose
    oval(root, dark, 1.82, -0.52, 0, 0.24, 0.24, 0.24);
  } else {
    for (const x of [-1.25, 1.15]) {
      for (const z of [-0.88, 0.88]) {
        rod(root, metal, [x, -0.5, z * 0.7], [x, -1.06, z], 0.068);
        const wheel = part(root, new T.CylinderGeometry(0.22, 0.22, 0.16, 18), dark, x, -1.08, z);
        wheel.rotation.x = Math.PI / 2;
      }
    }
    block(root, white, -0.75, -0.58, 0, 1.95, 0.16, 1.46);
  }

  for (const z of heavy ? [-0.42, 0.42] : [0]) {
    oval(root, hullColor, -0.5, 0.75, z, 0.90, 0.32, 0.26);
    const exhaust = part(root, new T.CylinderGeometry(0.18, 0.18, 0.52, 16), dark, -1.38, 0.77, z);
    exhaust.rotation.z = Math.PI / 2;
  }

  // Mast, articulated Rotor Blades + Semi-transparent Spinning Motion-Blur Rotor Disc
  rod(root, metal, [0, 0.6, 0], [0, 1.52, 0], 0.095);
  oval(root, metal, 0, 1.44, 0, 0.32, 0.14, 0.32);
  const rotor = new T.Group();
  rotor.position.y = 1.52;
  root.add(rotor);
  const blades = heavy ? 5 : 4;
  for (let i = 0; i < blades; i++) {
    const blade = block(rotor, dark, 2.2, 0.01, 0, 4.4, 0.036, 0.24);
    blade.rotation.y = (i * Math.PI * 2) / blades;
    blade.position.set(Math.cos(blade.rotation.y) * 2.2, 0, -Math.sin(blade.rotation.y) * 2.2);
  }
  const blurDiscMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { uOpacity: { value: 0.22 } },
    vertexShader: ROTOR_DISC_VERT,
    fragmentShader: ROTOR_DISC_FRAG
  });
  blurDiscMat.customProgramCacheKey = () => 'dd-heli-rotor-disc-v1';
  const rotorBlurDisc = new T.Mesh(geo.get('rotorBlurDisc'), blurDiscMat);
  rotorBlurDisc.position.y = 0.03;
  rotor.add(rotorBlurDisc);

  const tail = new T.Group();
  tail.position.set(-5.72, 0.86, 0.18);
  root.add(tail);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const blade = block(tail, dark, Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0, 0.88, 0.075, 0.036);
    blade.rotation.z = a;
  }

  if (fire) {
    oval(root, white, -0.35, -0.72, 0, 1.32, 0.36, 0.68);
    rod(root, metal, [0.2, -0.85, 0], [0.5, -1.46, 0], 0.14);
  }

  // Aviation lighting: red/green nav, red/white anti-collision strobes, and feathered shader searchlight
  for (const [z, c] of [[-0.96, 0xff2222], [0.96, 0x35ff88]]) {
    oval(root, basicMat(c), -1.0, 0.12, z, 0.085, 0.085, 0.085);
  }
  const beacon = oval(root, basicMat(0xff3423), -0.4, 1.07, 0, 0.12, 0.12, 0.12);
  const strobe = oval(root, basicMat(0xffffff), -5.7, 1.64, 0, 0.12, 0.12, 0.12);
  const cockpitGlow = oval(root, basicMat(0x9de6ff, 0.68), 1.08, 0.06, 0, 0.65, 0.45, 0.55);

  const searchlightMount = new T.Group();
  searchlightMount.position.set(1.35, -0.62, 0);
  root.add(searchlightMount);
  part(searchlightMount, new T.CylinderGeometry(0.12, 0.12, 0.14, 12), metal, 0, 0.07, 0);
  const searchlightGimbal = new T.Group();
  searchlightMount.add(searchlightGimbal);
  part(searchlightGimbal, new T.CylinderGeometry(0.18, 0.24, 0.36, 14), dark, 0, -0.16, 0);
  const lens = new T.Mesh(new T.CircleGeometry(0.20, 14), basicMat(0xffffff, 1, true));
  lens.rotation.x = -Math.PI / 2;
  lens.position.y = -0.34;
  searchlightGimbal.add(lens);

  // Volumetric feathered searchlight shader (eliminates crisp geometric cone outline)
  const coneMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { uOpacity: { value: 0.18 } },
    vertexShader: SEARCHLIGHT_CONE_VERT,
    fragmentShader: SEARCHLIGHT_CONE_FRAG
  });
  coneMat.customProgramCacheKey = () => 'dd-heli-searchlight-v1';
  const searchlightCone = new T.Mesh(geo.get('searchlightCone'), coneMat);
  searchlightCone.position.y = -0.34;
  searchlightGimbal.add(searchlightCone);

  root.userData.rotor = rotor;
  root.userData.rotorBlurDisc = rotorBlurDisc;
  root.userData.strobe = strobe;
  root.userData.cockpitGlow = cockpitGlow;
  root.userData.searchlightCone = searchlightCone;
  root.userData.searchlightGimbal = searchlightGimbal;
  root.userData.searchlightMount = searchlightMount;
  root.userData.aircraftVariant = ['news-camera-helicopter', 'police-patrol-helicopter', 'firefighting-tanker'][variant];
  return { rotor, tail, beacon, strobe, cockpitGlow, searchlightCone, searchlightGimbal, firefighting: fire };
}

export function buildPerson(T, seed = 0) {
  const { mat, oval, rod, block } = kit(T);
  const g = new T.Group();
  const jackets = [0x385470, 0x8f3a34, 0x3b4d3f, 0xc29838, 0x4b465c, 0x2a2f36, 0x9b5a3c, 0x5c7282, 0x7c435a, 0xd1cdc4];
  const trousers = [0x24303c, 0x1e2024, 0x3c3732, 0x4e483c, 0x293b52];
  const skins = [0xc99672, 0x84573e, 0xdcb896, 0x5c3c2a, 0xb58160];
  const hairs = [0x241d18, 0x453224, 0x6b4b2f, 0x161618, 0x8d8882];

  const cloth = mat(jackets[seed % jackets.length], 0.02, 0.88);
  const pants = mat(trousers[(seed * 3) % trousers.length], 0.02, 0.90);
  const skin = mat(skins[(seed * 5) % skins.length], 0.02, 0.72);
  const hair = mat(hairs[(seed * 7) % hairs.length], 0.04, 0.86);
  const shoe = mat(0x1b1c1f, 0.05, 0.88);
  const packMat = mat(0x283440, 0.04, 0.85);

  const heightScale = 0.93 + ((seed % 7) * 0.024);
  const widthScale = 0.94 + ((seed % 5) * 0.03);
  g.scale.set(widthScale, heightScale, widthScale);

  // Upper & lower torso (tapered chest + hips instead of rigid egg)
  oval(g, cloth, 0, 1.00, 0, 0.19, 0.25, 0.13);
  oval(g, pants, 0, 0.76, 0, 0.16, 0.12, 0.12);
  // Head & varied hair/cap
  oval(g, skin, 0, 1.38, 0, 0.118, 0.145, 0.115);
  oval(g, hair, 0, 1.47, -0.02, 0.122, 0.085, 0.122);
  if (seed % 4 === 0) {
    block(g, packMat, 0, 0.98, -0.14, 0.24, 0.30, 0.11); // commuter backpack
  }

  const limbs = [];
  for (const side of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(side * 0.095, 0.72, 0);
    g.add(leg);
    rod(leg, pants, [0, 0, 0], [0, -0.60, 0], 0.068);
    oval(leg, shoe, 0, -0.63, 0.055, 0.082, 0.055, 0.15);
    limbs.push(leg);

    const arm = new T.Group();
    arm.position.set(side * 0.21, 1.15, 0);
    g.add(arm);
    rod(arm, cloth, [0, 0, 0], [side * 0.04, -0.36, 0], 0.052);
    oval(arm, skin, side * 0.04, -0.40, 0, 0.052, 0.066, 0.048);
    limbs.push(arm);
  }
  g.userData.limbs = limbs;
  g.userData.baseScaleY = heightScale;
  return g;
}

export function animatePerson(g, t, moving = true, panicked = false) {
  if (!g.userData.limbs) return;
  // Subtle natural vertical gait bounce + forward panic crouch without changing root hitbox/path
  const baseY = g.userData.baseScaleY || 1.0;
  if (panicked && moving) {
    g.rotation.x = 0.14;
    g.scale.y = baseY * (0.96 + Math.abs(Math.sin(t)) * 0.05);
  } else {
    g.rotation.x = 0;
    g.scale.y = baseY;
  }
  g.userData.limbs.forEach((limb, i) => {
    if (i < 2) {
      limb.rotation.x = moving ? Math.sin(t) * (panicked ? 0.74 : 0.38) * (i === 0 ? 1 : -1) : 0;
    } else if (panicked) {
      // Arms raised slightly shielding head/ducking during meteor/crash panic sprint
      limb.rotation.x = Math.sin(t * 1.45 + (i === 2 ? 0 : Math.PI)) * 0.88 - 0.58;
      limb.rotation.z = i === 2 ? -0.38 : 0.38;
    } else {
      limb.rotation.x = moving ? Math.sin(t) * 0.34 * (i === 3 ? 1 : -1) : 0;
      limb.rotation.z = 0;
    }
  });
}

export function buildChinookHelicopter(T, root, options = {}) {
  const { mat, block, oval, rod, part } = kit(T);
  const olive = mat(0x3a4937, 0.22, 0.66);
  const darkMetal = mat(0x232726, 0.45, 0.55);
  const glass = mat(0x28424e, 0.65, 0.15);
  const black = mat(0x1a1e1d, 0.2, 0.8);
  block(root, olive, 0, 1.45, 0, 9.6, 2.1, 2.1);
  const nose = block(root, olive, 4.95, 1.35, 0, 1.6, 1.8, 1.8);
  nose.rotation.z = -0.15;
  oval(root, glass, 5.25, 1.55, 0, 0.85, 0.65, 1.6);
  for (const z of [-1.22, 1.22]) {
    block(root, olive, -0.4, 0.85, z, 6.8, 0.85, 0.55);
    for (let w = -3; w <= 3; w++) oval(root, glass, w * 1.05, 1.65, z * 0.92, 0.22, 0.22, 0.08);
  }
  block(root, olive, 3.8, 2.65, 0, 1.5, 0.85, 1.1);
  block(root, olive, -4.2, 3.15, 0, 1.9, 1.65, 1.2);
  const rampGroup = new T.Group();
  rampGroup.position.set(-4.8, 0.55, 0);
  root.add(rampGroup);
  const rampDoor = block(rampGroup, darkMetal, -0.95, 0.05, 0, 1.9, 0.15, 1.6);
  rampDoor.rotation.z = -0.35;
  for (const x of [-3.2, 2.8]) {
    for (const z of [-1.35, 1.35]) {
      rod(root, darkMetal, [x, 0.85, z], [x, 0.35, z], 0.08);
      const wheel = part(root, new T.CylinderGeometry(0.32, 0.32, 0.22, 16), black, x, 0.32, z);
      wheel.rotation.x = Math.PI / 2;
    }
  }
  const rotorFront = new T.Group();
  rotorFront.position.set(3.8, 3.2, 0);
  root.add(rotorFront);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const blade = block(rotorFront, black, Math.cos(a) * 2.3, 0.02, Math.sin(a) * 2.3, 4.6, 0.035, 0.32);
    blade.rotation.y = a;
  }
  const rotorAft = new T.Group();
  rotorAft.position.set(-4.2, 4.1, 0);
  root.add(rotorAft);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const blade = block(rotorAft, black, Math.cos(a) * 2.3, 0.02, Math.sin(a) * 2.3, 4.6, 0.035, 0.32);
    blade.rotation.y = a;
  }
  const beaconFront = oval(root, new T.MeshBasicMaterial({ color: 0xff2020 }), 3.8, 3.35, 0, 0.12, 0.12, 0.12);
  const beaconAft = oval(root, new T.MeshBasicMaterial({ color: 0xffffff }), -4.2, 4.25, 0, 0.14, 0.14, 0.14);
  const cockpitGlow = oval(root, new T.MeshBasicMaterial({ color: 0xffe299, transparent: true, opacity: 0.85 }), 4.8, 1.45, 0, 0.55, 0.40, 0.75);
  const navPort = oval(root, new T.MeshBasicMaterial({ color: 0xff1010 }), 0, 1.8, -1.35, 0.12, 0.12, 0.12);
  const navStarboard = oval(root, new T.MeshBasicMaterial({ color: 0x10ff10 }), 0, 1.8, 1.35, 0.12, 0.12, 0.12);
  return { root, rotorFront, rotorAft, rampGroup, rampDoor, beaconFront, beaconAft, cockpitGlow, navPort, navStarboard };
}
