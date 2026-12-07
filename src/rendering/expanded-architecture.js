import * as T from 'three';
import {EXPANDED_SOURCE,EXPANDED_OFFSET,EXPANDED_GRADE,EXPANDED_FOUNDATION,closedRing,rectangle,
  footprintBox,createTerrainSupport,createFootprintIndex,protectedParcels,reconcileExpandedBuildings}
  from '../simulation/expanded-architecture-intake.js';
import {buildColoredExtrusion,mergeColoredGeometries} from './expanded-architecture-shell.js';
import {createShowcaseAtmosphere} from './showcase-atmosphere.js';
import {matchFacade,partGeometry,cutFacadeWall,partFootprint,partBox,PUBLIC_REALM,realmGeometry,canPlaceRealm,A01_SOURCE} from './c02-authored-intake.js';

import {A02_SOURCE,matchA02,matchingSign,signGeometry,a02Role,selectRealmPatches,recordRanges} from './c02-a02-intake.js';

import {A03_SOURCE,matchA03Profile,selectA03Parts,overlapsBox} from './c02-a03-intake.js';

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
function makeFacadeCards(buildings,authored=new Map()){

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
      if(authored.get(b.id)?.edgeIndex===i)continue;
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

export function createExpandedArchitecture(parent,{enabled,legacyReservations,activeParcels,groundMeshes,clearanceMeshes=()=>[],awaitPrewarm=false,showcaseAtmos=false,authoredDetails=false,authoredA02=false,adaptiveCamera=false,authoredA03=false}){
  const root=new T.Group();
  root.name='DD-10 expanded architecture';
  root.position.fromArray(EXPANDED_OFFSET);
  root.updateMatrix();
  root.matrixAutoUpdate=false;
  const frustum=new T.Frustum(),projection=new T.Matrix4(),eye=new T.Vector3();
  const shellBatches=[],detailBatches=[],outlineBatches=[],westRoofs=[],objects=[],ids=[],materials=[];
  const atmosphere=enabled&&showcaseAtmos?createShowcaseAtmosphere(T):null;
  const authored=new Map(),authoredBatches=[],nightMaterials=[],realmIds=[],held=[],partCounts={facade:0,realm:0,projectingHeld:0};
  const a02={enabled:authoredDetails&&authoredA02,source:A02_SOURCE,detailIds:[],signIds:[],realmPatches:[],held:[],parts:0,signTriangles:0,realmParts:0,area:0};
  const a03={enabled:authoredDetails&&authoredA02&&authoredA03,source:A03_SOURCE,newIds:[],enhancedIds:[],held:[],parts:0,batches:0};
  let state=enabled?'loading':'disabled',error=null,excluded=[],counts=null,triangles=0,loadMs=0;

  function release(){
    root.removeFromParent();
    atmosphere?.dispose();
    for(const mesh of objects)mesh.geometry.dispose();
    for(const mat of materials)mat.dispose();
    objects.length=materials.length=shellBatches.length=detailBatches.length=outlineBatches.length=westRoofs.length=ids.length=0;
    a02.detailIds.length=a02.signIds.length=a02.realmPatches.length=a02.held.length=0;a02.parts=a02.signTriangles=a02.realmParts=a02.area=0;
    a03.newIds.length=a03.enhancedIds.length=a03.held.length=0;a03.parts=a03.batches=0;
    root.clear();authored.clear();authoredBatches.length=nightMaterials.length=realmIds.length=held.length=0;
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
    const legacy=legacyReservations(),parcels=activeParcels();
    const selected=classify(manifest.buildings,legacy,parcels,terrain);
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
    const placement=createFootprintIndex(),support=createTerrainSupport(terrain),solidBoxes=[];
    if(authoredDetails){
      for(const r of protectedParcels(parcels.viewers,parcels.schoolRow,parcels.school,parcels.park13))placement.add(r);
      for(const r of legacy)placement.add({id:r.id,kind:r.kind,polys:rectangle(r.minX-EXPANDED_OFFSET[0],r.minZ-EXPANDED_OFFSET[2],r.maxX-EXPANDED_OFFSET[0],r.maxZ-EXPANDED_OFFSET[2])});
      for(const sector of selected.shells.values())for(const b of sector.buildings)placement.add({id:b.id,kind:'mounted-shell',polys:[[closedRing(b.p)]]});
      for(const mesh of clearanceMeshes()){
        const box=new T.Box3().setFromObject(mesh);if(box.isEmpty())continue;
        const [ox,oy,oz]=EXPANDED_OFFSET;const min=box.min,max=box.max;
        if(max.x-min.x<.001||max.z-min.z<.001)continue;
        solidBoxes.push({minX:min.x-ox,maxX:max.x-ox,minY:min.y-oy,maxY:max.y-oy,minZ:min.z-oz,maxZ:max.z-oz});
        placement.add({id:'existing-public-realm:'+solidBoxes.length,kind:'public-realm',polys:rectangle(min.x-ox,min.z-oz,max.x-ox,max.z-oz)});
      }
    }
    const roleMats=new Map();
    function roleMaterial(role,west){
      const key=role+':'+Number(west);if(roleMats.has(key))return roleMats.get(key);
      const [kind,value]=role.split(':');const glow=Number(value)||0;
      const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='glass'||kind==='opaqueGlass'?.18:kind==='metal'?.35:.76,metalness:kind==='metal'?.45:0,
        ...(kind==='glass'?{transparent:true,opacity:glow,depthWrite:false,side:T.DoubleSide}:{}),
        ...(kind==='lit'||kind==='signLettering'?{emissive:kind==='signLettering'?0xffe2b4:0xffbf78,emissiveIntensity:0}:{} )});
      if(kind==='lit'||kind==='signLettering')nightMaterials.push({mat,glow:kind==='signLettering'?.12:glow});
      atmosphere?.patch(mat,kind==='glass'||kind==='opaqueGlass'?'glass':kind==='lit'?'litGlass':kind==='masonry'?'masonry':kind==='ground'?'ground':kind==='foliage'?'foliage':kind==='asphalt'?'asphalt':'concrete',west);
      materials.push(mat);roleMats.set(key,mat);return mat;
    }
    function roleOf(part){return part.material==='glass'?'glass:'+(part.opacity??.35):part.nightEmissive>0?'lit:'+part.nightEmissive:part.role.includes('glazing')?'glass:0.9':'masonry';}
    function addRole(groups,role,geo,group=null){geo.userData.occlusionGroup=group;if(!groups.has(role))groups.set(role,[]);groups.get(role).push(geo);}
    function stageRoles(groups,key,sector){for(const [role,geos] of groups){const ranges=recordRanges(geos);const merged=mergeColoredGeometries(T,geos);merged.userData.visualGroupRanges=ranges;stageBatch(authoredBatches,key+':'+role,sector,merged,roleMaterial(role,sector.nearWest));}}
    function clearPart(part,f,b){
      const box=partBox(part,f),hits=placement.conflicts(partFootprint(part,f)).filter(x=>x.id!==b.id&&x.kind!=='public-realm');
      return !hits.length&&!solidBoxes.some(q=>q.minX<box.maxX&&q.maxX>box.minX&&q.minY<box.maxY&&q.maxY>box.minY&&q.minZ<box.maxZ&&q.maxZ>box.minZ);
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
    const outlineMaterial=adaptiveCamera&&atmosphere?atmosphere.createOutlineMaterial():null;
    if(outlineMaterial)materials.push(outlineMaterial);
    for(const [key,sector] of selected.shells){
      await yieldToFrame();
      if(state==='disposed')return;
      const groups=new Map();
      const shapes=sector.buildings.map(b=>{
        if(adaptiveCamera&&sector.nearWest){const [ox,,oz]=EXPANDED_OFFSET;const [minX,minZ,maxX,maxZ]=footprintBox([[closedRing(b.p)]]);westRoofs.push({id:b.id,minX:minX+ox,maxX:maxX+ox,minZ:minZ+oz,maxZ:maxZ+oz,topY:EXPANDED_GRADE+b.h});}
        const shell=buildColoredExtrusion(T,b.p,b.h-EXPANDED_FOUNDATION,b.c,b.roofColor??0x454849,EXPANDED_FOUNDATION,b.tc??null,b.seed??0);
        if(!authoredDetails)return shell;
        const f=matchFacade(b);
        if(!f){
          if(a02.enabled){const profile=matchA02(b);if(profile){
            const parts=profile.parts.filter(p=>!p.requiresClearance||clearPart(p,profile,b));
            // All-or-nothing relief per edge avoids removing useful original cards when glazing is blocked.
            if(parts.length!==profile.parts.length)a02.held.push({id:b.id,reason:'facade clearance',heldParts:profile.parts.length-parts.length});
            else if(parts.length){for(const part of parts)addRole(groups,a02Role(part),partGeometry(T,part,profile),b.id);a02.parts+=parts.length;a02.detailIds.push(b.id);authored.set(b.id,profile);}
          }}
          return shell;
        }
        const cut=cutFacadeWall(T,shell,f);if(!cut){held.push({id:b.id,reason:'exact wall cut failed'});return shell;}
        let fasciaMounted=false;
        for(const part of f.parts){
          if(part.requiresClearance){
            const box=partBox(part,f),hits=placement.conflicts(partFootprint(part,f)).filter(x=>x.id!==b.id&&x.kind!=='public-realm');
            const blocked=solidBoxes.some(q=>q.minX<box.maxX&&q.maxX>box.minX&&q.minY<box.maxY&&q.maxY>box.minY&&q.minZ<box.maxZ&&q.maxZ>box.minZ);
            if(hits.length||blocked){partCounts.projectingHeld++;continue;}
          }
          addRole(groups,roleOf(part),partGeometry(T,part,f),b.id);partCounts.facade++;
          if(part.role==='sign-fascia')fasciaMounted=true;
        }
        if(a02.enabled){const sign=matchingSign(f,fasciaMounted);if(sign){addRole(groups,'signLettering',signGeometry(T,sign),b.id);a02.signIds.push(sign.id);a02.signTriangles+=sign.indices.length/3;}}
        shell.dispose();authored.set(b.id,f);return cut;
      });
      if(shapes.some(s=>!s?.attributes.position.count))throw Error('Empty expanded shell in sector '+key);
      const mergedShellGeo=mergeColoredGeometries(T,shapes);
      stageBatch(shellBatches,'expanded-shell:'+key,sector,mergedShellGeo,sector.nearWest?westShell:material);
      if(outlineMaterial&&sector.nearWest){
        const edgesGeo=new T.EdgesGeometry(mergedShellGeo,26);
        const outlineMesh=new T.LineSegments(edgesGeo,outlineMaterial);
        outlineMesh.name='expanded-outline:'+key;
        outlineMesh.visible=false;
        outlineMesh.renderOrder=2;
        const bounds=shellBatches.at(-1).bounds;
        objects.push(outlineMesh);
        root.add(outlineMesh);
        outlineBatches.push({mesh:outlineMesh,bounds,nearWest:true});
      }
      for(const b of sector.buildings)ids.push(b.id);
      stageRoles(groups,'authored-frontage:'+key,sector);
    }
    westRoofs.sort((a,b)=>a.minX-b.minX);
    if(authoredDetails)for(const site of PUBLIC_REALM){
      const reason=canPlaceRealm(site,placement,support);if(reason){held.push({id:site.id,reason});continue;}
      const polys=[[closedRing(site.ground.ring)]];
      const groups=new Map(),sector={nearWest:site.ground.ring.some(([,z])=>z+EXPANDED_OFFSET[2]>34&&z+EXPANDED_OFFSET[2]<115)};
      addRole(groups,site.kind==='parking-lot'?'asphalt':'ground',realmGeometry(T,site));
      for(const part of site.parts){addRole(groups,part.role==='low-shrub'?'foliage':'concrete',partGeometry(T,part));partCounts.realm++;}
      stageRoles(groups,'authored-realm:'+site.id,sector);realmIds.push(site.id);placement.add({id:site.id,kind:'authored-realm',polys});
    }
    if(a02.enabled){
      const recovery=selectRealmPatches(placement,support),sectors=new Map();a02.held.push(...recovery.held);
      for(const site of recovery.accepted){
        const reason=Math.abs(site.ground.top+EXPANDED_OFFSET[1]-EXPANDED_GRADE-.015)>.002?'grade':null;
        if(reason){a02.held.push({id:site.id,reason});continue;}
        const ring=site.ground.ring,[minX,minZ,maxX,maxZ]=footprintBox([[closedRing(ring)]]);
        const nearWest=ring.some(([,z])=>z+EXPANDED_OFFSET[2]>34&&z+EXPANDED_OFFSET[2]<115);
        const key=[Math.floor(minX/DETAIL_SECTOR_SIZE),Math.floor(minZ/DETAIL_SECTOR_SIZE),Number(nearWest)].join(':');
        if(!sectors.has(key))sectors.set(key,{nearWest,groups:new Map()});const {groups}=sectors.get(key);
        addRole(groups,'asphalt',realmGeometry(T,site),site.id);
        for(const part of site.parts){addRole(groups,a02Role(part),partGeometry(T,part),site.id);a02.realmParts++;}
        a02.realmPatches.push({id:site.id,sourceId:site.sourceId});a02.area+=(maxX-minX)*(maxZ-minZ);
      }
      for(const [key,sector] of sectors)stageRoles(sector.groups,'authored-realm-a02:'+key,sector);
    }
    if(a03.enabled){
      // A01/A02 geometry and realm selection remain authoritative and unchanged.
      // Only then consider A03 against those reservations and existing details.
      const addedBoxes=[],roofById=new Map(westRoofs.map(r=>[r.id,r]));
      for(const [key,sector] of selected.shells){
        const groups=new Map();
        for(const b of sector.buildings){
          const prior=authored.get(b.id),match=matchA03Profile(b,prior,a02.detailIds.includes(b.id));if(!match)continue;
          const {profile:f,enhancement}=match;
          const priorBoxes=prior?prior.parts.map(p=>partBox(p,prior)):[];
          const chosen=selectA03Parts(match,{priorBoxes,support,clear:(part,frame)=>{
            if(!clearPart(part,frame,b))return false;
            const hits=placement.conflicts(partFootprint(part,frame)).filter(x=>x.id!==b.id);
            // Public realm footprint checks apply to near-ground additions; elevated
            // parts still use actual clearance mesh volumes through clearPart.
            const box=partBox(part,frame);
            if(hits.some(x=>x.kind!=='public-realm'&&(x.kind!=='authored-realm'||box.minY<.8)))return false;
            return !addedBoxes.some(q=>q.id!==b.id&&overlapsBox(box,q.box));
          }});
          a03.held.push(...chosen.held);
          if(!chosen.accepted.length)continue;
          for(const part of chosen.accepted){
            addRole(groups,a02Role(part),partGeometry(T,part,f),b.id);
            const box=partBox(part,f);addedBoxes.push({id:b.id,box});
            const roof=roofById.get(b.id);if(roof)roof.topY=Math.max(roof.topY,box.maxY+EXPANDED_OFFSET[1]);
            a03.parts++;
          }
          if(enhancement)a03.enhancedIds.push(b.id);
          else{a03.newIds.push(b.id);authored.set(b.id,f);}
        }
        const before=authoredBatches.length;
        stageRoles(groups,'authored-a03:'+key,sector);a03.batches+=authoredBatches.length-before;
        if(groups.size){await yieldToFrame();if(state==='disposed')return;}
      }
    }
    for(const [key,sector] of selected.details){
      const cards=makeFacadeCards(sector.buildings,authored);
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

  function queryWestRoofTop(minX,maxX,minZ=32,maxZ=120,eyeZ=114,clearance=4){
    let maxTopY=0,buildingId=null,count=0,maxRequiredEyeY=0;
    const zStreet=28;
    for(let i=0;i<westRoofs.length;i++){
      const r=westRoofs[i];
      if(r.minX>maxX)break;
      if(r.maxX<minX||r.maxZ<minZ||r.minZ>maxZ)continue;
      count++;
      if(r.topY>maxTopY){maxTopY=r.topY;buildingId=r.id;}
      const bz=Math.max(zStreet+6,Math.min(eyeZ-6,(r.minZ+r.maxZ)*0.5));
      const req=(r.topY+clearance)*(eyeZ-zStreet)/(bz-zStreet);
      if(req>maxRequiredEyeY)maxRequiredEyeY=req;
    }
    return {maxTopY,buildingId,count,maxRequiredEyeY};
  }

  function update(camera,visible,visualState){
    if(state!=='ready')return;
    root.visible=visible;
    if(!visible)return;
    camera.updateWorldMatrix(true,false);
    eye.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    atmosphere?.update(camera,visualState);
    for(const {mat,glow} of nightMaterials)mat.emissiveIntensity=glow*(visualState?.darkness??0);
    const allowProtectSideView=visualState?.allowProtectSideView??!atmosphere;
    const protectSideView=allowProtectSideView&&eye.y<58&&eye.z>=75;
    for(const [batches,limit] of [[shellBatches,MAX_METRES],[authoredBatches,MAX_METRES],[detailBatches,DETAIL_METRES]]){
      for(const {mesh,bounds,nearWest} of batches){
        mesh.visible=!(protectSideView&&nearWest)&&bounds.distanceToPoint(eye)<limit&&frustum.intersectsBox(bounds);
      }
    }
    const showOutlines=Boolean(atmosphere&&visualState?.apertureEnabled!==false&&visualState?.outlinesVisible!==false&&(visualState?.apertureWeight??1)>0.005&&(visualState?.minAlpha??0.15)<0.98&&!visualState?.forceWestCorridor&&eye.y<92&&eye.z>=18);
    for(const {mesh,bounds} of outlineBatches){
      mesh.visible=showOutlines&&bounds.distanceToPoint(eye)<MAX_METRES&&frustum.intersectsBox(bounds);
    }
  }
  return {
    ready,activate,update,queryWestRoofTop,warmupObjects:()=>objects.slice(),
    atmosphereStats:()=>atmosphere?{...atmosphere.snapshot(),outlineBatches:outlineBatches.length,visibleOutlines:outlineBatches.filter(o=>o.mesh.visible).length,westRoofs:westRoofs.length}:null,
    authoredStats:()=>({enabled:authoredDetails,source:A01_SOURCE,facadeIds:[...authored.keys()].filter(id=>!a02.detailIds.includes(id)&&!a03.newIds.includes(id)),a03:{...a03,newIds:a03.newIds.slice(),enhancedIds:a03.enhancedIds.slice(),held:a03.held.slice()},realmIds:realmIds.slice(),a02:{...a02,detailIds:a02.detailIds.slice(),signIds:a02.signIds.slice(),realmPatches:a02.realmPatches.slice(),held:a02.held.slice()},held:held.slice(),partCounts:{...partCounts},batches:authoredBatches.length}),
    dispose(){state='disposed';release();},
    snapshot:()=>({state,error,loadMs,counts,offset:EXPANDED_OFFSET,terrain:EXPANDED_GRADE,renderedIds:ids.slice(),
      runtimeExclusions:excluded,triangles,sectors:shellBatches.length,detailBatches:detailBatches.length,
      visibleSectors:shellBatches.filter(s=>s.mesh.visible).length,
      detailedSectors:detailBatches.filter(s=>s.mesh.visible).length,autoAssignDamageOwner:false}),
  };
}
