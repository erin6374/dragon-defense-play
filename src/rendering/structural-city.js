import {structuralTypology,rubbleRandom,rubbleSeed} from '../simulation/rubble-material-ledger.js';
import {createMovingFracture, createRubbleRealism} from './rubble-realism.js';
import {tipSidePanel} from '../simulation/frontage-rubble.js';
import {distanceToBox,supportedFloors,integrateFragment,verticalExtent,nearestSupports,createStructuralImpactIndex} from '../simulation/structural-dynamics.js';
import {containsParcel} from '../simulation/viewer-parcels.js';
import {interiorProfile,interiorFurnishings} from '../simulation/interior-profiles.js';
import {legacyDamageTarget,legacyStructuralLimit} from '../simulation/legacy-building-damage.js';
// Physical components, not an opaque backing volume. All static and broken pieces
// share instanced draw batches. This is a bounded game simulation, not an engineering solver.


// Preserve every pending GPU update range across fixed simulation steps and
// render skips. Coalesce neighboring writes; bound disjoint upload requests.
export function markStructuralRange(attribute,index,stride){
 if(!attribute)return;
 if(typeof attribute.addUpdateRange==='function'&&typeof attribute.clearUpdateRanges==='function'&&Array.isArray(attribute.updateRanges)){
  const start=index*stride,end=start+stride,ranges=attribute.updateRanges,last=ranges.at(-1);
  if(last&&start<=last.start+last.count&&end>=last.start){
   const lo=Math.min(last.start,start),hi=Math.max(last.start+last.count,end);
   last.start=lo;last.count=hi-lo;
  }else if(ranges.length>=32){
   let lo=start,hi=end;for(const r of ranges){lo=Math.min(lo,r.start);hi=Math.max(hi,r.start+r.count);}
   attribute.clearUpdateRanges();attribute.addUpdateRange(lo,hi-lo);
  }else attribute.addUpdateRange(start,stride);
 }
 attribute.needsUpdate=true;
}

// Only submit actual visible opaque components. Physical identities remain
// stable; render slots are independent, dense, and removed by swap-with-last.
export function createDenseStructuralSlots(mesh,capacity,white){
 const owners=[],slots=new Map();
 mesh.count=0;mesh.visible=false;
 function put(part,matrix,color=white){
  let slot=slots.get(part);
  if(slot===undefined){
   if(owners.length>=capacity)throw Error('Structural instance capacity exceeded');
   slot=owners.length;owners.push(part);slots.set(part,slot);
   mesh.count=owners.length;mesh.visible=true;
   mesh.setColorAt(slot,color);markStructuralRange(mesh.instanceColor,slot,3);
  }
  mesh.setMatrixAt(slot,matrix);markStructuralRange(mesh.instanceMatrix,slot,16);
 }
 function remove(part){
  const slot=slots.get(part);if(slot===undefined)return;
  const last=owners.length-1,tail=owners[last];
  if(slot!==last){
   const matrix=mesh.instanceMatrix.array,color=mesh.instanceColor.array;
   matrix.copyWithin(slot*16,last*16,last*16+16);
   color.copyWithin(slot*3,last*3,last*3+3);
   markStructuralRange(mesh.instanceMatrix,slot,16);markStructuralRange(mesh.instanceColor,slot,3);
   owners[slot]=tail;slots.set(tail,slot);
  }
  owners.pop();slots.delete(part);mesh.count=owners.length;mesh.visible=owners.length>0;
 }
 function recolor(part,color){
  const slot=slots.get(part);if(slot===undefined)return;
  mesh.setColorAt(slot,color);markStructuralRange(mesh.instanceColor,slot,3);
 }
 return {put,remove,recolor,has:part=>slots.has(part),count:()=>owners.length};
}

// Keep the existing logical debris ring and eviction policy. Allocate a
// dense render slot only when a logical slot is first populated.
export function createDebrisRenderSlots(capacity){
 const slots=new Int32Array(capacity);slots.fill(-1);let count=0;
 return {slotFor(logical){
  if(slots[logical]<0)slots[logical]=count++;
  return slots[logical];
 },count:()=>count,reset(){slots.fill(-1);count=0;}};
}

