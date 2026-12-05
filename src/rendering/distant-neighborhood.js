import {CROSS_STREETS, occupiesCrossStreet} from '../simulation/road-corridors.js';
import {distantTerrain} from '../simulation/neighborhood-terrain.js';
import * as THREE from 'three';
import {contextIntersectsExpansion,clipContextRect,legacyStreetAxisMasks} from './park13-expansion.js';
import {createBuildingCombustion} from './building-combustion.js';

// Stylized North Philadelphia blocks. Philadelphia Historical Commission
// nominations at 2101 and 2301 N Broad document rowhouse blocks, corner shops
// and larger masonry buildings along the corridor. Lots here are illustrative.
const STREET_AXIS=[
 {name:'N Camac St',z:-136.0},
 {name:'N 12th St',z:-176.0},
 {name:'N 11th St',z:-210.0},
 {name:'N 10th St',z:-250.0},
 {name:'N 9th St',z:-290.0},
 {name:'N 8th St',z:-330.0},
 {name:'N 7th St',z:-370.0}
];
const facades=[0x9a5c4a,0x6d423b,0xb7afa1,0xcac1b1,0x8a9192,0x8a674e,0xc0a38c,0x7d5350,0xbabcc0];
// Depth cueing is baked into existing instanced facade colors; it does not
// introduce extra meshes, materials or per-frame work. Keep the nearer blocks
// saturated so the playable neighborhood remains the visual focus.
const distanceHaze=new THREE.Color(0x9daab4);
function atmosphericFacade(hex,tier,row,lot){
 const c=new THREE.Color(hex);
 const haze=Math.min(.48,Math.max(0,tier)*.085);
 c.lerp(distanceHaze,haze);
 // Slight deterministic tonal variation avoids identical distant houses.
 const variation=1+(((row*13+lot*7)%9)-4)*.012;
 return c.multiplyScalar(variation);
}
function seeded(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
const rand=seeded(1221237);
export function clipProceduralSidewalks(walks,roads){
 const zones=roads.map(r=>({minX:r.x-r.w/2,maxX:r.x+r.w/2,minZ:r.z-r.d/2,maxZ:r.z+r.d/2}));
 let affected=0,removedArea=0;
 const pieces=walks.flatMap(w=>{
  if(w.h<=.03)return [w]; // explicit thin crosswalk paint, not sidewalk
  const clipped=clipContextRect(zones,w.x,w.z,w.w,w.d);
  const removed=w.w*w.d-clipped.reduce((a,p)=>a+p.w*p.d,0);
  if(removed>1e-8){affected++;removedArea+=removed;}
  return clipped.map(p=>({...w,...p}));
 });
 return {pieces,affected,removedArea};
}
export function createDistantNeighborhood({root,flameTexture,context}){
 const rearEdge=context?.rearEdge??0;
 const cross=context?.crossStreetX??CROSS_STREETS.map(s=>s.x);
 const fitsBehindViewer=(z,d)=>!context||z+d/2<=rearEdge;
 const isNorthContext=(x,w)=>context&&x+w/2<=context.northEdge;
 const clearsCrossStreet=(x,w)=>context
  ?cross.every(streetX=>Math.abs(x-streetX)>w/2+9)
  :!occupiesCrossStreet(x,w,5.0);
 const tiers=[
  {name:'outside-playable-block',min:-60,max:0},
  {name:'park-camac',min:-136,max:-60},
  {name:'camac-11th',min:-210,max:-136},
  {name:'11th-9th',min:-290,max:-210},
  {name:'9th-8th',min:-370,max:-290},
  {name:'horizon',min:-980,max:-370}
 ];
 const cube=new THREE.BoxGeometry(1,1,1),canopyGeo=new THREE.IcosahedronGeometry(1,1),dummy=new THREE.Object3D();
 const materials={
  main:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95,metalness:0,envMapIntensity:0.02}),
  roof:new THREE.MeshStandardMaterial({color:0xcbd1d5,roughness:.95,metalness:0,envMapIntensity:0}),
  cornice:new THREE.MeshStandardMaterial({color:0x9a8b7c,roughness:.95,metalness:0,envMapIntensity:0.02}),
  rooftop:new THREE.MeshStandardMaterial({color:0x777d7c,roughness:.95,metalness:0,envMapIntensity:0}),
  window:new THREE.MeshPhysicalMaterial({color:0x567383,roughness:.08,metalness:.30,clearcoat:1.0,clearcoatRoughness:.06,envMapIntensity:2.2}),
  road:new THREE.MeshLambertMaterial({color:0x484b4d}),
  walk:new THREE.MeshLambertMaterial({color:0xaaa49a}),
  green:new THREE.MeshLambertMaterial({color:0x67785b}),
  canopy:new THREE.MeshLambertMaterial({color:0x647c5e}),
  trunk:new THREE.MeshLambertMaterial({color:0x685746}),
 };
 const ground=distantTerrain(context?rearEdge:undefined);
 const base=new THREE.Mesh(new THREE.BoxGeometry(...ground.size),materials.walk);
 base.position.fromArray(ground.center);root.add(base);
 const buildingDefs=[];
 const groups=tiers.map(t=>{const g=new THREE.Group();g.name='DISTANT_NEIGHBORHOOD_'+t.name;root.add(g);t.group=g;return g;});
 // The underlying street mesh and its buildings share the same fixed world coordinates.
 const instances=tiers.map(t=>({main:[],roof:[],cornice:[],rooftop:[],window:[],road:[],walk:[],green:[],canopy:[],trunk:[]}));
 const legacyAxisCleanup={affected:0,removedRoadArea:0,removedWalkArea:0};
 function add(tier,type,x,y,z,w,h,d,color=null,owned=false,axisMasks=null){
  const depth=context&&!isNorthContext(x,w)?Math.min(d,rearEdge-(z-d/2)):d;
  if(depth<=0)return;
  const cz=z+(depth-d)/2,zones=context?.expansionZones;
  if(!owned&&zones?.length){
   if(type==='road'||type==='walk'){
    const base=context?.expansionSurfaceZones??zones;
    const before=clipContextRect(base,x,cz,w,depth);
    const pieces=axisMasks?.length?clipContextRect([...base,...axisMasks],x,cz,w,depth):before;
    if(axisMasks?.length){const area=a=>a.reduce((sum,p)=>sum+p.w*p.d,0);const removed=area(before)-area(pieces);
     if(removed>1e-7){legacyAxisCleanup.affected++;legacyAxisCleanup[type==='road'?'removedRoadArea':'removedWalkArea']+=removed;}}
    for(const p of pieces)instances[tier][type].push({...p,y,h,color});return;
   }
   if(contextIntersectsExpansion(zones,x,cz,w,depth))return;
  }
  instances[tier][type].push({x,y,z:cz,w,h,d:depth,color});
 }
 let excludedByExpansion=0;
 function registerBuilding(tier,x,z,w,h,d,y=0){
  if(contextIntersectsExpansion(context?.expansionZones,x,z,w+3,d+3)){excludedByExpansion++;return null;}
  if(!isNorthContext(x,w+3)&&!fitsBehindViewer(z,d+3))return null;
  if(context&&!clearsCrossStreet(x,w+1))return null;
  const home={id:buildingDefs.length,tier,x,y,z,w,h,d,parts:[],damage:0,fall:0};
  buildingDefs.push(home);
  return home;
 }
 function addPart(home,type,x,y,z,w,h,d,color=null){
  if(!home)return;
  const index=instances[home.tier][type].length;
  home.parts.push({type,index});
  add(home.tier,type,x,y,z,w,h,d,color,true);
 }
 function slot(z){return tiers.findIndex(t=>z>=t.min&&z<t.max);}
 function street(x,z,w,d,tier,y0=0){add(tier,'road',x,y0-.44,z,w,.12,d);}
 // Residential grid has open lots, rear yards, crossing streets and the railway/civic gap.

 const streetAxis=context?[{name:"Rear neighborhood connector",z:-116},...STREET_AXIS]:STREET_AXIS;
 for(const s of streetAxis){
  const tier=Math.max(0,slot(s.z));
  const axisMasks=legacyStreetAxisMasks(context?.expansionStreetCoreZones,s.z);
  add(tier,'road',0,-.44,s.z,2600,.12,8.5,null,false,axisMasks);
  for(const side of [-1,1])add(tier,'walk',0,-.31,s.z+side*5.1,2600,.15,1.45,null,false,axisMasks);
  // Intersections and crossings are an inexpensive white instanced pattern.
  for(const xx of cross)for(let q=0;q<4;q++)add(tier,'walk',xx+(q-1.5)*1.35,-.25,s.z,0.52,.02,6.4,null,false,axisMasks);
 }
 // Continue all 4 cross streets through the deeper residential grid across all tiers.
 for(const x of cross){
   for(let tier=0;tier<tiers.length;tier++){
    const t=tiers[tier],depth=t.max-t.min,mid=(t.min+t.max)/2;
    street(x,mid,14,depth,tier);
    for(const side of [-1,1])add(tier,'walk',x+side*8.2,-.31,mid,1.4,.15,depth);
   }
 }
 // The rail approach near N 11th and mixed civic/parking parcels are left open.
 const nearParapetHeights=[];
  const nearParapetBandsByRow=new Map();
 const standardRows=[-156,-193,-230,-270,-310,-350,-390,-430,-470,-510,-550,-590,-630,-670,-710,-750,-790,-830,-870,-910,-950];
 const rowCenters=context?[-105,-126,...standardRows.filter(z=>z>=-390||z%80===-30)]:standardRows;
 for(const z of [-410,-450,-490,-530,-570,-610,-650,-690,-730,-770,-810,-850,-890,-930,-970]){
  const streetElev=Math.max(0,-z-100)*0.0028;
  street(0,z,2600,8.5,slot(z),streetElev);
 }
 for(let row=0;row<rowCenters.length;row++){
  const z=rowCenters[row],tier=slot(z);if(tier<0)continue;
  const horizon=tier===tiers.length-1;
  const rowElev=Math.max(0,-z-100)*0.0028;
  // Extended westward and eastward so wide aspect ratios and far-left camera views maintain continuous neighborhood fabric
  const lots=context?(horizon?160:tier>=3?145:190):(horizon?340:tier>=3?300:260);
  for(let ix=0;ix<lots;ix++){
   const x=(ix-(lots-1)/2)*7.5+(row%2?2:0);
   const railGap=(row>=4&&Math.abs(x-12)<17); // diagonal railway corridor east of 11th, approximate
   const vacant=(ix+row*7)%11===0 || (row===5&&ix>15&&ix<19);
   const y0=rowElev;
   if(!fitsBehindViewer(z,14)||!clearsCrossStreet(x,7.5))continue;
   if(railGap||vacant){
    if((ix+row)%3===0){
     add(tier,'green',x,y0-.42,z,7.1,.05,11.5);
     add(tier,'trunk',x,y0+2.1,z,.54,4.2,.54);
     add(tier,'canopy',x,y0+5.1,z,5.9,4.5,5.4,0x6c805c);
    }
    continue;
   }
   const modern=(ix*5+row*3)%13===0;
   const commercial=(ix*7+row)%17===0;
   const civic=(ix*11+row*3)%31===0;
   const stories=civic?4:modern||commercial||(ix+row)%4===0?3:2;
   const h=stories*(civic?4.0:commercial?3.95:3.52)+((ix*13+row*5)%7)*.19;
   const w=civic?7.3:commercial?7:5.75+((ix+row)%4)*.44;
   const d=Math.min(12.0, (civic?12.0:commercial?11.5:8.5+((ix*2+row)%5)*0.8));
   if(!clearsCrossStreet(x,w))continue; // strict clearance for all 4 cross streets across all depths
   const color=facades[(ix*3+row*5)%facades.length];
   const home=registerBuilding(tier,x,z,w,h,d,y0);
   addPart(home,'main',x,y0+h/2,z,w,h,d,atmosphericFacade(color,tier,row,ix));
   const roofColor=((ix+row*3)%7===0)?0x524e4b:atmosphericFacade([0xcfd5d9,0xc5cbd0,0xd7dde0,0xb8bec3,0xafb5b9][(ix+row*5)%5],tier,row,ix);
   addPart(home,'roof',x,y0+h+.12,z,w+.18,.24,d+.18,roofColor);
   // Google Earth reference: dense street-wall roofs punctuated by mature
   // rear-yard trees. Deterministic instancing adds depth, not per-tree meshes.
   if((ix+row*3)%3===0){
    const treeX=x+w*(ix%2?-.40:.43),treeZ=z-d*.68;
    const treeHeight=4.2+((ix*7+row)%6)*.52;
    const leafColor=[0x5a734a,0xc68234,0x788a4e,0xa95232,0x687c55,0xc2983c][(ix+row*5)%6];
    add(tier,'trunk',treeX,y0+treeHeight*.48,treeZ,.52,treeHeight*.96,.52);
    add(tier,'canopy',treeX,y0+treeHeight+1.3,treeZ,5.0+treeHeight*.22,4.3+treeHeight*.35,5.2+treeHeight*.28,leafColor);
   }
   if(horizon){
    // At this distance, a parapet or stepped roof reads more clearly than windows.
    if(civic||modern)addPart(home,'rooftop',x,y0+h+.9,z-d*.15,w*.78,1.55,d*.62);
    else addPart(home,'cornice',x,y0+h+.27,z+d*.48,w+.12,.35,.33);
    continue;
   }
   if(civic||commercial)addPart(home,'rooftop',x,y0+h+.89,z-d*.16,w*.82,1.48,d*.68);
   // Small rooftop HVAC boxes and access housings give the distant rows a
   // varied architectural silhouette; all equipment shares one batch per tier.
   // Place equipment toward the rear, away from the front cornice.
   if((ix+row*3)%5===0){
    const unitW=modern?1.4:1.1;
    addPart(home,'rooftop',x-w*.21,y0+h+.54,z-d*.23,unitW,.72,1.2);
   }
   if((ix*7+row)%23===0){
    addPart(home,'rooftop',x+w*.19,y0+h+1.02,z-d*.17,1.65,1.65,1.85);
   }
   if(!modern){
    if(tier<=2){
     // Existing cornice instances become roof-rooted parapets with varied
     // silhouettes; no new mesh, draw batch or impact-time allocation.
     const parapetBand=(ix*3+row*2)%5;
     const parapetHeight=.42+parapetBand*.10;
     nearParapetHeights.push(parapetHeight);
     if(!nearParapetBandsByRow.has(row))nearParapetBandsByRow.set(row,new Set());
     nearParapetBandsByRow.get(row).add(parapetBand);
     addPart(home,'cornice',x,y0+h+.12+parapetHeight*.5,z+d/2+.02,w+.23,parapetHeight,.3);
    }else addPart(home,'cornice',x,y0+h+.36,z+d/2+.02,w+.23,.20,.3);
   }
   else addPart(home,'cornice',x,y0+h*.47,z+d/2+.03,w*.98,.12,.25);
   for(let floor=0;floor<stories;floor++){
    for(const bay of [-1,1]){
     const yy=(floor+.55)*h/stories;const wx=x+bay*w*.24;
     addPart(home,'window',wx,y0+yy,z+d/2+.085,w*.24,Math.min(1.43,h/stories*.57),.07);
    }
   }
   // Door and occasional stoop, no separate draw call per home.
   if((ix+row)%3===0)addPart(home,'cornice',x-w*.24,y0+.18,z+d/2+.62,w*.35,.24,1.12);
   if(commercial)addPart(home,'window',x,y0+1.4,z+d/2+.10,w*.78,2.15,.07);
  }
 }
 // East/West pan limit wings aligned to middleground rows (z = -50.5, -85.0, -120.0)
 // strictly clearing N Watts St (-34.0), N Park Ave (-66.0), N 13th St (-104.0), and N Camac St (-136.0)
 if(!context)for(const side of [-1,1]){
  for(const z of [-50.5,-85.0,-120.0]){
   const tier=Math.max(0,slot(z));
   for(let i=0;i<22;i++){
     const x=side*(85+i*9.4);
     if(!clearsCrossStreet(x,8.2))continue;
     if((x>-175&&x<-159) || (x>-106&&x<-90) || (x>62&&x<78) || (x>237&&x<253))continue;
    const h=7.6+(i*13+Math.abs(Math.round(z)))%7;
    const color=facades[(i+Math.abs(Math.round(z)))%facades.length];
    const home=registerBuilding(tier,x,z,8.2,h,12.0);
    addPart(home,'main',x,h/2,z,8.2,h,12.0,color);
    const sideRoofColor=((i+Math.abs(Math.round(z)))%6===0)?0x524e4b:[0xcfd5d9,0xc5cbd0,0xd7dde0,0xb8bec3][(i+Math.abs(Math.round(z)))%4];
    addPart(home,'roof',x,h+.14,z,8.5,.28,12.2,sideRoofColor);
    addPart(home,'cornice',x,h+.28,z+6.1,8.6,.36,.42);
    for(const floor of [1,2,3]){
     for(const dx of [-1.75,1.75]){
      addPart(home,'window',x+dx,h*floor/4,z+6.05,1.32,1.62,.12);
      addPart(home,'cornice',x+dx,h*floor/4-.92,z+6.12,1.5,.12,.24);
     }
    }
   }
  }
 }
 // Illustrative blocks beyond Cumberland. Leave the surveyed plots alone
 // and keep openings for two north-side crossings and the rear streets.
 if(context){
  const start=context.northEdge;
  street(start-90,14,180,19,0);
  for(const z of [-38,-66])street(start-90,z,180,7,slot(z));
  for(const offset of [59,119])street(start-offset,-36,8,101,0);
  for(const [row,z] of [-14,-51,-81].entries()){
   const tier=slot(z);
   for(let lot=0;lot<19;lot++){
    const offset=8+lot*9;
    if([59,119].some(crossing=>Math.abs(offset-crossing)<9))continue;
    const x=start-offset,h=7.5+((lot+row*3)%5)*1.05;
    const home=registerBuilding(tier,x,z,7.1,h,12);
    addPart(home,'main',x,h/2,z,7.1,h,12,facades[(lot+row*4)%facades.length]);
    addPart(home,'roof',x,h+.12,z,7.3,.24,12.2,0xb8bec3);
    addPart(home,'cornice',x,h+.10,z+5.9,7.32,.30,.36);
    for(const fraction of [.31,.65])for(const dx of [-1.65,1.65]){
     addPart(home,'window',x+dx,h*fraction,z+6.05,1.18,1.42,.09);
    }
   }
  }
 }
 // Low green buffer near Susquehanna
 add(0,'green',68,-.40,-.8,13,.08,4.6);
  // Real-world surrounding neighborhood landmarks from aerial Google Earth references:
  // 1. Edberg-Olson Football Complex (Temple University Football facility, East at Susquehanna/10th)
  add(2,'green',138,-.42,-158,52,.08,88); // Regulation green turf field
  add(2,'roof',138,-.40,-118,50,.10,10);  // Cherry red north endzone
  add(2,'roof',138,-.40,-198,50,.10,10);  // Cherry red south endzone
  for(let q=0;q<9;q++)add(2,'walk',138,-.38,-158+(q-4)*8.2,46,.04,.7); // White yard markings
  const edberg=registerBuilding(2,106,-158,16,8.2,36);
  addPart(edberg,'main',106,4.1,-158,16,8.2,36,0x8a9192);
  addPart(edberg,'roof',106,8.3,-158,16.4,.28,36.4);
  // 2. Penrose Recreation Center (North of Dauphin behind 2300 block)
  add(1,'green',-125,-.42,-116,54,.08,40); // Rec center park & play fields
  const recHall=registerBuilding(1,-125,-101,24,6.4,16);
  addPart(recHall,'main',-125,3.2,-101,24,6.4,16,0xb7afa1);
  addPart(recHall,'roof',-125,6.5,-101,24.4,.26,16.4);
  for(let t=0;t<5;t++){add(1,'trunk',-145+t*10,2.1,-132,.5,4.2,.5);add(1,'canopy',-145+t*10,5.1,-132,5.2,4.4,5.2,0x687d5b);}
  // 3. Fotterall Square & diagonal rail corridor (Northwest toward York)
  add(0,'green',-178,-.42,-88,48,.08,44);
  for(let r=0;r<6;r++){add(0,'road',-155-r*12,-.28,-68-r*11,8,.22,14);add(0,'walk',-155-r*12,-.25,-68-r*11,1.2,.26,14);}
  // 4. Fotterall / Northgate High-Rise Residential Slabs (11th & Cumberland at Fotterall Square)
  // Prominent 14-story residential towers standing tall over the rowhouse canopy in Google Earth
  const towerDefs=[
   {x:-174,z:-152,w:19,h:42,d:15,color:0x8a5c48,tier:2},
   {x:-198,z:-168,w:19,h:42,d:15,color:0x7d5350,tier:2}
  ];
  for(const td of towerDefs){
   const tower=registerBuilding(td.tier,td.x,td.z,td.w,td.h,td.d);
   addPart(tower,'main',td.x,td.h/2,td.z,td.w,td.h,td.d,td.color);
   addPart(tower,'roof',td.x,td.h+.14,td.z,td.w+.2,.28,td.d+.2,0xcad0d4);
   addPart(tower,'rooftop',td.x,td.h+1.6,td.z,td.w*.42,3.0,td.d*.42,0x777d7c);
   for(let fl=1;fl<=13;fl++){
    const wy=fl*(td.h/14);
    for(let bx=-td.w*.36;bx<=td.w*.36;bx+=td.w*.24){
     addPart(tower,'window',td.x+bx,wy,td.z+td.d/2+.08,1.4,1.8,.08);
    }
   }
  }
  // 5. Philadelphia Military Academy / Makkah Mosque (13th & Dauphin, east behind Tech Freire)
  // Monumental gothic dark stone/brick masonry with arched window bays and central entrance portal
  const pma=registerBuilding(1,14,-108,28,18,24);
  addPart(pma,'main',14,9,-108,28,18,24,0x685e58);
  addPart(pma,'roof',14,18.15,-108,28.4,.3,24.4,0x524c48);
  addPart(pma,'cornice',14,18.6,-95.9,28.6,.9,.4,0x7e7670);
  addPart(pma,'rooftop',14,21.5,-98,9,6.0,7,0x5a524c);
  for(let fl=1;fl<=3;fl++){
   for(let bx=-10;bx<=10;bx+=5){
    addPart(pma,'window',14+bx,fl*4.8,-95.88,2.2,3.2,.12);
   }
  }
  add(1,'walk',14,-.25,-95,32,.15,3.5);
  // 6. William McKinley School / The U School Complex (12th & Diamond / Susquehanna corridor)
  // Sprawling multi-story public school complex with horizontal ribbon window bands and limestone trim
  const mckinley=registerBuilding(4,-18,-295,48,14,22);
  addPart(mckinley,'main',-18,7,-295,48,14,22,0x8a786a);
  addPart(mckinley,'roof',-18,14.15,-295,48.4,.3,22.4,0xc8ced2);
  addPart(mckinley,'rooftop',-26,15.6,-295,9,2.8,12,0x656c70);
  addPart(mckinley,'rooftop',-6,15.2,-297,12,2.0,8,0x656c70);
  for(let fl=1;fl<=3;fl++){
   for(let bx=-20;bx<=20;bx+=8){
    addPart(mckinley,'window',-18+bx,fl*3.8,-283.88,5.8,2.1,.1);
   }
  }
  add(4,'road',-18,-.42,-280,52,.12,14);
  // 7. Tyler School of Art & Architecture (Temple University Campus at 12th & Norris)
  // Contemporary folded-plate angular glass and slate institutional building
  const tyler=registerBuilding(3,175,-210,54,20,32);
  addPart(tyler,'main',175,10,-210,54,20,32,0x465a6c);
  addPart(tyler,'roof',175,20.15,-210,54.4,.3,32.4,0xaeb7be);
  addPart(tyler,'rooftop',165,22.4,-210,24,4.5,18,0x5a768a);
  for(let fl=1;fl<=4;fl++){
   for(let bx=-22;bx<=22;bx+=9){
    addPart(tyler,'window',175+bx,fl*4.4,-193.88,7.2,3.2,.12);
   }
  }
  add(3,'green',175,-.42,-190,58,.08,18);
  add(3,'walk',175,-.35,-190,4,.12,22);
  // 8. West Side Broad Street commercial apron & parking stalls (facing Tech Freire)
  add(0,'road',0,-.44,22,120,.12,18);
  for(let s=-45;s<=45;s+=3.6){
   add(0,'walk',s,-.37,22,.12,.04,6.2);
  }
  add(0,'walk',0,-.31,12.5,1600,.15,1.5);
 const legacyRoadPriority={affected:0,removedArea:0};
 if(context?.expansionSurfaceZones?.length){
  const roads=instances.flatMap(t=>t.road);
  for(const tier of instances){const clipped=clipProceduralSidewalks(tier.walk,roads);tier.walk=clipped.pieces;legacyRoadPriority.affected+=clipped.affected;legacyRoadPriority.removedArea+=clipped.removedArea;}
 }
 let drawCalls=0;
 const batches=tiers.map(()=>({}));
 for(let ti=0;ti<tiers.length;ti++){
  const g=groups[ti],entries=instances[ti];
  for(const key of Object.keys(entries)){
   const arr=entries[key];if(!arr.length)continue;
   const mesh=new THREE.InstancedMesh(key==='canopy'?canopyGeo:cube,materials[key],arr.length);
   batches[ti][key]=mesh;
   mesh.name='distance-'+tiers[ti].name+'-'+key;
   for(let i=0;i<arr.length;i++){
    const a=arr[i];dummy.position.set(a.x,a.y,a.z);dummy.scale.set(a.w,a.h,a.d);dummy.rotation.set(0,0,0);dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);if(a.color!==null)mesh.setColorAt(i,new THREE.Color(a.color));
   }
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   g.add(mesh);drawCalls++;
  }
 }
 // Reuse one instanced facade-debris batch per distance tier. The zero-scale
 // instances cost no per-building draw calls and remain hidden until a collapse.
 // A stable slot per home makes restart deterministic and avoids allocating
 // meshes or geometry when meteors land.
 // Visual LOD: more fragments close to the camera, fewer near the horizon.
 // All slots are preallocated and updated only for actively damaged homes.
 // More chunks near the player; a handful of highly visible silhouettes at the horizon.
 const rubblePerTier=[10,9,8,7,6,5];
 // A single chipped-masonry shape replaces perfectly rectangular debris.
 // Shared across ALL tier batches: no additional draw calls or impact allocations.
 const fracturedGeometry=new THREE.BoxGeometry(1,1,1);
 const coords=fracturedGeometry.attributes.position;
 const cornerVariation=(x,y,z,axis)=>{
  const n=Math.sin(x*17.13+y*31.07+z*53.39+axis*71.61)*43758.5453;
  return n-Math.floor(n);
 };
 for(let j=0;j<coords.count;j++){
  const x=coords.getX(j),y=coords.getY(j),z=coords.getZ(j);
  // Pull each vertex inward by a different amount. The same corner is
  // identical on all six box faces, so fractured surfaces remain watertight.
  coords.setXYZ(j,Math.sign(x)*(.35+.15*cornerVariation(x,y,z,0)),
   Math.sign(y)*(.35+.15*cornerVariation(x,y,z,1)),
   Math.sign(z)*(.35+.15*cornerVariation(x,y,z,2)));
 }
 fracturedGeometry.computeVertexNormals();

 // A single shared, mipmapped, procedural masonry finish breaks up uniform
 // brown surfaces on the exposed floors and flying rubble, without extra
 // per-building materials, textures, meshes or runtime allocations.
 const masonryCanvas=document.createElement('canvas');
 masonryCanvas.width=128;masonryCanvas.height=128;
 const masonryCtx=masonryCanvas.getContext('2d');
 const surface=masonryCtx.createImageData(128,128);
 for(let py=0;py<128;py++)for(let px=0;px<128;px++){
  const index=(py*128+px)*4;
  const offset=(Math.floor(py/16)%2)*16;
  const mortar=(py%16===0)||((px+offset)%32===0);
  const grain=((px*31+py*67+((px*py)%41)*9)%31)-15;
  const shade=Math.max(110,Math.min(242,mortar?147+grain*.32:218+grain));
  surface.data[index]=shade;
  surface.data[index+1]=shade*.973;
  surface.data[index+2]=shade*.945;
  surface.data[index+3]=255;
 }
 masonryCtx.putImageData(surface,0,0);
 const masonryTexture=new THREE.CanvasTexture(masonryCanvas);
 masonryTexture.colorSpace=THREE.SRGBColorSpace;
 masonryTexture.wrapS=masonryTexture.wrapT=THREE.RepeatWrapping;
 masonryTexture.minFilter=THREE.LinearMipmapLinearFilter;
 masonryTexture.magFilter=THREE.LinearFilter;
 // Reuse the existing 128px masonry atlas only on the nearest street-wall
 // facades. Far tiers retain smooth haze-weighted materials; no new draw
 // batches, per-building textures, meshes or impact-time allocations.
 const nearFacadeMasonryMaterial=materials.main.clone();
 nearFacadeMasonryMaterial.map=masonryTexture;
 if(nearFacadeMasonryMaterial.isMeshStandardMaterial)nearFacadeMasonryMaterial.roughness=.94;
 nearFacadeMasonryMaterial.onBeforeCompile=shader=>{
  const anchor='#include <uv_vertex>';
  if(!shader.vertexShader.includes(anchor))throw Error('Masonry UV shader changed');
  shader.vertexShader=shader.vertexShader.replace(anchor,
   anchor+'\n#ifdef USE_MAP\nvMapUv *= vec2(2.0,3.0);\n#endif');
 };
 if(batches[0].main)batches[0].main.material=nearFacadeMasonryMaterial;
 const debrisSurface=new THREE.MeshStandardMaterial({
  map:masonryTexture,color:0xffffff,roughness:.97,metalness:0
 });

 // A SECOND instanced structural batch per tier reveals simplified interior floors,
 // dark rear cavity and torn front masonry. All pieces are allocated once.
 // The horizon has only one representative floor/panel, while the closer
 // homes expose up to three slabs plus two broken facade sections.
 const floorsPerTier=[4,4,3,3,2,1],panelsPerTier=[4,4,3,3,2,2];
 const interiorMaterial=new THREE.MeshStandardMaterial({color:0xffffff,map:masonryTexture,roughness:.96,metalness:0});
 const interiorBatches=tiers.map((tier,ti)=>{
  const homes=buildingDefs.filter(home=>home.tier===ti);
  const perHome=1+floorsPerTier[ti]+panelsPerTier[ti];
  const mesh=new THREE.InstancedMesh(cube,interiorMaterial,homes.length*perHome);
  mesh.name='distance-'+tier.name+'-exposed-floor-and-fracture';
  mesh.visible=false;mesh.frustumCulled=false;
  for(let j=0;j<homes.length;j++){
   const home=homes[j],offset=j*perHome;
   home.interiorStart=offset;home.interiorCount=perHome;
   home.interiorFloors=floorsPerTier[ti];home.fracturePanels=panelsPerTier[ti];
   const facadePart=home.parts.find(p=>p.type==='main');
   const facade=instances[ti].main[facadePart.index].color;
   for(let k=0;k<perHome;k++){
    dummy.position.set(home.x,0,home.z);dummy.rotation.set(0,0,0);
    dummy.scale.set(0,0,0);dummy.updateMatrix();
    mesh.setMatrixAt(offset+k,dummy.matrix);
    mesh.setColorAt(offset+k,k===0?new THREE.Color(0x252730):
     k<=home.interiorFloors?new THREE.Color(0xc3b7a2):
     new THREE.Color(facade??0x9b7868).multiplyScalar(.72+(k%3)*.07));
   }
  }
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  groups[ti].add(mesh);drawCalls++;
  return mesh;
 });
 // Immutable shard-profile arrays: no garbage allocations during active collapse.
 const shardWidths=[.20,.12,.18,.10,.15,.09,.22,.11,.14,.08,.17,.07];
 const shardHeights=[.18,.10,.14,.08,.13,.07,.19,.09,.12,.06,.16,.07];
 const shardDepths=[.14,.09,.13,.08,.12,.07,.16,.08,.10,.06,.14,.06];
 const shardZ=[.21,-.19,-.28,.13,-.23];
 const rubbleBatches=tiers.map((tier,ti)=>{
  const homes=buildingDefs.filter(home=>home.tier===ti);
  const capacity=homes.length*rubblePerTier[ti];
  const mesh=new THREE.InstancedMesh(fracturedGeometry,debrisSurface,capacity);
  mesh.name='distance-'+tier.name+'-facade-debris';
  mesh.frustumCulled=false;
  mesh.visible=false;
  let offset=0;
  for(const home of homes){
   home.rubbleStart=offset;
   home.rubbleCount=rubblePerTier[ti];
   offset+=home.rubbleCount;
   const facade=home.parts.find(part=>part.type==='main');
   const facadeColor=instances[ti].main[facade.index].color;
   for(let k=0;k<home.rubbleCount;k++){
    const slot=home.rubbleStart+k;
    dummy.position.set(home.x,-.6,home.z);
    dummy.rotation.set(0,0,0);dummy.scale.set(0,0,0);dummy.updateMatrix();
    mesh.setMatrixAt(slot,dummy.matrix);
    const masonry=new THREE.Color(facadeColor??0x8b8c86);
    // Every fourth piece is a dark roofing or cornice fragment.
    mesh.setColorAt(slot,k%4===0?new THREE.Color(0x524e4d):masonry.multiplyScalar(.66+(k%5)*.085));
   }
  }
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  groups[ti].add(mesh);drawCalls++;
  return mesh;
 });
 // Two shared GPU point clouds replace dozens of individual airborne meshes.
 // Structural rubble still persists; particle debris vanishes on settlement.
 // Capped to eight simultaneous building collapses, no per-hit GPU allocation.
 const PARTICLE_SLOTS=8;
 const largePerTier=[16,14,12,10,8,6],smallPerTier=[66,56,48,38,30,22];
 const particleCanvas=document.createElement('canvas');
 particleCanvas.width=64;particleCanvas.height=64;
 const particleCtx=particleCanvas.getContext('2d');
 particleCtx.fillStyle='white';particleCtx.beginPath();
 for(let j=0;j<8;j++){
  const a=j*Math.PI/4,r=j%3===0?26:j%2===0?22:29;
  const px=32+r*Math.cos(a),py=32+r*Math.sin(a);
  if(j===0)particleCtx.moveTo(px,py);else particleCtx.lineTo(px,py);
 }
 particleCtx.closePath();particleCtx.fill();
 const particleTexture=new THREE.CanvasTexture(particleCanvas);
 const particlePools=[
  {name:'large',perTier:largePerTier,max:16,size:.80,opacity:.92},
  {name:'small',perTier:smallPerTier,max:66,size:.28,opacity:.80}
 ].map(config=>{
  const capacity=PARTICLE_SLOTS*config.max;
  const positions=new Float32Array(capacity*3),colors=new Float32Array(capacity*3);
  const seeds=new Float32Array(capacity*5);
  for(let k=0;k<capacity;k++){positions[k*3+1]=-10000;colors[k*3]=colors[k*3+1]=colors[k*3+2]=1;}
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3).setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.PointsMaterial({size:config.size,map:particleTexture,transparent:true,
   opacity:config.opacity,vertexColors:true,depthWrite:false,sizeAttenuation:true,alphaTest:.10});
  const mesh=new THREE.Points(geometry,material);
  mesh.name='pooled-distant-'+config.name+'-debris';
  mesh.frustumCulled=false;mesh.visible=false;
  root.add(mesh);drawCalls++;
  return {...config,positions,colors,seeds,geometry,mesh,capacity};
 });
 const particleSlots=Array.from({length:PARTICLE_SLOTS},()=>({home:null}));
 let activeParticleSlots=0,backgroundVisible=true;
 const particleHash=x=>{const v=Math.sin(x*12.9898+78.233)*43758.5453;return v-Math.floor(v);};
 function assignParticles(home){
  const slotIndex=particleSlots.findIndex(s=>!s.home);
  if(slotIndex<0)return;
  particleSlots[slotIndex].home=home;home.particleSlot=slotIndex;activeParticleSlots++;
  const facade=home.parts.find(p=>p.type==='main');
  const brickColor=new THREE.Color(instances[home.tier].main[facade.index].color??0x9a7769);
  for(let ci=0;ci<particlePools.length;ci++){
   const pool=particlePools[ci];
   for(let k=0;k<pool.perTier[home.tier];k++){
    const idx=slotIndex*pool.max+k,seedIndex=idx*5,c=idx*3;
    const seed=home.id*731+k*43+ci*997;
    for(let j=0;j<5;j++)pool.seeds[seedIndex+j]=particleHash(seed+j+1);
    const base=k%7===0?new THREE.Color(0x504742):brickColor;
    const shade=.70+pool.seeds[seedIndex+4]*.38;
    pool.colors[c]=base.r*shade;pool.colors[c+1]=base.g*shade;pool.colors[c+2]=base.b*shade;
   }
   pool.geometry.attributes.color.needsUpdate=true;
   pool.mesh.visible=backgroundVisible;
  }
 }
 function releaseParticles(index){
  const slot=particleSlots[index];
  if(!slot.home)return;
  slot.home.particleSlot=undefined;slot.home=null;activeParticleSlots--;
  for(const pool of particlePools){
   for(let k=0;k<pool.max;k++){
    const j=(index*pool.max+k)*3;
    pool.positions[j]=0;pool.positions[j+1]=-10000;pool.positions[j+2]=0;
   }
   pool.geometry.attributes.position.needsUpdate=true;
   pool.mesh.visible=backgroundVisible&&activeParticleSlots>0;
  }
 }
 function updateParticles(){
  if(!activeParticleSlots)return;
  for(let i=0;i<PARTICLE_SLOTS;i++){
   const home=particleSlots[i].home;
   if(!home)continue;
   if(home.fall>=1){releaseParticles(i);continue;}
   const t=home.fall,arc=Math.sin(Math.PI*t);
   for(const pool of particlePools){
    for(let k=0;k<pool.perTier[home.tier];k++){
     const idx=i*pool.max+k,base=idx*3,seed=idx*5;
     const a=pool.seeds[seed]*Math.PI*2;
     const spread=(.10+pool.seeds[seed+3]*.78)*t;
     pool.positions[base]=home.x+Math.cos(a)*home.w*spread;
     pool.positions[base+1]=.17+home.h*(.13+pool.seeds[seed+1]*.64)*(1-t)
       +home.h*(.27+pool.seeds[seed+2]*.69)*arc;
     pool.positions[base+2]=home.z+home.d*(.35+pool.seeds[seed+4]*.16)
       +Math.sin(a)*home.d*(.12+pool.seeds[seed+3]*.34)*t;
    }
    pool.geometry.attributes.position.needsUpdate=true;
   }
  }
 }
 // Shared translucent smoke atlas replaces obvious rigid black cones. A single
 // billboard per damaged building retains the original 28-marker visual budget.
 // The texture is constructed once; no per-frame canvas or material allocations.
 const smokeCanvas=document.createElement('canvas');
 smokeCanvas.width=64;smokeCanvas.height=128;
 const smokeCtx=smokeCanvas.getContext('2d');
 for(let i=0;i<4;i++){
  const x=32+Math.sin(i*2.1)*7,y=104-i*23,r=19+i*3;
  const gradient=smokeCtx.createRadialGradient(x,y,1,x,y,r);
  gradient.addColorStop(0,'rgba(67,71,76,.60)');
  gradient.addColorStop(.55,'rgba(93,100,106,.35)');
  gradient.addColorStop(1,'rgba(117,127,135,0)');
  smokeCtx.fillStyle=gradient;
  smokeCtx.beginPath();smokeCtx.ellipse(x,y,r*.83,r,0,0,Math.PI*2);smokeCtx.fill();
 }
 const smokeTexture=new THREE.CanvasTexture(smokeCanvas);
 smokeTexture.colorSpace=THREE.SRGBColorSpace;
 // A single soft point cloud adds a low, irregular rolling dust layer around
 // all active collapses. It supplements (rather than duplicates) the existing
 // one-per-house fading smoke sprites. One draw call, at most 96 points.
 const dustPerTier=[12,11,10,9,7,5],DUST_PER_SLOT=12,DUST_SLOTS=8;
 const dustCloudCapacity=DUST_PER_SLOT*DUST_SLOTS;
 const dustCanvas=document.createElement('canvas');
 dustCanvas.width=64;dustCanvas.height=64;
 const dustCtx=dustCanvas.getContext('2d');
 const dustGrad=dustCtx.createRadialGradient(32,32,2,32,32,32);
 dustGrad.addColorStop(0,'rgba(255,255,255,.79)');
 dustGrad.addColorStop(.43,'rgba(255,255,255,.30)');
 dustGrad.addColorStop(1,'rgba(255,255,255,0)');
 dustCtx.fillStyle=dustGrad;dustCtx.fillRect(0,0,64,64);
 const dustTexture=new THREE.CanvasTexture(dustCanvas);
 dustTexture.colorSpace=THREE.SRGBColorSpace;
 const dustPositions=new Float32Array(dustCloudCapacity*3);
 const dustColors=new Float32Array(dustCloudCapacity*3);
 for(let i=0;i<dustCloudCapacity;i++){
  dustPositions[i*3+1]=-10000;
  const n=(i*37%19)/19;
  dustColors[i*3]=.81+n*.13;
  dustColors[i*3+1]=.76+n*.13;
  dustColors[i*3+2]=.68+n*.13;
 }
 const dustGeometry=new THREE.BufferGeometry();
 dustGeometry.setAttribute('position',new THREE.BufferAttribute(dustPositions,3).setUsage(THREE.DynamicDrawUsage));
 dustGeometry.setAttribute('color',new THREE.BufferAttribute(dustColors,3));
 const dustMaterial=new THREE.PointsMaterial({size:4.8,map:dustTexture,
  color:0xffffff,vertexColors:true,transparent:true,opacity:.42,
  alphaTest:.025,depthWrite:false,depthTest:true,sizeAttenuation:true});
 const dustPoints=new THREE.Points(dustGeometry,dustMaterial);
 dustPoints.name='distant-demolition-pooled-dust';
 dustPoints.visible=false;dustPoints.frustumCulled=false;
 root.add(dustPoints);drawCalls++;
 function concealDust(slotIndex){
  for(let k=0;k<DUST_PER_SLOT;k++){
   const j=(slotIndex*DUST_PER_SLOT+k)*3;
   dustPositions[j]=0;dustPositions[j+1]=-10000;dustPositions[j+2]=0;
  }
  dustGeometry.attributes.position.needsUpdate=true;
 }
 function advanceDust(slot){
  const home=slot.home;
  if(!home||home.fall>=1){concealDust(slot.index);return;}
  const tierCount=dustPerTier[home.tier],t=home.fall;
  for(let k=0;k<DUST_PER_SLOT;k++){
   const j=(slot.index*DUST_PER_SLOT+k)*3;
   if(k>=tierCount){dustPositions[j+1]=-10000;continue;}
   const angle=(k*2.399963+home.id*.47);
   const scatter=.24+((k*17+home.id*7)%13)/13;
   dustPositions[j]=home.x+Math.cos(angle)*home.w*(.16+scatter*.67*t);
   dustPositions[j+1]=.65+home.h*(.035+scatter*.13)
     +Math.sin(Math.PI*t)*home.h*.08;
   dustPositions[j+2]=home.z+home.d*(.62+.08*scatter)
     +Math.sin(angle)*home.d*(.10+scatter*.20*t);
  }
  dustGeometry.attributes.position.needsUpdate=true;
 }
 const FIRE_CAP=28,SITES_PER_FIRE=3;
 const combustion=createBuildingCombustion(root,(FIRE_CAP+28)*SITES_PER_FIRE,'neighborhood-combustion');
 drawCalls+=4;
 const fireSlots=Array(FIRE_CAP).fill(null);
 // Resolve real window geometry once. Distant LOD buildings use a roof breach.
 for(const home of buildingDefs){
  const windows=home.parts.filter(p=>p.type==='window').map(p=>instances[home.tier].window[p.index])
   .sort((a,b)=>b.y-a.y);
  const primary=windows[home.id%2]||windows[0];
  // Propagation must travel DOWN a floor and across a bay, never create two
  // identical top-window torches on the first meteor impact.
  const secondary=primary&&(windows.find(p=>p.y<primary.y-p.h*.8&&
   Math.sign(p.x-home.x)!==Math.sign(primary.x-home.x))||
   windows.find(p=>p.y<primary.y-p.h*.8)||windows.find(p=>p!==primary));
  home.fireOpenings=[primary,secondary].map(p=>p?
   {x:p.x,y:p.y-p.h*.46,z:p.z-p.d*.15,w:p.w,h:p.h}:null);
  home.fireOpenings[2]={x:home.x,y:(home.y||0)+home.h+.10,z:home.z+home.d*.12,w:home.w*.14,h:.52};
 }
 function positionImpactEffects(home){
  const entry=impactSmoke.get(home);if(!entry)return;
  positionFire(home,entry.slot);
 }
 function positionFire(home,slot){
  const fall=home.fall||0,shrink=1-fall*fall*.84;
  // Near-background buildings belong to StructuralCity and expose live parts.
  if(!home.fireOpenings){
   const windows=(home.windows||[]).slice().sort((a,b)=>b.original.position.y-a.original.position.y);
   const primary=windows[(home.id??Math.floor(Math.abs(home.x*3+home.z)))%2]||windows[0];
   const secondary=primary&&(windows.find(part=>part.original.position.y<primary.original.position.y-part.size.y*.8&&
    Math.sign(part.position.x-home.x)!==Math.sign(primary.position.x-home.x))||
    windows.find(part=>part.original.position.y<primary.original.position.y-part.size.y*.8)||
    windows.find(part=>part!==primary));
   home.fireOpenings=[primary,secondary].filter(Boolean)
    .map(part=>({part,x:part.position.x,y:part.position.y-part.size.y*.46,z:part.position.z-part.size.z*.15,w:part.size.x,h:part.size.y}));
   const roof=home.parts?.find(p=>p.type==='roof');
   if(roof)home.fireOpenings.push({part:roof,x:roof.position.x,y:roof.position.y+.10,z:roof.position.z+roof.size.z*.12,w:Math.min(1.4,roof.size.x*.14),h:.52});
  }
  for(let k=0;k<SITES_PER_FIRE;k++){
   const opening=home.fireOpenings[k];const index=slot*SITES_PER_FIRE+k;
   if(!opening){combustion.clear(index);continue;}
   const rubble=THREE.MathUtils.smoothstep(fall,.25,.95);
   let x=opening.x*(1-rubble)+(home.x+(k-1)*home.w*.24)*rubble;
   let y=opening.y*shrink*(1-rubble)+(.30+.12*k)*rubble;
   let z=opening.z*(1-rubble)+(home.z+home.d*.43)*rubble;
   if(opening.part&&opening.part.state!=='attached'){
    x=opening.part.position.x;y=Math.max(.15,opening.part.position.y);z=opening.part.position.z+.12;
   }
   const age=impactSmoke.get(home)?.age??0;
   const fireSeed=home.id??Math.floor(Math.abs(home.x*3+home.z));
   const secondaryDelay=1.45+(fireSeed%5)*.20;
   const secondaryGrowth=THREE.MathUtils.smoothstep(age,secondaryDelay,secondaryDelay+1.05);
   const roofDelay=2.5+(fireSeed%6)*.38;
   const roofGrowth=THREE.MathUtils.smoothstep(age,roofDelay,roofDelay+1.2);
   // The first contact burns immediately. Other windows only catch after
   // visible propagation; a windowless horizon roof still ignites on impact.
   const power=k===0?.85:k===1?.85*(.035+.965*secondaryGrowth):
    home.fireOpenings[0]?Math.max(0,(home.damage||.25)-.3)*1.2*roofGrowth:.85;
   const isRoof=k===2;
   const heat=Math.min(.30,(home.damage||.25)*.35);
   const baseW=isRoof?opening.w:opening.w*.68;
   const baseH=isRoof?opening.h:opening.h*(.75+heat);
   const renderW=baseW*(1+(isRoof?.2:.25)*rubble);
   const renderH=baseH*(1-(isRoof?.1:.18)*rubble);
   combustion.set(index,x,y,z,renderW,renderH,(home.id??Math.abs(home.x*3+home.z))*.731+k*2.43,power,home.tier??0,isRoof||rubble>.8?1:0);
  }
 }
 function releaseFire(home){
  const entry=impactSmoke.get(home);if(!entry)return;
  for(let k=0;k<SITES_PER_FIRE;k++)combustion.clear(entry.slot*SITES_PER_FIRE+k);
  fireSlots[entry.slot]=null;impactSmoke.delete(home);
 }

 // Eight translucent dust sheets, pooled and allocated at scene creation.
 // They expand low along the rooftops during collapse, then dissipate; never
 // create particles or new materials inside the active destruction loop.
 const collapseDust=Array.from({length:8},(_,i)=>{
  const material=new THREE.SpriteMaterial({map:smokeTexture,color:0xc9b6a0,
   transparent:true,opacity:0,depthWrite:false,depthTest:true});
  const sprite=new THREE.Sprite(material);
  sprite.name='distant-collapse-dust-'+i;
  sprite.visible=false;root.add(sprite);
  return {sprite,home:null,age:0,index:i};
 });
 function releaseDust(slot){
  concealDust(slot.index);
  if(slot.home)slot.home.dust=null;
  slot.home=null;slot.age=0;
  slot.sprite.visible=false;slot.sprite.material.opacity=0;
  dustPoints.visible=backgroundVisible&&collapseDust.some(item=>item.home&&item.home.fall<1);
 }
 function beginDust(home){
  const slot=collapseDust.find(item=>!item.home);
  if(!slot)return;
  home.dust=slot;slot.home=home;slot.age=0;
  slot.sprite.visible=true;dustPoints.visible=backgroundVisible;
  advanceDust(slot);
 }

 const damageMarkers=[],impactSmoke=new Map();
 function clearDamageMarker(marker){
  for(let k=0;k<SITES_PER_FIRE;k++)combustion.clear(marker.slot*SITES_PER_FIRE+k);
 }
 const damaged=new Set(),falling=new Set();
 let fireTime=0;
 function addImpactSmoke(home){
  if(impactSmoke.has(home)){positionImpactEffects(home);return;}
  if(impactSmoke.size===FIRE_CAP)releaseFire(impactSmoke.keys().next().value);
  const slot=fireSlots.indexOf(null);fireSlots[slot]=home;
  impactSmoke.set(home,{slot,age:0});positionImpactEffects(home);
 }
 function applyFall(home){
  const progress=home.fall*home.fall;
  const heightScale=1-progress*.84;
  for(const {type,index} of home.parts){
   const part=instances[home.tier][type][index];
   const mesh=batches[home.tier][type];
   const roof=type==='roof',trim=type!=='main'&&!roof;
   const crack=home.damage*(1-home.fall);
   const trimScale=trim?Math.max(.001,1-progress)*(1-crack*.13):1;
   // A full-size flat black roof hid the new wall fragments in the settled
   // screenshot. Fold the roof inward and cant it over the debris instead.
   // These are existing instance transforms: no new mesh or draw call.
   const roofFootprint=roof?1-progress*.58:1;
   const rupture=Math.min(1,Math.max(0,(home.fall-.07)/.28));
   // A damaged building opens toward the street. The remaining solid core
   // retreats behind the floor slabs instead of shrinking as one opaque cube.
   const main=type==='main';
   dummy.position.set(part.x+(roof?progress*home.w*.24:main?(home.id%2?-.25:.25)*home.w*rupture:0),
    part.y*heightScale,
    part.z+(roof?progress*home.d*.09:main?-home.d*.24*rupture:0));
   dummy.scale.set(part.w*trimScale*roofFootprint*(main?1-rupture*.48:1),
    part.h*heightScale*trimScale,
    part.d*trimScale*(roof?1-progress*.46:main?1-rupture*.30:1));
   dummy.rotation.set(roof?progress*.10:0,0,roof?progress*.39+crack*.075:0);
   dummy.updateMatrix();
   mesh.setMatrixAt(index,dummy.matrix);
   mesh.instanceMatrix.needsUpdate=true;
  }
  // The dark cavity and fractured facade reveal real horizontal floor layers.
  // Each damaged home updates only its reserved slots in ONE instanced
  // batch for the tier. No runtime mesh creation or interior physics.
  const breach=Math.min(1,Math.max(0,(home.fall-.07)/.28));
  const interior=interiorBatches[home.tier];
  for(let k=0;k<home.interiorCount;k++){
   if(breach<=0){
    dummy.position.set(home.x,0,home.z);
    dummy.rotation.set(0,0,0);dummy.scale.set(0,0,0);
   }else if(k===0){
    const wallHeight=home.h*heightScale*.93;
    dummy.position.set(home.x,wallHeight*.5,home.z+home.d*.105);
    dummy.rotation.set(0,0,0);
    dummy.scale.set(home.w*.79*breach,wallHeight*breach,.13);
   }else if(k<=home.interiorFloors){
    const fraction=k/(home.interiorFloors+1);
    const floorY=.13+home.h*heightScale*fraction;
    dummy.position.set(home.x+home.w*.05*Math.sin(home.id+k),floorY,
     home.z+home.d*.17);
    dummy.rotation.set(.025*home.fall,0,(k%2?-.085:.11)*home.fall);
    dummy.scale.set(home.w*(.72-.05*(k%2))*(1-home.fall*.15)*breach,
     .11*breach,home.d*(.60-.06*(k%3))*(1-home.fall*.20)*breach);
   }else{
    const index=k-1-home.interiorFloors;
    const direction=index%2===0?-1:1;
    const panelOffset=index/Math.max(1,home.fracturePanels-1);
    const panelWidth=home.w*(home.fracturePanels>2?.16+.03*(index%2):.22);
    const panelHeight=home.h*(.20+.08*(index%3))*(1-home.fall*.16);
    dummy.position.set(home.x+direction*home.w*(.10+panelOffset*.26+home.fall*.10),
     panelHeight*.5+home.h*(.12+.12*(index%3))*(1-home.fall*.32),
     home.z+home.d*(.40+.10*panelOffset+home.fall*.08));
    dummy.rotation.set(.08*home.fall+.04*panelOffset,0,direction*(.18+.34*home.fall+.09*panelOffset));
    dummy.scale.set(panelWidth*breach,panelHeight*breach,.14*breach);
   }
   dummy.updateMatrix();interior.setMatrixAt(home.interiorStart+k,dummy.matrix);
  }
  interior.instanceMatrix.needsUpdate=true;
  if(breach>0)interior.visible=true;
  // Shared instanced chunks rise ABOVE the roofline on a stylized ballistic arc.
  // They drift and rotate toward the street, leaving settled masonry and roof
  // fragments. Distant LOD deliberately uses a slower visual clock than
  // foreground structural destruction; physics and gameplay are unaffected.
  const debris=rubbleBatches[home.tier];
  const visibility=Math.min(1,home.fall*6);
  const airborne=Math.sin(Math.PI*home.fall);
  const horizontalSpread=home.w*(.12+.44*airborne);
  for(let k=0;k<home.rubbleCount;k++){
   const roofFragment=k%4===0;
   const w=home.w*shardWidths[k]*visibility;
   const h=home.h*shardHeights[k]*(roofFragment?.45:1)*visibility;
   const d=home.d*shardDepths[k]*visibility;
   const direction=k%2===0?-1:1;
   const side=(.13+(k%5)*.12)*direction;
   const landingHeight=h*.5+.035;
   const loft=airborne*home.h*(.72+(k%4)*.13);
   const y=landingHeight+(1-home.fall)*home.h*(.34+(k%3)*.11)+loft;
   const settleX=home.w*(side*.80);
   const settleZ=home.d*shardZ[k%5];
   dummy.position.set(home.x+settleX+direction*horizontalSpread*airborne,y,
    home.z+settleZ+airborne*home.d*.10);
   dummy.rotation.set(airborne*(k%2?-.68:.54)+home.fall*.22,
    home.fall*(k%2?-.70:.58),home.fall*(k%2?-.48:.41)+airborne*.49*direction);
   dummy.scale.set(w,h,d);dummy.updateMatrix();
   debris.setMatrixAt(home.rubbleStart+k,dummy.matrix);
  }
  debris.instanceMatrix.needsUpdate=true;
  if(home.fall>0)debris.visible=true;
  const dust=home.dust;
  if(dust?.home===home){
   const sweep=Math.sin(Math.PI*home.fall);
   const width=home.w*(1.05+home.fall*2.45);
   dust.sprite.position.set(home.x+Math.sin(home.id*1.9)*home.w*.08,
    1.15+home.h*.15*sweep,home.z+home.d*.68);
   dust.sprite.scale.set(width,width*.74,1);
   dust.sprite.material.opacity=.52*(1-home.fall*.56);
  }
  positionImpactEffects(home,heightScale);
 }
 function targetAt(x,z,excluded=null){
  let nearest=null,nearestSq=Infinity;
  for(const home of buildingDefs){
   if(home.damage>=1||excluded?.has(home.id))continue;
   const distance=(home.x-x)**2+(home.z-z)**2;
   if(distance<nearestSq){nearest=home;nearestSq=distance;}
  }
  return nearest?{id:nearest.id,x:nearest.x,y:nearest.h,z:nearest.z}:null;
 }
 function strikeTarget(id,strength){
  const home=buildingDefs[id];
  if(!home||home.damage>=1||falling.size>=8)return false;
  home.damage=Math.min(1,home.damage+strength);
  damaged.add(home);
  addImpactSmoke(home);
  if(home.damage===1){falling.add(home);beginDust(home);assignParticles(home);}
  else applyFall(home); // visible progressive roof/cornice cracks before collapse
  return true;
 }
 function strike(x,z,strength){
  const target=targetAt(x,z);
  return target&&strikeTarget(target.id,strength)?target:null;
 }
 function update(dt){
  if(impactSmoke.size||damageMarkers.length){
   for(const entry of impactSmoke.values())entry.age+=dt;
   fireTime+=dt;
   combustion.update(fireTime);
  }
  for(const home of falling){
   home.fall=Math.min(1,home.fall+dt/(1.35+home.tier*.27));
   applyFall(home);
   if(home.fall===1)falling.delete(home);
  }
  updateParticles();
  for(const slot of collapseDust){
   if(!slot.home)continue;
   slot.age+=dt;
   advanceDust(slot);
   const flightDuration=1.35+slot.home.tier*.27;
   if(slot.age>flightDuration){
    const tail=Math.max(0,1-(slot.age-flightDuration)/.9);
    slot.sprite.material.opacity=.22*tail;
    if(tail===0)releaseDust(slot);
   }
  }
  for(const home of impactSmoke.keys())positionImpactEffects(home);
 }

 function restore(){
  for(let i=0;i<PARTICLE_SLOTS;i++)releaseParticles(i);
  combustion.reset();fireSlots.fill(null);
  for(const slot of collapseDust)releaseDust(slot);

  for(const puff of damageMarkers)clearDamageMarker(puff);
  impactSmoke.clear();damageMarkers.length=0;
  for(const home of damaged){home.damage=home.fall=0;applyFall(home);}
  for(const debris of rubbleBatches)debris.visible=false;
  for(const interior of interiorBatches)interior.visible=false;
  damaged.clear();falling.clear();fireTime=0;
 }
 function setHealth(_health){
  // Neighborhood health controls meteor cadence and impact strength in game.js,
  // not combustion. Only a visible landing may allocate a distant fire source.
  // Clear any legacy ambient slots defensively without touching impact fires.
  while(damageMarkers.length)clearDamageMarker(damageMarkers.pop());
 }
 return {
  root,tiers,buildingCount:buildingDefs.length,drawCalls,streetNames:streetAxis.map(s=>s.name),
  architectureTerrain:()=>base,
  // Reserve original ownership extents even while an owner is damaged or
  // hidden. Existing roads use the clipped, rendered instance extents.
  architectureReservations(){
   const owners=buildingDefs.map(b=>({id:'legacy:'+b.id,kind:'legacy-owner',
    minX:b.x-b.w/2,maxX:b.x+b.w/2,minZ:b.z-b.d/2,maxZ:b.z+b.d/2}));
   const routes=this.surfaceOccupancy({minX:-1550,maxX:1550,minZ:-1175,maxZ:150})
    .filter(r=>r.kind==='road');
   return [...owners,...routes];
  },
  // On-demand QA only: read actual rendered instance transforms, not
  // unclipped procedural plans. No per-frame scanning or GPU work.
  surfaceOccupancy(bounds){
   const {minX,maxX,minZ,maxZ}=bounds;
   if(![minX,maxX,minZ,maxZ].every(Number.isFinite)||minX>=maxX||minZ>=maxZ)throw Error('Invalid occupancy bounds');
   const rows=[],matrix=new THREE.Matrix4(),world=new THREE.Matrix4(),box=new THREE.Box3(),local=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
   root.updateWorldMatrix(true,true);
   for(const [tier,batch] of batches.entries())for(const kind of ['road','trunk','canopy','main']){
    const mesh=batch[kind];if(!mesh)continue;
    // Use actual geometry bounding box for non-cube foliage.
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    const geometryBounds=mesh.geometry.boundingBox??local;
    for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,matrix);world.multiplyMatrices(mesh.matrixWorld,matrix);
     box.copy(geometryBounds).applyMatrix4(world);
     if(box.isEmpty()||box.max.x-box.min.x<1e-5||box.max.z-box.min.z<1e-5)continue;
     if(box.max.x<minX||box.min.x>maxX||box.max.z<minZ||box.min.z>maxZ)continue;
     rows.push({id:kind+'-'+tier+'-'+i,kind,minX:box.min.x,maxX:box.max.x,minY:box.min.y,maxY:box.max.y,minZ:box.min.z,maxZ:box.max.z});
    }
   }
   return rows;
  },
  setHealth,targetAt,strikeTarget,strike,update,restore,
  burnBackgroundBuilding(home){
   addImpactSmoke(home);
   positionImpactEffects(home,1-home.damage**2*.84);
  },
  setVisible(on){backgroundVisible=on;base.visible=on;for(const t of tiers)t.group.visible=on;
   for(const pool of particlePools)pool.mesh.visible=on&&activeParticleSlots>0;
   dustPoints.visible=on&&collapseDust.some(s=>s.home&&s.home.fall<1);
   combustion.group.visible=on},
  buildingState(id){
   const home=buildingDefs[id];
   const {index}=home.parts[0];
   batches[home.tier].main.getMatrixAt(index,dummy.matrix);
   const mainHeight=dummy.matrix.elements[5];
   const debris=rubbleBatches[home.tier],rubblePieces=[];
   for(let k=0;k<home.rubbleCount;k++){
    debris.getMatrixAt(home.rubbleStart+k,dummy.matrix);
    const e=dummy.matrix.elements;
    rubblePieces.push({height:Math.hypot(e[4],e[5],e[6]),x:e[12],y:e[13],z:e[14]});
   }
   const interiors=interiorBatches[home.tier];
   const floorHeights=[],facadePanelHeights=[];
   for(let k=1;k<home.interiorCount;k++){
    interiors.getMatrixAt(home.interiorStart+k,dummy.matrix);
    const m=dummy.matrix.elements,meshHeight=Math.hypot(m[4],m[5],m[6]);
    if(k<=home.interiorFloors){
     if(meshHeight>.001)floorHeights.push(m[13]);
    }else if(meshHeight>.001)facadePanelHeights.push(meshHeight);
   }
   const roofPart=home.parts.find(part=>part.type==='roof');
   batches[home.tier].roof.getMatrixAt(roofPart.index,dummy.matrix);
   const re=dummy.matrix.elements;
   const roof={width:Math.hypot(re[0],re[1],re[2]),depth:Math.hypot(re[8],re[9],re[10]),
    tilt:Math.atan2(re[1],re[0]),x:re[12],z:re[14]};
   const smoke=impactSmoke.get(home);
   // Copy pooled GPU-source diagnostics: snapshots must not mutate retroactively.
   const sites=smoke?combustion.sources.slice(smoke.slot*SITES_PER_FIRE,(smoke.slot+1)*SITES_PER_FIRE)
    .filter(s=>s.active).map(s=>({...s})):[];
   const tonguePositions=sites.map(s=>[s.x,s.y,s.z]),ventSmokePositions=tonguePositions;
   return {damage:home.damage,fall:home.fall,height:mainHeight,originalHeight:home.h,roof,
    rubbleCount:rubblePieces.filter(piece=>piece.height>.01).length,rubblePieces,
    airborneCount:home.fall>0&&home.fall<1?rubblePieces.filter(piece=>piece.y>home.h*.85).length:0,
    debrisMotionSeconds:1.35+home.tier*.27,
    largeParticleCount:home.particleSlot===undefined?0:largePerTier[home.tier],
    smallParticleCount:home.particleSlot===undefined?0:smallPerTier[home.tier],
    visibleFloors:floorHeights.length,floorElevations:floorHeights,
    visibleFracturePanels:facadePanelHeights.length,fracturePanelHeights:facadePanelHeights,
    dustVisible:!!home.dust?.sprite.visible,
    dustOpacity:home.dust?.sprite.material.opacity??0,
    layeredDustPoints:home.dust&&home.fall<1?dustPerTier[home.tier]:0,
    smokePosition:sites.length?[sites[0].x,sites[0].y]:null,
    flamePosition:sites.length?[sites[0].x,sites[0].y]:null,
    flameHeight:sites[0]?.h??null,flameWidth:sites[0]?.w??null,
    primaryFlameVisible:false,tonguePositions,ventSmokePositions,
    smokeHeight:sites[0]?.h*3.8,fireAge:smoke?.age??null,combustionSites:sites,
    activeEmbers:sites.length*5,
    smoking:!!smoke,burning:!!smoke};
  },
  stats(){return {legacyAxisCleanup,legacyRoadPriority,excludedByExpansion,rearEdge:context?.rearEdge??null,northHomes:buildingDefs.filter(b=>isNorthContext(b.x,b.w)&&b.z>rearEdge).length,byTier:tiers.map((_,i)=>buildingDefs.filter(b=>b.tier===i).length),rows:rowCenters.length,buildings:buildingDefs.length,drawCalls,tiers:tiers.map(t=>t.name),
   smoke:damageMarkers.length+impactSmoke.size,fires:impactSmoke.size,damaged:damaged.size,
   combustion:combustion.stats(),
   ambientRooftopFires:damageMarkers.length,
   rubbleBatches:rubbleBatches.length,rubbleCapacity:buildingDefs.reduce((sum,b)=>sum+b.rubbleCount,0),
   debrisLodByTier:rubblePerTier,
   exposedFloorLodByTier:floorsPerTier,facadeFractureLodByTier:panelsPerTier,
   airborneParticleDrawCalls:particlePools.length,activeParticleSlots,
   particleSlotCapacity:PARTICLE_SLOTS,
   largeParticleLodByTier:largePerTier,smallParticleLodByTier:smallPerTier,
   particleCapacity:particlePools.reduce((sum,pool)=>sum+pool.capacity,0),
   interiorBatches:interiorBatches.length,
   interiorCapacity:buildingDefs.reduce((sum,b)=>sum+b.interiorCount,0),
   dustPoolCapacity:collapseDust.length,dustCloudCapacity,
   dustPointDrawCalls:1,proceduralMasonryTextureSize:128,
   nearFacadeMasonry:{tier:0,textureShared:nearFacadeMasonryMaterial.map===masonryTexture,
    repeat:[2,3],drawCallsAdded:0},
   nearRoofParapets:{count:nearParapetHeights.length,
    minHeight:Math.min(...nearParapetHeights),maxHeight:Math.max(...nearParapetHeights),
    rows:nearParapetBandsByRow.size,
    minDistinctHeightsPerRow:Math.min(...[...nearParapetBandsByRow.values()].map(bands=>bands.size)),
    drawCallsAdded:0},
   layeredDustActive:collapseDust.reduce((sum,s)=>sum+(s.home&&s.home.fall<1?dustPerTier[s.home.tier]:0),0),
   activeDust:collapseDust.filter(slot=>!!slot.home).length,
   treeInstances:instances.reduce((sum,t)=>sum+t.canopy.length,0),
   falling:falling.size,crossStreetNames:CROSS_STREETS.map(s=>s.name),
   // Historical diagnostic uses Broad frontage centerlines; rear roads
   // actually follow the mapped rear endpoint axis. Keep both visible.
   crossStreetOverlaps:buildingDefs.filter(b=>occupiesCrossStreet(b.x,b.w)).length,
   proceduralCrossStreetCenters:[...cross],
   proceduralCrossStreetOverlaps:buildingDefs.filter(b=>cross.some(x=>Math.abs(b.x-x)<b.w/2+7-1e-6)).length}}
 };
}
