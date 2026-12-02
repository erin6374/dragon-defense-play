// T01: source-bounded visual presentation only. No structural support,
// physical debris bodies, or new collision proxies. All bays were derived
// from exact GIS footprint rectangles, not surveyed floorplans.
import {intersectionArea} from '../../broad-street/park13-integration/park13-polygon-overlap.mjs';
import {VIEWER_TO_GAME_X as DX,VIEWER_TO_GAME_Z as DZ} from '../simulation/viewer-parcels.js';
export const T01_BAYS=Object.freeze({
 "park13-1012856": {
  "type": "rowhouse",
  "bay": [
   -627.70319,
   -624.50941,
   -186.27149,
   -178.44149
  ]
 },
 "park13-1025843": {
  "type": "rowhouse",
  "bay": [
   -622.86117,
   -619.33317,
   -186.67516,
   -178.84516
  ]
 },
 "park13-1026029": {
  "type": "rowhouse",
  "bay": [
   -618.75379,
   -615.46772,
   -186.44727,
   -178.61727
  ]
 },
 "park13-1000689": {
  "type": "rowhouse",
  "bay": [
   -241.13916,
   -236.93916,
   -135.5393,
   -126.5393
  ]
 },
 "park13-1000729": {
  "type": "rowhouse",
  "bay": [
   -246.00281,
   -241.80281,
   -135.57101,
   -126.57101
  ]
 },
 "park13-1000690": {
  "type": "rowhouse",
  "bay": [
   -236.30977,
   -232.10977,
   -135.50608,
   -126.50608
  ]
 },
 "park13-1000728": {
  "type": "compact-block",
  "bay": [
   -266.28806,
   -256.28806,
   -183.81529,
   -173.81529
  ]
 },
 "park13-1006625": {
  "type": "compact-block",
  "bay": [
   -288.96796,
   -278.96796,
   -183.61755,
   -173.61755
  ]
 },
 "park13-1006626": {
  "type": "compact-block",
  "bay": [
   -246.91678,
   -239.18482,
   -184.92299,
   -174.92299
  ]
 },
 "park13-1502953": {
  "type": "compact-block",
  "bay": [
   -329.61451,
   -319.61451,
   -181.3244,
   -171.43204
  ]
 },
 "park13-1003184": {
  "type": "campus",
  "bay": [
   99.05341,
   113.05341,
   -179.04928,
   -167.04928
  ]
 },
 "park13-1007541": {
  "type": "campus",
  "bay": [
   271.39599,
   285.39599,
   -178.61091,
   -166.61091
  ]
 },
  "park13-1000688": {
    "type": "rowhouse",
    "bay": [
      -251.02515,
      -246.82515,
      -135.69511,
      -126.69511
    ]
  },
  "park13-1003376": {
    "type": "rowhouse",
    "bay": [
      -256.01059,
      -251.81059,
      -135.72702,
      -126.72702
    ]
  },
  "park13-1003172": {
    "type": "rowhouse",
    "bay": [
      -260.90826,
      -256.70826,
      -135.76045,
      -126.76045
    ]
  },
  "park13-1000761": {
    "type": "rowhouse",
    "bay": [
      -265.73495,
      -261.53495,
      -135.79331,
      -126.79331
    ]
  },
  "park13-1002290": {
    "type": "rowhouse",
    "bay": [
      -270.69734,
      -266.49734,
      -135.82578,
      -126.82578
    ]
  },
  "park13-1000710": {
    "type": "rowhouse",
    "bay": [
      -275.66675,
      -271.46675,
      -134.7277,
      -125.7277
    ]
  },
  "park13-1000691": {
    "type": "rowhouse",
    "bay": [
      -305.42169,
      -301.22169,
      -135.92992,
      -126.92992
    ]
  },
  "park13-1000671": {
    "type": "rowhouse",
    "bay": [
      -310.41081,
      -306.21081,
      -135.91316,
      -126.91316
    ]
  },
  "park13-1525356": {
    "type": "rowhouse",
    "bay": [
      -315.37324,
      -311.17324,
      -138.29394,
      -129.29394
    ]
  },
  "park13-1000916": {
    "type": "compact-block",
    "bay": [
      -212.86184,
      -200.86184,
      -135.88355,
      -125.88355
    ]
  },
  "park13-1053426": {
    "type": "compact-block",
    "bay": [
      -680.43279,
      -668.43279,
      -165.28499,
      -155.28499
    ]
  },
  "park13-1002344": {
    "type": "campus",
    "bay": [
      -161.2709,
      -147.2709,
      -136.41419,
      -124.41419
    ]
  }
});
export const T01_IDS=Object.freeze(Object.keys(T01_BAYS));
// Original 12 remain in the original order. New bays are source-contained, not surveyed interiors.
export const T01_ORIGINAL_IDS=Object.freeze(T01_IDS.slice(0,12));
export const T01_ADDITIONAL_IDS=Object.freeze(T01_IDS.slice(12));
export const T01_CAMPUS_RUBBLE_BAYS=Object.freeze({
  "park13-1003184": [
    [
      38.92073,
      52.92073,
      -137.80778,
      -125.80778
    ],
    [
      100.92073,
      114.92073,
      -132.80778,
      -120.80778
    ]
  ],
  "park13-1007541": [
    [
      197.8594,
      211.8594,
      -134.65246,
      -122.65246
    ],
    [
      307.8594,
      321.8594,
      -146.65246,
      -134.65246
    ]
  ],
  "park13-1002344": [
    [
      -108.2709,
      -94.2709,
      -179.41419,
      -167.41419
    ],
    [
      -152.2709,
      -138.2709,
      -179.41419,
      -167.41419
    ]
  ]
});
export const t01RubbleBays=id=>T01_BAYS[id]?[T01_BAYS[id].bay,...(T01_CAMPUS_RUBBLE_BAYS[id]??[])]:[];
export const T01_ART_IDS=Object.freeze(['park13-1000688','park13-1000916','park13-1002344']);
export const isT01Art=id=>T01_ART_IDS.includes(id);
const BUDGET=Object.freeze({rowhouse:54,'compact-block':81,campus:112});
export const T01_RUBBLE_CAP=T01_IDS.reduce((n,id)=>n+BUDGET[T01_BAYS[id].type]*t01RubbleBays(id).length,0);
export const T01_INTERIOR_CAP=T01_IDS.length*5*7;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function seed(id){let s=2166136261;for(const ch of id)s=Math.imul(s^ch.charCodeAt(0),16777619);return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
export const rectangle=(a,b,c,d)=>[[[[a,c],[b,c],[b,d],[a,d],[a,c]]]];
export function buildT01Layout(record){
 const s=T01_BAYS[record?.id];if(!s||!record.replaceable||record.provisionalOnly||record.school)return null;
 const [a,b,c,d]=s.bay,w=b-a,zlen=d-c,x=(a+b)/2,z=(c+d)/2,h=record.height;
 if(!Number.isFinite(h)||h<4||Math.abs(intersectionArea(rectangle(a,b,c,d),record.polys)-w*zlen)>1e-5)throw Error('T01 bay invalid '+record.id);
 const levels=clamp(Math.round(h/(s.type==='rowhouse'?3.35:3.8)),2,5),pitch=h/levels,parts=[];
 const add=(id,role,level,cx,y,cz,sx,sy,sz,color)=>parts.push({componentId:'t01:'+id+':'+level,buildingId:record.id,role,level,centerM:[cx+DX,y,cz+DZ],sizeM:[sx,sy,sz],color,evidenceStatus:'schematic-visual-only',physicsMapping:null,supportComponentIds:[],attachmentComponentIds:[],collisionProxyId:null,destructionGroupId:null});
 const colors=s.type==='rowhouse'?[0xb99b77,0xd0c1a6,0x9d7560]:s.type==='compact-block'?[0x9c9b91,0xc6c6b5,0x83786a]:[0xb3aaa0,0xd9d5cc,0x8f9998];
 for(let f=0;f<levels;f++){
  const base=f*pitch,ph=Math.min(pitch-.24,2.75);
  // Two contrasting fascia strips meet the slab edge without overlapping
  // its face; schematic visual contact, never an inferred structural role.
  add('deck','slab',f,x,base+.12,z,w,.24,zlen-.28,colors[0]);
  add('deck-edge-n','visual-fixture',f,x,base+.12,c+.07,w,.24,.14,0xe0c9a7);
  add('deck-edge-s','visual-fixture',f,x,base+.12,d-.07,w,.24,.14,0xe0c9a7);
  // Actual geometric contact with the slab; visual-only nonstructural partitions.
  const width=(w-.85)*.5;
  if(width>.25){add('left-room','partition',f,a+width/2,base+.23+ph/2,c+zlen*.56,width,ph,.13,colors[1]);add('right-room','partition',f,b-width/2,base+.23+ph/2,c+zlen*.56,width,ph,.13,colors[1]);}
  add('side-room','partition',f,a+w*.20,base+.23+ph*.5,c+zlen*.78,.13,ph,zlen*.39,colors[2]);
  add('furnishing','visual-fixture',f,b-w*.21,base+.58,c+zlen*.79,Math.min(w*.28,1.2),.68,Math.min(zlen*.19,1.25),s.type==='rowhouse'?0x7e5338:0x52666a);
 }
 return {id:record.id,type:s.type,bay:s.bay.slice(),height:h,levels,components:parts};
}
export function t01VisibleParts(layout,damage,ceiling,lod='near'){
 if(!Number.isFinite(damage)||damage<=0||damage>=1||!Number.isFinite(ceiling)||ceiling<=0)return [];
 // Authored visual stage rule: upper storeys disappear progressively;
 // surviving components compress with the conservative shell ceiling.
 // This is NOT a structural support or material-strength calculation.
 const remaining=Math.max(1,Math.ceil(layout.levels*(1-damage*.95))),ratio=Math.min(1,ceiling/layout.height);
 if(isT01Art(layout.id)){
  // Preserve original storey elevations, clipping only upper exposed partitions.
  return layout.components.filter(c=>lod!=='far'||c.role==='slab').flatMap(c=>{
   const low=c.centerM[1]-c.sizeM[1]/2,high=Math.min(ceiling,c.centerM[1]+c.sizeM[1]/2);
   return high-low<.035?[]:[{...c,centerM:[c.centerM[0],(low+high)/2,c.centerM[2]],sizeM:[c.sizeM[0],high-low,c.sizeM[2]]}];
  });
 }
 return layout.components.filter(c=>c.level<remaining&&(lod!=='far'||c.role==='slab')).map(c=>({...c,centerM:[c.centerM[0],c.centerM[1]*ratio,c.centerM[2]],sizeM:[c.sizeM[0],c.sizeM[1]*ratio,c.sizeM[2]]}));
}
export function createT01InteriorAdapter(T,records){
 const root=new T.Group();root.name='T01 visual rooms and staged floor loss (game metres)';
 const states=new Map(),matrix=new T.Matrix4(),color=new T.Color();
 const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.9}),T01_INTERIOR_CAP);
 mesh.name='T01 owner-local room batch';mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.raycast=()=>{};root.add(mesh);
 for(const record of records){const layout=buildT01Layout(record);if(layout){if(states.has(record.id))throw Error('T01 duplicate '+record.id);states.set(record.id,{layout,damage:0,proxy:'intact-prism',ceiling:layout.height,lod:'near',active:[]});}}
 if(states.size!==T01_IDS.length)throw Error('T01 owner inventory incomplete');
 function sync(){
  let n=0;
  for(const s of states.values()){
   s.active=s.proxy==='breach-triangles'?t01VisibleParts(s.layout,s.damage,s.ceiling,s.lod):[];
   for(const p of s.active){if(n>=T01_INTERIOR_CAP)throw Error('T01 interior cap');matrix.makeScale(...p.sizeM);matrix.setPosition(...p.centerM);mesh.setMatrixAt(n,matrix);mesh.setColorAt(n++,color.setHex(p.color));}
  }
  mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
 function setCeiling(id,value){const s=states.get(id);if(!s||!Number.isFinite(value)||value<0)return false;s.ceiling=value;return true;}
 function applyOwnerSnapshot(v){const s=states.get(v?.id);if(!s||!Number.isFinite(v.damage)||v.damage<0||v.damage>1||!['intact-prism','breach-triangles','terminal-disabled'].includes(v.proxy)||(v.damage===1)!==(v.proxy==='terminal-disabled')||(v.damage===0&&v.proxy==='breach-triangles'))return false;s.damage=v.damage;s.proxy=v.proxy;sync();return true;}
 function setLOD(id,lod){const s=states.get(id);if(!s||!['near','far'].includes(lod))return false;s.lod=lod;sync();return true;}
 function describe(id){const s=states.get(id);if(!s)return null;return {id,type:s.layout.type,damage:s.damage,proxy:s.proxy,lod:s.lod,visible:s.active.length>0,visibleMeshes:s.active.length?1:0,instances:s.active.length,componentIds:s.layout.components.filter(c=>s.lod!=='far'||c.role==='slab').map(c=>c.componentId),geometryRevision:isT01Art(id)?'T01.3-art':'T01.2',originalFloors:s.layout.levels,visibleFloors:new Set(s.active.filter(c=>c.role==='slab').map(c=>c.level)).size};}
 function presentation(id){const s=states.get(id);if(!s)return null;const ps=s.active,bounds=ps.length?{min:[0,1,2].map(i=>Math.min(...ps.map(p=>p.centerM[i]-p.sizeM[i]/2))),max:[0,1,2].map(i=>Math.max(...ps.map(p=>p.centerM[i]+p.sizeM[i]/2)))}:null;return {ceiling:s.ceiling,activeComponentIds:ps.map(p=>p.componentId),bounds,rootWorld:root.getWorldPosition(new T.Vector3()).toArray(),allocations:T01_INTERIOR_CAP};}
 return {root,setCeiling,applyOwnerSnapshot,setLOD,describe,presentation,stats:()=>({eligible:states.size,active:mesh.count,capacity:T01_INTERIOR_CAP,drawObjects:mesh.visible?1:0,triangles:mesh.count*12})};
}
export function makeT01Rubble(record){
 const layout=buildT01Layout(record);if(!layout)return [];
 return t01RubbleBays(record.id).flatMap((bay,zone)=>isT01Art(record.id)?makeReferenceRubbleBay(record,layout,bay,zone):makeT01RubbleBay(record,layout,bay,zone));
}
// Reference-driven schematic ruins: no surveyed structure, imported stock
// art, new collider, or support inference. First strike fixes asymmetry.
export function t01RuinProfile(record){
 const p=record.polys.flat(2),xs=p.map(v=>v[0]),zs=p.map(v=>v[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
 return {minX,maxX,minZ,maxZ,axis:maxX-minX>=maxZ-minZ?'x':'z',phase:seed(record.id)()*Math.PI*2};
}
export function t01RuinHeight(y,x,z,height,damage,p,first){
 if(damage<=0)return y;if(damage>=1)return y*.025;
 const u=clamp((x-p.minX)/Math.max(.001,p.maxX-p.minX),0,1),v=clamp((z-p.minZ)/Math.max(.001,p.maxZ-p.minZ),0,1);
 const a=p.axis==='x'?u:v,c=p.axis==='x'?v:u,hit=first?(p.axis==='x'?(first.x-p.minX)/Math.max(.001,p.maxX-p.minX):(first.z-p.minZ)/Math.max(.001,p.maxZ-p.minZ)):.1;
 const far=hit<=.5?a:1-a,factor=clamp(.16+.68*Math.pow(1-far,1.15)+.04*Math.sin(c*8+p.phase),.12,.88);
 return Math.min(y,height*(1-damage*factor));
}
export function t01RuinCeiling(height,damage){return damage>=1?0:height*(1-.88*damage);}
function makeReferenceRubbleBay(record,layout,bay,zone){
 const [a,b,c,d]=bay,w=b-a,l=d-c,limit=Math.min(w,l),random=seed(record.id+':reference:'+zone),type=layout.type,target=BUDGET[type],base=record.height*.025;
 const colors=type==='rowhouse'?[0x9e674e,0x86513f,0xa6856b,0xc3b3a2,0x76695d,0x594838]:[0xaaa89f,0x7e7b72,0xc8c0b2,0x948d80,0x71665b,0x5c5b55];
 const pieces=[],roots=[],scale=type==='rowhouse'?.73:type==='compact-block'?1.2:1.8,peakX=a+w*(.3+.4*random()),peakZ=c+l*(.25+.5*random());
 for(let i=0;i<target;i++){
  const big=i<Math.ceil(target*.28),upper=i>=Math.ceil(target*.78)&&roots.length>0,slab=big&&i%4===0;
  const s=scale*(big?.78+random()*.86:.18+random()*.50),ww=Math.min(limit*.40,s*(slab?1.7:1.08)),dd=Math.min(limit*.37,s*(slab?.7:.75+random()*.35)),hh=s*(slab?.20:big?.85:.48+random()*.42);
  let p=upper?roots[i%roots.length]:null;
  const pitch=0,roll=slab?(random()-.5)*.95:0,yaw=random()*Math.PI*2;
  let rw=p?Math.min(p.w*.48,ww):ww,rh=hh,rd=p?Math.min(p.d*.48,dd):dd;
  const safe=Math.min(1,limit*.45/Math.hypot(rw,rh,rd));rw*=safe;rh*=safe;rd*=safe;
  const rad=Math.hypot(rw,rh,rd)/2;
  const rawX=big?peakX+(random()-.5)*w*.69:a+random()*w,rawZ=big?peakZ+(random()-.5)*l*.78:c+random()*l;
  const x=clamp(p?p.x:rawX,a+rad,b-rad),z=clamp(p?p.z:rawZ,c+rad,d-rad);
  const bottom=p?p.y+p.h/2:base,ey=(Math.abs(Math.sin(roll))*rw+Math.abs(Math.cos(roll))*rh)/2;
  const piece={x,z,y:bottom+ey,w:rw,h:rh,d:rd,pitch,roll,yaw,kind:slab?'block':big||i%3===0?'chunk':'angular',color:colors[Math.floor(random()*colors.length)]};
  pieces.push(piece);if(big&&!slab)roots.push(piece);
 }
 return pieces;
}
function makeT01RubbleBay(record,layout,bay,zone){
 const [a,b,c,d]=bay,w=b-a,zlen=d-c,random=seed(zone?record.id+':zone:'+zone:record.id),kind=layout.type;
 const nx=kind==='rowhouse'?4:kind==='compact-block'?7:8,nz=kind==='rowhouse'?9:7,dx=w/nx,dz=zlen/nz;
 const pieces=[],colors=kind==='rowhouse'?[0x98674e,0xb48e70,0x704c3b,0x99928b,0xc6b3a1,0x5e5a55]:[0x918d80,0xb8b2a4,0x656462,0x9e7860,0xc8bfb0,0x756f65];
 const baseY=record.height*.025,scale=kind==='rowhouse'?.7:kind==='compact-block'?1.1:1.9;
 function add(x,z,y,ww,hh,dd,yaw,shape){pieces.push({x,z,y,w:ww,h:hh,d:dd,yaw,kind:shape,color:colors[Math.floor(random()*colors.length)]});}
 const bases=[];
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const x=a+(i+.5+(random()-.5)*.22)*dx,z=c+(j+.5+(random()-.5)*.22)*dz;
  const s=Math.min(dx,dz)*(.58+random()*.36),ww=s*(.9+random()*.12),dd=s*(.55+random()*.38),hh=scale*(.26+random()*.56);
  // The circumscribed box radius is kept inside the prevalidated bay.
  const rad=Math.hypot(ww,dd)*.5;if(x-rad<a||x+rad>b||z-rad<c||z+rad>d)continue;
  const yaw=random()*Math.PI*2;
  add(x,z,baseY+hh/2,ww,hh,dd,yaw,'block');bases.push({x,z,ww,dd,hh,yaw,peak:Math.sin((i+.5)*Math.PI/nx)*Math.sin((j+.5)*Math.PI/nz)+random()*.4});
 }
 bases.sort((a,b)=>b.peak-a.peak);
 const target=BUDGET[kind];
 // Stack smaller visual chunks on real base box tops; no physics body or
 // assertion of surveyed structural failure. Dense mounds at owner-local bays.
 for(const p of bases){if(pieces.length>=(kind==='campus'?target-16:target))break;const hh=scale*(.22+random()*.63);add(p.x,p.z,baseY+p.hh+hh/2,p.ww*.68,hh,p.dd*.68,p.yaw+.3,pieces.length%2?'angular':'chunk');p.top=hh;}
 for(const p of bases){if(pieces.length>=target)break;if(!p.top)continue;const hh=scale*(.20+random()*.40);add(p.x,p.z,baseY+p.hh+p.top+hh/2,p.ww*.42,hh,p.dd*.42,p.yaw+.6,'angular');}
 return pieces;
}
export function createT01Rubble(T){
 const root=new T.Group(),owners=new Map(),fullKits=new Map(),dummy=new T.Object3D(),tint=new T.Color(),mat=new T.MeshStandardMaterial({color:0xffffff,roughness:1});root.name='T01 persistent owner-local rubble piles';
 // Normalize primitive bounds to a unit box so visual stacked chunks
 // actually reach their specified base/top heights (no floating by radius).
 function unit(g){g.computeBoundingBox();const center=g.boundingBox.getCenter(new T.Vector3()),size=g.boundingBox.getSize(new T.Vector3());g.translate(-center.x,-center.y,-center.z);g.scale(1/size.x,1/size.y,1/size.z);return g;}
 const meshes={block:new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,T01_RUBBLE_CAP),angular:new T.InstancedMesh(unit(new T.TetrahedronGeometry(.5)),mat,T01_RUBBLE_CAP),chunk:new T.InstancedMesh(unit(new T.DodecahedronGeometry(.5,0)),mat,T01_RUBBLE_CAP)};
 for(const [kind,m] of Object.entries(meshes)){m.name='T01 rubble '+kind;m.count=0;m.visible=false;m.frustumCulled=false;m.raycast=()=>{};root.add(m);}
 function sync(){const counts={block:0,angular:0,chunk:0};for(const id of [...owners.keys()].sort())for(const p of owners.get(id)){const m=meshes[p.kind],i=counts[p.kind]++;if(i>=T01_RUBBLE_CAP)throw Error('T01 rubble cap');dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.pitch??0,p.yaw,p.roll??0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,tint.setHex(p.color));}for(const [kind,m] of Object.entries(meshes)){m.count=counts[kind];m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}}
 function set(record,terminal,damage=terminal?1:0){
  if(!T01_BAYS[record.id])return;
  if(isT01Art(record.id)){
   if(damage<=0){fullKits.delete(record.id);if(owners.delete(record.id))sync();return;}
   let pieces=fullKits.get(record.id);if(!pieces){pieces=makeT01Rubble(record);fullKits.set(record.id,pieces);}
   const n=terminal?pieces.length:Math.max(3,Math.ceil(pieces.length*Math.pow(damage,.88)));
   if(owners.get(record.id)?.length===n)return;
   owners.set(record.id,pieces.slice(0,n));sync();return;
  }
  if(terminal){if(owners.has(record.id))return;owners.set(record.id,makeT01Rubble(record));}else if(!owners.delete(record.id))return;sync();
 }
 function clear(){owners.clear();fullKits.clear();sync();}
 return {root,set,clear,describe:id=>{const p=owners.get(id)??[];return {count:p.length,signature:JSON.stringify(p),kinds:[...new Set(p.map(x=>x.kind))],maxY:p.reduce((n,v)=>Math.max(n,v.y+v.h/2),0)};},stats:()=>({owners:owners.size,pieces:Object.values(meshes).reduce((n,m)=>n+m.count,0),capacity:T01_RUBBLE_CAP,allocatedInstances:T01_RUBBLE_CAP*3,drawObjects:Object.values(meshes).filter(m=>m.visible).length,triangles:Object.values(meshes).reduce((n,m)=>n+m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),collisionBodies:0})};
}
