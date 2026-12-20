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

export function createMovingFracture(THREE, deck=false) {
  const geometry = new THREE.BufferGeometry();
  const shape=deck?splinters[2]:fragments[5];
  const points=shape.faces.flatMap(face=>face.indices.flatMap(i=>shape.points[i]));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const LIMITS = [90, 210, 680];
const targetVolume = [.62, .085, .009];
const tierName = ['coarse', 'intermediate', 'fine'];

function makeBatch(THREE) {
  const pageSize=2048, pages=[];
  const bounds=new THREE.Box3(), point=new THREE.Vector3();
  const face = new THREE.Vector3(), edge = new THREE.Vector3();
  let count=0, page;
  const sizes=[3,3,3,1];
  function triangle(a, b, c, color, smoothing) {
    face.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).cross(edge.set(c[0]-a[0],c[1]-a[1],c[2]-a[2])).normalize();
    for (let k = 0; k < 3; k++) {
      const i=count++%pageSize;
      if(i===0){page=sizes.map(size=>new Float32Array(size*pageSize));pages.push(page);}
      const tint = Array.isArray(color) ? color[k] : color;
      const n = smoothing?.[k] ?? face;
      const vertex=k===0?a:k===1?b:c, j=i*3;
      page[0][j]=vertex[0];page[0][j+1]=vertex[1];page[0][j+2]=vertex[2];
      page[1][j]=tint.r;page[1][j+1]=tint.g;page[1][j+2]=tint.b;
      page[2][j]=n.x;page[2][j+1]=n.y;page[2][j+2]=n.z;
      page[3][i]=smoothing?1:0;
      bounds.expandByPoint(point.fromArray(vertex));
    }
  }
  function* geometry() {
    const g = new THREE.BufferGeometry();
    let complete=false;
    try {
      for(const [i,name] of ['position','color','normal','aggregate'].entries()){
        const size=sizes[i], data=new Float32Array(count*size);
        for(const [j,p] of pages.entries()){
          const start=j*pageSize*size;
          data.set(p[i].subarray(0,Math.min(p[i].length,data.length-start)),start);
          if(j%8===7)yield;
        }
        g.setAttribute(name,new THREE.BufferAttribute(data,size));
        yield;
      }
      g.boundingBox=bounds;
      g.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
      complete=true;return g;
    }finally{if(!complete)g.dispose();}
  }
  return {triangle, geometry};
}

// Short, tapered cross-sections for split framing, bent metal and masonry courses.
function beam(THREE,batch,start,end,width,depth,color,taper=.88) {
  const a=new THREE.Vector3().fromArray(start),b=new THREE.Vector3().fromArray(end);
  const axis=b.clone().sub(a).normalize();
  if(!axis.lengthSq())return;
  const across=axis.clone().cross(Math.abs(axis.y)<.86?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1)).normalize();
  const up=across.clone().cross(axis);
  const ring=(point,scale)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
    point.clone().addScaledVector(across,u*width*scale*.5).addScaledVector(up,v*depth*scale*.5).toArray());
  const left=ring(a,1),right=ring(b,taper);
  batch.triangle(left[0],left[1],left[2],color);
  batch.triangle(left[0],left[2],left[3],color);
  batch.triangle(right[0],right[2],right[1],color);
  batch.triangle(right[0],right[3],right[2],color);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    batch.triangle(left[i],right[i],right[j],color);
    batch.triangle(left[i],right[j],left[j],color);
  }
}

