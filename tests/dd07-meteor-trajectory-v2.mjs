import {aimedLaunch,predictTrajectory,earliestIntercept,laserChildren,regionPattern,stepMeteor} from '../src/simulation/meteor-trajectory-v2.js';
const passed=[];function check(n,v){if(!v)throw Error(n);passed.push(n);}
const target={x:20,y:0,z:4},trace=(a,b)=>b.y<=0?{fraction:a.y/(a.y-b.y),regionId:b.x>=0?'north':'south',ownerId:'ground'}:null;
for(const easy of [false,true])for(const stage of ['parent','shard','fireball','supply']){
 const l=aimedLaunch({worldTop:400,target,speed:10,offsetX:80,offsetZ:-40,stage,easy});
 const p=predictTrajectory({...l,stage,easy,trace});
 check('aim '+stage+' '+easy,Math.hypot(p.impact.position.x-target.x,p.impact.position.z-target.z)<1e-8);
}
const l=aimedLaunch({worldTop:400,target,speed:10,offsetX:80});
const p=predictTrajectory({...l,stage:'parent',trace});
check('region',p.impact.regionId==='north'&&p.impact.ownerId==='ground');
check('wind',predictTrajectory({...l,stage:'parent',trace,velocityAtTick:(v,i)=>i===10?{...v,x:-20}:v}).impact.regionId==='south');
check('budget',predictTrajectory({...l,stage:'parent',trace,maxSeconds:1}).impact===null);
check('speed cap',aimedLaunch({worldTop:400,target,speed:10,offsetX:80,maxHorizontalSpeed:.01})===null);
check('reachable',earliestIntercept({prediction:p,dragon:{x:20,y:0,z:4},horizontalSpeed:50,verticalSpeed:50})!==null);
check('unreachable',earliestIntercept({prediction:p,dragon:{x:10000,y:0,z:4},horizontalSpeed:1,verticalSpeed:1})===null);
const parent={id:'p',runId:'r',stage:'parent',layer:'foreground',position:l.position,velocity:l.velocity,size:10};
const event={id:'e',runId:'r',parentId:'p',kind:'laser',position:{x:20,y:300,z:4},authoritative:true,satelliteId:'sat'};
const children=laserChildren(parent,event);
check('laser ancestry',children.length===2&&children.every(c=>c.parentId==='p'&&c.satelliteId==='sat'&&c.position.y===300));
for(const [name,pa,ev] of [['visual',parent,{...event,authoritative:false}],['background',{...parent,layer:'background'},event],['stale',parent,{...event,runId:'old'}]]){let rejected=false;try{laserChildren(pa,ev);}catch(e){rejected=e instanceof RangeError;}check(name,rejected);}
const regions=[{id:'school',target},{id:'north',target:{x:100,y:0,z:0}},{id:'south',target:{x:-100,y:0,z:0}}];
check('early school',regionPattern({wave:1,barrage:0,slot:2,regions,schoolId:'school'}).regionId==='school');
check('late spread',new Set([0,1,2].map(slot=>regionPattern({wave:12,barrage:0,slot,regions,schoolId:'school'}).regionId)).size===3);
check('terminal clamp',stepMeteor({x:0,y:100,z:0},{x:0,y:-15.99,z:0},{stage:'parent',dt:1}).velocity.y===-16);
console.log(JSON.stringify({passed:passed.length,checks:passed}));
