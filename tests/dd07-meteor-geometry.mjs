import {upperLaunch,fragmentTransforms,forecastImpact,travelLead} from '../src/simulation/meteor-geometry-helpers.js';
const checks=[];
function check(name,fn){if(!fn())throw Error(name);checks.push(name);}
function rejects(fn){try{fn();return false;}catch(e){return e instanceof RangeError;}}
const launch=upperLaunch({worldTop:400,target:{x:20,y:0,z:2},speed:10,offsetX:8});
const parent={id:'p',runId:'r',stage:'parent',position:launch.position,velocity:launch.velocity,size:10};
const event={id:'e',runId:'r',parentId:'p',kind:'laser',position:{x:20,y:300,z:2}};
const shards=fragmentTransforms(parent,event);
check('world top',()=>launch.position.y===400);
check('invalid top',()=>rejects(()=>upperLaunch({worldTop:0,target:{x:0,y:0,z:0},speed:10})));
check('two distinct shards',()=>shards.length===2&&shards[0].id!==shards[1].id);
check('contact altitude',()=>shards.every(s=>s.position.y===300&&s.parentId==='p'));
check('stable replay IDs',()=>JSON.stringify(shards)===JSON.stringify(fragmentTransforms(parent,event)));
check('stale run rejected',()=>rejects(()=>fragmentTransforms(parent,{...event,runId:'old'})));
check('wrong parent rejected',()=>rejects(()=>fragmentTransforms(parent,{...event,parentId:'other'})));
const child=fragmentTransforms(shards[0],{...event,id:'e2',parentId:shards[0].id,kind:'roof',position:{x:10,y:20,z:2}});
check('root ancestry',()=>child.length===1&&child[0].rootId==='p'&&child[0].parentId===shards[0].id);
check('terminal fireball',()=>fragmentTransforms(child[0],{...event,parentId:child[0].id}).length===0);
const trace=(a,b)=>b.y<=0?{fraction:a.y/(a.y-b.y),regionId:b.x>0?'north':'south',ownerId:'ground'}:null;
const hit=forecastImpact({...launch,stage:'parent',trace});
check('actual region and contact',()=>hit.regionId==='north'&&Math.abs(hit.position.y)<1e-9&&hit.seconds<40);
check('wind changes region',()=>forecastImpact({...launch,velocity:{...launch.velocity,x:-5},stage:'parent',trace}).regionId==='south');
check('bounded no contact',()=>forecastImpact({...launch,stage:'parent',trace:()=>null,maxSeconds:1})===null);
check('invalid trace rejected',()=>rejects(()=>forecastImpact({...launch,stage:'parent',trace:()=>({fraction:2,regionId:'north'})})));
check('travel lead',()=>travelLead({from:{x:0,y:0,z:0},to:{x:100,y:20,z:0},horizontalSpeed:20,verticalSpeed:10,reactionSeconds:2})===9);
console.log(JSON.stringify({passed:checks.length,checks}));