function* drawRemnants(THREE,batch,owner,ledger,distant=false) {
  for(const [part,fraction] of ledger.remnants){
    const {position,size}=part.original;
    const x=position.x-owner.x,z=position.z-owner.z,y=position.y-size.y*.5;
    const height=size.y*fraction;
    const color=new THREE.Color(ledger.profile.colors[0]);
    if(part.type==='column'){
      const width=Math.min(size.x,size.z),steel=ledger.archetype==='steel';
      const middle=[x+width*.24,y+height*.67,z];
      const tip=[x+width*(steel?1.7:.73),y+height,z+width*.38];
      beam(THREE,batch,[x,y,z],middle,width,width,color,1);
      beam(THREE,batch,middle,tip,width,width,color,.38);
      if(ledger.archetype==='concrete')beam(THREE,batch,tip,[tip[0]+.08,tip[1]+.43,tip[2]+.08],.025,.025,new THREE.Color(0x5d4132),1);
      continue;
    }
    const span=Math.max(size.x,size.z),depth=Math.min(size.x,size.z);
    const side=size.z>size.x;
    const random=rubbleRandom(rubbleSeed(owner.id+'/remnant/'+part.id));
    const at=(u,v,offset=0)=>[x+(side?offset:u),y+v,z+(side?u:offset)];
    if(ledger.archetype==='timber'){
      for(const u of [-.34,.22]){
        const h=height*(.59+random()*.45);
        beam(THREE,batch,at(u*span,0),at(u*span+.14,h,.03),depth*.68,depth*.72,color,.57);
      }
      beam(THREE,batch,at(-span*.42,height*.17),at(span*.38,height*.31,.07),depth*.65,depth*.50,color,.88);
      continue;
    }
    const brick=ledger.archetype==='rowhouse'||ledger.archetype==='masonry';
    const courses=Math.max(5,Math.min(24,Math.round(height/(brick?.105:.19))));
    const mortar=new THREE.Color(brick?0x847460:0x736d60);
    const face=(owner.streetFacingZ??1)*depth*.43;
    for(let i=0;i<courses;i++){
      const rise=(i+.5)/courses;
      const length=span*(1-.66*rise*rise)*(.84+random()*.16);
      const mid=-span*.32*(1-length/span)+(random()-.5)*span*.14*rise;
      const course=height/courses;
      const left=mid-length*.5,right=mid+length*.5,h=rise*height;
      beam(THREE,batch,at(left,h),at(right,h),depth*.87,course*1.035,
        distant?color:mortar,1);
      if(distant)continue;
      const brickWidth=brick?.24:.38;
      for(let t=left-(i%2)*brickWidth*.42;t<right-.04;t+=brickWidth){
        const a=Math.max(t+.012,left),b=Math.min(t+brickWidth-.011,right);
        if(b-a<.033)continue;
        const chip=i>courses*.66&&(a-left<brickWidth||right-b<brickWidth);
        beam(THREE,batch,at(a,h,face),at(b,h+(chip?(random()-.6)*course*.45:0),face),
          depth*(.28+random()*.30),course*(.78+random()*.12),color.clone().multiplyScalar(.66+random()*.53),chip?.63:1);
      }
      if(i%3===2)yield;
    }
  }
}

