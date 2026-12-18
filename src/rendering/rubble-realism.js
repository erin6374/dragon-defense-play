import {createRubbleLedger, RUBBLE_MATERIALS, rubbleRandom, rubbleSeed} from '../simulation/rubble-material-ledger.js';

// Closed, hard-shaded fragments with chipped shoulders and uneven fracture planes.
function fragmentFaces(seed, detail=true, block=false) {
  const rand = rubbleRandom(seed);
  const count = block ? 8 : (detail ? 7 : 5) + Math.floor(rand() * 2);
  const rings = Array.from({length: detail ? 3 : 2}, () => []);
  const last = rings.length - 1;
  for (let i = 0; i < count; i++) {
    const a = (i + (rand() - .5) * (block ? .17 : .63)) * Math.PI * 2 / count;
    const u = Math.cos(a), v = Math.sin(a);
    const outline = block ? .48 / Math.max(Math.abs(u), Math.abs(v)) : .36 + rand() * .18;
    for (let j = 0; j <= last; j++) {
      const r = outline * (block ? .88 + rand() * .13 : .73 + rand() * .28);
      const y = (j / last - .5) * .76 + (rand() - .5) * (block ? .13 : .30);
      rings[j].push([u * r + (rand() - .5) * .13, y, v * r + (rand() - .5) * .13]);
    }
  }
  const faces = [];
  const bottom=[.11,-.44,-.07],top=[-.14,block?.40:.48,.075];
  for (let i = 0; i < count; i++) {
    const k = (i + 1) % count;
    faces.push([bottom, rings[0][i], rings[0][k]]);
    faces.push([top, rings[last][k], rings[last][i]]);
    for (let j = 0; j < last; j++) {
      faces.push([rings[j][i], rings[j + 1][k], rings[j][k]]);
      faces.push([rings[j][i], rings[j + 1][i], rings[j + 1][k]]);
    }
  }
  const points=[bottom,top,...rings.flat()];
  const indices=new Map(points.map((point,index)=>[point,index]));
  return {points,faces:faces.map(face=>({
    indices:face.map(point=>indices.get(point)),
    level:(face[0][1]+face[1][1]+face[2][1])/3,
  }))};
}
const templates = (length, detail, block) => Array.from({length}, (_, i) => fragmentFaces(i + 370, detail, block));
const fragments = templates(12, true, false);
const splinters = templates(8, true, true);
const grit = templates(9, false, false);

export function createMovingFracture(THREE) {
  const geometry = new THREE.BufferGeometry();
  const shape=fragments[5];
  const points=shape.faces.flatMap(face=>face.indices.flatMap(i=>shape.points[i]));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const LIMITS = [90, 210, 680];
const targetVolume = [.62, .085, .009];
const tierName = ['coarse', 'intermediate', 'fine'];

function makeBatch(THREE) {
  const vertices = [], colors = [], normals = [], aggregate=[];
  const face = new THREE.Vector3(), edge = new THREE.Vector3();
  function triangle(a, b, c, color, smoothing) {
    vertices.push(...a, ...b, ...c);
    face.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).cross(edge.set(c[0]-a[0],c[1]-a[1],c[2]-a[2])).normalize();
    for (let k = 0; k < 3; k++) {
      const tint = Array.isArray(color) ? color[k] : color;
      const n = smoothing?.[k] ?? face;
      colors.push(tint.r, tint.g, tint.b);
      normals.push(n.x,n.y,n.z);
      aggregate.push(smoothing?1:0);
    }
  }
  function geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('aggregate',new THREE.Float32BufferAttribute(aggregate,1));
    g.computeBoundingSphere();
    return g;
  }
  return {triangle, geometry};
}

