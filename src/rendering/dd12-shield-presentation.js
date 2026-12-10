// Presentation-only school shield adapter. No gameplay state or clock ownership.
export function shieldPresentation(until, elapsed, active, capacitySeconds = 25) {
  const valid = Number.isFinite(until) && Number.isFinite(elapsed) && Number.isFinite(capacitySeconds) && capacitySeconds > 0;
  const remaining = valid && active ? Math.max(0, until - elapsed) : 0;
  const strength = valid ? Math.min(1, remaining / capacitySeconds) : 0;
  const visible = remaining > 0;
  const warning = visible && strength <= 0.2;
  return { visible, strength, warning, opacity: visible ? (0.06 + 0.24 * strength) * (warning ? 0.8 + 0.2 * Math.sin(elapsed * 8) : 1) : 0,
    color: warning ? 0xffa34d : 0x65cfff };
}
export function applyShieldPresentation(mesh, until, elapsed, active, capacitySeconds = 25) {
  const cue = shieldPresentation(until, elapsed, active, capacitySeconds);
  mesh.visible = cue.visible;
  mesh.material.opacity = cue.opacity;
  mesh.material.color.setHex(cue.color);
  return cue;
}

// Direct normalized energy adapter for canonical DD04 energy producers.
export function shieldEnergyPresentation(energy, capacity, active, elapsed = 0) {
  if (!Number.isFinite(energy) || !Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(elapsed)) return shieldPresentation(0,0,false);
  const strength = Math.max(0, Math.min(1, energy / capacity));
  return shieldPresentation(elapsed + strength * 25, elapsed, active, 25);
}