function clast(THREE, batch, x, y, z, size, material, tier, random, direction, distant=false) {
  const plank = material === 'wood' || material === 'steel';
  const flake = material === 'glass' || material === 'roof' || material === 'plaster' || (material === 'concrete' && random() < .69);
  const family = distant || tier === 2 ? grit : plank || material === 'brick' && random() < .64 ? splinters : fragments;
  const shape = family[Math.floor(random() * family.length)];
  const ratios = plank && tier !== 2 ? [1.85 + random() * 1.9, .24, .56] :
    flake ? [1.24 + random() * .65, material==='glass'?.065:.14 + random() * .22, .88+random()*.65] :
    [.92 + random() * .70, .48 + random() * .48, .72 + random() * .30];
  const stretch = size / Math.cbrt(ratios[0] * ratios[1] * ratios[2]);
  const sx = ratios[0] * stretch, sy = ratios[1] * stretch, sz = ratios[2] * stretch;
  const rotation = new THREE.Euler((random() - .5) * .75, direction + (random() - .5) * 3.1, (random() - .5) * (plank ? .58 : 1.1));
  const q = new THREE.Quaternion().setFromEuler(rotation);
  const v = new THREE.Vector3();
  const color = new THREE.Color();
  const palette = RUBBLE_MATERIALS[material];
  const tone = .84 + random() * .37;
  // Grounding is a rigid vertical translation, never per-vertex clipping.
  // A conservative member allowance covers protruding beams/reinforcement.
  let low=Infinity;
  for(const [vx,vy,vz] of shape.points){
    v.set(vx*sx,vy*sy,vz*sz).applyQuaternion(q);low=Math.min(low,v.y);
  }
  const bottom=Math.max(.018,y-(tier===0?size*.15:size*.07));
  const lift=bottom-low;
  const transform=([vx,vy,vz])=>{
    v.set(vx*sx,vy*sy,vz*sz).applyQuaternion(q);
    return [v.x+x,v.y+lift,v.z+z];
  };
  // Represent some coarse samples with recognizable silhouettes. Their
  // trim and reinforcement use the sample's existing material allocation.
  if(tier===0&&!distant){
    const style=random();
    const timbers=material==='wood'&&style<.64;
    const girders=material==='steel'&&style<.72;
    const roofSheet=material==='roof'&&style<.54;
    const member=(a,b,w,d,tint,taper)=>beam(THREE,batch,transform(a),transform(b),w,d,color.setHex(tint),taper);
    if(timbers||girders||roofSheet){
      if(roofSheet){
        for(let j=-2;j<=2;j++)member([-.56,0,j*.16],[.45+j*.06,j*.06,j*.16],sz*.17,Math.max(.014,sy*.14),palette[j%2?0:1],.85);
      }else if(girders){
        for(const side of [-1,1])member([-.59,side*.61,0],[.43,side*.61+.27,.16],sz*.73,sy*.28,palette[0],.9);
        member([-.59,0,0],[.43,.27,.16],sz*.22,sy*1.24,palette[2],.88);
      }else{
        member([-.66,.08,0],[.58,.16,.065],sz*.53,sy*.68,palette[0],.61);
        member([-.46,.21,.05],[.78,.28,.20],sz*.19,sy*.33,palette[1],.15);
        if(style<.20)member([-.33,.23,0],[-.21,.33,1.8],sz*.28,sy*.48,palette[2],.62);
      }
      return;
    }
    if(material==='concrete'&&style<.38){
      for(const offset of [-.29,.22]){
        const start=transform([.29,-.06,offset]), bend=transform([.59,.24,offset+.08]);
        const tip=transform([.77,.64,offset+.25]);
        const width=Math.max(.016,size*.025);
        beam(THREE,batch,start,bend,width,width,new THREE.Color(0x8b5340),1);
        beam(THREE,batch,bend,tip,width,width,new THREE.Color(0x684235),.8);
      }
    }
    if(material==='brick'&&style<.24){
      for(let i=0;i<3;i++){
        const course=(i-1)*.26, length=.45-i*.13;
        member([-length,course,.36],[length+.14,course+.02,.36],sz*.41,sy*.244,palette[i===1?2:0],.88);
        member([-length,course+.12,.37],[length,course+.15,.37],sz*.41,sy*.043,0xb9a187,.85);
      }
    }
  }
  const points=shape.points.map(transform);
  for (const {indices:[a,b,c],level} of shape.faces) {
    const shade = level > .23 && random() < .37 ? 1 : random() < .12 ? 2 : 0;
    color.setHex(palette[shade]).multiplyScalar(tone * (.88 + level * .22 + random() * .21));
    batch.triangle(points[a],points[b],points[c],color);
  }
}

