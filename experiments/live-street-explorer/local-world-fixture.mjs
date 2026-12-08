// LOCAL TEST ADAPTER ONLY. No endpoint, no game producer or shared protocol.
// Complete snapshots replace prior records; no remote authority is implied.
import {coordinatePoint,admitOwnerOverlay} from './environment-compatibility.mjs';
const fixtureId=v=>typeof v==='string'&&v.length>0&&v.length<=96;
const fixtureNumber=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const limits={traffic:128,meteors:96,debris:128,damage:256};
export function acceptLocalFixture(previous,snapshot,context,received){
 if(snapshot?.schema!=='lse.local-fixture/1'||snapshot.mode!=='fixture'||snapshot.map!==context.map||!fixtureId(snapshot.generation)||!Number.isSafeInteger(snapshot.sequence)||snapshot.sequence<0||!fixtureNumber(snapshot.time,0,1e9)||!Number.isFinite(received)||!['game-metres','viewer-ground-metres','expanded-local-metres'].includes(snapshot.frame))throw Error('fixture identity mismatch');
 if(previous&&received<previous.received)throw Error('older receipt');
 if(previous&&snapshot.generation===previous.generation&&(snapshot.sequence<=previous.sequence||snapshot.time<previous.time))return previous;
 const out={generation:snapshot.generation,sequence:snapshot.sequence,time:snapshot.time,received,map:snapshot.map,mode:'fixture',authoritative:false,traffic:[],meteors:[],debris:[],damage:[],held:[]};
 for(const [kind,limit] of Object.entries(limits)){
  const list=snapshot[kind];if(!Array.isArray(list)||list.length>limit)throw Error('invalid '+kind+' inventory');
  const ids=new Set();
  for(const x of list){if(!x||!fixtureId(x.id)||ids.has(x.id))throw Error('duplicate or invalid '+kind+' ID');ids.add(x.id);
   if(kind==='damage'){
    if(!fixtureId(x.buildingId)||!fixtureNumber(x.severity,0,1))throw Error('invalid damage fixture');
    const y=admitOwnerOverlay(x,context.registry,context.localOwners);
    if(y)out.damage.push({id:y.id,buildingId:y.buildingId,sourceBuildingId:y.sourceBuildingId,severity:y.severity,visualOnly:true});else out.held.push({kind,id:x.id,reason:'owner not admitted'});
    continue;
   }
   const p=coordinatePoint(x.position,snapshot.frame);
   if(!fixtureNumber(p.x,-2500,2500)||!fixtureNumber(p.z,-2500,2500)||!fixtureNumber(p.y,-20,500))throw Error('position outside fixture bounds');
   const [minX,maxX,minZ,maxZ]=context.bounds;
   if(p.x<minX||p.x>maxX||p.z<minZ||p.z>maxZ){out.held.push({kind,id:x.id,reason:'outside loaded region'});continue;}
   if(kind==='traffic'){if(!fixtureNumber(x.yaw,-Math.PI*2,Math.PI*2)||!fixtureNumber(x.speed,0,80))throw Error('invalid traffic motion');if(!context.road(p.x,p.z)||context.blocked(p.x,p.z)){out.held.push({kind,id:x.id,reason:'not on clear road'});continue;}out.traffic.push({id:x.id,...p,yaw:x.yaw,speed:x.speed});}
   if(kind==='meteors'){if(!fixtureNumber(x.radius,.1,30))throw Error('invalid meteor radius');out.meteors.push({id:x.id,...p,radius:x.radius});}
   if(kind==='debris'){if(!fixtureNumber(x.radius,.1,30))throw Error('invalid debris radius');if(!context.road(p.x,p.z)||context.blocked(p.x,p.z)){out.held.push({kind,id:x.id,reason:'not on clear road'});continue;}out.debris.push({id:x.id,...p,radius:x.radius});}
  }
 }
 return out;
}
export function fixtureFreshness(s,now){return !s?'waiting':now-s.received>2500?'stale':'fresh';}
