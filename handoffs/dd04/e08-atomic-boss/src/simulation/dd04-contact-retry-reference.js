// Host-owned bounded FIFO contact inbox. Pump from the existing simulation tick,
// not a new scheduler. No scene, HP, or reward mutations until the transaction commits.
// A contact carries damage (not stale absolute HP), sampled contact position and identity.
import {attemptAtomicBossContact} from './dd04-atomic-contact-reference.js';
const textId = v => typeof v === 'string' && v.length > 0;
const keyFor = c => JSON.stringify([c.runId,c.parentId,c.id]);
const retryable = new Set(['capacity','scene-admission-failed','retirement-failed','identity-conflict']);
export function createBossContactInbox(runId, {maxPending=128}={}) {
  if (!textId(runId) || !Number.isSafeInteger(maxPending) || maxPending<1) throw new RangeError('invalid inbox');
  let currentRun=runId;
  const pending=new Map();
  return {
    get size(){return pending.size;},
    get runId(){return currentRun;},
    // Host may consume the physical input only when queued or known duplicate.
    // A full inbox explicitly rejects; caller retains input/contact for later submission.
    submit(state, c){
      if (!c || !textId(c.id) || !textId(c.parentId) || !textId(c.runId) ||
          c.authoritative!==true || !Number.isFinite(c.damage) || c.damage<=0 ||
          !['intercept','laser','roof','facade','ground'].includes(c.kind) ||
          (c.kind==='laser'&&!textId(c.satelliteId)) ||
          !c.position || ![c.position.x,c.position.y,c.position.z].every(Number.isFinite)) throw new RangeError('invalid contact');
      if(c.runId!==currentRun)return {status:'stale'};
      const key=keyFor(c);
      if(state.admittedKeys.includes(key)||pending.has(key))return {status:'duplicate'};
      if(!state.meteors.some(m=>m.id===c.parentId&&m.runId===currentRun&&m.boss===true))return {status:'stale'};
      if(pending.size>=maxPending)return {status:'backpressure'};
      pending.set(key,Object.freeze({id:c.id,parentId:c.parentId,runId:c.runId,authoritative:true,
        kind:c.kind,satelliteId:c.satelliteId??null,damage:c.damage,position:Object.freeze({x:c.position.x,y:c.position.y,z:c.position.z})}));
      return {status:'queued'};
    },
    // A failing contact blocks subsequent contacts on that parent, not other bosses.
    // Retry recomputes hpAfter from current authoritative HP; original contact pose is retained.
    // Results are per-pump, not an event ledger; host emits effects only on committed results.
    pump(state, {createChild, scoreForTerminal=()=>0, maxAttempts=8}={}){
      if(typeof createChild!=='function'||typeof scoreForTerminal!=='function'||!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw new RangeError('invalid pump');
      const blocked=new Set(), results=[];
      let attempts=0;
      for(const [key,c] of pending){
        if(attempts>=maxAttempts)break;
        if(blocked.has(c.parentId))continue;
        const parent=state.meteors.find(m=>m.id===c.parentId&&m.runId===currentRun&&m.boss===true);
        if(state.admittedKeys.includes(key)||!parent){pending.delete(key);results.push({key,status:parent?'duplicate':'stale'});continue;}
        attempts++;
        const hpAfter=Math.max(0,parent.hp-c.damage);
        const contact={...c,hpAfter};
        // Score policy must be pure, use existing canonical reward, and only evaluate on terminal proposal.
        const result=attemptAtomicBossContact(state,contact,{createChild,terminalScore:hpAfter===0?scoreForTerminal(parent,c):0});
        results.push({key,...result});
        if(result.status==='committed'||result.status==='duplicate'||result.status==='stale')pending.delete(key);
        else {blocked.add(c.parentId);if(!retryable.has(result.status))throw new Error(`unexpected transaction status: ${result.status}`);}
      }
      return {attempts,pending:pending.size,results};
    },
    // Host separately resets authoritative scene, score, satellite and admitted-key/retirement ledgers.
    reset(nextRunId){
      if(!textId(nextRunId)||nextRunId===currentRun)throw new RangeError('reset requires new run identity');
      const dropped=pending.size;pending.clear();currentRun=nextRunId;return dropped;
    }
  };
}