// Highest marginal allocation first: an unchanged cell retains its ranked
// samples when a separate cell gains volume, except at the shared detail cap.
// The aggregate bed carries the complete volume; visual clasts are accents.
function* samples(ledger, tier, groups, limit=LIMITS[tier]) {
  const fraction = material => material === 'glass' ? [0, .2, .8][tier] :
    [ledger.profile.tiers[0], ledger.profile.tiers[1], 1 - ledger.profile.tiers[0] - ledger.profile.tiers[1]][tier];
  let total = 0;
  const heap = [];
  const higher=(a,b)=>{const d=a.volume/(a.rank+.5)-b.volume/(b.rank+.5);return d!==0?d>0:a.cell.key!==b.cell.key?a.cell.key<b.cell.key:a.material!==b.material?a.material<b.material:a.rank<b.rank;};
  function push(field){
    let i=heap.length;heap.push(field);
    while(i){const parent=(i-1)>>1;if(!higher(heap[i],heap[parent]))break;
      [heap[i],heap[parent]]=[heap[parent],heap[i]];i=parent;}
  }
  function pop(){
    const top=heap[0],tail=heap.pop();
    if(heap.length){heap[0]=tail;let i=0;
      for(;;){const l=i*2+1,r=l+1;if(l>=heap.length)break;
        const best=r<heap.length&&higher(heap[r],heap[l])?r:l;
        if(!higher(heap[best],heap[i]))break;
        [heap[best],heap[i]]=[heap[i],heap[best]];i=best;}}
    return top;
  }
  const fields=[],bestByMaterial=new Map();
  for(const [index,cell] of groups.entries()){
    for(const [material,solid] of cell.materials){
      const volume=solid*fraction(material);
      if(volume<=0)continue;
      total+=volume;
      const field={cell,material,volume,rank:0};fields.push(field);
      if(!bestByMaterial.has(material)||higher(field,bestByMaterial.get(material)))bestByMaterial.set(material,field);
    }
    if(index%16===15)yield;
  }
  const count=Math.min(limit,Math.ceil(total/targetVolume[tier]));
  const pieces=[];
  const sampleSize=field=>{
    // Large retained components get large surface accents without increasing
    // the detail count. Rare glazing/metal remains physically thin and small.
    const marginal=field.volume/(field.rank+1);
    const scale=tier===0?Math.max(.25,Math.min(6,marginal/targetVolume[tier])):
      Math.max(.12,Math.min(1.5,marginal/targetVolume[tier]));
    return Math.cbrt(targetVolume[tier]*1.25*scale);
  };
  const reserved=new Set([...bestByMaterial.values()].sort((a,b)=>higher(a,b)?-1:1).slice(0,count));
  for(const field of reserved)pieces.push({...field,size:sampleSize(field)});
  for(const [i,field] of fields.entries()){
    push(reserved.has(field)?{...field,rank:1}:field);
    if(i%64===63)yield;
  }
  for(let i=pieces.length;i<count;i++){
    const field=pop();
    pieces.push({...field,size:sampleSize(field)});
    push({...field,rank:field.rank+1});
    if(i%48===47)yield;
  }
  return pieces;
}

