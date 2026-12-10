import {barrageLaunchArguments,barrageChildArguments,projectHostMeteor} from '../src/simulation/meteor-dd04-adapter.js';
import {createMeteorEncounter} from '../src/simulation/meteor-encounters.js';
import {predictTrajectory} from '../src/simulation/meteor-trajectory-v2.js';
const checks=[];const check=(n,v)=>{if(!v)throw Error(n);checks.push(n);};
const target={x:38,y:14,z:8};
for(const difficulty of ['easy','normal','hard'])for(const wave of [1,8,14]){
 const entries=createMeteorEncounter(wave,difficulty).entries;
 for(const entry of entries){
  const l=barrageLaunchArguments({entry,target,worldTop:360,easy:difficulty==='easy'});
  const f=predictTrajectory({position:l.position,velocity:l.velocity,stage:entry.stage,easy:difficulty==='easy',trace:(a,b)=>b.y<=target.y?{fraction:(a.y-target.y)/(a.y-b.y),regionId:'roof'}:null});
  check('host entry '+difficulty+' '+wave+' '+entry.time,l.position.y===360&&Math.hypot(f.impact.position.x-target.x,f.impact.position.z-target.z)<1e-8&&l.entry.time===entry.time);
 }
}
const identity={id:'p',runId:'r',layer:'foreground'};
const meteor={mesh:{position:{x:0,y:300,z:0}},vel:{x:2,y:-8,z:1},encounterStage:'parent',encounterEasy:true,size:10};
const p=projectHostMeteor({meteor,identity});
const e={id:'e',runId:'r',parentId:'p',kind:'laser',position:p.position};
const children=barrageChildArguments({parent:p,event:e,barrage:2});
check('two children',children.length===2&&children.every(c=>c.identity.parentId==='p'&&c.entry.barrage===2&&c.identity.easy));
const c=children[0],shard=projectHostMeteor({meteor:{mesh:{position:c.position},vel:c.velocity,encounterStage:c.entry.stage,encounterEasy:c.identity.easy,size:c.entry.size},identity:c.identity});
const fire=barrageChildArguments({parent:shard,event:{...e,id:'e2',parentId:shard.id,position:shard.position},barrage:2});
check('root and easy',fire.length===1&&fire[0].identity.rootId==='p'&&fire[0].identity.easy&&fire[0].velocity.y===-22);
check('no mutation',meteor.mesh.position.x===0&&meteor.vel.y===-8);
console.log(JSON.stringify({passed:checks.length}));
