import * as THREE from 'three';
import { binAliases, closedRing, EXPANDED_OFFSET, EXPANDED_GRADE, footprintBox } from '../simulation/expanded-architecture-intake.js';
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
   x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,h:b.h+EXPANDED_GRADE,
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
 const prepared=new Map(),assignedModels=new Set();
 // Validate the entire batch before any of its source meshes enter the scene.
 for(const owner of owners){
  if(!canonical.has(owner)||!owner.viewerParcel||prepared.has(owner.id))throw Error('Expected unique canonical frontage owner '+owner.id);
  const model=authoredModels.get(owner.id);
  if(!model?.isObject3D||model.parent||assignedModels.has(model))throw Error('Expected independent authored frontage '+owner.id);
  model.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(model);
  if(bounds.isEmpty()||![...bounds.min,...bounds.max].every(Number.isFinite))throw Error('Invalid authored frontage bounds '+owner.id);
  if(bounds.min.x>owner.x+owner.w/2||bounds.max.x<owner.x-owner.w/2||
   bounds.min.z>owner.z+owner.d/2||bounds.max.z<owner.z-owner.d/2)throw Error('Authored frontage misses its collision parcel '+owner.id);
  assignedModels.add(model);
  prepared.set(owner.id,{model,bounds,architectureSource:'Admitted expanded Broad Street architecture'});
 }
 const viewer=createViewerCityModels(scene,city,{
  targets:owners,
  makeBuilding:owner=>prepared.get(owner.id)
 });
 viewer.update();
 return {
  owners,root:viewer.root,findEntry:viewer.findEntry,impactBuilding:viewer.impactBuilding,
  restore:viewer.restore,update:viewer.update,stats:viewer.getStats,renderCuller:viewer.renderCuller
 };
}
