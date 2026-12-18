// Pure transaction preparation. No mutable gameplay state or scheduler.
import {proposeColossusBreakup} from './meteor-finale-contracts.js';
import {createMeteorEncounter} from './meteor-encounters.js';
const ok=(v,m)=>{if(!v)throw new RangeError(m);};
export function prepareBreakupTransaction(input){
 const p=proposeColossusBreakup(input);
 if(p.status!=='ready')return {...p,commit:null};
 return {...p,commit:{expected:{runId:input.parent.runId,parentId:input.parent.id,hp:input.parent.hp,phase:input.parent.fracturePhase},next:{hp:input.contact.hpAfter,phase:p.nextPhase},eventKey:p.eventKey,children:p.children,terminal:p.terminal}};
}
export function validateBreakupCommit({transaction,current,admittedKeys,availableSlots}){
 ok(transaction&&transaction.expected&&transaction.next&&Array.isArray(transaction.children)&&Array.isArray(admittedKeys)&&Number.isInteger(availableSlots)&&availableSlots>=0,'invalid commit');
 if(admittedKeys.includes(transaction.eventKey))return 'duplicate';
 const e=transaction.expected;
 if(!current||current.runId!==e.runId||current.id!==e.parentId||current.hp!==e.hp||current.fracturePhase!==e.phase)return 'stale';
 return transaction.children.length>availableSlots?'capacity':'ready';
}
// Preserve M01 entry timing and difficulty. Only annotate existing entries with geographic choices.
export function campaignPattern({wave,difficulty,regions,schoolId}){
 ok(Number.isInteger(wave)&&wave>=1&&wave<=15&&Array.isArray(regions)&&regions.length>0&&new Set(regions.map(r=>r.id)).size===regions.length&&regions.some(r=>r.id===schoolId),'invalid campaign');
 if(wave===15)return {wave,mode:'orbital-host',entries:[]};
 const encounter=createMeteorEncounter(wave,difficulty),others=regions.filter(r=>r.id!==schoolId);
 const entries=encounter.entries.map((e,i)=>({...e,regionId:wave<=3||e.lane==='school'||!others.length?schoolId:others[(wave+e.barrage+i)%others.length].id}));
 return {wave,mode:'m01-host',entries};
}
