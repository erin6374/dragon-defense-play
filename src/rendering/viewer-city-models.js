import * as THREE from 'three';
import { makeViewerBuilding } from './viewer-building-fit.js';
import { containsParcel,touchesParcel } from '../simulation/viewer-parcels.js';
import { createParcelDamageMask } from './parcel-damage-mask.js';
import {structuralSections} from '../simulation/structural-sections.js';

// Cull entire static parcel hierarchies only for a synchronous render pass.
 // Never change simulation visibility, damage, collision or other cameras.
 // Shadow casters and custom/swapped models stay on the standard render path.
export function createParcelRenderCuller(T,entries) {
 const frustum=new T.Frustum(),projection=new T.Matrix4(),hidden=[];
 const stats={eligible:0,culled:0,skippedObjects:0,enabled:false};
 function render(camera,draw,{enabled=true,shadows=false,allowShadowNeutral=false}={}){
  stats.eligible=stats.culled=stats.skippedObjects=0;
  stats.enabled=!!(enabled&&camera&&(!shadows||allowShadowNeutral));
  if(!stats.enabled)return draw();
  camera.updateWorldMatrix(true,false);
  projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projection);
  try{
   for(const entry of entries){
    const model=entry.model,info=entry.renderCull;
    if(!model?.visible||!info||info.model!==model||!info.bounds)continue;
    if(shadows&&!info.shadowNeutral)continue;
    stats.eligible++;
    if(frustum.intersectsBox(info.bounds))continue;
    hidden.push({entry,model});model.visible=false;
    stats.culled++;stats.skippedObjects+=info.objects;
   }
   return draw();
  }finally{
   for(const {entry,model} of hidden)model.visible=entry.model===model&&(entry.targetBuilding?.damage??entry.damage??0)<1&&!entry.targetBuilding?.fullCollapseReconciled;
   hidden.length=0;
  }
 }
 return {render,stats:()=>({...stats})};
}

