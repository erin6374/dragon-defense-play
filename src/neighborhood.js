import * as THREE from 'three';
import { createDistantNeighborhood } from './rendering/distant-neighborhood.js';
import { createStructuralCity } from './rendering/structural-city.js';
import { craterHolesUniform,craterAspectsUniform,patchCraterDiscardShader } from './rendering/crater-holes.js';
import { containsParcel,viewerParcels,schoolGameEnvelope,VIEWER_TO_GAME_X,VIEWER_TO_GAME_Z } from './simulation/viewer-parcels.js';
import { createBroadStreetSurface } from '../broad-street/broad-street-surface-review35.mjs';
import { createJunctionApproaches } from '../broad-street/junction-approaches-review36.mjs';
import { createBlockGround } from '../broad-street/block-ground-review37.mjs';
import { createPublicRealm } from '../broad-street/public-realm-review38.mjs';
import { createPublicLandscape,TREE_SITES } from '../broad-street/public-landscape-review39.mjs';
import {createPark13TreePrototype} from './rendering/park13-tree-prototype.js';
import { createFrontageTransitions } from '../broad-street/public-surface-review40.mjs';
import { groundWindStrength } from './simulation/ground-wind.js';
import { roads } from '../broad-street/district.js';
import {createPark13Expansion} from './rendering/park13-expansion.js';
import {createInteriorVisibilityAdapter} from './rendering/interior-visibility-adapter.js';
import {createT01InteriorAdapter} from './rendering/t01-destruction-kit.js';
import {VIEWER_TERRAIN,rearStreetEndpoints,rearTerrainEdge} from './simulation/neighborhood-terrain.js';

// Register only existing, explicitly named foliage; never move fixtures or
// invent vegetation to satisfy a wind test. Cache real world-space anchors.
export function createWindPlanting(T,roots){
 const names=new Set(['main crown','crown cluster','low rooted weed','low planting']);
 const plants=[],position=new T.Vector3();
 for(const root of roots){
  root.updateWorldMatrix(true,true);
  root.traverse(object=>{
   if(!names.has(object.name)||!object.isMesh||!object.visible)return;
   object.getWorldPosition(position);
   plants.push({object,x:position.x,z:position.z,baseX:object.rotation.x,baseZ:object.rotation.z});
  });
 }
 return {
  count:plants.length,
  sites:()=>plants.map(p=>({name:p.object.name,x:p.x,z:p.z})),
  update(dt,origin,dx=0,dz=0,pulse=0){
   let peak=0;
   const blend=Math.min(1,Math.max(0,dt*8));
   for(const {object,x,z,baseX,baseZ} of plants){
    const gust=origin&&pulse?groundWindStrength(x,0,z,origin.x,0,origin.z,dx,0,dz)*pulse:0;
    object.rotation.x=T.MathUtils.lerp(object.rotation.x,baseX+dz*gust*.55,blend);
    object.rotation.z=T.MathUtils.lerp(object.rotation.z,baseZ-dx*gust*.55,blend);
    peak=Math.max(peak,Math.hypot(object.rotation.x-baseX,object.rotation.z-baseZ));
   }
   return peak;
  }
 };
}

