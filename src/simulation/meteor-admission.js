// Synchronous append-only admission transaction. Existing object properties are not mutable here.
export function admitMeteorBatch(meteors, scene, expected, launch) {
  const prior = meteors.slice();
  const children = scene.children.slice();
  const old = new Set(children);
  try {
    launch();
    const added = meteors.slice(prior.length);
    const owned = added.flatMap(m=>m.plume?[m.mesh,m.plume]:[m.mesh]);
    const actual = scene.children.filter(c=>!old.has(c));
    if (Number.isInteger(expected) && expected>=0 &&
        added.length===expected && prior.every((m,i)=>meteors[i]===m) &&
        new Set(meteors).size===meteors.length &&
        children.every((c,i)=>scene.children[i]===c && c.parent===scene) &&
        new Set(owned).size===owned.length && owned.length===actual.length &&
        owned.every(c=>c && !old.has(c) && c.parent===scene && actual.includes(c))) return true;
  } catch (_) { /* retry on next scheduler tick */ }
  for (const child of [...scene.children]) if (!old.has(child)) scene.remove(child);
  for (const child of children) if (child.parent!==scene || !scene.children.includes(child)) scene.add(child);
  scene.children.splice(0,scene.children.length,...children);
  meteors.splice(0,meteors.length,...prior);
  return false;
}
export function classifyWaveGates(meteors, escortPending) {
  const airborne=meteors.filter(m=>!m.grounded);
  return { threats:airborne.filter(m=>!m.isPowerup).length,
    pickups:airborne.filter(m=>!!m.isPowerup).length, escort:!!escortPending };
}