function clast(THREE, batch, x, y, z, size, material, tier, random, direction, distant=false) {
  const plank = material === 'wood' || material === 'steel';
  const flake = material === 'roof' || material === 'plaster' || (material === 'concrete' && random() < .69);
  const family = distant || tier === 2 ? grit : plank || material === 'brick' && random() < .64 ? splinters : fragments;
  const shape = family[Math.floor(random() * family.length)];
  const ratios = plank && tier !== 2 ? [1.85 + random() * 1.9, .24, .56] :
    flake ? [1.24 + random() * .65, .21 + random() * .17, 1.23] :
    [.92 + random() * .70, .48 + random() * .48, .72 + random() * .30];
  const stretch = size / Math.cbrt(ratios[0] * ratios[1] * ratios[2]);
  const sx = ratios[0] * stretch, sy = ratios[1] * stretch, sz = ratios[2] * stretch;
  const rotation = new THREE.Euler((random() - .5) * .75, direction + (random() - .5) * 3.1, (random() - .5) * (plank ? .58 : 1.1));
  const q = new THREE.Quaternion().setFromEuler(rotation);
  const v = new THREE.Vector3();
  const color = new THREE.Color();
  const palette = RUBBLE_MATERIALS[material];
  const tone = .84 + random() * .37;
  const points=shape.points.map(([vx,vy,vz])=>{
    v.set(vx*sx,vy*sy,vz*sz).applyQuaternion(q);
    return [v.x+x,v.y+y+sy*(tier===0?.22:.30),v.z+z];
  });
  for (const {indices:[a,b,c],level} of shape.faces) {
    const shade = level > .23 && random() < .37 ? 1 : random() < .12 ? 2 : 0;
    color.setHex(palette[shade]).multiplyScalar(tone * (.88 + level * .22 + random() * .21));
    batch.triangle(points[a],points[b],points[c],color);
  }
}

