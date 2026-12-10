// Adapter for DD04 launchBarrageRock/addBarrageRock at 2a5160b5.
// Host retains target selection, world bounds, random draws, mesh creation and scheduling.
import {aimedLaunch} from './meteor-trajectory-v2.js';
import {fragmentTransforms} from './meteor-geometry-helpers.js';
const ok=(v,m)=>{if(!v)throw new RangeError(m);};
const vec=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
export function barrageLaunchArguments({entry,target,worldTop,easy=false,dt=1/60}){
 ok(entry&&['parent','supply'].includes(entry.stage)&&vec(target)&&Number.isFinite(worldTop)&&worldTop>target.y&&[1,-1].includes(entry.side),'invalid barrage');
 const launch=aimedLaunch({worldTop,target,speed:entry.speed,offsetX:entry.side*7,offsetZ:2,stage:entry.stage,easy,dt});
 if(!launch)return null;
 return {entry:{...entry},position:launch.position,velocity:launch.velocity,target:{...target},seconds:launch.seconds};
}
export function barrageChildArguments({parent,event,barrage}){
 ok(parent&&parent.layer==='foreground','foreground required');
 return fragmentTransforms(parent,event).map(c=>({entry:{stage:c.stage,size:c.size,hp:c.hp,barrage},position:c.position,velocity:c.velocity,identity:{id:c.id,runId:c.runId,parentId:c.parentId,rootId:c.rootId,eventId:c.eventId,easy:!!parent.easy,layer:'foreground'}}));
}
// Plain data projection of an admitted host meteor; mesh IDs are not persistent identity.
export function projectHostMeteor({meteor,identity}){
 ok(meteor&&vec(meteor.mesh?.position)&&vec(meteor.vel)&&identity&&typeof identity.id==='string'&&identity.id&&typeof identity.runId==='string'&&identity.runId&&identity.layer==='foreground','invalid host meteor');
 return {...identity,stage:meteor.encounterStage,easy:!!meteor.encounterEasy,size:meteor.size,position:{x:meteor.mesh.position.x,y:meteor.mesh.position.y,z:meteor.mesh.position.z},velocity:{x:meteor.vel.x,y:meteor.vel.y,z:meteor.vel.z}};
}
