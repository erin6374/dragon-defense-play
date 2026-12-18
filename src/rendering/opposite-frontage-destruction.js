import {mergeColoredGeometries} from './expanded-architecture-shell.js';
import {buildNeighborhoodLandmarksV2,isLandmarkCandidateV2,createSectorTemplateBucket,populateBuildingTemplates,makeInstancedBatch} from './expanded-neighborhood-layers.js';
import * as THREE from 'three';
import { binAliases, closedRing, EXPANDED_OFFSET, footprintBox } from '../simulation/expanded-architecture-intake.js';
import { createViewerCityModels } from './viewer-city-models.js';

// Call with the host's admitted records after its reservation and route
// checks. Center X selects the playable span. The street address and the
// front edge identify the frontage, rather than the broader camera sector.
export function oppositeBroadStreetParcels(admitted,{minX,maxX,existingOwners=[]}){
 if(![minX,maxX].every(Number.isFinite)||minX>=maxX)throw Error('Invalid Broad Street span');
 const [dx,,dz]=EXPANDED_OFFSET;
 const reserved=new Set(existingOwners.flatMap(b=>[String(b.id),...binAliases(b)]));
 const seen=new Set();
 const parcels=[];
 for(const b of admitted){
  if(typeof b.id!=='string'||seen.has(b.id)||reserved.has(b.id)||
   binAliases(b).some(id=>reserved.has(id))||!/^\s*\d[\d -]*\s+N(?:ORTH)?\s+BROAD\s+ST(?:REET)?\b/i.test(b.address??'')||
   ![b.cx,b.h].every(Number.isFinite)||b.h<2.3||b.cx+dx<minX||b.cx+dx>maxX)continue;
  const ring=closedRing(b.p).map(([x,z])=>[x+dx,z+dz]);
  const polys=[[ring]],[x0,z0,x1,z1]=footprintBox(polys);
  if(z0<27||z0>54||x1-x0<1||z1-z0<1)continue;
  seen.add(b.id);
  for(const id of binAliases(b))reserved.add(id);
  parcels.push({
   id:b.id,name:b.name||b.address,address:b.address,kind:b.kind,
   x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,h:b.h+EXPANDED_OFFSET[1],
   stories:Math.max(1,Math.min(12,b.stories||Math.round(b.h/3.4))),
   viewerParcel:true,streetFacingZ:-1,polys,geometrySource:b
  });
 }
 return parcels;
}

// Each supplied group already uses the admitted source geometry and its
// world transform. The host assigns it exclusively to this layer instead of
// including the same geometry in the static district batch.
export function createOppositeFrontageDestruction(scene,city,owners,authoredModels){
 const canonical=new Set(city.buildings);
 const ids=new Set(),models=new Set();
 for(const p of owners){
  if(ids.has(p.id)||models.has(authoredModels.get(p.id)))throw Error("Duplicate frontage "+p.id);
  ids.add(p.id);models.add(authoredModels.get(p.id));
  if(!canonical.has(p)||!p.viewerParcel)throw Error('Expected canonical frontage owner '+p.id);
  const model=authoredModels.get(p.id);
  if(!model||model.parent)throw Error('Expected independent authored frontage '+p.id);
 }
 const viewer=createViewerCityModels(scene,city,{
  targets:owners,
  makeBuilding(owner){
   const model=authoredModels.get(owner.id);
   model.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(model);
   if(bounds.isEmpty())throw Error('Empty authored frontage '+owner.id);
   return {model,bounds,architectureSource:'Admitted expanded Broad Street architecture'};
  }
 });
 return {
  owners,renderCuller:viewer.renderCuller,root:viewer.root,findEntry:viewer.findEntry,impactBuilding:viewer.impactBuilding,
  damageBuilding:viewer.damageBuilding,collapseBuilding:viewer.collapseBuilding,markBuildingContact:viewer.markBuildingContact,
  restore:viewer.restore,update:viewer.update,stats:viewer.getStats,
  dispose(){for(const entry of viewer.entries)viewer.clearImpactMask(entry);viewer.root.removeFromParent();}
 };
}

// Use the original sector generator with a private bucket for admitted owners.
// Caller supplies the existing materials, unit box and neighborhood helpers.
// Never emit these transforms a second time into the static sector.
export function addFrontageDetails(model,record,bank,{unitBox,...helpers}){
 if(isLandmarkCandidateV2(record)){
  // Retain the source landmark generator, including signs and stained glass.
  // Its output belongs to this parcel instead of the shared corridor group.
  const group=new THREE.Group();
  const landmark=buildNeighborhoodLandmarksV2(THREE,group,[record],{
   ...helpers,makeBatch:makeInstancedBatch,mergeColoredGeometries,
   mats:{marqueeGlowMat:bank.marqueeGlowMat},corridorFade:true
  });
  const batches=[...group.children];
  const panes=new Set(["landmarks-glass","landmarks-glass-lit","landmarks-stained-glass"]);
  for(const mesh of batches)mesh.userData.parcelGlazing=panes.has(mesh.name);
  model.add(group);
  let disposed=false;
  return {batches,setNight:landmark.setNight,reconstructedCount:landmark.reconstructedCount,dispose(){
   if(disposed)return;
   disposed=true;model.remove(group);
   for(const mesh of batches){
    if(mesh.isInstancedMesh)mesh.dispose();
    else mesh.geometry?.dispose();
   }
   landmark.dispose();batches.length=0;
  }};
 }
 const bucket=createSectorTemplateBucket(record.id,0,0,0,0,true);
 const {templatedRowhouse}=populateBuildingTemplates(record,bucket,helpers);
 const batches=[
  ['winMatrices','dayGlassMat',false],['litWinMatrices','litGlassMat',true],
  ['trimTransforms','trimMat',true],['sashTransforms','trimMat',true],
  ['doorTransforms','trimMat',true],['stoopTransforms','trimMat',true],
  ['bayTransforms','trimMat',true],['awningTransforms','awningMat',true],
  ['ironTransforms','ironRailingMat',false],['roofPitchTransforms','trimMat',true],
  ['roofUnitMatrices','roofUnitMat',false]
 ];
 const created=[];
 for(const [key,material,tinted] of batches){
  const mesh=makeInstancedBatch(THREE,record.id+'-'+key,unitBox,bank[material],bucket[key],tinted);
  if(!mesh)continue;
  mesh.userData.parcelGlazing=material==='dayGlassMat'||material==='litGlassMat';
  model.add(mesh);created.push(mesh);
 }
 return {batches:created,templatedRowhouse,dispose(){for(const m of created){model.remove(m);m.dispose();}created.length=0;}};
}