function samples(ledger, tier, groups, limit=LIMITS[tier]) {
  const fraction = material => material === 'glass' ? [0, .2, .8][tier] :
    [ledger.profile.tiers[0], ledger.profile.tiers[1], 1 - ledger.profile.tiers[0] - ledger.profile.tiers[1]][tier];
  let total = 0;
  const fields = [];
  for (const cell of groups) {
    for (const [material, solid] of [...cell.materials.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const volume = solid * fraction(material);
      if (volume <= 0) continue;
      total += volume;
      fields.push({cell, material, end: total});
    }
  }
  const count = Math.min(limit, Math.ceil(total / targetVolume[tier]));
  const pieces = [];
  let index = 0;
  const ranks = new Map();
  for (let i = 0; i < count; i++) {
    while (fields[index].end < total * (i + .5) / count) index++;
    const field = fields[index];
    const key = field.cell.key + ':' + field.material;
    const rank = ranks.get(key) ?? 0;
    ranks.set(key, rank + 1);
    pieces.push({...field, size: Math.cbrt(Math.min(total / count, targetVolume[tier] * 4) * 1.1), rank});
  }
  return pieces;
}

function build(THREE, owner, ledger) {
  const batch = makeBatch(THREE), fine = makeBatch(THREE), far=makeBatch(THREE);
  const {profile, cellSize} = ledger;
  const cells = [...ledger.cells.values()].filter(cell => cell.volume > 0).sort((a, b) => a.key.localeCompare(b.key));
  const patches = new Map();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const cell of cells) {
    const cx = cell.x / cell.volume, cz = cell.z / cell.volume;
    const [ix, iz] = cell.key.split(':').map(Number);
    const rng = rubbleRandom(rubbleSeed(owner.id + '/' + cell.key));
    const rx = cellSize * (1.11 + rng() * .58);
    const rz = cellSize * (1.08 + rng() * .64);
    const rise = Math.pow(cell.volume / (profile.compact * cellSize ** 2), .62) * .47;
    patches.set(cell.key, {cx, cz, rx, rz, rise, a: rng() * 6});
    minX = Math.min(minX, ix - 2); maxX = Math.max(maxX, ix + 2);
    minZ = Math.min(minZ, iz - 2); maxZ = Math.max(maxZ, iz + 2);
  }
  function height(x, z) {
    const ix = Math.round(x / cellSize), iz = Math.round(z / cellSize);
    let y = 0;
    for (let u = ix - 2; u <= ix + 2; u++) for (let v = iz - 2; v <= iz + 2; v++) {
      const p = patches.get(u + ':' + v);
      if (!p) continue;
      const dx = (x - p.cx) / p.rx, dz = (z - p.cz) / p.rz;
      const r = Math.hypot(dx, dz);
      const edge = .95 + .12 * Math.sin(Math.atan2(dz, dx) * 5 + p.a);
      if (r < edge) y += p.rise * (.5 + .5*Math.cos(Math.PI*r/edge));
    }
    return y;
  }
  // A continuous low aggregate surface fills interstices and remains at far LOD.
  // Its lobes are shaped by deposited solids. The void ratio is a visual input.
  const step = cellSize / 4;
  const heights = new Map();
  for (let z = minZ * 4; z <= maxZ * 4; z++) for (let x = minX * 4; x <= maxX * 4; x++) {
    const px = x * step, pz = z * step, y = height(px, pz);
    const rand = rubbleRandom(rubbleSeed(owner.id + '/bed/' + x + ':' + z));
    const point=[px + (rand() - .5) * step * .24, .017 + y * (.97 + rand() * .08), pz + (rand() - .5) * step * .24];
    const tone = new THREE.Color(profile.colors[0]).lerp(new THREE.Color(profile.colors[2]),rand() * .83);
    heights.set(x + ':' + z, {point,tone:tone.multiplyScalar(.72 + rand() * .25)});
  }
  const sample=(x,z)=>heights.get(x+':'+z);
  for (let z=minZ*4;z<=maxZ*4;z++) for (let x=minX*4;x<=maxX*4;x++) {
    const vert=sample(x,z);
    vert.normal = new THREE.Vector3((sample(x-1,z)?.point[1]??.017)-(sample(x+1,z)?.point[1]??.017),
      2*step,(sample(x,z-1)?.point[1]??.017)-(sample(x,z+1)?.point[1]??.017)).normalize();
  }
  function surface(x,z) {
    const u=Math.floor(x/step),v=Math.floor(z/step),dx=x/step-u,dz=z/step-v;
    const h=(i,j)=>sample(i,j)?.point[1]??.017;
    const a=h(u,v),b=h(u+1,v),c=h(u,v+1),d=h(u+1,v+1);
    return dx+dz<=1?a+(b-a)*dx+(c-a)*dz:d+(c-d)*(1-dx)+(b-d)*(1-dz);
  }
  const direction = (rubbleSeed(owner.id) % 100) * .061;
  function addClasts(target,tier,limit,distant=false) {
    const pieces=samples(ledger,tier,cells,limit);
    for (const {cell, material, size, rank} of pieces) {
      const rng = rubbleRandom(rubbleSeed(owner.id + '/' + cell.key + '/' + material + '/' + tier + '/' + rank));
      const theta = rng() * Math.PI * 2, radius = Math.sqrt(rng()) * cellSize * (tier === 2 ? 1.14 : .84);
      const x = cell.x / cell.volume + Math.cos(theta) * radius;
      const z = cell.z / cell.volume + Math.sin(theta) * radius;
      const apparent=size*(.46+rng()**.82*.96);
      const base=distant?.85*surface(x,z):surface(x,z);
      const seat=tier===2?.041:.025-apparent*.13;
      clast(THREE,target,x,base+seat,z,apparent,material,tier,rng,direction+theta*.28,distant);
    }
    return pieces.length;
  }
  const counts={};
  for(let tier=0;tier<3;tier++)counts[tierName[tier]]=addClasts(tier===2?fine:batch,tier,LIMITS[tier]);
  addClasts(far,0,24,true);
  addClasts(far,1,22,true);
  function bed(target,stride) {
    let triangles=0;
    for (let z = minZ * 4; z < maxZ * 4; z+=stride) for (let x = minX * 4; x < maxX * 4; x+=stride) {
      const a=sample(x,z),b=sample(x+stride,z),c=sample(x,z+stride),d=sample(x+stride,z+stride);
      for (const triangle of [[a, c, b], [b, c, d]]) {
        if (triangle.every(v => v.point[1] < .042)) continue;
        target.triangle(...triangle.map(v=>v.point),triangle.map(v=>v.tone),triangle.map(v=>v.normal));
        triangles++;
      }
    }
    return triangles;
  }
  const bedTriangles=bed(batch,1);
  bed(far,2);
  return {main:batch.geometry(),fine:fine.geometry(),far:far.geometry(),counts,bedTriangles};
}

