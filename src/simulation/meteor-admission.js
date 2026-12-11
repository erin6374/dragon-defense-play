// Synchronous append-only admission transaction. Scene additions are rolled back on failure.
export function admitMeteorBatch(meteors, scene, expected, launch) {
  const prior = meteors.slice();
  const children = new Set(scene.children);
  try {
    launch();
    if (meteors.length === prior.length + expected &&
        prior.every((m,i)=>meteors[i]===m) &&
        new Set(meteors).size===meteors.length &&
        meteors.slice(prior.length).every(m=>m.mesh && m.mesh.parent===scene &&
          !children.has(m.mesh) && (!m.plume || m.plume.parent===scene))) return true;
  } catch (_) { /* retry on next scheduler tick */ }
  for (const child of [...scene.children]) if (!children.has(child)) scene.remove(child);
  meteors.splice(0,meteors.length,...prior);
  return false;
}
export function classifyWaveGates(meteors, escortPending) {
  const airborne=meteors.filter(m=>!m.grounded);
  return { threats:airborne.filter(m=>!m.isPowerup).length,
    pickups:airborne.filter(m=>!!m.isPowerup).length, escort:!!escortPending };
}