export function createViewerCityModels(scene,city,{onStructuralSection=null,makeBuilding=makeViewerBuilding,targets=city.buildings}={}) {
  const root=new THREE.Group();
  root.name='Broad Street Viewer buildings';
  scene.add(root);
  const entries=targets.filter(b=>b.viewerParcel).map(targetBuilding=>{
    const b=targetBuilding,{model,bounds,architectureSource='Broad Street Viewer'}=makeBuilding(b);
    const def={id:b.id,name:b.name,address:b.name,gameBuilding:b.name,frontWidth:b.w,
      position:[b.x,0,b.front],isChurch:b.id==='1005656'};
    root.add(model);
    let objects=0,staticOnly=true,shadowNeutral=true;
    model.traverse(node=>{
      objects++;
      if(node.isLight||node.isSkinnedMesh||node.morphTargetInfluences?.length||node.isLOD)staticOnly=false;
      if(node.castShadow||node.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender||
        node.onAfterRender!==THREE.Object3D.prototype.onAfterRender)shadowNeutral=false;
    });
    // A small safety margin absorbs floating-point and bounds-edge variation.
    const renderCull=staticOnly?{model,bounds:bounds.clone().expandByScalar(.5),objects,shadowNeutral}:null;
    return {def,targetBuilding,model,renderCull,loaded:true,damage:0,
      anchor:new THREE.Vector3(b.x,0,b.z),architectureSource,
      worldBounds:{minX:bounds.min.x,maxX:bounds.max.x,minY:bounds.min.y,maxY:bounds.max.y,minZ:bounds.min.z,maxZ:bounds.max.z}};
  });
  const renderCuller=createParcelRenderCuller(THREE,entries);
  const byId=new Map(entries.map(e=>[e.def.id,e]));
  const findEntry=id=>byId.get(id)||entries.find(e=>e.def.address===id);
  function clearImpactMask(e,{preserveHistory=false}={}){e.impactMask?.dispose();e.impactMask=null;if(!preserveHistory)e.impactHistory=[];}
  function newImpactMask(e){
    return createParcelDamageMask(THREE,e.model,e.worldBounds,{
      progressive:true,fracturedEdges:city.usesComponentRubble?.(e.targetBuilding)
    });
  }
  function stampImpact(e,point,radius,strength){
    if(!e.impactMask)e.impactMask=newImpactMask(e);
    if(e.impactMask.stamp(point,radius,strength)){
      (e.impactHistory??=[]).push({point:{x:point.x,y:point.y,z:point.z},radius,strength});
      if(e.impactMask.openedMasonry())city.exposeInterior?.(e.targetBuilding,point,radius);
    }
  }
  function rebindImpactMask(e){
    if(e.damage>=1||!e.impactHistory?.length)return;
    e.impactMask=newImpactMask(e);
    for(const strike of e.impactHistory)e.impactMask.stamp(strike.point,strike.radius,strike.strength);
  }
  function apply(entry,damage,repair=false) {
    // Rendering is a projection of the owner state. A stale lower snapshot
    // is never a repair; reconcile the authority, not only its visibility.
    if(repair){clearImpactMask(entry);entry.collapseRequested=false;}
    else if(damage<entry.damage||entry.targetBuilding.fullCollapseReconciled&&damage<1){
      city.commitViewerDamage(entry.targetBuilding,Math.max(entry.damage,entry.targetBuilding.fullCollapseReconciled?1:0));
      damage=entry.targetBuilding.damage;
    }
    const previous=entry.damage;
    entry.damage=damage;
    entry.model.visible=damage<1;
    if(!entry.model.visible&&entry.impactMask)clearImpactMask(entry);
    if(!repair&&onStructuralSection&&damage>previous&&!city.usesComponentRubble?.(entry.targetBuilding)){
      const b=entry.targetBuilding;
      const point=entry.sectionContact??{x:b.x,y:b.h,z:b.z};
      for(const section of structuralSections(b,previous,damage,point))onStructuralSection(section);
    }
  }
  function update() {
    for(const e of entries)if(e.damage!==e.targetBuilding.damage)apply(e,e.targetBuilding.damage);
  }
  function damageBuilding(id,amount){
    const e=findEntry(id);
    if(!e)return null;
    city.forceDamage(e.targetBuilding,amount);
    apply(e,e.targetBuilding.damage);
    return {id:e.def.id,damage:e.damage};
  }
  function impact(point,radius,strength){
    if(!point||![point.x,point.y,point.z].every(Number.isFinite))return 0;
    const e=entries.find(e=>e.targetBuilding.damage<1&&containsParcel(e.targetBuilding,point.x,point.z));
    return e?impactBuilding(e.def.id,point,radius,strength):0;
  }
  function impactBuilding(id,point,radius=5,strength=1,ownsSweep=false,budget=null){
    if(!point||![point.x,point.y,point.z,radius,strength].every(Number.isFinite)||radius<=0||strength<=0)return 0;
    const e=findEntry(id);
    if(budget!==null&&(!Number.isFinite(budget)||budget<=0))return 0;
    // A penetrating meteor retains its original parcel owner. Never redirect
    // damage to an adjacent footprint, even if geometry overlaps.
    const containsContact=ownsSweep?touchesParcel:containsParcel;
    if(!e||e.targetBuilding.damage>=1||!containsContact(e.targetBuilding,point.x,point.z))return 0;
    e.sectionContact=point;
    try{
      city.impact(e.targetBuilding,point,radius,strength,{budget});
      apply(e,e.targetBuilding.damage);
    }finally{e.sectionContact=null;}
    if(e.damage<1)stampImpact(e,point,radius,strength);
    return 1;
  }
  function markBuildingContact(id,point,radius,strength,swept=false){
    const e=findEntry(id);
    const containsContact=swept?touchesParcel:containsParcel;
    if(!e||e.targetBuilding.damage>=1||!containsContact(e.targetBuilding,point.x,point.z))return false;
    stampImpact(e,point,radius,strength);
    return true;
  }
  return {
    root,entries,findEntry,update,impact,impactBuilding,markBuildingContact,damageBuilding,clearImpactMask,rebindImpactMask,renderCuller,
    collapseBuilding(id){
      const e=findEntry(id);
      if(!e)return null;
      // A crunching meteor can request collapse every simulation tick. Only
      // run the expensive structural detach pass once until a repair/reset.
      if(e.collapseRequested&&e.targetBuilding.damage>=1)
        return {id:e.def.id,damage:e.targetBuilding.damage};
      const result=damageBuilding(e.def.id,1);
      e.collapseRequested=true;
      return result;
    },
    restore(){for(const e of entries)apply(e,0,true);},
    getStats(){return {loadedCount:entries.length,totalModels:entries.length,
      models:entries.map(e=>({id:e.def.id, address:e.def.address, loaded:true,
        architectureSource:e.architectureSource, worldBounds:e.worldBounds, damage:e.damage, localizedStrikes:e.impactMask?.strikes()??0}))};}
  };
}
