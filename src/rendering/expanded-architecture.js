import * as T from 'three';
import {EXPANDED_SOURCE,EXPANDED_OFFSET,EXPANDED_GRADE,EXPANDED_FOUNDATION,closedRing,rectangle,
  footprintBox,createTerrainSupport,createFootprintIndex,protectedParcels,reconcileExpandedBuildings}
  from '../simulation/expanded-architecture-intake.js';
import {buildColoredExtrusion,mergeColoredGeometries} from './expanded-architecture-shell.js';
import {createShowcaseAtmosphere} from './showcase-atmosphere.js';

const PACK=new URL('../../assets/models/expanded-architecture/buildings.json',import.meta.url);
const SHELL_SECTOR_SIZE=256, DETAIL_SECTOR_SIZE=128, MAX_METRES=900, DETAIL_METRES=230;
const yieldToFrame=()=>new Promise(resolve=>setTimeout(resolve,0));

function addToSector(cells,building,size,nearWest){
  const key=[Math.floor(building.cx/size),Math.floor(building.cz/size),Number(nearWest)].join(':');
  if(!cells.has(key))cells.set(key,{nearWest,buildings:[]});
  cells.get(key).buildings.push(building);
}

function classify(buildings,legacy,parcels,terrain){
  const {viewers,schoolRow,school,park13}=parcels;
  const {excluded:overlaps}=reconcileExpandedBuildings(buildings,
    protectedParcels(viewers,schoolRow,school,park13),new Set());
  if(overlaps.length){
    const {id,matchedOwners,overlaps:footprints}=overlaps[0];
    throw Error('Expanded parcel conflict: '+id+' / '+(matchedOwners[0]??footprints[0].id));
  }
  const reserve=createFootprintIndex(),shells=new Map(),details=new Map(),excluded=[];
  const hasSupport=createTerrainSupport(terrain);
  const [ox,,oz]=EXPANDED_OFFSET;
  for(const r of legacy) reserve.add({id:r.id,kind:r.kind,
    polys:rectangle(r.minX-ox,r.minZ-oz,r.maxX-ox,r.maxZ-oz)});
  for(const building of buildings){
    const {id,cx,cz,h,p}=building;
    const polys=[[closedRing(p)]];
    const [x,z,X,Z]=footprintBox(polys);
    if(![cx,cz,h].every(Number.isFinite)||h<=0||cx<x-.01||cx>X+.01||cz<z-.01||cz>Z+.01){
      throw Error('Invalid expanded building placement: '+id);
    }
    if(!hasSupport(polys)){
      excluded.push({id,conflicts:[{id:'baseline-terrain',kind:'terrain-support'}]});
      continue;
    }
    const conflicts=reserve.conflicts(polys);
    if(conflicts.length){excluded.push({id,conflicts});continue;}
    // Retain the existing low camera's Broad Street sightline. The
    // withholding applies to these new render groups only.
    const nearWest=p.some(([,z])=>z+oz>34&&z+oz<115);
    addToSector(shells,building,SHELL_SECTOR_SIZE,nearWest);
    addToSector(details,building,DETAIL_SECTOR_SIZE,nearWest);
  }
  return {shells,details,excluded};
}

// Coplanar façade cards add close-range depth cues without enlarging the
// reconciled footprint. Source coarse stories bound the illustrative bays.
function makeFacadeCards(buildings){
  const position=[],normal=[],colors=[];
  const glass=new T.Color(0x78838a),sash=new T.Color();
  for(const b of buildings){
    if(!['A','B'].includes(b.zone)||['accessory','utility'].includes(b.kind))continue;
    const ring=closedRing(b.p);
    let signedArea=0;
    for(let i=1;i<ring.length;i++)signedArea+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];
    const direction=Math.sign(signedArea);
    if(!direction)continue;
    const stories=Math.max(1,Math.min(6,Math.floor(b.stories||b.h/3)));
    const interval=b.h/stories;
    sash.setHex(b.sash??b.tc??0xa4927c).lerp(glass,.84);
    const breaks=Math.min(ring.length-1,14);
    for(let i=0;i<breaks;i++){
      const [ax,az]=ring[i], [BX,BZ]=ring[i+1],dx=BX-ax,dz=BZ-az,width=Math.hypot(dx,dz);
      if(width<3.2)continue;
      const bays=Math.min(6,Math.max(1,Math.floor(width/3)));
      const stride=width/bays,half=Math.min(.65,stride*.18)/width;
      const nx=direction*dz/width,nz=-direction*dx/width;
      for(let floor=0;floor<stories;floor++)for(let bay=0;bay<bays;bay++){
        const t=(bay+.5)/bays;
        const lo=interval*floor+interval*.34,hi=lo+Math.min(1.4,interval*.42);
        const a=[ax+dx*(t-half),lo,az+dz*(t-half)],c=[ax+dx*(t+half),hi,az+dz*(t+half)];
        const d=[a[0],hi,a[2]],e=[c[0],lo,c[2]];
        const corners=direction>0?[a,c,e,a,d,c]:[a,e,c,a,c,d];
        for(const point of corners){
          position.push(...point);normal.push(nx,0,nz);colors.push(sash.r,sash.g,sash.b);
        }
      }
    }
  }
  if(!position.length)return null;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeBoundingSphere();
  return geo;
}