export function createStructuralCity(THREE,scene,bank,{sparsePresentationRestore=false,componentRubble=false}={}){
 const groups={front:new THREE.Group(),backNear:new THREE.Group(),backMid:new THREE.Group(),backFar:new THREE.Group(),school:new THREE.Group()};
 for(const [name,g] of Object.entries(groups)){g.name='structural-'+name;scene.add(g)}
 const buildings=[],parts=[],buckets=new Map(),moving=new Set(),supportWork=new Set();let finalized=false,time=0,particlesEnabled=true,rubbleVisible=true,supportPasses=0,impactQueries=0,impactBaselineCandidates=0,impactCandidates=0;
 const impactIndexes=new WeakMap();
 const dirtyPresentation=sparsePresentationRestore?new Set():null;
 let lastPresentationRestore=null;
 const white=new THREE.Color(0xffffff);
 const rubble=componentRubble?createRubbleRealism(THREE,scene,p=>write(p)):null;
 const rubbleFragment=rubble?createMovingFracture(THREE):null;
 const fracturedDeck=rubble?createMovingFracture(THREE,true):null;
 const usesComponentRubble=b=>!!rubble?.has(b);
 const depositRubble=(p,overflow=false)=>rubble?.deposit(p,overflow);
 const brokenGeometry=new THREE.BoxGeometry(1,1,1,2,2,2);const bp=brokenGeometry.attributes.position;for(let i=0;i<bp.count;i++){const x=bp.getX(i),y=bp.getY(i),z=bp.getZ(i),r=Math.sin(x*71+y*93+z*39)*.045;bp.setXYZ(i,x+r,y+r*.7,z-r*.8)}brokenGeometry.computeVertexNormals();
 const cube=new THREE.BoxGeometry(1,1,1),dummy=new THREE.Object3D(),zero=new THREE.Matrix4().makeScale(0,0,0);
 // Shared I-section for exposed steel columns, normalized to the existing
 // proxy dimensions. It is used only on explicit steel typology columns.
 const steelColumn=rubble?(()=>{
  const positions=[];
  for(const [x,w,d] of [[-.39,.22,1],[.39,.22,1],[0,.56,.18]]){
   const indexed=new THREE.BoxGeometry(w,1,d).translate(x,0,0),box=indexed.toNonIndexed();
   positions.push(...box.attributes.position.array);box.dispose();indexed.dispose();
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();return g;
 })():null;

 const materials={
  brick:bank.getBuilding('brick',0x965f4c),brickBrown:bank.getBuilding('brick',0x7a4a3d),brickRed:bank.getBuilding('brick',0x96533f),brickTan:bank.getBuilding('brick',0xa2715c),stone:bank.getBuilding('limestone',0xc9bcaa),stoneGray:bank.getBuilding('limestone',0xb8b2a9),cream:bank.getBuilding('limestone',0xd3c4a8),creamWarm:bank.getBuilding('limestone',0xcbb79b),
  concrete:bank.concrete,roof:bank.roof,frame:bank.blackMetal,
  plaster:new THREE.MeshStandardMaterial({color:0xc2b7a3,roughness:.95,metalness:0,envMapIntensity:0.02}),wood:new THREE.MeshStandardMaterial({color:0x67503e,roughness:.85,metalness:0,envMapIntensity:0.02}),
  furniture:new THREE.MeshStandardMaterial({color:0x53606b,roughness:.72,metalness:0.05}),
  glass:new THREE.MeshPhysicalMaterial({color:0x6295ad,roughness:.08,metalness:.32,clearcoat:1.0,clearcoatRoughness:.08,envMapIntensity:2.4,transparent:true,opacity:.82,depthWrite:false,side:THREE.DoubleSide}),
  room:new THREE.MeshStandardMaterial({color:0xe1d3b1,roughness:.90,metalness:0,emissive:0xf3bd77,emissiveIntensity:.05}),
  red:new THREE.MeshStandardMaterial({color:0x874232,roughness:.88,metalness:0})};
 // World-sized texture projection keeps brick courses coherent across many wall pieces.
 for(const key of ['brick','brickBrown','brickRed','brickTan','stone','stoneGray','cream','creamWarm']){
  const material=materials[key];material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 structuralPosition;varying vec3 structuralNormal;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
   vec4 structuralLocal=vec4(transformed,1.0);vec3 structuralN=objectNormal;
   #ifdef USE_INSTANCING
   structuralLocal=instanceMatrix*structuralLocal;structuralN=mat3(instanceMatrix)*structuralN;
   #endif
   structuralPosition=(modelMatrix*structuralLocal).xyz;structuralNormal=normalize(mat3(modelMatrix)*structuralN);`);
   shader.fragmentShader='varying vec3 structuralPosition;varying vec3 structuralNormal;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #ifdef USE_MAP
   vec3 n=abs(structuralNormal);vec2 masonryUv=n.x>n.z&&n.x>n.y?structuralPosition.zy:n.y>n.z?structuralPosition.xz:structuralPosition.xy;
   diffuseColor*=texture2D(map,masonryUv*.28);
   #endif`);
  };material.customProgramCacheKey=()=>'structural-world-masonry-v1';
 }
 const densities={column:4,slab:4,roof:3,wall:2,facade:2,window:.18,frame:.4,furniture:.7,stair:1.8,partition:.65,foundation:8};
 function addPart(b,type,mat,x,y,z,w,h,d,floor=0,rotation=0){
  const initHealth = type==='column'?(b.school?12.0:4.5):type==='window'?.18:2.0;
  const p={id:parts.length,building:b,type,mat,floor,position:new THREE.Vector3(x,y,z),size:new THREE.Vector3(w,h,d),rotation:new THREE.Euler(0,rotation,0),state:'attached',health:initHealth,initialHealth:initHealth,velocity:new THREE.Vector3(),spin:new THREE.Vector3(),age:0};
  p.ownerIndex=b.parts.length;p.original={position:p.position.clone(),rotation:p.rotation.clone(),size:p.size.clone()};p.mass=Math.max(.05,w*h*d*(densities[type]||1));
  parts.push(p);b.parts.push(p);return p;
 }
 function addBuilding(o){
  if(finalized)throw Error('Buildings must be registered before finalize');
  const b={...o,damage:0,pressure:0,parts:[],sections:[],windows:[],collapseClock:0,supportRevision:0,stories:o.stories||3};b.front=o.z+(o.streetFacingZ??1)*o.d*.5;
  if(o.school)b.layer='school';
  else if(o.background)b.layer=(o.z<-95?'backFar':o.z<-63?'backMid':'backNear');
  else b.layer='front';
  b.interiorProfile=interiorProfile(b);
  if(b.viewerParcel)b.stories=b.interiorProfile.stories;
  b.floorHeight=b.h/b.stories;b.fallenFloors=new Set();buildings.push(b);
  if(o.viewerParcel){
   b.structuralDetached=0;
   b.hideIntactGeometry=true;
   b.exposedInteriorParts=new Set();
   const typology=rubble&&!o.school?structuralTypology(b):null;
   const thick=.24, deckThickness=typology?.deckThickness??thick;
   // Fit each deck once in plan. Clip the span at skewed party walls
   // instead of losing every bay along a rotated or narrow footprint.
   const columns=Math.min(5,Math.max(2,Math.ceil(b.w/4)));
   const rows=Math.min(6,Math.max(2,Math.ceil(b.d/4)));
   const cells=[];
   for(let ix=0;ix<columns;ix++)for(let iz=0;iz<rows;iz++){
    const x=b.x+(ix-(columns-1)/2)*b.w/columns,z=b.z+(iz-(rows-1)/2)*b.d/rows;
    for(const ratio of [.98,.86,.68,.48,.30]){
     const w=b.w/columns*ratio,d=b.d/rows*ratio;
     if(!interiorFitsParcel(b,{original:{position:{x,z},size:{x:w,z:d}}}))continue;
     cells.push({x,z,w,d});break;
    }
   }
   const foundation=addPart(b,'foundation','concrete',b.x,.07,b.z,b.w,.14,b.d);
   if(typology&&b.polys){
    const area=ring=>Math.abs(ring.reduce((a,p,i)=>{const q=ring[(i+1)%ring.length];return a+p[0]*q[1]-q[0]*p[1]},0))/2;
    const solidArea=b.polys.reduce((sum,[outer,...holes])=>sum+area(outer)-holes.reduce((n,ring)=>n+area(ring),0),0);
    foundation.solidAreaRatio=Math.max(0,Math.min(1,solidArea/(b.w*b.d)));
   }

   if(b.interiorProfile.kind==='open-canopy'){
    // Pass 16 places three pump supports below an elevated roof, with
    // no enclosing walls. Keep the source parcel as collision authority.
    const eave=5.25;
    for(const u of [-.36,0,.36])
     addPart(b,'column','concrete',b.x+u*b.w,eave/2,b.front-2.8,.50,eave+.12,.56);
    for(const {x,z,w,d} of cells)addPart(b,'roof','roof',x,eave+.235,z,w,.55,d);
    b.slabs=[];
    b.structuralParts=b.parts.filter(p=>p.type!=='foundation');
    return b;
   }
   // Locate each vertical panel on its actual elevation, including setbacks.
   // Split tall halls vertically without adding fictitious occupied floors.
   const panels=[];
   for(const alongX of [true,false]){
    const span=alongX?b.w:b.d,center=alongX?b.x:b.z;
    const bays=Math.min(9,Math.max(3,Math.ceil(span/4))),axis=alongX?0:1;
    for(let bay=0;bay<bays;bay++){
     const u=center+span*((bay+.5)/bays-.5),edges=[];
     for(const [ring] of b.polys)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j],c=ring[i];
      if((a[axis]>u)===(c[axis]>u))continue;
      edges.push(a[1-axis]+(c[1-axis]-a[1-axis])*(u-a[axis])/(c[axis]-a[axis]));
     }
     if(edges.length<2)continue;
     for(const side of [-1,1]){
      const v=(side<0?Math.min(...edges):Math.max(...edges))-side*thick*.5;
      const width=span*.96/bays;
      const face=alongX&&side===(b.streetFacingZ??1);
      // Estimate openings on the street elevation and less on side/rear walls.
      // Original authored model retains exact visual openings.
      const glazing=typology?(face?typology.glazing:typology.glazing*.40):0;
      panels.push(alongX?['facade',u,v,width,thick,glazing]:['wall',v,u,thick,width,glazing]);
     }
    }
   }
   const bands=Math.ceil(b.floorHeight/4.8),rise=b.floorHeight/bands;
   for(let floor=0;floor<b.stories;floor++){
    const y=floor*b.floorHeight;
    const columnSize=typology?.columnSize??thick;
    const xs=typology?.grid&&b.w>=12?[-.38,0,.38]:[-.42,.42];
    const zs=typology?.grid&&b.d>=12?[-.38,0,.38]:[-.42,.42];
    for(const dz of zs)for(const dx of xs){
     const x=b.x+dx*b.w,z=b.z+dz*b.d;
     if(typology&&!interiorFitsParcel(b,{original:{position:{x,z},size:{x:columnSize,z:columnSize}}}))continue;
     addPart(b,'column',typology?.column??'concrete',x,y+b.floorHeight/2,z,columnSize,b.floorHeight,columnSize,floor);
    }
    for(const [type,x,z,w,d,glazing] of panels)for(let band=0;band<bands;band++){
     const panel=addPart(b,type,typology?.wall??'brick',x,y+rise*(band+.5),z,w,rise,d,floor);
     if(typology)panel.glazingAreaRatio=glazing;
    }
    for(const {x,z,w,d} of cells){
     if(floor===b.stories-1)addPart(b,'roof','roof',x,b.h,z,w,deckThickness,d,floor);
     const deck=floor===0?'concrete':typology?.deck??(b.interiorProfile.kind==='residential'?'wood':'concrete');
     addPart(b,'slab',deck,x,y+deckThickness/2,z,w,deckThickness,d,floor);
    }
   }
   // Church naves and assembly halls use an open volume, not a stack of
   // residential floors. Their seating and furnishings are non-structural.
   for(const p of interiorFurnishings(b,b.interiorProfile)){
    const candidate={original:{position:{x:p.x,y:p.y,z:p.z},size:{x:p.w,y:p.h,z:p.d}}};
    if(p.y-p.h/2<0||p.y+p.h/2>b.h||!interiorFitsParcel(b,candidate))continue;
    addPart(b,p.type,p.mat,p.x,p.y,p.z,p.w,p.h,p.d,p.floor);
   }
   b.slabs=b.parts.filter(p=>p.type==='slab');
   b.structuralParts=b.parts.filter(p=>['column','slab','wall','facade','roof'].includes(p.type));
   return b;
  }
  const bayCount=o.bays||Math.max(2,Math.round(b.w/2.7)),bw=b.w/bayCount,x0=b.x-b.w*.5,z0=b.z-b.d*.5,sh=b.floorHeight;
  const wall=o.kind||'brick';const tileX=Math.ceil(b.w/3),tileZ=Math.ceil(b.d/3.5);
  addPart(b,'foundation','concrete',b.x,.07,b.z,b.w,.14,b.d,0);
  for(let f=0;f<b.stories;f++){
   const base=f*sh;
   // Segmented floor slabs: perforations are actual missing pieces, not a decal.
   for(let ix=0;ix<tileX;ix++)for(let iz=0;iz<tileZ;iz++){if(f>0&&ix===0&&iz<2)continue;addPart(b,'slab',f===0?'concrete':'wood',x0+(ix+.5)*b.w/tileX,base+.15,z0+(iz+.5)*b.d/tileZ,b.w/tileX-.025,.25,b.d/tileZ-.025,f);}
   // Structural columns on front, middle and rear bearing lines.
   for(let ix=0;ix<=bayCount;ix++)for(const z of [b.front-.25,b.z,z0+.25])addPart(b,'column','concrete',x0+ix*bw,base+sh*.5,z,.24,sh,.27,f);
   // Front elevation assembled around separate window openings.
   for(let ix=0;ix<bayCount;ix++){
    // Historic projecting bays and the campus's low strip glazing are part of
    // the damageable shell, so trim cannot survive as a floating overlay.
    const bayProjection=o.projectingBays&&ix!==1?.48:0,front=b.front+bayProjection;
    const historicSash=o.historicSash&&f>0,glazingDepth=historicSash?-.12:.04;
    const entry=f===0&&ix===Math.floor(bayCount/2),x=x0+(ix+.5)*bw,glassW=historicSash?Math.min(1.45,bw*.48):bw-(o.school?.38:.68),glassH=o.institutional?(entry?3.1:1.65):sh-(entry?.62:o.school?1.05:1.6),wy=base+(o.institutional?(entry?.12:1.35):(entry?.12:o.school?.62:.95))+glassH*.5;
    // Historic windows are openings in a continuous masonry elevation. Resize
    // the existing four wall pieces rather than covering broad glass with trim.
    const bottom=wy-glassH*.5-base,top=base+sh-wy-glassH*.5;
    if(!entry)b.sections.push(addPart(b,'facade',wall,x,base+(historicSash?bottom*.5:.48),front,bw,historicSash?bottom:.90,.28,f));
    b.sections.push(addPart(b,'facade',wall,x,historicSash?base+sh-top*.5:base+sh-.27,front,bw,historicSash?top:.52,.32,f));
    const pier=historicSash?(bw-glassW)*.5:.2;
    for(const edge of [-1,1])b.sections.push(addPart(b,'facade',wall,x+edge*(bw*.5-pier*.5),historicSash?wy:base+sh*.5,front,pier,historicSash?glassH:sh-.6,.32,f));
    const pane=addPart(b,'window','glass',x,wy,front+glazingDepth,glassW,glassH,.035,f);b.windows.push(pane);
    for(const side of [-1,1])addPart(b,'frame','frame',x+side*glassW*.5,wy,front+glazingDepth+.04,.065,glassH+.10,.10,f);
    for(const yy of [wy-glassH*.5,wy,wy+glassH*.5])addPart(b,'frame','frame',x,yy,front+glazingDepth+.04,glassW,.065,.11,f);
    addPart(b,'frame',o.school?'concrete':'stone',x,wy-glassH*.5-.07,front+.12,glassW+.22,.13,.33,f);
    // Broad Street masonry relief uses the same breakable material batches.
    // Lintels shade recessed glazing; a stepped cornice reads at game distance.
    if(!o.school&&!o.background&&!o.institutional){
     addPart(b,'facade','stone',x,wy+glassH*.5+.10,front+.13,glassW+.32,.20,.38,f);
     if(f===b.stories-1){
      addPart(b,'facade',wall,x,b.h+.24,front+.16,bw-.025,.20,.48,f);
      addPart(b,'facade','stone',x,b.h+.49,front+.23,bw-.025,.12,.62,f);
      if(o.ornateRoofline){
       addPart(b,'facade','stone',x,b.h+.74,front+.25,bw-.025,.24,.52,f);
       if(ix===0||ix===bayCount-1){
        addPart(b,'facade','stone',x,b.h+1.12,front+.20,bw*.86,.52,.44,f);
        addPart(b,'roof','roof',x,b.h+1.02,b.z+.5,bw*.88,.62,b.d*.35,f);
       }
      }
     }
    }
    if(bayProjection){for(const side of [-1,1])addPart(b,'facade',wall,x+side*(bw*.5-.10),base+sh*.5,b.front+bayProjection*.5,.20,sh-.6,bayProjection,f);}
    if(o.institutional){
     // Broad pale fascia and mullioned horizontal windows visible in Street View.
     addPart(b,'facade','stoneGray',x,base+sh-.9,front,bw,1.25,.34,f);
     if(!entry)addPart(b,'facade','stoneGray',x,base+.66,front,bw,1.25,.28,f);
     addPart(b,'frame','frame',x,wy,front+glazingDepth+.04,.065,glassH,.10,f);
    }
    // Rear walls are segmented too; there is no full-height solid shell.
    addPart(b,'wall',wall,x,base+sh*.5,z0,bw-.03,sh-.16,.22,f);
   }
   for(const x of [x0,x0+b.w])for(let iz=0;iz<tileZ;iz++)addPart(b,'wall',wall,x,base+sh*.5,z0+(iz+.5)*b.d/tileZ,.25,sh-.15,b.d/tileZ-.03,f);
   // Authentic Interior Furniture & Room Partition Layouts
   // Populated for ALL buildings: houses, businesses, storefronts, and church.
   // Visible when facades are blown open; detaches and tumbles into street rubble on collapse.
   const isMcDonalds = b.name === 'mcdonalds-2109-broad';
   const isPharmacy = b.name === 'former-cvs-2131-broad';
   const isChurch = b.name === 'south-diamond-corner';
   const isTakeoutShop = b.name === 'susquehanna-crown-chicken' || b.name === 'north-red-brick-shop';
   const isOffice = b.name.includes('fund') || b.name === 'pcs-for-people' || b.name === 'broad-2129-newman' || b.name === 'north-2300-corner-commercial';

   if (isMcDonalds && f === 0) {
    // McDonald's Fast-Food Dining, Counter & Kitchen
    for (const bx of [x0 + 3.2, x0 + 6.2, x0 + 9.2]) {
     addPart(b,'furniture','wood',bx,base+0.76,b.front-2.6,1.4,0.08,0.75,f);
     addPart(b,'furniture','frame',bx,base+0.38,b.front-2.6,0.12,0.72,0.12,f);
     addPart(b,'furniture','red',bx,base+0.44,b.front-2.6+0.62,1.4,0.12,0.42,f);
     addPart(b,'furniture','red',bx,base+0.82,b.front-2.6+0.80,1.4,0.65,0.10,f);
     addPart(b,'furniture','red',bx,base+0.44,b.front-2.6-0.62,1.4,0.12,0.42,f);
     addPart(b,'furniture','red',bx,base+0.82,b.front-2.6-0.80,1.4,0.65,0.10,f);
    }
    addPart(b,'furniture','creamWarm',b.x+1.2,base+0.52,b.z,6.2,1.05,0.85,f);
    for (const rx of [-1.8, 0, 1.8]) {
     addPart(b,'furniture','frame',b.x+1.2+rx,base+1.24,b.z-0.05,0.42,0.36,0.32,f);
    }
    addPart(b,'furniture','frame',b.x+1.2,base+2.6,b.z,5.8,0.65,0.25,f);
    addPart(b,'furniture','frame',b.x+5.8,base+0.65,b.z-3.2,2.4,1.1,0.9,f);
    addPart(b,'furniture','frame',b.x+5.8,base+0.50,b.z+2.4,2.6,0.95,0.8,f);
   } else if (isPharmacy && f === 0) {
    // CVS / Pharmacy Retail Gondolas & Pharmacy
    for (const gx of [-6.5, -2.2, 2.2, 6.5]) {
     addPart(b,'furniture','frame',b.x+gx,base+0.85,b.front-4.5,0.72,1.65,5.8,f);
     addPart(b,'furniture','furniture',b.x+gx,base+0.55,b.front-4.5,0.76,0.08,5.7,f);
     addPart(b,'furniture','furniture',b.x+gx,base+1.15,b.front-4.5,0.76,0.08,5.7,f);
    }
    addPart(b,'furniture','creamWarm',b.x-7.8,base+0.50,b.front-1.8,2.8,0.95,0.80,f);
    addPart(b,'furniture','frame',b.x-7.8,base+1.16,b.front-1.8,0.45,0.36,0.38,f);
    addPart(b,'furniture','creamWarm',b.x+3.5,base+0.55,b.z-4.2,5.6,1.10,0.85,f);
    addPart(b,'furniture','wood',b.x+3.5,base+1.10,b.z-7.5,5.4,2.10,0.45,f);
   } else if (isChurch && f === 0) {
    // Berean Presbyterian Church Nave & Interior
    for (let row = 0; row < 8; row++) {
     const pz = b.front - 5.0 - row * 3.4;
     for (const side of [-1, 1]) {
      addPart(b,'furniture','wood',b.x+side*5.2,base+0.48,pz,4.6,0.12,0.62,f);
      addPart(b,'furniture','wood',b.x+side*5.2,base+0.88,pz-0.26,4.6,0.68,0.08,f);
     }
    }
    addPart(b,'furniture','wood',b.x,base+0.55,b.z-12.0,3.4,1.0,1.1,f);
    addPart(b,'furniture','wood',b.x-2.4,base+0.70,b.z-9.0,1.1,1.35,0.85,f);
    for (let tr = 0; tr < 6; tr++) {
     addPart(b,'furniture','wood',b.x,base+b.h*0.75,b.front-5.5-tr*5.8,b.w*0.82,0.45,0.45,f);
    }
   } else {
    // Residential Rowhouses, Apartments, Commercial Shops & Offices
    const rooms = b.background ? 2 : Math.max(2, Math.floor(b.w / 4));
    for (let room = 0; room < rooms; room++) {
     const cx = x0 + (room + 0.5) * b.w / rooms;
     if (room < rooms - 1) {
      const px = x0 + (room + 1) * b.w / rooms;
      addPart(b,'partition','plaster',px,base+sh*.48,b.z+2,.10,sh-.35,b.d*.42,f);
      addPart(b,'partition','plaster',px,base+sh*.82,b.z-1,.10,sh*.25,2,f);
     }
     const roomWidth = b.w / rooms - .12, doorWidth = Math.min(.95, roomWidth * .35), jamb = (roomWidth - doorWidth) / 2;
     for (const side of [-1, 1]) addPart(b,'partition','room',cx+side*(doorWidth+jamb)/2,base+sh*.5,b.z-2,jamb,sh-.32,.10,f);
     addPart(b,'partition','room',cx,base+sh-.45,b.z-2,doorWidth,.6,.10,f);

     if (isOffice) {
      const tx = cx + (room % 2 ? -0.35 : 0.35), tz = b.front - 2.2;
      addPart(b,'furniture','wood',tx,base+0.74,tz,1.4,0.08,0.75,f);
      addPart(b,'furniture','frame',tx,base+0.36,tz,1.2,0.68,0.60,f);
      addPart(b,'furniture','frame',tx,base+1.02,tz-0.12,0.52,0.40,0.08,f);
      addPart(b,'furniture','furniture',tx,base+0.46,tz+0.65,0.48,0.85,0.48,f);
      addPart(b,'furniture','frame',cx+1.1,base+0.65,b.z-1.5,0.50,1.20,0.60,f);
     } else if (isTakeoutShop && f === 0) {
      const tx = cx, tz = b.front - 2.0;
      addPart(b,'furniture','creamWarm',tx,base+0.52,tz,Math.min(1.8, b.w/rooms*.8),1.05,0.75,f);
      addPart(b,'furniture','frame',tx,base+1.18,tz,0.45,0.32,0.35,f);
      addPart(b,'furniture','furniture',tx,base+0.42,tz+0.9,0.38,0.82,0.38,f);
     } else if (f === 0) {
      // Ground floor residential living room
      const sofaX = cx + (room % 2 ? -0.35 : 0.35), sofaZ = b.front - 2.1;
      addPart(b,'furniture','furniture',sofaX,base+0.42,sofaZ,1.65,0.36,0.82,f);
      addPart(b,'furniture','furniture',sofaX,base+0.76,sofaZ-0.35,1.65,0.62,0.20,f);
      addPart(b,'furniture','furniture',sofaX-0.86,base+0.54,sofaZ,0.18,0.50,0.82,f);
      addPart(b,'furniture','furniture',sofaX+0.86,base+0.54,sofaZ,0.18,0.50,0.82,f);
      addPart(b,'furniture','wood',sofaX,base+0.36,sofaZ+0.92,1.05,0.08,0.55,f);
      addPart(b,'furniture','frame',sofaX,base+0.16,sofaZ+0.92,0.85,0.30,0.40,f);
      addPart(b,'furniture','wood',cx,base+0.40,b.z-1.8,1.25,0.46,0.42,f);
      addPart(b,'furniture','frame',cx,base+0.88,b.z-1.8,1.05,0.55,0.06,f);
      addPart(b,'furniture','wood',cx+(room%2?1.3:-1.3),base+0.92,b.z-2.4,0.92,1.80,0.32,f);
      addPart(b,'furniture','wood',cx,base+0.74,b.z+1.6,1.30,0.08,0.80,f);
      addPart(b,'furniture','furniture',cx-0.42,base+0.44,b.z+1.6,0.40,0.82,0.40,f);
      addPart(b,'furniture','furniture',cx+0.42,base+0.44,b.z+1.6,0.40,0.82,0.40,f);
     } else {
      // Upper floors: Bedroom
      const bedX = cx + (room % 2 ? -0.32 : 0.32), bedZ = b.front - 2.2;
      addPart(b,'furniture','wood',bedX,base+0.22,bedZ,1.60,0.26,1.95,f);
      addPart(b,'furniture','furniture',bedX,base+0.46,bedZ,1.52,0.26,1.85,f);
      addPart(b,'furniture','wood',bedX,base+0.90,bedZ-0.95,1.60,0.92,0.12,f);
      addPart(b,'furniture','wood',bedX+(room%2?1.05:-1.05),base+0.28,bedZ-0.65,0.45,0.52,0.42,f);
      addPart(b,'furniture','wood',cx+(room%2?-1.25:1.25),base+0.85,b.z-1.4,1.10,1.65,0.52,f);
      const deskX = cx + (room % 2 ? 0.65 : -0.65);
      addPart(b,'furniture','wood',deskX,base+0.72,b.z+1.1,1.15,0.08,0.62,f);
      addPart(b,'furniture','frame',deskX,base+0.35,b.z+1.1,1.00,0.66,0.48,f);
      addPart(b,'furniture','furniture',deskX,base+0.44,b.z+1.6,0.42,0.82,0.42,f);
     }
    }
   }
   const stairX=x0+Math.min(1.5,b.w*.18),stairZ=z0+1.0;
   if(!o.exteriorOnly&&f<b.stories-1){for(let step=0;step<12;step++)addPart(b,'stair','concrete',stairX,base+.22+step*sh/12,stairZ+step*.24,1.0,.14,.27,f);
   for(const side of [-1,1]){for(const step of [0,4,8,11])addPart(b,'frame','frame',stairX+side*.56,base+.70+step*sh/12,stairZ+step*.24,.045,1,.045,f);
    const rail=addPart(b,'frame','frame',stairX+side*.56,base+sh*11/24+1,stairZ+1.32,.055,.055,Math.hypot(sh,2.88),f);rail.rotation.x=-Math.atan2(sh*11/12,2.64);rail.original.rotation.copy(rail.rotation)}
   }
   // Roof is fractured into slabs, with a parapet fixed to each surviving bay.
   if(f===b.stories-1){for(let ix=0;ix<tileX;ix++)for(let iz=0;iz<tileZ;iz++)addPart(b,'roof','roof',x0+(ix+.5)*b.w/tileX,b.h+.1,z0+(iz+.5)*b.d/tileZ,b.w/tileX-.025,.24,b.d/tileZ-.025,f);
    for(let ix=0;ix<bayCount;ix++)addPart(b,'facade',wall,x0+(ix+.5)*bw,b.h+.38,b.front,bw-.02,.48,.29,f);
    addPart(b,'furniture','frame',b.x,b.h+.6,b.z,1.8,.75,1.1,f);
   }
  }
  if(o.canopy){for(const x of [-75.5,-64.5])for(const z of [-8.2,-3.2])addPart(b,'column','frame',x,2.1,z,.23,4.1,.23,0);
   for(let ix=0;ix<5;ix++)for(let iz=0;iz<3;iz++)addPart(b,'roof','cream',-76.75+(ix+.5)*2.78,4.55,-10+(iz+.5)*2.83,2.75,.4,2.8,0);}
  b.slabs=b.parts.filter(p=>p.type==='slab');b.structuralParts=b.parts.filter(p=>['column','slab','wall','facade','roof'].includes(p.type));return b;
 }
 // Thousands of small fragments share three draws and stay as bounded rubble.
 const chipMaterials=[materials.brick,materials.concrete,materials.glass],chips=[],activeChips=new Set();let chipCursor=0;
 const chipRenderSlots=chipMaterials.map(()=>createDebrisRenderSlots(1600));
 const chipMeshes=chipMaterials.map((m,i)=>{const shard=new THREE.BufferGeometry();shard.setAttribute('position',new THREE.Float32BufferAttribute([-.9,-.4,0,.8,-.25,0,-.25,1,0],3));shard.computeVertexNormals();const geo=i===2?shard:new THREE.IcosahedronGeometry(1,0);const mesh=new THREE.InstancedMesh(geo,m,1600);mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);return mesh});
 function fragmentBurst(pos,count=50,glass=false,power=1,chunkScale=1,transient=false){if(!particlesEnabled)return;for(let i=0;i<count;i++){
  const kind=glass?2:i%2,slot=chipCursor++%1600,key=kind*1600+slot,drawSlot=chipRenderSlots[kind].slotFor(slot);chipMeshes[kind].visible=rubbleVisible;
  const size=(glass?.05+Math.random()*.16:.06+Math.random()*.19)*chunkScale;
  const origin=(pos?.isVector3||typeof pos?.clone==='function')?pos.clone():new THREE.Vector3(pos?.x||0,pos?.y||0,pos?.z||0);const p={position:origin.clone(),size:new THREE.Vector3(size*(glass?2:1.3),glass?size*1.5:size,glass?.008:size),rotation:new THREE.Euler(Math.random()*3,Math.random()*3,0),velocity:new THREE.Vector3((Math.random()-.5)*12*power,(2+Math.random()*7)*power,(Math.random()-.15)*9*power),spin:new THREE.Vector3(Math.random()*7,Math.random()*8,Math.random()*6),age:0,kind,slot,drawSlot,sleep:false,transient};chips[key]=p;activeChips.add(key);
  dummy.position.copy(p.position);dummy.rotation.copy(p.rotation);dummy.scale.copy(p.size);dummy.updateMatrix();
  const mesh=chipMeshes[kind];mesh.setMatrixAt(drawSlot,dummy.matrix);markStructuralRange(mesh.instanceMatrix,drawSlot,16);mesh.count=chipRenderSlots[kind].count();
 }}
 // Bounded dust pool: one draw, shared texture, no per-impact lights.
 const dustMesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:bank.images?.dust||null,color:0xffffff,transparent:true,opacity:.24,depthWrite:false}),96);dustMesh.name='structural-dust';dustMesh.count=0;dustMesh.frustumCulled=false;scene.add(dustMesh);const dustAlpha=new THREE.InstancedBufferAttribute(new Float32Array(96),1);dustMesh.geometry.setAttribute('dustAlpha',dustAlpha);dustMesh.material.onBeforeCompile=shader=>{shader.vertexShader='attribute float dustAlpha;varying float vDustAlpha;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDustAlpha=dustAlpha;');shader.fragmentShader='varying float vDustAlpha;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vDustAlpha;')};const dust=[];let dustCursor=0;const pile=new Map();
 // Dust is presentation-only: aggregate actual fracture/landing contacts in
 // owner-local spatial bins. Under load only visual samples may be dropped.
 const dustProfiles={
  brick:[0xb58e77,1,4.8],stone:[0xc6b9a6,.85,4.6],concrete:[0xb6b1a7,1,5.3],
  plaster:[0xd6cbb7,.82,3.6],wood:[0xb19876,.35,2.2],roof:[0x7c7873,.55,3.4]
 };
 const dustEvents=new Map();let dustDropped=0,dustEmitted=0,dustEventCount=0;
 const dustColor=new THREE.Color();
 const legacyDust=[0x8b8174,1,4.5];
 for(let i=0;i<96;i++){dustMesh.setMatrixAt(i,zero);dustMesh.setColorAt(i,dustColor.setHex(legacyDust[0]));}
 dustMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
 function dustProfile(p){
  const m=p.mat;
  if(m?.startsWith('brick'))return dustProfiles.brick;
  if(m?.startsWith('stone')||m?.startsWith('cream'))return dustProfiles.stone;
  return dustProfiles[m]??null; // glass, steel, fixtures do not emit masonry dust
 }
 function dustBurst(pos,power=1,profile=legacyDust,count=8,rand=Math.random){
  if(!particlesEnabled||!pos)return;
  const origin=(pos.isVector3||typeof pos.clone==='function')?pos.clone():new THREE.Vector3(pos.x||0,pos.y||0,pos.z||0);
  for(let i=0;i<count;i++){
   const slot=dustCursor++%96,scale=power*(.72+rand()*.65);
   dust[slot]={position:origin.clone(),age:0,life:profile[2]*(.8+rand()*.4),size:scale,
    alpha:profile[1],rotation:(rand()-.5)*Math.PI,
    v:new THREE.Vector3((rand()-.5)*power*2.2,.22+rand()*.6,(rand()-.5)*power*1.8)};
   dustMesh.setColorAt(slot,dustColor.setHex(profile[0]));markStructuralRange(dustMesh.instanceColor,slot,3);
   dustAlpha.setX(slot,0);markStructuralRange(dustAlpha,slot,1);
   // A recycled slot must not draw its previous matrix before update.
   dustMesh.setMatrixAt(slot,zero);markStructuralRange(dustMesh.instanceMatrix,slot,16);
   dustEmitted++;
  }
 }
 function recordDust(p,landing=false,ground=0){
  if(!particlesEnabled||!usesComponentRubble(p.building))return;
  const profile=dustProfile(p);if(!profile)return;
  if(landing){if(p.dustLanded)return;p.dustLanded=true;}
  const pos=p.position, key=p.building.id+'/'+Math.floor(pos.x/3)+'/'+Math.floor((landing?ground:pos.y)/3)+'/'+Math.floor(pos.z/3)+'/'+profile[0]+'/'+landing;
  const power=Math.min(2.7,Math.max(.3,Math.cbrt(p.mass)*.72))*(landing?1:.68);
  let event=dustEvents.get(key);
  if(event){event.power=Math.min(3.2,Math.hypot(event.power,power));return;}
  if(dustEvents.size>=48){dustDropped++;return;}
  dustEvents.set(key,{position:new THREE.Vector3(pos.x,landing?Math.max(.12,ground+.2):pos.y,pos.z),power,profile,seed:rubbleSeed(key+'/'+p.ownerIndex)});
  dustEventCount++;
 }
 function flushDust(){
  let remaining=8;
  for(const [key,event] of dustEvents){
   if(!remaining--)break;
   dustEvents.delete(key);
   dustBurst(event.position,event.power,event.profile,3,rubbleRandom(event.seed));
  }
 }
 const contact=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:bank.images?.dust||null,color:0x17130f,transparent:true,opacity:.26,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),512);contact.count=0;contact.frustumCulled=false;scene.add(contact);let contactCursor=0;
 const pileKey=p=>Math.floor(p.x/1.5)+':'+Math.floor(p.z/1.5);
 function settle(p){
  if(depositRubble(p)){p.state='settled';moving.delete(p);return;}
  dummy.position.set(p.position.x,.17,p.position.z);dummy.rotation.set(-Math.PI/2,0,p.rotation.y);dummy.scale.set(Math.max(.5,p.size.x)*1.3,Math.max(.5,p.size.z,p.size.y)*1.2,1);dummy.updateMatrix();const slot=contactCursor++%512;contact.setMatrixAt(slot,dummy.matrix);markStructuralRange(contact.instanceMatrix,slot,16);contact.count=Math.min(512,contactCursor);p.state='settled';moving.delete(p);const key=pileKey(p.position);pile.set(key,Math.min(1.8,(pile.get(key)||0)+Math.min(.12,p.size.x*p.size.y*p.size.z*.025)));}
 function finalize(){
  if(rubble)for(const b of buildings)if(b.viewerParcel&&!b.school)rubble.register(b);
  for(const p of parts){const fracture=usesComponentRubble(p.building),deck=fracture&&p.type==='slab',steel=fracture&&p.type==='column'&&p.mat==='frame',key=p.building.layer+':'+p.mat+(deck?':deck':steel?':steel-column':fracture?':fractured':'');if(!buckets.has(key))buckets.set(key,{parts:[],material:materials[p.mat],group:groups[p.building.layer],fracture,deck,steel});const bucket=buckets.get(key);p.bucket=bucket;p.index=bucket.parts.length;bucket.parts.push(p)}
  for(const bucket of buckets.values()){const mesh=new THREE.InstancedMesh(bucket.deck?fracturedDeck:bucket.steel?steelColumn:cube,bucket.material,bucket.parts.length);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.name='physical-components';mesh.visible=bucket.parts.some(p=>!p.building.viewerParcel);bucket.mesh=mesh;const bm=bucket.material.clone();bm.color?.multiplyScalar(.75);if(bm.emissive)bm.emissiveIntensity=0;const broken=new THREE.InstancedMesh(bucket.fracture?rubbleFragment:brokenGeometry,bm,bucket.parts.length);broken.frustumCulled=false;broken.instanceMatrix.setUsage(THREE.DynamicDrawUsage);bucket.broken=broken;broken.visible=false;bucket.group.add(mesh,broken);if(!bucket.material.transparent){bucket.intactSlots=createDenseStructuralSlots(mesh,bucket.parts.length,white);bucket.brokenSlots=createDenseStructuralSlots(broken,bucket.parts.length,white);}else{for(let i=0;i<bucket.parts.length;i++){broken.setMatrixAt(i,zero);broken.setColorAt(i,white);mesh.setColorAt(i,white);}}for(const p of bucket.parts)write(p);if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true}
  for(const b of buildings){if(b.viewerParcel)for(const p of b.parts)if(['slab','column','partition','furniture'].includes(p.type))p.interiorFits=interiorFitsParcel(b,p);b.columns=b.parts.filter(p=>p.type==='column');const byFloor=Array.from({length:b.stories},()=>[]);for(const c of b.columns)(byFloor[c.floor]??=[]).push(c);for(const p of b.parts)p.supports=nearestSupports(p,byFloor);b.slabsByFloor=Array.from({length:b.stories},()=>[]);b.sectionsByFloor=Array.from({length:b.stories},()=>[]);for(const p of b.slabs)(b.slabsByFloor[p.floor]??=[]).push(p);for(const p of b.sections)(b.sectionsByFloor[p.floor]??=[]).push(p);impactIndexes.set(b,createStructuralImpactIndex(b.parts));}
  finalized=true;
 }
 function write(p,track=true){
  if(!p.bucket?.mesh)return;
  if(track&&finalized)dirtyPresentation?.add(p);
  const {mesh,broken}=p.bucket;
  const detached=(p.state==='falling'||p.state==='settled')&&!rubble?.presented(p);
  const exposedInterior=p.building.exposedInteriorParts?.has(p);
  const hidden=p.building.hideIntactGeometry&&!detached&&((p.building.viewerParcel&&!exposedInterior)||(!p.building.viewerParcel&&['wall','facade','column','foundation','roof','frame','window'].includes(p.type)));
  const attached=p.state==='attached'&&!hidden;
  if(attached||detached){
   dummy.position.copy(p.position);dummy.rotation.copy(p.rotation);dummy.scale.copy(p.size);dummy.updateMatrix();
  }
  if(p.bucket.intactSlots){
   const {intactSlots,brokenSlots}=p.bucket;
   if(attached)intactSlots.put(p,dummy.matrix,p.renderColor??white);else intactSlots.remove(p);
   if(detached)brokenSlots.put(p,dummy.matrix);else brokenSlots.remove(p);
   p.renderState=attached?'attached':detached?'broken':'hidden';return;
  }
  // A falling fragment never needs its already-hidden intact matrix rewritten.
  if(attached||p.renderState==='attached'||p.renderState===undefined){
   mesh.setMatrixAt(p.index,attached?dummy.matrix:zero);
   markStructuralRange(mesh.instanceMatrix,p.index,16);
  }
  if(detached||p.renderState==='broken'||p.renderState===undefined){
   broken.setMatrixAt(p.index,detached?dummy.matrix:zero);
   markStructuralRange(broken.instanceMatrix,p.index,16);
  }
  if(exposedInterior&&attached)mesh.visible=true;
  if(detached)broken.visible=true;
  p.renderState=attached?'attached':detached?'broken':'hidden';
 }
 function colorPart(p,color,track=true){
  if(track&&finalized)dirtyPresentation?.add(p);
  if(p.bucket.intactSlots){p.renderColor=color;p.bucket.intactSlots.recolor(p,color);}
  else{p.bucket.mesh.setColorAt(p.index,color);markStructuralRange(p.bucket.mesh.instanceColor,p.index,3);}
 }
 function interiorFitsParcel(b,p){
  // Do not reveal bounding-box proxy slabs across irregular footprint edges
  // or courtyards. A conservative 5x5 grid keeps the visible proxy inside.
  const {position,size}=p.original;
  for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){
   const x=position.x+size.x*(i/4-.5),z=position.z+size.z*(j/4-.5);
   if(!containsParcel(b,x,z))return false;
  }
  return true;
 }
 function exposeInterior(b,point,radius){
  const exposed=b?.exposedInteriorParts;
  if(!exposed||![point?.x,point?.y,point?.z,radius].every(Number.isFinite)||radius<=0)return 0;
  const r=Math.min(2.5,Math.max(.5,radius*.45));
  const min=Math.max(0,Math.floor((point.y-r)/b.floorHeight));
  const max=Math.min(b.stories-1,Math.floor((point.y+r)/b.floorHeight));
  let added=0;
  const reach=Math.min(12,Math.max(4,radius*1.5,Math.min(b.w,b.d)*.65));
  for(const p of b.parts){
   if(p.floor<min||p.floor>max||p.state!=='attached'||!p.interiorFits||exposed.has(p)||
    !['slab','column','partition','furniture'].includes(p.type)||
    distanceToBox({x:point.x,y:p.position.y,z:point.z},p)>reach)continue;
   exposed.add(p);added++;
   if(usesComponentRubble(b)&&!p.renderColor){
    const depth=distanceToBox({x:point.x,y:p.position.y,z:point.z},p);
    const shade=Math.max(.24,.78-depth*.065);
    colorPart(p,new THREE.Color().setScalar(shade));
   }
   write(p);
  }
  return added;
 }
 function scheduleSupport(b){
  b.supportRevision=(b.supportRevision??0)+1;
  supportWork.add(b);
 }
 // Imported parcels use a single committed damage gauge. Their schematic
 // proxy topology is not evidence of real load-bearing capacity; it may
 // shed only the number of structural parts authorized by that gauge.
 const structuralPart=p=>['column','slab','wall','facade','roof'].includes(p.type);
 function canDetach(p){const b=p.building;return !b.viewerParcel||!structuralPart(p)||b.damage>=1||b.structuralDetached<legacyStructuralLimit(b.structuralParts.length,b.damage);}
 // A sleeping fragment is owner-local and attached to its exact landing
 // deck, not to the building's gauge. If that deck is lost, wake it once.
 function wakeDeckRiders(deck){
  for(const p of deck.riders??[]){
   if(p.supportDeck!==deck||p.state!=='settled'||!p.onDeck)continue;
   p.supportDeck=null;p.onDeck=false;
   if(moving.size<220){p.state='falling';p.velocity.y=-.35;moving.add(p);}
   else{p.state='removed';depositRubble(p,true);write(p);}
  }
  deck.riders?.clear();
 }
 function detach(p,origin,power=1,blast=false){
  if(p.state!=='attached'||p.type==='foundation'||!canDetach(p))return 0;
  if(p.building.viewerParcel&&structuralPart(p))p.building.structuralDetached++;
  scheduleSupport(p.building);
  if(p.type==='window'){p.state='removed';depositRubble(p);write(p);fragmentBurst(p.position,14,true,power,1,usesComponentRubble(p.building));return 1}
  recordDust(p);
  p.state='falling';p.age=0;
  if(p.type==='slab'&&usesComponentRubble(p.building))wakeDeckRiders(p);
  const weight=Math.sqrt(Math.max(1,p.mass));
  const b=p.building;
  const rand=usesComponentRubble(b)?rubbleRandom(rubbleSeed(b.id+'/component/'+p.ownerIndex)):Math.random;
  const toBX=(b?.x||0)-p.position.x, toBZ=(b?.z||0)-p.position.z;
  const distB=Math.hypot(toBX,toBZ)||1.0;
  const isInterior=['slab','partition','furniture','stair','column'].includes(p.type);

  if(isInterior&&b){
   const implodeP=(power/weight)*(blast?2.2:1.1);
   p.velocity.set(
    (toBX/distB)*implodeP+(rand()-.5)*0.35,
    blast?-0.8:-0.3,
    (toBZ/distB)*implodeP+(rand()-.5)*0.35
   );
  }else{
   const dx=p.position.x-origin.x,dz=p.position.z-origin.z;
   p.velocity.set(blast?dx*.9*power/weight:(rand()-.5)*.25,blast?Math.min(.7,2*power/weight):-.25,blast?(dz*.6+2*(b.streetFacingZ??1))*power/weight:(rand()-.5)*.25);
  }
  const turn=blast?.65:.18;p.spin.set((rand()-.5)*turn,(rand()-.5)*turn,(rand()-.5)*turn);
  if(p.size.y>p.size.z*2)p.spin.x=(rand()<.5?-1:1)*.28;
  if(p.type==='furniture'){
   p.spin.set((rand()-.5)*4.5*power,(rand()-.5)*3.8*power,(rand()-.5)*3.0*power);
   p.velocity.z+=(b.streetFacingZ??1)*(rand()*2.8+1.4)*power;
   p.velocity.y+=(rand()*2.2+0.8)*power;
  }
  if(moving.size>=220){p.state='removed';depositRubble(p,true);write(p);return 1;}
  if(usesComponentRubble(b)&&b.damage>=1){
   // The existing moving bodies tip and overlap as they drop. Vary this
   // presentation impulse so adjoining panels do not fall as a rigid sheet.
   const side=Math.sign(p.position.x-b.x)||1, height=p.position.y/Math.max(1,b.h);
   p.velocity.x+=side*(.25+.45*height)+(rand()-.5)*1.55;
   p.velocity.z+=(rand()-.37)*1.5*(b.streetFacingZ??1);
   p.velocity.y-=rand()*.85;
   p.spin.x+=(rand()-.5)*2.25;
   p.spin.y+=(rand()-.5)*1.6;
   p.spin.z-=side*(.20+rand()*.7);
  }
  moving.add(p);
  if(!usesComponentRubble(b)){
   if(['wall','facade','column'].includes(p.type))fragmentBurst(p.position,5,false,power);
   if(p.type==='furniture')fragmentBurst(p.position,3,false,power*0.8);
  }
  return 1;
 }
 function commitViewerDamage(b,value){
  if(!b?.viewerParcel||!Number.isFinite(value))return false;
  const next=legacyDamageTarget(b.damage,value,b.fullCollapseReconciled);
  const changed=next!==b.damage;
  b.damage=next;b.pressure=Math.max(b.pressure,next);
  if(next===1){forceDamage(b,1);supportWork.delete(b);}
  else if(changed)scheduleSupport(b);
  return changed;
 }
 function impact(b,point,radius=5,strength=1,{budget=null}={}){
  if(!b||b.damage>=1)return 0;let removed=0;
  if(b.viewerParcel&&budget!==null&&(!Number.isFinite(budget)||budget<=0))return 0;
  if(b.viewerParcel){const amount=budget===null?Math.min(.15,Math.max(0,strength)*.10):Math.max(0,Number.isFinite(budget)?budget:0);if(amount>0)commitViewerDamage(b,b.damage+amount);if(b.damage>=1)return 1;}
  const origin = (point?.isVector3 || typeof point?.clone === 'function') ? point : new THREE.Vector3(point?.x||0, point?.y||0, point?.z||0);
  const resistance=b.school?14.0:3.8;
  const isRoofHit = origin.y >= b.h - 2.8;
  const isLowerHit = origin.y < b.h * 0.45;
  const candidates=impactIndexes.get(b)?.query(origin,radius*.85)??b.parts;
  impactQueries++;impactBaselineCandidates+=b.parts.length;impactCandidates+=candidates.length;
  for(const p of candidates){
   if(p.state!=='attached'||p.type==='foundation')continue;
   const distance=distanceToBox(origin,p);
   if(distance>radius*0.85)continue;
   colorPart(p,new THREE.Color().setScalar(.38+.38*Math.min(1,distance/radius)));
   const isTopRoof = p.type==='roof' || p.original.position.y > b.h * 0.82;
   // Localized physics: roof crumples if hit directly near roof height;
   // lower/mid hits leave roof intact overhead!
   if(isTopRoof && !isRoofHit && isLowerHit) continue;
   const coreCrater = distance < radius * (b.viewerParcel ? .44 : .65)&&(!b.viewerParcel||strength>=.75);
   const fragilePart = (p.type === 'window' && distance < radius * 0.90) || (p.type === 'furniture' && distance < radius * 0.80);
   p.health -= strength * (1 - distance / (radius * 1.2)) * 3.5 / resistance;
   if (p.health <= 0 || coreCrater || fragilePart&&(!b.viewerParcel||strength>=.75)) {
     removed += detach(p, origin, strength, true);
   }
  }
  if(!b.viewerParcel){b.pressure=Math.min(1,b.pressure+strength*(b.school?0.04:0.18));
   if(!b.school){let lost=0;for(const p of b.structuralParts)if(p.state!=='attached')lost++;b.damage=Math.max(b.damage,lost/b.structuralParts.length);}}
  b.collapseClock=0;
  // Pressure changes can also trigger a previously weakened structure.
  scheduleSupport(b);
  if(!usesComponentRubble(b))dustBurst(origin,Math.min(3,radius*.3));
  if(b.viewerParcel){
   const glazing=strength<.65;
   if(glazing||!usesComponentRubble(b))fragmentBurst(origin,glazing?9:16,glazing,Math.min(.68,strength),.74,usesComponentRubble(b));
  }else fragmentBurst(origin,Math.min(120,Math.round(35+radius*9)),false,strength);
  return removed;
 }
 function forceDamage(b,value){
  if(!b)return;
  if(!Number.isFinite(value))return;
  const target=b.viewerParcel?legacyDamageTarget(b.damage,value,b.fullCollapseReconciled):Math.max(0,Math.min(1,value));b.pressure=Math.max(b.pressure,target);b.damage=Math.max(b.damage,target);
  // School health is a cumulative gauge, NOT a list of entire floors to tear
  // away. Its physical structural pieces already fracture at the actual meteor
  // impact in impact(); the separate source-FBX damage mask and rebuild model
  // follow the same hit. Do not strip the tallest 5–15% of ALL school pieces
  // every time syncStructuralDamage() reconciles the health indicator.
  if(b.school&&target<1)return;
  // Complete collapse also releases nonstructural furnishings, partitions and
  // windows; otherwise they can remain suspended after the shell disappears.
  if(target>=1){
   if(b.fullCollapseReconciled)return;
   if(usesComponentRubble(b)){
    rubble.retainRemnants(b);
   }
   for(const p of b.parts){
    if(p.state==='attached'&&p.type!=='foundation')detach(p,p.position,.5);
    // Fragments previously asleep on a suspended slab must fall with it.
    else if(b.viewerParcel&&p.state==='settled'&&p.onDeck){
     p.supportDeck?.riders?.delete(p);p.supportDeck=null;p.onDeck=false;
     if(moving.size<220){p.state='falling';moving.add(p);}
     else{p.state='removed';depositRubble(p,true);write(p);}
    }
   }
   b.fullCollapseReconciled=true;
   return;
  }
  const count=Math.floor(b.structuralParts.length*target);
  const alreadyLost=b.structuralParts.reduce((n,p)=>n+(p.state!=='attached'?1:0),0);
  const needed=Math.max(0,count-alreadyLost);
  if(!needed)return;
  // Procedural 3D chunk damage: detach in organic volumetric clusters,
  // leaving upper floor sections and roofs partially intact over blown-out cavities.
  const bSeed = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233)) * 43758.5453;
  const chunks = [
    new THREE.Vector3(b.x + (bSeed % 1 - 0.5) * b.w * 0.6, b.h * 0.35, b.z + ((bSeed * 1.3) % 1 - 0.5) * b.d * 0.6),
    new THREE.Vector3(b.x + ((bSeed * 2.7) % 1 - 0.5) * b.w * 0.7, b.h * 0.65, b.z + ((bSeed * 3.1) % 1 - 0.5) * b.d * 0.5),
    new THREE.Vector3(b.x + ((bSeed * 4.9) % 1 - 0.5) * b.w * 0.5, b.h * 0.45, b.z + ((bSeed * 5.3) % 1 - 0.5) * b.d * 0.7),
  ];
  const partScores = b.structuralParts.filter(p=>p.state==='attached').map(p => {
    let minDist = Infinity;
    for (const c of chunks) {
      const d = p.original.position.distanceTo(c);
      if (d < minDist) minDist = d;
    }
    const isTopRoof = p.type === 'roof' || p.original.position.y > b.h * 0.82;
    const roofBias = (isTopRoof && target < 0.82) ? 8.0 : 0.0;
    const noise = Math.sin(p.original.position.x * 2.1 + p.original.position.y * 1.7 + p.original.position.z * 3.3) * 1.5;
    return { part: p, score: minDist + roofBias + noise };
  });
  partScores.sort((a, b) => a.score - b.score);
  for (let i = 0; i < Math.min(needed,partScores.length); i++) detach(partScores[i].part,partScores[i].part.position,.5);
 }
 function update(dt){time+=dt;
  // Only topology changes or outstanding delayed failures need a support
  // pass. Stable damaged buildings no longer rescan forever.
  for(const b of supportWork){
   b.collapseClock-=dt;
   if(b.collapseClock>0)continue;
   b.collapseClock=0.25;
   supportPasses++;
   const revision=b.supportRevision;
   let pendingFailure=false;
   const support=supportedFloors(b.columns??b.parts,b.stories);
   let lostCount=0;for(const p of b.structuralParts)if(p.state!=='attached')lostCount++;
   const lostRatio=lostCount/b.structuralParts.length;
   const catastrophic=!b.school&&b.pressure>=0.98&&lostRatio>0.92;
   let shed=0;
   for(const p of b.parts){
    if(p.state!=='attached'||p.type==='foundation')continue;
     const isTopRoof=p.type==='roof'||p.original.position.y>b.h*0.80;
     if(!b.school&&isTopRoof&&!catastrophic&&(support[p.floor]||p.supports?.some(c=>c.state==='attached')))continue;
    if(!b.school&&(catastrophic||!support[p.floor]||p.supports?.length&&p.supports.every(c=>c.state!=='attached'))){
     p.failureAt??=time+0.8+p.floor*0.5+(usesComponentRubble(b)?rubbleRandom(rubbleSeed(b.id+'/support/'+p.ownerIndex))():Math.random())*0.5;
     if(!canDetach(p))continue;
     if(time>=p.failureAt){if(detach(p,p.position,.45)&&++shed>=12){pendingFailure=true;break}}
     else pendingFailure=true;
    }
    else if(p.type==='frame'&&p.original.position.z>b.front-.1){
     const attached=(b.sectionsByFloor?.[p.floor]??b.sections).some(w=>w.state==='attached'&&w.floor===p.floor&&Math.abs(w.position.x-p.position.x)<b.w/(b.bays||2));
     if(!attached)detach(p,p.position,.5)
    }
    else if(p.type==='furniture'||p.type==='partition'||p.type==='stair'){
     const floor=(b.slabsByFloor?.[p.floor]??b.slabs).some(s=>s.floor===p.floor&&s.state==='attached'&&Math.abs(s.position.x-p.position.x)<s.size.x*.6&&Math.abs(s.position.z-p.position.z)<s.size.z*.6);
     if(!floor)detach(p,p.position,.5);
    }
   }
   lostCount=0;for(const p of b.structuralParts)if(p.state!=='attached')lostCount++;
   const lost=lostCount/b.structuralParts.length;
   if(!b.school&&!b.viewerParcel){
    b.damage=Math.max(b.damage,lost);
    if(lost>.97)forceDamage(b,1);
   }
   if(b.fullCollapseReconciled||(!pendingFailure&&revision===b.supportRevision))supportWork.delete(b);
  }
  for(const p of moving){p.age+=dt;const oldBottom=p.position.y-verticalExtent(p);const b=p.building;const insideB=b&&Math.abs(p.position.x-b.x)<b.w*0.48&&Math.abs(p.position.z-b.z)<b.d*0.48;const basementDepth=insideB&&!b.viewerParcel?1.8:0;const ground=(.08-basementDepth)+(pile.get(pileKey(p.position))||0),incoming=-p.velocity.y;const resting=integrateFragment(p,dt,ground);
   const asleep=!(b?.viewerParcel&&tipSidePanel(p,ground,verticalExtent,dt))&&resting;if(incoming>4&&p.position.y-verticalExtent(p)<ground+.03){if(usesComponentRubble(b))recordDust(p,true,ground);else dustBurst(p.position,Math.min(2,p.mass*.1));if(!usesComponentRubble(b)&&!p.fractured&&(p.mass>2.5||p.type==='partition')){p.fractured=true;fragmentBurst(p.position,b?.viewerParcel?5:18,false,.4,b?.viewerParcel?1.35:2.8);p.size.multiplyScalar(p.type==='partition'?.45:.65);p.position.y=ground+verticalExtent(p);colorPart(p,new THREE.Color(0x807367));}}
   // Floor collisions: falling heavy slabs break supports below them; furniture lands.
   if(p.velocity.y<0&&p.age>.15){const b=p.building;for(let f=b.stories-1;f>=0;f--){const y=f*b.floorHeight+.28;if(oldBottom>=y&&p.position.y-verticalExtent(p)<y){const slab=(b.slabsByFloor?.[f]??b.slabs).find(s=>s.floor===f&&s.state==='attached'&&Math.abs(s.position.x-p.position.x)<s.size.x*.5&&Math.abs(s.position.z-p.position.z)<s.size.z*.5);if(slab){if(p.mass>2.5&&Math.abs(p.velocity.y)>3){detach(slab,p.position,.8);if(!usesComponentRubble(b))fragmentBurst(p.position,8)}else{p.position.y=y+verticalExtent(p);p.velocity.y*=-.12;p.velocity.x*=.5;p.velocity.z*=.5;if(Math.abs(p.velocity.y)<.3){p.state='settled';p.onDeck=true;p.supportDeck=slab;(slab.riders??=new Set()).add(p);moving.delete(p)}}break}}}}
   if(asleep&&p.state==='falling')settle(p);write(p);
  }
  rubble?.update(dt);
  // Sleeping rubble remains visible, but never enters the physics loop again.
  // Pool slots can be reused by new fragments without accumulating stale keys.
  for(const key of activeChips){const p=chips[key];p.age+=dt;p.sleep=integrateFragment(p,dt)||p.age>6;dummy.position.copy(p.position);dummy.rotation.copy(p.rotation);dummy.scale.copy(p.size);dummy.updateMatrix();chipMeshes[p.kind].setMatrixAt(p.drawSlot,p.transient&&p.sleep?zero:dummy.matrix);markStructuralRange(chipMeshes[p.kind].instanceMatrix,p.drawSlot,16);if(p.sleep)activeChips.delete(key)}
  flushDust();
  let dustChanged=false;
  for(let i=0;i<dust.length;i++){const d=dust[i];if(!d)continue;dustChanged=true;d.age+=dt;if(d.age>=d.life){dustMesh.setMatrixAt(i,zero);markStructuralRange(dustMesh.instanceMatrix,i,16);dust[i]=null;continue}d.position.addScaledVector(d.v,dt);d.v.multiplyScalar(Math.max(0,1-dt*.25));dummy.position.copy(d.position);dummy.rotation.set(-.15,.26,d.rotation);dummy.scale.set(d.size*(1+d.age*.72),d.size*(.72+d.age*.38),1);dummy.updateMatrix();dustMesh.setMatrixAt(i,dummy.matrix);dustAlpha.setX(i,d.alpha*Math.min(1,d.age*8)*(1-d.age/d.life));markStructuralRange(dustAlpha,i,1);markStructuralRange(dustMesh.instanceMatrix,i,16);}if(dustChanged){let count=dust.length;while(count>0&&!dust[count-1])count--;dustMesh.count=count;}
 }
 function restore(){
  rubble?.reset();
  moving.clear();supportWork.clear();supportPasses=0;impactQueries=impactBaselineCandidates=impactCandidates=0;
  pile.clear();contact.count=0;contactCursor=0;
  dust.length=0;dustCursor=0;dustMesh.count=0;dustEvents.clear();dustDropped=dustEmitted=dustEventCount=0;
  for(let i=0;i<96;i++)dustMesh.setMatrixAt(i,zero);
  dustMesh.instanceMatrix.needsUpdate=true;
  for(const b of buildings){
   b.damage=0;b.pressure=0;b.collapseClock=0;b.supportRevision=0;b.fullCollapseReconciled=false;
   b.structuralDetached=0;b.fallenFloors?.clear();b.exposedInteriorParts?.clear();
   b.fireDamage=0;b.radiantHeat=0;b.nextFireDamageAt=0;b.fireCollapsed=false;b.roofBreached=false;
  }
  const rewritten=dirtyPresentation?.size??parts.length;
  // Restore all physical fields in their original order. Only components
  // written since the last restore can have stale presentation data.
  for(const p of parts){
   const refresh=!dirtyPresentation||dirtyPresentation.has(p);
   p.failureAt=undefined;p.fractured=false;p.dustLanded=false;p.onDeck=false;p.supportDeck=null;p.riders?.clear();p.size.copy(p.original.size);
   if(refresh)colorPart(p,white,false);
   p.state='attached';p.health=p.initialHealth;p.age=0;p.spin.set(0,0,0);
   p.position.copy(p.original.position);p.rotation.copy(p.original.rotation);p.velocity.set(0,0,0);
   if(refresh)write(p,false);
  }
  dirtyPresentation?.clear();
  lastPresentationRestore={rewritten,components:parts.length};
  for(const bucket of buckets.values()){
   bucket.broken.visible=false;
   bucket.mesh.visible=bucket.intactSlots?bucket.intactSlots.count()>0:bucket.parts.some(p=>!p.building.viewerParcel);
  }
  chips.length=0;activeChips.clear();chipCursor=0;
  for(const [i,m] of chipMeshes.entries()){m.visible=false;m.count=0;chipRenderSlots[i].reset();}
 }
 function fireAnchorHeight(point){const b=buildings.find(b=>Math.abs(point.x-b.x)<b.w*.5&&Math.abs(point.z-b.z)<b.d*.5+1);if(!b)return point.y;let y=.35;for(const p of b.slabs)if(p.state==='attached'&&p.position.y<point.y+.3&&Math.abs(p.position.x-point.x)<p.size.x*.6&&Math.abs(p.position.z-point.z)<p.size.z*.6+1)y=Math.max(y,p.position.y+.4);return Math.min(point.y,y);}
 function setIntactBuildingVisible(buildingName,visible){
  const b=buildings.find(x=>x.name===buildingName);if(!b)return false;
  b.hideIntactGeometry=!visible;
  for(const p of b.parts)write(p);
  return true;
 }
 return {fireAnchorHeight,buildings,groups,addBuilding,finalize,impact,commitViewerDamage,forceDamage,update,restore,fragmentBurst,setIntactBuildingVisible,exposeInterior,
  usesComponentRubble,rubbleReport:owner=>rubble?.report(owner)??null,rubbleRebuildStats:()=>rubble?.rebuildStats()??null,
  presentationRestoreStats:()=>({enabled:!!dirtyPresentation,pending:dirtyPresentation?.size??0,last:lastPresentationRestore}),
  setAtmosphere(darkness){materials.room.emissiveIntensity=.05+darkness*.55;materials.glass.color.setHex(0x7d9ea9).lerp(new THREE.Color(0xd4b184),darkness*.35)},
  setParticlesEnabled(on){particlesEnabled=!!on;dustMesh.visible=!!on;if(!on){dustEvents.clear();dust.length=0;dustCursor=0;dustMesh.count=0;for(let i=0;i<96;i++)dustMesh.setMatrixAt(i,zero);dustMesh.instanceMatrix.needsUpdate=true;}},
  setRubbleVisible(on){rubbleVisible=on;if(rubble)rubble.root.visible=on;contact.visible=on;for(const [i,m] of chipMeshes.entries())m.visible=on&&chips.slice(i*1600,(i+1)*1600).some(Boolean)},
  stats:()=>({buildings:buildings.length,components:parts.length,drawBatches:buckets.size*2+5,structuralInstancesSubmitted:[...buckets.values()].reduce((n,b)=>n+(b.mesh.visible?b.mesh.count:0)+(b.broken.visible?b.broken.count:0),0),opaqueInstanceCapacity:[...buckets.values()].reduce((n,b)=>n+(b.intactSlots?b.parts.length*2:0),0),activeFragments:moving.size,smallDebris:chips.filter(Boolean).length,submittedDebrisInstances:chipMeshes.reduce((n,m)=>n+(m.visible?m.count:0),0),submittedDustInstances:dustMesh.count,dustPendingEvents:dustEvents.size,dustDroppedEvents:dustDropped,dustEmitted,dustEventCount,submittedContactInstances:contact.count,activeSmallDebris:activeChips.size,pendingSupportBuildings:supportWork.size,supportPasses,impactQueries,impactBaselineCandidates,impactCandidates,collapsed:buildings.filter(b=>b.damage>=(b.viewerParcel?1:.97)).length,attached:parts.filter(p=>p.state==='attached').length,types:Object.fromEntries(['slab','partition','stair','furniture','window'].map(t=>[t,parts.filter(p=>p.type===t).length]))})};
}