function* build(THREE, owner, ledger, cells) {
  const batch = makeBatch(THREE), fine = makeBatch(THREE), far=makeBatch(THREE);
  const {profile, cellSize} = ledger;
  cells.sort((a,b)=>a.key.localeCompare(b.key));
  const patches = new Map();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let patchWork=0;
  for (const cell of cells) {
    // Anchor lobes to stable cell coordinates instead of their changing centroid.
    const cx = Number(cell.key.split(':')[0])*cellSize, cz = Number(cell.key.split(':')[1])*cellSize;
    const [ix, iz] = cell.key.split(':').map(Number);
    const rng = rubbleRandom(rubbleSeed(owner.id + '/' + cell.key));
    const rx = cellSize * (1.11 + rng() * .58);
    const rz = cellSize * (1.08 + rng() * .64);
    const rise = cell.volume / (profile.compact * rx * rz);
    patches.set(cell.key, {cx, cz, rx, rz, rise, a: rng() * 6});
    minX = Math.min(minX, ix - 2); maxX = Math.max(maxX, ix + 2);
    minZ = Math.min(minZ, iz - 2); maxZ = Math.max(maxZ, iz + 2);
    if(++patchWork%24===0)yield;
  }
  function height(x, z) {
    const ix = Math.round(x / cellSize), iz = Math.round(z / cellSize);
    let y = 0;
    for (let u = ix - 2; u <= ix + 2; u++) for (let v = iz - 2; v <= iz + 2; v++) {
      const p = patches.get(u + ':' + v);
      if (!p) continue;
      const dx = (x - p.cx) / p.rx, dz = (z - p.cz) / p.rz;
      const r = Math.hypot(dx, dz);
      const angle=Math.atan2(dz,dx);
      const edge=.91+.19*Math.sin(angle*3+p.a)+.11*Math.cos(angle*7-p.a);
      if(r<edge){
        const t=r/edge;
        y+=p.rise*(1-t)**1.35*(.90+.16*Math.cos(angle*5+p.a)*t);
      }
    }
    return y;
  }
  // A continuous low aggregate surface fills interstices and remains at far LOD.
  // Its lobes are shaped by deposited solids. The void ratio is a visual input.
  const step = cellSize / 4;
  const heights = new Map();
  for (let z = minZ * 4; z <= maxZ * 4; z++) {
   for (let x = minX * 4; x <= maxX * 4; x++) {
    const px = x * step, pz = z * step, y = height(px, pz);
    const rand = rubbleRandom(rubbleSeed(owner.id + '/bed/' + x + ':' + z));
    const relief=Math.min(.40,y*.60)*(rand()-.5);
    const point=[px,.017+Math.max(0,y+relief),pz];
    const tone = new THREE.Color(profile.colors[0]).lerp(new THREE.Color(profile.colors[2]),rand() * .83);
    heights.set(x + ':' + z, {point,tone:tone.multiplyScalar(.67+rand()*.24+relief*1.15)});
    if(++patchWork%24===0)yield;
   }
   if(z%3===0)yield;
  }
  const sample=(x,z)=>heights.get(x+':'+z);
  // Integrate the same height-field triangles we submit (area × mean height).
  // Normalize to the snapshot's displaced solid / packing volume. This is a
  // bulk envelope, NOT a sum of overlapping decorative clast mesh volumes.
  const solid=cells.reduce((sum,c)=>sum+c.volume,0);
  const targetBulk=solid/profile.compact;
  let rawBulk=0;
  for(let z=minZ*4;z<maxZ*4;z++){
    for(let x=minX*4;x<maxX*4;x++){
      const a=sample(x,z),b=sample(x+1,z),c=sample(x,z+1),d=sample(x+1,z+1);
      rawBulk+=step*step/6*(a.point[1]+2*b.point[1]+2*c.point[1]+d.point[1]-6*.017);
      if(++patchWork%48===0)yield;
    }
    if(z%3===0)yield;
  }
  const scale=rawBulk>0?targetBulk/rawBulk:0;
  let maxHeight=0;
  for(let z=minZ*4;z<=maxZ*4;z++){
    for(let x=minX*4;x<=maxX*4;x++){
      const {point}=sample(x,z);point[1]=.017+(point[1]-.017)*scale;
      maxHeight=Math.max(maxHeight,point[1]-.017);
      if(++patchWork%48===0)yield;
    }
    if(z%4===0)yield;
  }

  for (let z=minZ*4;z<=maxZ*4;z++) {
   for (let x=minX*4;x<=maxX*4;x++) {
    const vert=sample(x,z);
    vert.normal = new THREE.Vector3((sample(x-1,z)?.point[1]??.017)-(sample(x+1,z)?.point[1]??.017),
      2*step,(sample(x,z-1)?.point[1]??.017)-(sample(x,z+1)?.point[1]??.017)).normalize();
    if(++patchWork%48===0)yield;
   }
   if(z%6===0)yield;
  }
  let farRaw=0;
  for(let z=minZ*4;z<maxZ*4;z+=2){
    for(let x=minX*4;x<maxX*4;x+=2){
      const a=sample(x,z),b=sample(x+2,z),c=sample(x,z+2),d=sample(x+2,z+2);
      farRaw+=4*step*step/6*(a.point[1]+2*b.point[1]+2*c.point[1]+d.point[1]-6*.017);
      if(++patchWork%48===0)yield;
    }
  }
  const farScale=farRaw>0?targetBulk/farRaw:1;
  function surface(x,z,distant=false) {
    const stride=distant?2:1,spacing=step*stride;
    const u=Math.floor(x/spacing),v=Math.floor(z/spacing),dx=x/spacing-u,dz=z/spacing-v;
    const h=(i,j)=>sample(i*stride,j*stride)?.point[1]??.017;
    const a=h(u,v),b=h(u+1,v),c=h(u,v+1),d=h(u+1,v+1);
    const y=dx+dz<=1?a+(b-a)*dx+(c-a)*dz:d+(c-d)*(1-dx)+(b-d)*(1-dz);
    return distant?.017+(y-.017)*farScale:y;
  }
  const direction = (rubbleSeed(owner.id) % 100) * .061;
  const materialSamples={};
  function* addClasts(target,tier,limit,distant=false) {
    const pieces=yield* samples(ledger,tier,cells,limit);
    for (const [i,{cell, material, size, rank}] of pieces.entries()) {
      if(!distant)materialSamples[material]=(materialSamples[material]??0)+1;
      const rng = rubbleRandom(rubbleSeed(owner.id + '/' + cell.key + '/' + material + '/' + tier + '/' + rank));
      const theta = rng() * Math.PI * 2, radius = Math.sqrt(rng()) * cellSize * (tier === 2 ? 1.54 : 1.01);
      const [ix,iz]=cell.key.split(':').map(Number);
      const x = ix*cellSize + Math.cos(theta) * radius;
      const z = iz*cellSize + Math.sin(theta) * radius;
      const apparent=size*(tier===2?1.32:1)*(.40+rng()**1.2*1.52)*(distant?1.28:1);
      const base=surface(x,z,distant);
      const seat=tier===2?.021:-apparent*.10;
      clast(THREE,target,x,base+seat,z,apparent,material,tier,rng,direction+theta*.28,distant);
      if(i%6===5)yield;
    }
    return pieces.length;
  }
  const counts={};
  for(let tier=0;tier<3;tier++)counts[tierName[tier]]=yield* addClasts(tier===2?fine:batch,tier,LIMITS[tier]);
  yield* addClasts(far,0,24,true);
  yield* addClasts(far,1,22,true);
  function* bed(target,stride) {
    let triangles=0;
    for (let z = minZ * 4; z < maxZ * 4; z+=stride) {
     for (let x = minX * 4; x < maxX * 4; x+=stride) {
      const a=sample(x,z),b=sample(x+stride,z),c=sample(x,z+stride),d=sample(x+stride,z+stride);
      for (const triangle of [[a, c, b], [b, c, d]]) {
        if (triangle.every(v => v.point[1] <= .017000001)) continue;
        const vertices=triangle.map(v=>stride===1?v.point:[v.point[0],.017+(v.point[1]-.017)*farScale,v.point[2]]);
        target.triangle(...vertices,triangle.map(v=>v.tone),triangle.map(v=>v.normal));
        triangles++;
      }
      if(++patchWork%32===0)yield;
     }
     if(z%(stride*4)===0)yield;
    }
    return triangles;
  }
  const bedTriangles=yield* bed(batch,1);
  yield* bed(far,2);
  yield* drawRemnants(THREE,batch,owner,ledger);
  yield* drawRemnants(THREE,far,owner,ledger,true);
  // Keep completed geometry private until atomic installation; cancelled slices dispose partial LODs.
  let main,detail,farGeometry,complete=false;
  try{
    main=yield* batch.geometry();yield;
    detail=yield* fine.geometry();yield;
    farGeometry=yield* far.geometry();
    complete=true;
    return {main,fine:detail,far:farGeometry,counts,bedTriangles,materialSamples,
      envelope:{solid,targetBulk,bedBulk:rawBulk*scale,farBedBulk:farRaw*farScale,maxHeight}};
  }finally{if(!complete){main?.dispose();detail?.dispose();farGeometry?.dispose();}}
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
      vec3 q = rubblePosition * 1.2;
      float grit = dot(axis, vec3(texture2D(rubbleGrain,q.yz).g,
        texture2D(rubbleGrain,q.xz).g,texture2D(rubbleGrain,q.xy).g));
      diffuseColor.rgb *= (0.55 + chips * 0.54) * mix(0.72 + grit * 0.40, 0.20 + grit * 1.17, rubbleAggregate);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float rubbleRelief=(grit*0.89+chips*0.11)*mix(0.010,0.034,rubbleAggregate);
      vec3 dPosX=dFdx(-vViewPosition),dPosY=dFdy(-vViewPosition);
      vec3 axisX=cross(dPosY,normal),axisY=cross(normal,dPosX);
      float det=dot(dPosX,axisX);
      if(abs(det)>1e-9){
        normal=normalize(abs(det)*normal-sign(det)*(dFdx(rubbleRelief)*axisX+dFdy(rubbleRelief)*axisY));
      }
    `);
  };
  return {material,grain};
}

export function createRubbleRealism(THREE, scene, onPresented=()=>{}) {
  const root = new THREE.Group();
  root.name = 'DD06 settled component rubble';
  scene.add(root);
  const {material,grain} = aggregateMaterial(THREE);
  const owners = new Map(), dirty = new Set();
  let time=0, job=null, completed=0, peakSliceMs=0;

  function register(owner) {
    owners.set(owner, {ledger:createRubbleLedger(owner), ready:0, pending:[], presented:new Set()});
  }
  function deposit(part, overflow) {
    const e = owners.get(part.building);
    if (!e?.ledger.deposit(part, overflow)) return false;
    if(!overflow&&part.state==='falling')e.pending.push(part);
    dirty.add(part.building);
    return true;
  }
  function retainRemnants(owner) {
    const e=owners.get(owner);
    if(!e||owner.interiorProfile?.kind==='open-canopy')return;
    const {archetype}=e.ledger;
    const preferred=archetype==='steel'||archetype==='concrete'?'column':'facade';
    const sign=owner.streetFacingZ??1;
    const candidates=owner.parts.filter(p=>p.floor===0&&p.state==='attached'&&['column','wall','facade'].includes(p.type));
    const quality=p=>{
      const {x,z}=p.original.position;
      return (p.type===preferred?1.1:0)+(x-owner.x)/owner.w+(z-owner.z)*sign/owner.d*.7;
    };
    candidates.sort((a,b)=>quality(b)-quality(a));
    const first=candidates[0];
    if(!first)return;
    const second=candidates.find(p=>p!==first&&p.type!==first.type&&
      p.original.position.distanceTo(first.original.position)<Math.max(4,owner.w*.42));
    for(const [index,part] of [first,second].entries()){
      if(!part)continue;
      const fraction=Math.min(index===0?.88:.57,(owner.h*(index===0?.26:.16)+.30)/part.original.size.y);
      if(e.ledger.retain(part,fraction)){
        const remaining=part.size.y*fraction;
        part.size.y-=remaining;
        part.position.y+=remaining*.5;
      }
    }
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
  function install({owner,e,pending},next) {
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
        envelope:next.envelope,materialSamples:next.materialSamples,
        triangles: (next.main.attributes.position.count + next.fine.attributes.position.count) / 3,
        farTriangles:next.far.attributes.position.count/3,meshes:3};
      for(const p of pending){
        e.presented.add(p);
        onPresented(p);
      }
      completed++;
  }
  function update(dt) {
    time+=dt;
    if(!job&&!dirty.size)return;
    const begin=performance.now();
    for(let i=0;i<12&&(i===0||performance.now()-begin<2.5);i++){
      if(!job){
        for(const owner of dirty){
          const e=owners.get(owner);
          if(e.ready>time)continue;
          const cells=[...e.ledger.cells.values()].map(cell=>({...cell,materials:new Map(cell.materials)}));
          const snapshot={profile:e.ledger.profile,cellSize:e.ledger.cellSize,remnants:[...e.ledger.remnants],archetype:e.ledger.archetype};
          job={owner,e,pending:e.pending.splice(0),iterator:build(THREE,owner,snapshot,cells)};
          e.ready=time+.20;
          dirty.delete(owner);
          break;
        }
        if(!job)break;
      }
      const result=job.iterator.next();
      if(result.done){
        install(job,result.value);
        job=null;
        break;
      }
    }
    peakSliceMs=Math.max(peakSliceMs,performance.now()-begin);
  }
  function reset() {
    dirty.clear();
    job?.iterator.return();
    job=null;
    time=0;completed=0;peakSliceMs=0;
    for (const e of owners.values()) {
      release(e);e.ledger.reset();e.ready=0;e.pending.length=0;e.presented.clear();
    }
  }
  function dispose() {
    reset();
    owners.clear();
    root.removeFromParent();
    material.dispose();
    grain.dispose();
  }
  return {root, register, deposit, retainRemnants, update, reset, dispose,
    presented: part => !!owners.get(part.building)?.presented.has(part),
    rebuildStats:()=>({pending:dirty.size+(job?1:0),completed,peakSliceMs}),
    has: owner => owners.has(owner),
    report(owner) {
      const e = owners.get(owner);
      return e ? {...e.ledger.report(), render: e.metrics ?? null} : null;
    }};
}
