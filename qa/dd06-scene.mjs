import {createParcelDamageMask} from '../src/rendering/parcel-damage-mask.js';
import * as T from 'three';
import {viewerParcels,schoolGameEnvelope,containsParcel} from '../src/simulation/viewer-parcels.js';
import {createStructuralCity} from '../src/rendering/structural-city.js';
import {createViewerCityModels} from '../src/rendering/viewer-city-models.js';
import {createDestructibleSchool} from '../src/rendering/destructible-school.js';
import {createPersistentRubbleSystem} from '../src/rendering/persistent-rubble.js';
import {createOppositeFrontageDestruction,oppositeBroadStreetParcels,addFrontageDetails} from '../src/rendering/opposite-frontage-destruction.js';
import {EXPANDED_OFFSET,EXPANDED_FOUNDATION} from '../src/simulation/expanded-architecture-intake.js';
import {buildColoredExtrusion} from '../src/rendering/expanded-architecture-shell.js';
import {createTransformPusher,ringSignedArea,pointInRing,buildNeighborGrid} from '../src/rendering/expanded-neighborhood-layers.js';
import {buildProtectedRoutes,classifyGeography} from '../src/rendering/expanded-architecture.js';
import {preparePark13Expansion} from '../src/rendering/park13-expansion.js';
import {BROAD_EXTENTS} from '../broad-street/broad-street-grid-data.mjs';
const json=path=>fetch('/'+path+'.json').then(r=>r.json());
const mat=color=>new T.MeshStandardMaterial({color});
export async function setup(id){
 let seed=808;
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(720,480);document.body.appendChild(renderer.domElement);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1.5,.1,500);
 scene.background=new T.Color(0xb5cedc);
 const sun=new T.DirectionalLight(0xfff2dc,2);
 scene.add(sun,new T.HemisphereLight(0xfffcf4,0x817668,1.85));
 const ground=new T.Mesh(new T.PlaneGeometry(500,500),mat(0x75797a));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.03;scene.add(ground);
 if(id.startsWith('park13-')||id.startsWith('t01-'))return parkReplay(id,scene,renderer,camera,ground);
 const dust=await new T.TextureLoader().loadAsync('/assets/visuals/dust.png');
 const city=createStructuralCity(T,scene,{images:{dust},getBuilding:(_,c)=>mat(c),concrete:mat(0x948e81),blackMetal:mat(0x302d29),roof:mat(0x504b48)},{sparsePresentationRestore:true});
 const rubble=createPersistentRubbleSystem(T,scene);
 const {rows}=await json('broad-street/mapped-data'),viewers=viewerParcels(rows),school=schoolGameEnvelope(rows);
 let layer,b,special,model,mask;
 if(id.startsWith('li-')){
  const {buildings}=await json('broad-street/expanded-neighborhood-data');
  const park13=preparePark13Expansion(...await Promise.all(['GIS-precise','southern','public-realm','southern-realm-full','diamond-seam','campus-links'].map(n=>json('broad-street/park13-integration/park13-'+n+'-20261127'))));
  const {admitted}=classifyGeography(buildings,{viewers,school,schoolRow:rows.find(r=>r.school),park13},buildProtectedRoutes(await json('assets/models/t044/placements')));
  const [minX,maxX]=BROAD_EXTENTS.map(x=>x+EXPANDED_OFFSET[0]);
  b=city.addBuilding(oppositeBroadStreetParcels(admitted,{minX,maxX,existingOwners:viewers}).find(p=>p.id===id));
  const s=b.geometrySource;
  model=new T.Group();model.position.fromArray(EXPANDED_OFFSET);
  model.add(new T.Mesh(buildColoredExtrusion(T,s.p,s.h-EXPANDED_FOUNDATION,s.c,s.roofColor,EXPANDED_FOUNDATION,s.tc,s.seed),new T.MeshLambertMaterial({vertexColors:true})));
  addFrontageDetails(model,s,{marqueeGlowMat:mat(0xd9433e),dayGlassMat:mat(0x385566),litGlassMat:mat(0xffffff),trimMat:mat(0xffffff),awningMat:mat(0xffffff),ironRailingMat:mat(0x252525),roofUnitMat:mat(0x8b867c)},new T.BoxGeometry(),{pushTr:createTransformPusher(T),ringSignedArea,pointInRing,...buildNeighborGrid(buildings)});
  city.finalize();layer=createOppositeFrontageDestruction(scene,city,[b],new Map([[id,model]]));
 }else if(id===school.sourceId){
  b={...school,id,school:true,damage:0,front:school.maxZ};
  special=createDestructibleSchool(T,scene,new T.Box3(new T.Vector3(b.minX,0,b.minZ),new T.Vector3(b.maxX,b.h,b.maxZ)));
  const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');
  const {fitSchoolFromFacade,classifyArchitecturalMesh}=await import('../src/rendering/tech-freire-source-fit.js');
  const {batchStaticBim}=await import('../src/rendering/static-bim-batch.js');
  const {createSchoolSourceDamage}=await import('../src/rendering/school-source-damage.js');
  const fbx=await new FBXLoader().loadAsync('/assets/tech-freire-original.fbx');
  fbx.rotation.x=-Math.PI/2;fbx.updateWorldMatrix(true,true);
  const placement=fitSchoolFromFacade(),bounds=new T.Box3(),keep=new Set();
  fbx.traverse(m=>{if(m.isMesh&&classifyArchitecturalMesh(m,bounds.setFromObject(m))==='school')keep.add(m)});
  model=batchStaticBim(fbx,{exteriorOnly:false,maxVerticesPerBatch:240000,maxMeshesPerBatch:320,meshFilter:m=>keep.has(m)}).model;
  model.scale.setScalar(placement.scale);model.position.copy(placement.translation);
  mask=createSchoolSourceDamage();
  const patched=new Set();
  model.traverse(m=>{if(m.isMesh)for(const material of [m.material].flat()){
   if(!patched.has(material))mask.patch(material);
   patched.add(material);
  }});
  scene.add(model);special.setOverlayMode(true);
 }else{
  b=city.addBuilding(viewers.find(p=>p.id===id));city.finalize();
  layer=createViewerCityModels(scene,city);model=layer.findEntry(id).model;
 }
 const sign=b.streetFacingZ??1,L=Math.max(b.h,b.w*.8,6)*(id==='li-1000272'?1.22:1);
 ground.position.x=b.x;ground.position.z=b.z;
 sun.position.set(4,9,sign*7);
 camera.position.set(b.x+L*.61,L*1.07,b.front+sign*L*1.82);
 camera.lookAt(b.x,b.h*.43,b.front-sign*L*.32);
 scene.updateMatrixWorld(true);
 let point;
 for(const fx of [0,-.2,.2,-.35,.35]){
  const ray=new T.Raycaster(new T.Vector3(b.x+b.w*fx,id==='1009021'?5.45:b.h*.56,b.front+sign*6),new T.Vector3(0,0,-sign));
  const hit=ray.intersectObject(model,true)[0];
  if(!hit)continue;
  point=hit.point.clone();
  if(special)break;
  for(let i=0;i<60&&!containsParcel(b,point.x,point.z);i++)point.z-=sign*.025;
  if(containsParcel(b,point.x,point.z))break;
  point=null;
 }
 if(!point)throw Error('Missing facade contact '+id);
 const roof=point.clone();roof.y=b.h;
 for(let i=0;i<24&&(!special&&containsParcel(b,roof.x,roof.z-sign*.1));i++)roof.z-=sign*.1;
 return (stage,substeps)=>{
  const strike={glazing:[.07,.46],breach:[.15,.86],interior:[.27,1.6],roof:[.31,2],fall:[.02,1]}[stage];
  if(strike){
   const [budget,strength]=strike,p=stage==='roof'?roof:point;
   if(special){
    special.impact({...p,radius:5,strength,type:'stone',speed:24});
    b.damage=stage==='fall'?1:b.damage+budget;
    mask.stamp(p.x,p.y,p.z,strength*2.6);mask.setDestruction(b.damage);
    if(stage==='fall'){special.collapse();model.visible=false;}
   }else if(!layer.impactBuilding(id,p,5,strength,true,budget))throw Error('Rejected '+stage);
   rubble.syncBuildings(special?[]:[b],special?b:null,b.damage);
  }
  if(stage==='repair'){
   if(special){special.restore();mask.reset();mask.setDestruction(0);model.visible=true;special.setOverlayMode(true);b.damage=0;}else{city.restore();layer.restore();}
   rubble.syncBuildings(special?[]:[b],special?b:null,0);
  }
  const steps=substeps??(stage==='rubble'?600:stage==='fall'?21:stage==='interior'?120:30);
  for(let i=0;i<steps;i++)(special??city).update(1/60);
  layer?.update();
  const times=[];
  for(let i=0;i<(substeps?1:special?2:4);i++){
   const t=performance.now(),draw=()=>renderer.render(scene,camera);
   if(layer)layer.renderCuller.render(camera,draw);else draw();
   renderer.getContext().finish();times.push(performance.now()-t);
  }
  const stats=special?.stats()??city.stats();
  return {stage,damage:+b.damage.toFixed(4),point:point.toArray(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
   schoolCollapsing:stats.collapsing,structuralInstances:stats.structuralInstancesSubmitted,active:stats.activeFragments??stats.falling,attached:stats.attached,exposed:b.exposedInteriorParts?.size??0,
   maskBytes:layer?.findEntry(id).impactMask?.byteLength??0,source:stats.attachedGeometrySource??b.interiorProfile.kind,
   rubble:rubble.stats(),memory:{...renderer.info.memory},frameMs:times};
 };
}
// Construct all real foreground owners together, without campaign admission.
export async function audit(){
 const {rows}=await json('broad-street/mapped-data'),viewers=viewerParcels(rows),school=schoolGameEnvelope(rows);
 const {buildings}=await json('broad-street/expanded-neighborhood-data');
 const park13=preparePark13Expansion(...await Promise.all(['GIS-precise','southern','public-realm','southern-realm-full','diamond-seam','campus-links'].map(n=>json('broad-street/park13-integration/park13-'+n+'-20261127'))));
 const {admitted}=classifyGeography(buildings,{viewers,school,schoolRow:rows.find(r=>r.school),park13},buildProtectedRoutes(await json('assets/models/t044/placements')));
 const [minX,maxX]=BROAD_EXTENTS.map(x=>x+EXPANDED_OFFSET[0]);
 const scene=new T.Scene(),city=createStructuralCity(T,scene,{getBuilding:(_,c)=>mat(c),concrete:mat(0x948e81),blackMetal:mat(0x302d29),roof:mat(0x504b48)},{sparsePresentationRestore:true});
 const east=viewers.filter(b=>b.sourceRow).map(city.addBuilding);
 const west=oppositeBroadStreetParcels(admitted,{minX,maxX,existingOwners:viewers}).map(city.addBuilding);
 const models=new Map(),box=new T.BoxGeometry(),helpers={pushTr:createTransformPusher(T),ringSignedArea,pointInRing,...buildNeighborGrid(buildings)};
 const bank={marqueeGlowMat:mat(0xd9433e),dayGlassMat:mat(0x385566),litGlassMat:mat(0xffffff),trimMat:mat(0xffffff),awningMat:mat(0xffffff),ironRailingMat:mat(0x252525),roofUnitMat:mat(0x8b867c)};
 for(const b of west){
  const s=b.geometrySource,m=new T.Group();m.position.fromArray(EXPANDED_OFFSET);
  m.add(new T.Mesh(buildColoredExtrusion(T,s.p,s.h-EXPANDED_FOUNDATION,s.c,s.roofColor,EXPANDED_FOUNDATION,s.tc,s.seed),new T.MeshLambertMaterial({vertexColors:true})));
  addFrontageDetails(m,s,bank,box,helpers);models.set(b.id,m);
 }
 city.finalize();
 const a=createViewerCityModels(scene,city,{targets:east}),w=createOppositeFrontageDestruction(scene,city,west,models);
 scene.updateMatrixWorld(true);
 const result=[],initial=city.stats();
 for(const b of city.buildings){
  const layer=models.has(b.id)?w:a,entry=layer.findEntry(b.id);
  let panes=0,triangles=0,probe=null;
  entry.model.traverse(m=>{
   if(!m.isMesh)return;
   const g=m.geometry;
   triangles+=(g.index??g.attributes.position).count/3*(m.isInstancedMesh?m.count:1);
   if(m.userData.parcelGlazing||m.material.isMeshPhysicalMaterial&&m.material.transparent)panes++;
   const index=g.attributes.parcelGlazing?.array.indexOf(1)??-1;
   if(index>=0)panes++;
   if(panes&&!probe){
    probe=new T.Vector3().fromBufferAttribute(g.attributes.position,Math.max(0,index));
    if(m.isInstancedMesh){
     const matrix=new T.Matrix4();m.getMatrixAt(0,matrix);probe.applyMatrix4(matrix);
    }
    probe.applyMatrix4(m.matrixWorld);
   }
  });
  let glazingProbe=null;
  if(probe){
   const mask=createParcelDamageMask(T,entry.model,entry.worldBounds,{progressive:true});
   try{
    const samples=[];
    for(let i=0;i<10&&!(samples.at(-1)>.48);i++){
     mask.stamp(probe,7,.33);samples.push(mask.sample(probe));
    }
    glazingProbe={point:probe.toArray(),samples};
    if(!samples.some(s=>s>.24&&s<=.48)||!(samples.at(-1)>.48))throw Error(b.id+" pane samples "+samples);
   }finally{mask.dispose();}
  }
  let p;
  for(const fx of [0,.2,-.2,.35,-.35]){
   for(let i=1;i<50;i++){
    const x=b.x+fx*b.w,z=b.front-(b.streetFacingZ??1)*b.d*i/50;
    if(containsParcel(b,x,z)){p=new T.Vector3(x,b.id==='1009021'?5.45:b.h*.55,z);break}
   }
   if(p)break;
  }
  if(!p)throw Error('Missing footprint '+b.id);
  for(const budget of [.12,.24,.44])layer.impactBuilding(b.id,p,5,1,true,budget);
  const sample=entry.impactMask?.sample(p)??0;
  if(Math.abs(b.damage-.8)>1e-7||!entry.model.visible||city.buildings.some(o=>o!==b&&o.damage!==0))throw Error('Stage '+b.id);
  result.push({id:b.id,profile:b.interiorProfile.kind,triangles,glazingBatches:panes,glazingProbe,stories:b.stories,slabs:b.slabs.length,parts:b.parts.length,
   maskBytes:entry.impactMask?.byteLength??0,sample,exposed:b.exposedInteriorParts.size,detached:b.structuralDetached});
  layer.impactBuilding(b.id,p,5,1,true,.01);
  if(b.damage!==1||entry.model.visible||entry.impactMask||city.stats().activeFragments>220)throw Error('Collapse '+b.id);
  city.restore();layer.restore();
  if(b.damage||!entry.model.visible||city.stats().activeFragments||city.stats().attached!==initial.attached)throw Error('Repair '+b.id);
 }
 const camera=new T.PerspectiveCamera(45,1.5,.1,120);
 camera.position.set(0,15,24);camera.lookAt(0,5,0);
 for(const layer of [a,w])layer.renderCuller.render(camera,()=>{});
 return {initial,after:city.stats(),culling:[a,w].map(l=>l.renderCuller.stats()),owners:result};
}
async function parkReplay(id,scene,renderer,camera,ground){
 const {createPark13Expansion}=await import('../src/rendering/park13-expansion.js');
 const {createT01InteriorAdapter}=await import('../src/rendering/t01-destruction-kit.js');
 const data=preparePark13Expansion(...await Promise.all(['GIS-precise','southern','public-realm','southern-realm-full','diamond-seam','campus-links'].map(n=>json('broad-street/park13-integration/park13-'+n+'-20261127'))));
 const t01=id.startsWith('t01'),owner='park13-1012856';
 const rooms=t01?createT01InteriorAdapter(T,data.records):null;
 if(rooms)scene.add(rooms.root);
 const layer=createPark13Expansion(T,{records:data.records.filter(r=>r.id===owner),surfaces:[],held:[]},{
  t01DestructionPreview:t01,onOwnerCommitted(snapshot,ceiling){
   if(rooms){rooms.setCeiling(owner,ceiling);rooms.applyOwnerSnapshot(snapshot);}
  }
 });
 scene.add(layer.root);
 const b=layer.collisionParcels[0],L=Math.max(b.h,b.w,b.d*.65),height=b.h;
 ground.position.x=b.x;ground.position.z=b.z;
 camera.position.set(b.x+.8*L,L*1.5,b.z+L*1.75);camera.lookAt(b.x,height*.48,b.z);
 const point=layer.targetAt(b.x,b.z);
 if(!point)throw Error('No Park13 contact');
 return stage=>{
  const budget={glazing:.07,breach:.15,interior:.27,roof:.31,fall:.02}[stage];
  if(budget&&!layer.strikeTarget(owner,1,point,budget))throw Error('Park13 strike failed');
  if(stage==='repair')layer.repairOwner(owner);
  for(let i=0;i<(stage==='rubble'?600:18);i++)layer.update(1/60);
  const start=performance.now();renderer.render(scene,camera);renderer.getContext().finish();
  const state=layer.ownerState(owner),stats=layer.stats(),pieces=state.rubble?.count??0;
  return {stage,damage:+state.damage.toFixed(4),active:state.fragments,proxy:state.proxy,point,
   exposed:state.interiorTriangles,missingDeckTriangles:state.missingDeckTriangles,
   calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,frameMs:[performance.now()-start],
   rubble:{pieces,owners:pieces?1:0},pool:stats.fragments,rooms:rooms?.describe(owner)?.instances,
   allocations:stats.breachAllocations,source:t01?'T01':'Park13'};
 };
}
