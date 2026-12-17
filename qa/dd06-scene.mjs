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
 const city=createStructuralCity(T,scene,{getBuilding:(_,c)=>mat(c),concrete:mat(0x948e81),blackMetal:mat(0x302d29),roof:mat(0x504b48)},{sparsePresentationRestore:true});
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
  addFrontageDetails(model,s,{dayGlassMat:mat(0x385566),litGlassMat:mat(0xffffff),trimMat:mat(0xffffff),awningMat:mat(0xffffff),ironRailingMat:mat(0x252525),roofUnitMat:mat(0x8b867c)},new T.BoxGeometry(),{pushTr:createTransformPusher(T),ringSignedArea,pointInRing,...buildNeighborGrid(buildings)});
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
 const sign=b.streetFacingZ??1,L=Math.max(b.h,b.w*.8,6);
 ground.position.x=b.x;ground.position.z=b.z;
 sun.position.set(4,9,sign*7);
 camera.position.set(b.x+L*.61,L*1.07,b.front+sign*L*1.82);
 camera.lookAt(b.x,b.h*.43,b.front-sign*L*.32);
 scene.updateMatrixWorld(true);
 let point;
 for(const fx of [0,-.2,.2,-.35,.35]){
  const ray=new T.Raycaster(new T.Vector3(b.x+b.w*fx,b.h*.56,b.front+sign*6),new T.Vector3(0,0,-sign));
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
 return stage=>{
  const strike={glazing:[.07,.46],breach:[.15,.86],interior:[.27,1.6],roof:[.31,2],fall:[.02,1]}[stage];
  if(strike){
   const [budget,strength]=strike,p=stage==='roof'?roof:point;
   if(special){
    special.impact({...p,radius:5,strength,type:'stone',speed:24});
    b.damage=stage==='fall'?1:b.damage+budget;
    mask.stamp(p.x,p.y,p.z,strength*2.6);mask.setDestruction(b.damage);
    if(stage==='fall'){special.collapse();model.visible=false;}
   }else if(!layer.impactBuilding(id,p,5,strength,true,budget))throw Error('Rejected '+stage);
   rubble.updateBuilding('building:'+id,b,b.damage);
  }
  if(stage==='repair'){
   if(special){special.restore();mask.reset();mask.setDestruction(0);model.visible=true;special.setOverlayMode(true);b.damage=0;}else{city.restore();layer.restore();}
   rubble.clearOwner('building:'+id);
  }
  const steps=stage==='rubble'?600:stage==='fall'?21:stage==='interior'?120:30;
  for(let i=0;i<steps;i++)(special??city).update(1/60);
  layer?.update();
  const times=[];
  for(let i=0;i<(special?2:4);i++){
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