export function buildNeighborhood({scene,staticGroup,block,material,visualBank,grid,park13Data=null,park13TreesPreview=false,park13InteriorPreview=false,t01DestructionPreview=false,sparsePresentationRestore=false,componentRubble=false,frontageParcels=[]}) {
 const roadSurface=createBroadStreetSurface();
 const site=createBlockGround();
 const junctions=createJunctionApproaches(grid.streets);
 const transitions=createFrontageTransitions();
 const streets=new THREE.Group();
 const asphalt=material(0x535759);
 const junctionSegments=new Set(grid.streets.map(street=>street.name));
 for(const [name,[[x,z],[u,v]]] of roads){
  if(junctionSegments.has(name)&&Math.max(z,v)>-21)continue;
  const road=block(streets,(x+u)/2,-.11,(z+v)/2,name==='WATTS'?6:9,.12,Math.hypot(u-x,v-z),asphalt);
  road.rotation.y=Math.atan2(u-x,v-z);
 }
 const nearStatic=new THREE.Group();
 nearStatic.name='Viewer street grid and public realm';
 nearStatic.position.set(VIEWER_TO_GAME_X,-.34,VIEWER_TO_GAME_Z);
 nearStatic.add(roadSurface,site,junctions,transitions,streets);
 const patched=new Set();
 nearStatic.traverse(o=>{
  if(o.isMesh)for(const mat of [o.material].flat())if(!patched.has(mat)){
   patched.add(mat);
   // These are the asphalt batches imported by Broad Street and its approaches.
   const color=mat.color?.getHex();
   const wetRoad=mat===asphalt||color===0x5a5b58;
   patchCraterDiscardShader(mat,'viewer-road-crater',{wetRoad});
  }
 });
 const landscape=createPublicLandscape(),publicRealm=createPublicRealm();
 nearStatic.add(publicRealm,landscape);
 staticGroup.add(nearStatic);
 // Explicit preview only: replace existing modeled approximate trees, not
 // university GIS data. Retain original tree beds and landscape.
 let preview=null;
 if(park13Data&&park13TreesPreview){
  const green=landscape.getObjectByName('mitten-campus-green');
  if(!green)throw Error('Mitten preview landscape missing');
  const old=green.children.filter(o=>['rooted trunk','main crown','crown cluster'].includes(o.name));
  if(old.length!==TREE_SITES.length*5)throw Error('Unexpected original tree geometry');
  const trees=TREE_SITES.map(([x,z,r,h],i)=>({id:'review39-approximate-'+i,x,z,groundY:.155,heightM:h,canopyDiameterM:r*1.8,trunkDiameterM:.4,form:'broadleaf'}));
  preview=createPark13TreePrototype(THREE,{renderApproved:true,trees});
  for(const o of old)o.visible=false;
  green.add(preview.root);
  preview.hiddenOriginalMeshes=old.length;
 }
 const planting=createWindPlanting(THREE,[landscape,publicRealm]);
 let previewWind={updated:0,peak:0,dirtyBatches:0};
 const updateWindPlanting=(dt,origin,dx=0,dz=0,pulse=0)=>{
  const peak=planting.update(dt,origin,dx,dz,pulse);
  if(!preview)return peak;
  const localOrigin=origin?{x:origin.x-VIEWER_TO_GAME_X,z:origin.z-VIEWER_TO_GAME_Z}:null;
  previewWind=preview.updateWind(dt,localOrigin,dx,dz,pulse);
  return Math.max(peak,previewWind.peak);
 };
 const terrain=patchCraterDiscardShader(material(0x8d8a7e),'viewer-terrain-crater');
 const foregroundGround=block(staticGroup,...VIEWER_TERRAIN.center,...VIEWER_TERRAIN.size,terrain);

 const city=createStructuralCity(THREE,scene,visualBank,{sparsePresentationRestore,componentRubble});
 for(const parcel of viewerParcels(grid.rows))city.addBuilding(parcel);
 const school=city.addBuilding({name:'tech-freire-school',...schoolGameEnvelope(grid.rows),
  stories:5,bays:6,school:true,kind:'brick'});
 const buildings=city.buildings.filter(b=>!b.school);
 const frontageOwners=frontageParcels.map(parcel=>city.addBuilding({...parcel,oppositeFrontage:true}));
 city.finalize();
 const foreground=new THREE.Group();
 const activeAt=(x,z)=>buildings.find(b=>b.damage<1&&!b.fullCollapseReconciled&&containsParcel(b,x,z));

 // Park/Liacouras marks the rear of the surveyed map. Continue cross
 // streets from the imported endpoints into the RC residential grid.
 const rearEndpoints=rearStreetEndpoints(roads);
 const rearEdge=rearTerrainEdge(rearEndpoints,buildings);
 const crossStreetX=[...new Map(rearEndpoints
  .filter(p=>!['PARK','LIACOURAS','WATTS'].includes(p.name))
  .map(p=>[p.name,p.x])).values()];
 const contextRoot=new THREE.Group();
 contextRoot.name='RC174 residential context beyond Viewer grid';
 staticGroup.add(contextRoot);
 // The north boundary is Cumberland (negative game X). Include mapped
 // roads as well as parcels when computing the Sandbox camera range.
 const roadXs=roads.flatMap(([,points])=>points.map(([x])=>x+VIEWER_TO_GAME_X));
 const northEdge=Math.min(...roadXs,...buildings.map(b=>b.x-b.w/2))-6;
 const southEdge=Math.max(...roadXs,...buildings.map(b=>b.x+b.w/2));
 const inspectionBounds={minX:northEdge-105,maxX:southEdge+24};
 const longRange=createDistantNeighborhood({root:contextRoot,flameTexture:visualBank.images.flame,
  context:{rearEdge,crossStreetX,northEdge,expansionZones:park13Data?.zones,expansionSurfaceZones:park13Data?.surfaceZones,expansionStreetCoreZones:park13Data?.streetCoreZones}});
 const interiors=park13Data?(t01DestructionPreview?createT01InteriorAdapter(THREE,park13Data.records):park13InteriorPreview?createInteriorVisibilityAdapter(THREE,park13Data.records):null):null;
 // A09 matrices already use game metres. Sibling of translated expansion root.
 if(interiors)staticGroup.add(interiors.root);
 let interiorError=null;
 const onOwnerCommitted=interiors?(snapshot,ceiling)=>{if(interiorError)return;try{if(!interiors.describe(snapshot.id))return;if(!interiors.setCeiling(snapshot.id,ceiling)||!interiors.applyOwnerSnapshot(snapshot))throw Error('Invalid interior snapshot');}catch(e){interiorError=String(e);interiors.root.visible=false;}}:null;
 const park13=park13Data?createPark13Expansion(THREE,park13Data,{onOwnerCommitted,t01DestructionPreview}):null;
 if(park13)staticGroup.add(park13.root);
 return {
  city,school,updateWindPlanting,vegetationPreviewStats:()=>preview?{...preview.stats,hiddenOriginalMeshes:preview.hiddenOriginalMeshes,wind:previewWind,approximate:true}:null,windPlantingCount:planting.count,windPlantingSites:planting.sites,publicLandscapeTreeCount:landscape.userData.treeCount,schoolGroup:city.groups.school,targetBuildings:buildings,buildings,windowSurfaces:[],
  foreground,longRange,park13,activeAt,inspectionBounds,frontageOwners,
  activateFrontage(){buildings.push(...frontageOwners);},
  deactivateFrontage(){const first=buildings.indexOf(frontageOwners[0]);if(first>=0)buildings.splice(first,frontageOwners.length);},
  architectureTerrain:()=>[foregroundGround,longRange.architectureTerrain()],
  architectureClearance:()=>{const meshes=[];nearStatic.updateWorldMatrix(true,true);nearStatic.traverse(o=>{if(o.isMesh&&o.visible)meshes.push(o);});return meshes;},
  patchCraterDiscardShader,
  park13InteriorState:id=>interiors?{...interiors.describe(id),presentation:interiors.presentation(id),enabled:interiors.root.visible,error:interiorError}:null,
  park13InteriorLOD:(id,lod)=>interiors?.setLOD(id,lod)??false,
  t01PresentationStats:()=>t01DestructionPreview?interiors?.stats()??null:null,
  bounds:buildings.filter(b=>!b.background).map(b=>[b.x-b.w/2,b.x+b.w/2]),
  batchStats:{mappedBuildings:buildings.length,drawBatches:city.stats().drawBatches},
  impact(x,y,z,radius=6.6,emit=()=>{},strength=1){return city.impact(activeAt(x,z),new THREE.Vector3(x,y,z),radius,strength);},
  roofBreach(x,y,z,radius=2.3){
   const b=activeAt(x,z);
   if(!b||y<b.h-1||b.roofBreached)return false;
   b.roofBreached=true;
   city.impact(b,new THREE.Vector3(x,b.h,z),radius,.45);
   return true;
  },
  levelAll(){for(const b of buildings)city.forceDamage(b,1);},
  update(dt){city.update(dt);longRange.update(dt);},
  restore(){city.restore();longRange.restore();park13?.restore();if(preview)for(let i=0;i<10;i++)previewWind=preview.updateWind(.25);for(const b of buildings)b.roofBreached=false;this.syncCraterHoles();},
  setAtmosphere(phase,darkness){city.setAtmosphere(darkness);},
  setDistantHealth:longRange.setHealth,
  setDecorativeVisible(on){for(const key of ['backNear','backMid','backFar'])city.groups[key].visible=on;longRange.setVisible(on);if(park13)park13.root.visible=on;if(interiors)interiors.root.visible=on&&!interiorError;},
  streetOrigins(){return [nearStatic,city.groups.backNear,city.groups.backMid,city.groups.backFar,...longRange.tiers.map(tier=>tier.group)]
   .map(group=>group.getWorldPosition(new THREE.Vector3()).toArray());},
  syncCraterHoles(activeCraters=[]){
   const surfaceCraters=activeCraters.filter(c=>!c.waterOnly&&c.life>0);
   for(const [i,hole] of craterHolesUniform.value.entries()){
    const cr=surfaceCraters[i];
    if(cr&&cr.life>0){hole.set(cr.x,cr.z,(cr.maskRadius??cr.radius*(cr.isSubway?1.05:.92))**2,cr.isSubway?1:.5);craterAspectsUniform.value[i]=cr.aspect??1;}
    else{hole.set(0,0,0,0);craterAspectsUniform.value[i]=1;}
   }
  },
  getCraterUniforms:()=>craterHolesUniform.value.map((v,i)=>({x:v.x,z:v.y,rSq:v.z,active:v.w,aspect:craterAspectsUniform.value[i]})),
  setRubbleVisible:city.setRubbleVisible,setParticlesEnabled:city.setParticlesEnabled
 };
}
