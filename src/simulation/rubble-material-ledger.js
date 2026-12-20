// Component solid-volume proxy, in game metres cubed. Source is the original
// component dimensions, corrected for schematic openings, skins and contents.
export const RUBBLE_PROFILES = {
  rowhouse: {compact: .64, spread: .82, tiers: [.43, .32], colors: [0xa0543a, 0x813e30, 0xba7150]},
  masonry: {compact: .61, spread: .95, tiers: [.44, .34], colors: [0x9f6a50, 0x815541, 0xb18364]},
  timber: {compact: .45, spread: 1.18, tiers: [.56, .28], colors: [0x916447, 0x624430, 0xb38959]},
  concrete: {compact: .65, spread: .88, tiers: [.5, .31], colors: [0x8e8c7e, 0xa8a495, 0x757669]},
  steel: {compact: .49, spread: 1.14, tiers: [.55, .29], colors: [0x6c6156, 0x575d59, 0x918070]},
  institutional: {compact: .61, spread: .98, tiers: [.46, .32], colors: [0xa79a83, 0x837c6e, 0x95826a]},
};
export const RUBBLE_MATERIALS = {
  brick: [0x9b553c, 0xbc7d62, 0x692e23],
  stone: [0xaca18c, 0xc5b9a6, 0x766e60],
  concrete: [0x888679, 0xb4b0a0, 0x66675b],
  wood: [0x7c5836, 0xaf8556, 0x503624],
  steel: [0x54554e, 0x866952, 0x393b39],
  plaster: [0xbbb2a0, 0xcbc3b1, 0x898273],
  roof: [0x52504a, 0x62605b, 0x393635],
  glass: [0x576a69, 0x829390, 0x3b4f4f],
};
export function rubbleArchetype(owner) {
  if (Object.hasOwn(RUBBLE_PROFILES, owner.rubbleArchetype)) return owner.rubbleArchetype;
  if (['timber', 'concrete', 'steel'].includes(owner.kind)) return owner.kind;
  const kind = owner.interiorProfile?.kind;
  if (kind === 'residential') return 'rowhouse';
  if (['institutional', 'worship', 'assembly'].includes(kind)) return 'institutional';
  if (kind === 'industrial') return 'steel';
  if (['office', 'open-canopy', 'service-garage'].includes(kind)) return 'concrete';
  return 'masonry';
}

// Approximate typologies for hidden structural proxies. Authored exterior
// models, parcel bounds and damage authority remain unchanged.
export function structuralTypology(owner) {
  const archetype = rubbleArchetype(owner);
  const table = {
    rowhouse: {wall:'brick',column:'brick',columnSize:.32,deck:'wood',deckThickness:.25,glazing:.22,grid:false},
    masonry: {wall:'brick',column:'concrete',columnSize:.34,deck:'concrete',deckThickness:.25,glazing:.27,grid:false},
    timber: {wall:'wood',column:'wood',columnSize:.26,deck:'wood',deckThickness:.23,glazing:.16,grid:false},
    concrete: {wall:'concrete',column:'concrete',columnSize:.48,deck:'concrete',deckThickness:.30,glazing:.37,grid:true},
    steel: {wall:'stoneGray',column:'frame',columnSize:.42,deck:'concrete',deckThickness:.25,glazing:.40,grid:true},
    institutional: {wall:'stone',column:'stone',columnSize:.40,deck:'concrete',deckThickness:.27,glazing:.18,grid:true},
  };
  return {archetype,...table[archetype]};
}

export function componentRubble(part, archetype) {
  const {x, y, z} = part.original.size;
  const box = x * y * z * (part.solidAreaRatio ?? 1);
  if (!(box > 0 && Number.isFinite(box))) return [];
  const skin = part.type === 'facade' || part.type === 'wall';
  let mix;
  if (skin) {
    // Façade panels in the fitted system span apertures.
    const fill = part.type === 'facade' ? .68 : .83;
    const walls = {
      rowhouse: [['brick', .88], ['plaster', .12]],
      masonry: [['brick', .67], ['stone', .24], ['plaster', .09]],
      timber: [['wood', .59], ['plaster', .31], ['stone', .10]],
      concrete: [['concrete', .83], ['plaster', .17]],
      steel: [['brick', .46], ['steel', .18], ['plaster', .36]],
      institutional: [['stone', .50], ['brick', .22], ['concrete', .28]],
    };
    const glazing = clamp(part.glazingAreaRatio ?? 0, 0, .65);
    const solidFill = glazing ? (1-glazing) * (part.type === 'facade' ? .90 : .94) : fill;
    mix = walls[archetype].map(([name, ratio]) => [name, ratio * solidFill * (archetype === 'timber' ? .52 : archetype === 'steel' ? .64 : 1)]);
    // The proxy spans openings. Only a thin glazing sheet occupies them.
    // Allocate inside the same panel envelope, without adding a second pane.
    if(glazing) {
      const wallDepth = Math.min(x,z);
      mix.push(['glass',glazing * Math.min(1,.016/wallDepth)]);
    }
  } else if (part.type === 'column' || part.type === 'frame') {
    mix = archetype === 'steel' || part.type === 'frame' ? [['steel', .27]] :
      archetype === 'timber' ? [['wood', .62]] : part.mat?.startsWith('brick') ? [['brick',.92],['plaster',.08]] : part.mat?.startsWith('stone') ? [['stone',.90],['concrete',.10]] : [['concrete', .94], ['steel', .06]];
  } else if (part.type === 'roof') {
    mix = archetype === 'timber' || archetype === 'rowhouse' ? [['roof', .28], ['wood', .45]] :
      [['roof', .22], ['concrete', .57], ['steel', .08]];
  } else if (part.type === 'slab') {
    mix = (part.mat === 'wood' || archetype === 'timber' && part.mat !== 'concrete') ? [['wood', .57], ['plaster', .13]] :
      [['concrete', .90], ['steel', .04]];
  } else if (part.type === 'furniture') {
    mix = [[part.mat === 'wood' ? 'wood' : 'steel', .25]];
  } else if (part.type === 'window') {
    mix = [['glass', .78]];
  } else {
    mix = [[part.mat === 'plaster' ? 'plaster' : 'concrete', 1]];
  }
  return mix.map(([material, fraction]) => ({material, volume: box * fraction}));
}

