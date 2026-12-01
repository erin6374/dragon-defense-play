// A09 visual-only exposed interior; no damage, support or collision mutation.
import {intersectionArea} from '../../broad-street/park13-integration/park13-polygon-overlap.mjs';
import {VIEWER_TO_GAME_X,VIEWER_TO_GAME_Z} from '../simulation/viewer-parcels.js';
export const A09_REVISION='A09.1';
const PILOTS=Object.freeze({
 'park13-1012856':{kind:'residential',bay:[-627.75,-624.15,-186.30,-179],pitch:3.45,levels:2,path:'broad-street/park13-integration/park13-GIS-precise-20261127.json'},
 'park13-1003184':{kind:'campus-commercial',bay:[43,59,-176.25,-166.75],pitch:3.6,levels:3,path:'broad-street/park13-integration/park13-southern-20261127.json'}
});
export const A09_PILOT_IDS=Object.freeze(Object.keys(PILOTS));
function rectangle(x0,x1,z0,z1){return [[[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]]]];}
const palette={slab:0xa9a196,partition:0xdfd6c5};
export function buildExposedInterior(record,{lod='near'}={}){
 if(!['near','far'].includes(lod))throw Error('Unknown A09 LOD');
 const id=record?.id,spec=Object.hasOwn(PILOTS,id)?PILOTS[id]:null;
 if(!spec||record.school||record.provisionalOnly||!record.replaceable)return null;
 const [x0,x1,z0,z1]=spec.bay,w=x1-x0,d=z1-z0;
 if(!Number.isFinite(record.height)||record.height<spec.pitch*(spec.levels-1)+.2||!record.polys?.length)throw Error('Invalid pilot height/footprint');
 if(Math.abs(intersectionArea(rectangle(x0,x1,z0,z1),record.polys)-w*d)>1e-5)throw Error('A09 bay outside owner '+id);
 const components=[];
 const add=(componentId,role,x,y,z,sx,sy,sz)=>{
  if(![x,y,z,sx,sy,sz].every(Number.isFinite)||Math.min(sx,sy,sz)<=0||y-sy/2< -1e-7||y+sy/2>record.height+1e-7)throw Error('Invalid component '+componentId);
  if(Math.abs(intersectionArea(rectangle(x-sx/2,x+sx/2,z-sz/2,z+sz/2),record.polys)-sx*sz)>1e-5)throw Error('Component outside owner');
  components.push({componentId,buildingId:id,parentComponentId:null,role,supportComponentIds:[],attachmentComponentIds:[],collisionProxyId:null,materialId:role,destructionGroupId:null,geometryRevision:A09_REVISION,evidenceStatus:'schematic-visual-only',physicsMapping:null,frame:'game',centerM:[x+VIEWER_TO_GAME_X,y,z+VIEWER_TO_GAME_Z],sizeM:[sx,sy,sz],color:palette[role]});
 };
 const cx=(x0+x1)/2,cz=(z0+z1)/2;
 for(let f=0;f<spec.levels;f++){
  const base=f*spec.pitch;
  add('a09:slab:level-'+f,'slab',cx,base+.10,cz,w,.20,d);
  if(lod==='far')continue;
  const h=Math.min(spec.pitch-.28,record.height-base-.20);
  if(h<.5)continue;
  // Positive 1cm floor overlap is visual contact, not a structural support relation.
  if(spec.kind==='residential'){
   const gap=.85,side=(w-gap)/2,zz=z0+d*.58;
   for(const [label,x] of [['left',x0+side/2],['right',x1-side/2]])add('a09:partition:level-'+f+':'+label,'partition',x,base+.19+h/2,zz,side,h,.12);
  }else{
   const hh=Math.min(2.2,h),zz=z0+d*.78;
   add('a09:partition:level-'+f+':rear','partition',cx,base+.19+hh/2,zz,w*.64,hh,.14);
   add('a09:partition:level-'+f+':return','partition',x0+w*.18,base+.19+hh/2,z0+d*.86,.14,hh,d*.16);
  }
 }
 return {schemaVersion:'0.1.0',buildingId:id,sourceRef:{repository:'erin6374/dragon-defense-play',commit:'a892112322c3fb6821a1dac227114fd9bc056f69',path:spec.path,recordId:id},geometryRevision:A09_REVISION,role:spec.kind,proxyStatus:'schematic-visual-only',frame:'game',units:'m',sourceToGame:[VIEWER_TO_GAME_X,0,VIEWER_TO_GAME_Z],bayM:[x0+VIEWER_TO_GAME_X,x1+VIEWER_TO_GAME_X,z0+VIEWER_TO_GAME_Z,z1+VIEWER_TO_GAME_Z],heightM:record.height,levels:spec.levels,pitchM:spec.pitch,lod,components};
}
