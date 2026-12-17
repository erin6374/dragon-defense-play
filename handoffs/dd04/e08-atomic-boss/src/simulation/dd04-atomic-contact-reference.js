// Uncommitted integration reference. Existing DD07 reducer owns the breakup plan;
// the existing DD04 scene admission helper owns append-only validation.
// All contact/mesh/score/retirement owners remain with the live game host.
import {applyBossContact} from './meteor-boss-host-transaction.js';
import {admitMeteorBatch} from './meteor-admission.js';

export function attemptAtomicBossContact(state, contact, {createChild, terminalScore=0}) {
  const {meteors, scene, capacity, admittedKeys, retirements} = state;
  const key = JSON.stringify([contact.runId,contact.parentId,contact.id]);
  if (admittedKeys.includes(key)) return {status:'duplicate'};
  if (!Number.isFinite(terminalScore) || terminalScore < 0) throw new RangeError('invalid score');
  const parent = meteors.find(m=>m.id===contact.parentId && m.runId===contact.runId);
  if (!parent) return {status:'stale'};
  const proposal = applyBossContact({meteors,capacity,admittedKeys},contact);
  if (proposal.status !== 'committed') return {status:proposal.status};
  const event = proposal.events[0];
  const specs = event.childIds.map(id=>proposal.snapshot.meteors.find(m=>m.id===id));
  const original = meteors.slice();
  const originalScene = scene.children.slice();
  const originalSceneSet = new Set(originalScene);
  const parentIndex = original.indexOf(parent);
  const rollbackScene = () => {
    for (const object of [...scene.children]) if (!originalSceneSet.has(object)) scene.remove(object);
    for (const object of originalScene) if (object.parent!==scene || !scene.children.includes(object)) scene.add(object);
    scene.children.splice(0,scene.children.length,...originalScene);
    meteors.splice(0,meteors.length,...original);
  };
  // The reducer already reserves capacity, including exactly one terminal parent
  // retirement credit. Do not call the legacy HP-dependent spawnFragmentMeteor.
  // The child factory must return detached, host-compatible records and must not
  // mutate existing records or the scene. The synchronous commit does not render.
  const admitted = admitMeteorBatch(meteors,scene,specs.length,()=>{
    for (const spec of specs) {
      const visuals=createChild(spec);
      if (!visuals?.mesh || visuals.mesh.parent || visuals.plume?.parent) throw new Error('child must be detached');
      const record={...visuals,...spec,fragment:true};
      scene.add(record.mesh);
      if (record.plume) scene.add(record.plume);
      meteors.push(record);
    }
  });
  if (!admitted) return {status:'scene-admission-failed'};
  try {
    if (event.terminal) {
      if (meteors[parentIndex]!==parent || !scene.children.includes(parent.mesh)) throw new Error('stale retirement');
      scene.remove(parent.mesh);
      if (parent.plume) scene.remove(parent.plume);
      if (scene.children.includes(parent.mesh) || parent.mesh.parent===scene ||
          (parent.plume && (scene.children.includes(parent.plume)||parent.plume.parent===scene))) throw new Error('parent still attached');
      meteors.splice(parentIndex,1);
    }
    if (meteors.length>capacity || meteors.length!==proposal.snapshot.meteors.length) throw new Error('capacity mismatch');
  } catch (_) {
    rollbackScene();
    return {status:'retirement-failed'};
  }
  // No fallible mesh factory/scene operation occurs after this point. Host must
  // publish gameplay state and then emit effects, never score the legacy path too.
  if (!event.terminal) {
    const next=proposal.snapshot.meteors.find(m=>m.id===parent.id);
    parent.hp=next.hp;
    parent.fracturePhase=next.fracturePhase;
  } else {
    retirements.push({runId:parent.runId,parentId:parent.id,eventId:contact.id});
    state.score+=terminalScore;
  }
  admittedKeys.push(key);
  return {status:'committed',event};
}
