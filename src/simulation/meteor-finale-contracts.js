// Pure proposal contracts. The host admits contacts, owns dedup and victory.
import {aimedLaunch,predictTrajectory,earliestIntercept} from './meteor-trajectory-v2.js';
const valid=(v,m)=>{if(!v)throw new RangeError(m);};
const vector=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
const id=x=>typeof x==='string'&&x.length>0;
const key=(...x)=>JSON.stringify(x);
// Existing colossus crust/core thresholds and offsets, plus provisional terminal split.
const phases=[
 {phase:1,threshold:.65,parts:[[-3.2,-1,0,2.4,-3.2,-3.5,0],[3.2,-1,0,2.4,3.2,-3.5,0]]},
 {phase:2,threshold:.32,parts:[[-2.8,-1,0,2.2,-2.6,-4.2,-1.2],[2.8,-1,0,2.2,2.6,-4.2,1.2],[0,-1,2.8,2.2,0,-4.5,-2]]},
 {phase:3,threshold:0,parts:[[-2,-1,0,2,-3,-5,0],[2,-1,0,2,3,-5,0],[0,-1,2,1.8,0,-6,2]]}
];
export function proposeColossusBreakup({parent,contact,admittedKeys=[],availableSlots,finaleWave=15}){
 valid(Number.isInteger(finaleWave)&&finaleWave>0&&parent&&parent.wave===finaleWave&&parent.boss===true&&parent.layer==='foreground'&&id(parent.id)&&id(parent.runId)&&vector(parent.position)&&vector(parent.velocity)&&Number.isFinite(parent.maxHp)&&parent.maxHp>0&&Number.isFinite(parent.hp)&&parent.hp>=0&&parent.hp<=parent.maxHp&&Number.isInteger(parent.fracturePhase)&&parent.fracturePhase>=0&&parent.fracturePhase<=3,'invalid boss');
 valid(contact&&contact.authoritative===true&&contact.runId===parent.runId&&contact.parentId===parent.id&&id(contact.id)&&vector(contact.position)&&['laser','intercept','roof','facade'].includes(contact.kind)&&Number.isFinite(contact.hpAfter)&&contact.hpAfter>=0&&contact.hpAfter<=parent.hp,'invalid contact');
 valid(contact.kind!=='laser'||id(contact.satelliteId),'missing satellite');
 valid(Array.isArray(admittedKeys)&&admittedKeys.every(id)&&Number.isInteger(availableSlots)&&availableSlots>=0,'invalid admission');
 const eventKey=key(parent.runId,parent.id,contact.id);
 if(admittedKeys.includes(eventKey))return {status:'duplicate',eventKey,children:[],nextPhase:parent.fracturePhase};
 const crossed=phases.filter(p=>p.phase>parent.fracturePhase&&contact.hpAfter/parent.maxHp<=p.threshold);
 const children=crossed.flatMap(p=>p.parts.map(([x,y,z,size,vx,vy,vz],i)=>({id:key(parent.runId,parent.id,p.phase,i),runId:parent.runId,parentId:parent.id,rootId:parent.rootId??parent.id,eventId:contact.id,phase:p.phase,stage:'shard',layer:'foreground',size,hp:2,position:{x:contact.position.x+x,y:contact.position.y+y,z:contact.position.z+z},velocity:{x:parent.velocity.x*.45+vx,y:Math.min(vy,parent.velocity.y*.45+vy),z:parent.velocity.z*.45+vz},satelliteId:contact.satelliteId??null})));
 // All-or-nothing proposal: caller may retry after freeing capacity; never silently lose children.
 if(children.length>availableSlots)return {status:'capacity',eventKey,children:[],requiredSlots:children.length,nextPhase:parent.fracturePhase};
 return {status:'ready',eventKey,children,nextPhase:crossed.at(-1)?.phase??parent.fracturePhase,terminal:contact.hpAfter===0};
}
// No fabricated region: actual first contact must match the requested admitted region.
export function planRegionalWarning({region,launch,trace,dragon,travel,now,entryDelay=0}){
 valid(region&&id(region.id)&&vector(region.target)&&typeof trace==='function'&&vector(dragon)&&Number.isFinite(now)&&Number.isFinite(entryDelay)&&entryDelay>=0,'invalid warning');
 const shot=aimedLaunch({...launch,target:region.target});
 if(!shot)return {status:'unreachable-target'};
 const prediction=predictTrajectory({...launch,...shot,trace});
 if(!prediction.impact)return {status:'no-contact'};
 if(prediction.impact.regionId!==region.id)return {status:'region-mismatch',actualRegionId:prediction.impact.regionId};
 const intercept=earliestIntercept({prediction,dragon,...travel});
 return {status:'ready',shot,impact:prediction.impact,impactAt:now+entryDelay+prediction.impact.seconds,intercept,interceptAt:intercept?now+entryDelay+intercept.seconds:null,warningAt:now,regionId:region.id};
}