function aggregateMaterial(THREE) {
  const random=rubbleRandom(24671);
  const data=new Uint8Array(64*64*4);
  for (let i=0;i<data.length;i+=4) {
    const sample=random(), tone=sample<.09?104:sample>.91?250:162+random()*68;
    data.set([tone,tone,tone,255],i);
  }
  for(let i=0;i<119;i++){
    const x=Math.floor(random()*64),y=Math.floor(random()*64),r=1+random()*5;
    const color=110+random()*136;
    for(let dz=-Math.ceil(r);dz<=r;dz++)for(let dx=-Math.ceil(r);dx<=r;dx++){
      if(Math.hypot(dx,dz*1.22)>r*(.91+random()*.2))continue;
      const k=(((y+dz+64)%64)*64+(x+dx+64)%64)*4;
      const tint=Math.max(15,Math.min(255,color-dz*8+random()*43));
      data[k+1]=tint;
    }
  }
  const grain=new THREE.DataTexture(data,64,64);
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
  grain.generateMipmaps=true;
  grain.minFilter=THREE.LinearMipmapLinearFilter;
  grain.magFilter=THREE.LinearFilter;
  grain.needsUpdate=true;
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96});
  material.onBeforeCompile=shader=>{
    shader.uniforms.rubbleGrain={value:grain};
    shader.vertexShader='attribute float aggregate; varying float rubbleAggregate; varying vec3 rubblePosition; varying vec3 rubbleNormal;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrubblePosition = position; rubbleNormal = normal; rubbleAggregate = aggregate;');
    shader.fragmentShader='uniform sampler2D rubbleGrain; varying float rubbleAggregate; varying vec3 rubblePosition; varying vec3 rubbleNormal;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 axis = pow(abs(normalize(rubbleNormal)), vec3(5.0));
      axis /= max(dot(axis, vec3(1.0)), 0.001);
      vec3 p = rubblePosition * 2.7;
      float chips = dot(axis, vec3(texture2D(rubbleGrain, p.yz).r,
        texture2D(rubbleGrain, p.xz).r, texture2D(rubbleGrain, p.xy).r));
      float grit = texture2D(rubbleGrain, (rubblePosition.xz + rubblePosition.xy * 0.44) * 0.92).g;
      diffuseColor.rgb *= (0.51 + chips * 0.58) * mix(0.83 + grit * 0.23, 0.40 + grit * 0.82, rubbleAggregate);
    `);
  };
  return {material,grain};
}

export function createRubbleRealism(THREE, scene) {
  const root = new THREE.Group();
  root.name = 'DD06 settled component rubble';
  scene.add(root);
  const {material,grain} = aggregateMaterial(THREE);
  const owners = new Map(), dirty = new Set();
  let time = 0;

  function register(owner) {
    owners.set(owner, {ledger: createRubbleLedger(owner), ready:0});
  }
  function deposit(part, overflow) {
    const e = owners.get(part.building);
    if (!e?.ledger.deposit(part, overflow)) return false;
    dirty.add(part.building);
    return true;
  }
  function release(e) {
    if (!e.group) return;
    root.remove(e.group);
    e.main.geometry.dispose();
    e.detail.geometry.dispose();
    e.far.geometry.dispose();
    e.group = e.main = e.detail = e.far = null;
    e.metrics = null;
  }
  function update(dt) {
    time += dt;
    let builds = 0;
    for (const owner of dirty) {
      const e = owners.get(owner);
      if (e.ready>time) continue;
      e.ready=time+.22;
      const next = build(THREE, owner, e.ledger);
      if (!e.group) {
        e.group = new THREE.Group();
        e.group.position.set(owner.x, 0, owner.z);
        e.group.name = 'settled-rubble:' + owner.id;
        e.main = new THREE.Mesh(next.main, material);
        e.detail = new THREE.Mesh(next.fine, material);
        e.far = new THREE.Mesh(next.far,material);
        const hull=new THREE.LOD();
        hull.addLevel(e.main,0);
        hull.addLevel(e.far,Math.max(61,e.ledger.cellSize*24),.10);
        const lod = new THREE.LOD();
        lod.addLevel(e.detail, 0);
        lod.addLevel(new THREE.Object3D(), Math.max(33, e.ledger.cellSize * 13), .10);
        e.group.add(hull, lod);
        root.add(e.group);
      } else {
        e.main.geometry.dispose();
        e.detail.geometry.dispose();
        e.far.geometry.dispose();
        e.main.geometry = next.main;
        e.detail.geometry = next.fine;
        e.far.geometry=next.far;
      }
      e.metrics = {pieces: next.counts, bedTriangles: next.bedTriangles,
        triangles: (next.main.attributes.position.count + next.fine.attributes.position.count) / 3,
        farTriangles:next.far.attributes.position.count/3,meshes:3};
      dirty.delete(owner);
      if (++builds===2) break;
    }
  }
  function reset() {
    dirty.clear();
    time = 0;
    for (const e of owners.values()) { release(e); e.ledger.reset(); e.ready=0; }
  }
  function dispose() {
    reset();
    owners.clear();
    root.removeFromParent();
    material.dispose();
    grain.dispose();
  }
  return {root, register, deposit, update, reset, dispose,
    deposited: part => !!owners.get(part.building)?.ledger.has(part),
    has: owner => owners.has(owner),
    report(owner) {
      const e = owners.get(owner);
      return e ? {...e.ledger.report(), render: e.metrics ?? null} : null;
    }};
}
