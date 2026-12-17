// Host-owned immutable transaction reducer; caller replaces its own snapshot only on success.
import {prepareBreakupTransaction,validateBreakupCommit} from './meteor-admission-contracts.js';
const ok=(v,m)=>{if(!v)throw new RangeError(m);};
export function applyBossContact(snapshot,contact){
 ok(snapshot&&Array.isArray(snapshot.meteors)&&Array.isArray(snapshot.admittedKeys)&&Number.isInteger(snapshot.capacity)&&snapshot.capacity>=0,'invalid snapshot');
 const parent=snapshot.meteors.find(m=>m.id===contact.parentId);
 if(!parent||parent.runId!==contact.runId)return {status:'stale',snapshot,events:[]};
 const availableSlots=snapshot.capacity-snapshot.meteors.length+(contact.hpAfter===0?1:0);
 const p=prepareBreakupTransaction({parent,contact,admittedKeys:snapshot.admittedKeys,availableSlots:Math.max(0,availableSlots)});
 if(!p.commit)return {status:p.status,snapshot,events:[]};
 const status=validateBreakupCommit({transaction:p.commit,current:parent,admittedKeys:snapshot.admittedKeys,availableSlots:Math.max(0,availableSlots)});
 if(status!=='ready')return {status,snapshot,events:[]};
 const children=p.children;
 const ids=new Set(snapshot.meteors.map(m=>m.id));
 if(children.some(c=>ids.has(c.id)))return {status:'identity-conflict',snapshot,events:[]};
 const meteors=snapshot.meteors.flatMap(m=>m===parent?(p.terminal?[]:[{...m,hp:p.commit.next.hp,fracturePhase:p.nextPhase}]):[m]).concat(children);
 if(meteors.length>snapshot.capacity)return {status:'capacity',snapshot,events:[]};
 return {status:'committed',snapshot:{...snapshot,meteors,admittedKeys:[...snapshot.admittedKeys,p.eventKey]},events:[{type:'meteor.breakup.admitted',runId:parent.runId,parentId:parent.id,eventId:contact.id,satelliteId:contact.satelliteId??null,phase:p.nextPhase,terminal:p.terminal,childIds:children.map(c=>c.id),position:{...contact.position}}]};
}