export function createExpandedArchitecture(parent,{enabled,legacyReservations,activeParcels,groundMeshes,awaitPrewarm=false,showcaseAtmos=false}){
  const root=new T.Group();
  root.name='DD-10 expanded architecture';
  root.position.fromArray(EXPANDED_OFFSET);
  root.updateMatrix();
  root.matrixAutoUpdate=false;
  const frustum=new T.Frustum(),projection=new T.Matrix4(),eye=new T.Vector3();
  const shellBatches=[],detailBatches=[],objects=[],ids=[],materials=[];
  const atmosphere=enabled&&showcaseAtmos?createShowcaseAtmosphere(T):null;
  let state=enabled?'loading':'disabled',error=null,excluded=[],counts=null,triangles=0,loadMs=0;

  function release(){
    root.removeFromParent();
    atmosphere?.dispose();
    for(const mesh of objects)mesh.geometry.dispose();
    for(const mat of materials)mat.dispose();
    objects.length=materials.length=shellBatches.length=detailBatches.length=ids.length=0;
    root.clear();
  }

  async function load(){
    const start=performance.now();
    const response=await fetch(PACK);
    if(!response.ok)throw Error('Expanded architecture HTTP '+response.status);
    const manifest=await response.json();
    if(state==='disposed')return;
    if(manifest.schema!==2||manifest.source!==EXPANDED_SOURCE||manifest.coordinateSpace!=='viewer'||
       !EXPANDED_OFFSET.every((v,i)=>manifest.offset?.[i]===v)||manifest.grade!==EXPANDED_GRADE||
       !Array.isArray(manifest.buildings)||manifest.buildings.length!==manifest.counts?.eligible){
      throw Error('Expanded architecture manifest contract mismatch');
    }
    counts=manifest.counts;
    const terrain=groundMeshes().map(mesh=>{
      const {min,max}=new T.Box3().setFromObject(mesh);
      return {minX:min.x,maxX:max.x,minZ:min.z,maxZ:max.z,top:max.y};
    });
    const selected=classify(manifest.buildings,legacyReservations(),activeParcels(),terrain);
    excluded=selected.excluded;
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
    const detailMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.65,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
    materials.push(material,detailMaterial);
    const westShell=atmosphere?material.clone():material,westDetail=atmosphere?detailMaterial.clone():detailMaterial;
    if(atmosphere){
      materials.push(westShell,westDetail);
      atmosphere.patch(material,'masonry');atmosphere.patch(detailMaterial,'glass');
      atmosphere.patch(westShell,'masonry',true);atmosphere.patch(westDetail,'glass',true);
    }
    function stageBatch(batches,key,sector,geometry,material){
      const mesh=new T.Mesh(geometry,material);
      mesh.name=key;
      mesh.visible=false;
      const bounds=new T.Box3().setFromObject(mesh).translate(root.position).expandByScalar(.05);
      objects.push(mesh);
      triangles+=geometry.attributes.position.count/3;
      root.add(mesh);
      batches.push({mesh,bounds,nearWest:sector.nearWest});
    }
    for(const [key,sector] of selected.shells){
      await yieldToFrame();
      if(state==='disposed')return;
      const shapes=sector.buildings.map(b=>buildColoredExtrusion(T,b.p,b.h-EXPANDED_FOUNDATION,b.c,b.roofColor??0x454849,
        EXPANDED_FOUNDATION,b.tc??null,b.seed??0));
      if(shapes.some(s=>!s?.attributes.position.count))throw Error('Empty expanded shell in sector '+key);
      stageBatch(shellBatches,'expanded-shell:'+key,sector,mergeColoredGeometries(T,shapes),sector.nearWest?westShell:material);
      for(const b of sector.buildings)ids.push(b.id);
    }
    for(const [key,sector] of selected.details){
      const cards=makeFacadeCards(sector.buildings);
      if(!cards)continue;
      await yieldToFrame();
      if(state==='disposed'){cards.dispose();return;}
      stageBatch(detailBatches,'expanded-facades:'+key,sector,cards,sector.nearWest?westDetail:detailMaterial);
    }
    loadMs=performance.now()-start;
    if(!ids.length)throw Error('No admissible expanded geometry');
    state='staged';
    if(!awaitPrewarm)activate();
  }

  const ready=enabled?load().catch(reason=>{
    if(state==='disposed')return;
    error=String(reason);state='fallback';release();
  }):Promise.resolve();

  function activate(){
    if(state!=='staged')return;
    parent.add(root);
    state='ready';
  }

  function update(camera,visible,visualState){
    if(state!=='ready')return;
    root.visible=visible;
    if(!visible)return;
    camera.updateWorldMatrix(true,false);
    eye.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    atmosphere?.update(camera,visualState);
    const protectSideView=!atmosphere&&eye.y<58&&eye.z>=75;
    for(const [batches,limit] of [[shellBatches,MAX_METRES],[detailBatches,DETAIL_METRES]]){
      for(const {mesh,bounds,nearWest} of batches){
        mesh.visible=!(protectSideView&&nearWest)&&bounds.distanceToPoint(eye)<limit&&frustum.intersectsBox(bounds);
      }
    }
  }
  return {
    ready,activate,update,warmupObjects:()=>objects.slice(),
    atmosphereStats:()=>atmosphere?.snapshot()??null,
    dispose(){state='disposed';release();},
    snapshot:()=>({state,error,loadMs,counts,offset:EXPANDED_OFFSET,terrain:EXPANDED_GRADE,renderedIds:ids.slice(),
      runtimeExclusions:excluded,triangles,sectors:shellBatches.length,detailBatches:detailBatches.length,
      visibleSectors:shellBatches.filter(s=>s.mesh.visible).length,
      detailedSectors:detailBatches.filter(s=>s.mesh.visible).length,autoAssignDamageOwner:false}),
  };
}
