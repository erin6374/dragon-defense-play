import * as T from 'three';
import {EXPANDED_SOURCE,EXPANDED_OFFSET,EXPANDED_GRADE,closedRing,rectangle,
  createFootprintIndex} from '../simulation/expanded-architecture-intake.js';
import {buildColoredExtrusion,mergeColoredGeometries} from './expanded-architecture-shell.js';

const PACK=new URL('../../assets/models/expanded-architecture/buildings.json',import.meta.url);
const SECTOR_SIZE=128, FOUNDATION=-.26, MAX_METRES=900, DETAIL_METRES=230;
const yieldToFrame=()=>new Promise(resolve=>setTimeout(resolve,0));

function classify(buildings,legacy){
  const reserve=createFootprintIndex(),cells=new Map(),excluded=[],ids=new Set();
  const [ox,,oz]=EXPANDED_OFFSET;
  for(const r of legacy) reserve.add({id:r.id,kind:r.kind,
    polys:rectangle(r.minX-ox,r.minZ-oz,r.maxX-ox,r.maxZ-oz)});
  for(const building of buildings){
    const {id,cx,cz,h,p}=building;
    if(!id||ids.has(id)||![cx,cz,h].every(Number.isFinite)||h<=0)throw Error('Invalid expanded building '+id);
    ids.add(id);
    const conflicts=reserve.conflicts([[closedRing(p)]]);
    if(conflicts.length){excluded.push({id,conflicts});continue;}
    // Retain the existing low camera's Broad Street sightline. The
    // withholding applies to these new render groups only.
    const nearWest=p.some(([,z])=>z+oz>34&&z+oz<115);
    const key=[Math.floor(cx/SECTOR_SIZE),Math.floor(cz/SECTOR_SIZE),Number(nearWest)].join(':');
    if(!cells.has(key))cells.set(key,{nearWest,buildings:[]});
    cells.get(key).buildings.push(building);
  }
  return {cells,excluded};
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

export function createExpandedArchitecture(parent,{enabled,legacyReservations,awaitPrewarm=false}){
  const root=new T.Group();
  root.name='DD-10 expanded architecture';
  root.position.fromArray(EXPANDED_OFFSET);
  root.updateMatrix();
  root.matrixAutoUpdate=false;
  const frustum=new T.Frustum(),projection=new T.Matrix4(),eye=new T.Vector3();
  const sectors=[],objects=[],ids=[],materials=[];
  let state=enabled?'loading':'disabled',error=null,excluded=[],counts=null,triangles=0,loadMs=0;

  function release(){
    root.removeFromParent();
    for(const mesh of objects)mesh.geometry.dispose();
    for(const mat of materials)mat.dispose();
    objects.length=materials.length=sectors.length=ids.length=0;
    root.clear();
  }

  async function load(){
    const start=performance.now();
    const response=await fetch(PACK);
    if(!response.ok)throw Error('Expanded architecture HTTP '+response.status);
    const manifest=await response.json();
    if(state==='disposed')return;
    if(manifest.schema!==1||manifest.source!==EXPANDED_SOURCE||manifest.coordinateSpace!=='viewer'||
       !EXPANDED_OFFSET.every((v,i)=>manifest.offset?.[i]===v)||manifest.grade!==EXPANDED_GRADE||
       !Array.isArray(manifest.buildings)||manifest.buildings.length!==manifest.counts?.eligible){
      throw Error('Expanded architecture manifest contract mismatch');
    }
    counts=manifest.counts;
    const selected=classify(manifest.buildings,legacyReservations());
    excluded=selected.excluded;
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
    const detailMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.65,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
    materials.push(material,detailMaterial);
    for(const [key,sector] of selected.cells){
      await yieldToFrame();
      if(state==='disposed')return;
      const shapes=sector.buildings.map(b=>buildColoredExtrusion(T,b.p,b.h-FOUNDATION,b.c,b.roofColor??0x454849,
        FOUNDATION,b.tc??null,b.seed??0));
      if(shapes.some(s=>!s?.attributes.position.count))throw Error('Empty expanded shell in sector '+key);
      const geometry=mergeColoredGeometries(T,shapes);
      const shell=new T.Mesh(geometry,material);
      const group=new T.Group();
      group.name='expanded-sector:'+key;
      group.add(shell);
      objects.push(shell);
      triangles+=geometry.attributes.position.count/3;
      const bounds=new T.Box3().setFromObject(shell).translate(root.position).expandByScalar(.05);
      const cards=makeFacadeCards(sector.buildings);
      const details=cards?new T.Mesh(cards,detailMaterial):null;
      if(details){group.add(details);objects.push(details);triangles+=cards.attributes.position.count/3;}
      for(const b of sector.buildings)ids.push(b.id);
      group.visible=false;
      root.add(group);
      sectors.push({group,details,bounds,nearWest:sector.nearWest});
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

  function update(camera,visible){
    if(state!=='ready')return;
    root.visible=visible;
    if(!visible)return;
    camera.updateWorldMatrix(true,false);
    eye.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const protectSideView=eye.y<58&&eye.z>=75;
    for(const {group,details,bounds,nearWest} of sectors){
      const distance=bounds.distanceToPoint(eye);
      group.visible=!(protectSideView&&nearWest)&&distance<MAX_METRES&&frustum.intersectsBox(bounds);
      if(details)details.visible=group.visible&&distance<DETAIL_METRES;
    }
  }
  return {
    ready,activate,update,warmupObjects:()=>objects.slice(),
    dispose(){state='disposed';release();},
    snapshot:()=>({state,error,loadMs,counts,offset:EXPANDED_OFFSET,terrain:EXPANDED_GRADE,renderedIds:ids.slice(),
      runtimeExclusions:excluded,triangles,sectors:sectors.length,visibleSectors:sectors.filter(s=>s.group.visible).length,
      detailedSectors:sectors.filter(s=>s.group.visible&&s.details?.visible).length,autoAssignDamageOwner:false}),
  };
}