export function rubbleSeed(value) {
  let hash = 2166136261;
  for (const c of String(value)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function rubbleRandom(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let n = Math.imul(seed ^ seed >>> 15, seed | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const makeTotals = () => ({original: 0, attached: 0, remnant: 0, moving: 0, onDeck: 0, coarse: 0, intermediate: 0, fine: 0});

// Packing is the fraction of a settled envelope occupied by solid material.
export function pileVolumes(solid, packing) {
  const apparentPileProxy = solid / packing;
  return {apparentPileProxy, voidProxy: apparentPileProxy - solid, voidFraction: 1 - packing, bulkingFactor: 1 / packing};
}

export function createRubbleLedger(owner) {
  const archetype = rubbleArchetype(owner);
  const profile = RUBBLE_PROFILES[archetype];
  const components = new Map(owner.parts.map((p, index) => [p, {materials: componentRubble(p, archetype), index}]));
  const cells = new Map();
  const cellSize = Math.max(1.35, owner.w / 13, owner.d / 13);
  const deposited = new Set();
  const remnants = new Map();
  let bypassed = 0;

  function retain(part, fraction) {
    if (!components.has(part) || part.state !== 'attached' || remnants.has(part) ||
        !(fraction > 0 && fraction < 1)) return false;
    remnants.set(part, fraction);
    return true;
  }

  function deposit(part, overflow = false) {
    const source = components.get(part);
    if (!source || deposited.has(part)) return false;
    deposited.add(part);
    if (overflow) bypassed++;
    const random = rubbleRandom(rubbleSeed(owner.id + ':' + source.index));
    const limitX = owner.w / 2 + cellSize;
    const limitZ = owner.d / 2 + cellSize;
    // Anchor coarse settlement near the source or landing point. Lower-volume
    // scatter around it gives the bed an uneven skirt and leaves pockets.
    const origin = overflow ? part.original.position : part.position;
    const front = owner.streetFacingZ ?? 1;
    const x = clamp(origin.x - owner.x, -limitX, limitX) * .9;
    const z = clamp(origin.z - owner.z, -limitZ, limitZ) * .88 + front * cellSize * .23;
    const theta = random() * Math.PI * 2;
    const spread = (.35 + random() * 1.12) * cellSize * profile.spread;
    for (const [weight, dx, dz] of [[.58, 0, 0], [.30, Math.cos(theta) * spread, Math.sin(theta) * spread], [.12, -Math.cos(theta) * spread * .8, -Math.sin(theta) * spread * .8]]) {
      const px = clamp(x + dx, -limitX, limitX);
      const pz = clamp(z + dz, -limitZ, limitZ);
      const key = Math.round(px / cellSize) + ':' + Math.round(pz / cellSize);
      let cell = cells.get(key);
      if (!cell) {
        cell = {key, volume: 0, x: 0, z: 0, materials: new Map()};
        cells.set(key, cell);
      }
      for (const {material, volume} of source.materials) {
        const v = volume * weight * (1 - (remnants.get(part) ?? 0));
        cell.volume += v;
        cell.x += px * v;
        cell.z += pz * v;
        cell.materials.set(material, (cell.materials.get(material) ?? 0) + v);
      }
    }
    return true;
  }
  function report() {
    const totals = makeTotals();
    const materials = {};
    for (const [part, source] of components) {
      for (const {material, volume: original} of source.materials) {
        const m = materials[material] ??= makeTotals();
        const remnant = original * (remnants.get(part) ?? 0);
        const volume = original - remnant;
        m.original += original;
        m.remnant += remnant;
        if (deposited.has(part)) {
          const coarse = material === 'glass' ? 0 : volume * profile.tiers[0];
          const intermediate = volume * (material === 'glass' ? .2 : profile.tiers[1]);
          m.coarse += coarse;
          m.intermediate += intermediate;
          m.fine += volume - coarse - intermediate;
        } else {
          if (part.state === 'attached') m.attached += volume;
          else if (part.onDeck) m.onDeck += volume;
          else if (part.state === 'falling') m.moving += volume;
        }
      }
    }
    for (const m of Object.values(materials)) for (const field of Object.keys(totals)) totals[field] += m[field];
    const settled = totals.coarse + totals.intermediate + totals.fine;
    const residual = totals.original - totals.attached - totals.remnant - totals.moving - totals.onDeck - settled;
    const cellSolid = [...cells.values()].reduce((sum, cell) => sum + cell.volume, 0);
    return {archetype, ...totals, settled, residual, cellSolid, ...pileVolumes(settled, profile.compact),
      materials, deposits: deposited.size, bypassed};
  }
  function reset() { cells.clear(); deposited.clear(); remnants.clear(); bypassed = 0; }
  return {archetype, profile, cellSize, cells, remnants, deposit, retain, report, reset};
}
