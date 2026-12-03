/**
 * Milestone 1 — Playable North Broad Corridor Building-by-Building Inventory & Queue
 *
 * Audits every building along the immediate playable North Broad Street corridor:
 *   - Game C02 foreground mapped parcels (`broad-street/mapped-data.json`)
 *   - Park13 foreground parcels (`broad-street/park13-integration/`)
 *   - Expansion III corridor parcels (`-920 <= cx <= 620, |cz| <= 125` + Zone A)
 * Classifies completeness state, identifies remaining inaccuracies/placeholders,
 * and builds a prioritized development queue (`P0`..`P3`).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ds = JSON.parse(readFileSync(path.join(REPO, 'broad-street/expanded-neighborhood-data.json'), 'utf8'));
const mapped = JSON.parse(readFileSync(path.join(REPO, 'broad-street/mapped-data.json'), 'utf8'));
const cat = JSON.parse(readFileSync(path.join(REPO, 'docs/preview13/zone-a-evidence-catalog-v3.json'), 'utf8'));
const crosswalk = JSON.parse(readFileSync(path.join(REPO, 'docs/preview13/exclusion-and-owner-crosswalk.json'), 'utf8'));

const excludedIds = new Set(crosswalk.excludedRecords.map((r) => r.expandedId));
const catById = new Map(cat.records.map((r) => [r.id, r]));

const corridorExpanded = ds.buildings.filter((b) => (b.cx >= -920 && b.cx <= 620 && Math.abs(b.cz) <= 125) || b.zone === 'A');

const queue = [];
const stateCounts = { verified: 0, partial: 0, approximate: 0, excludedToForeground: 0 };

for (const b of corridorExpanded) {
  const isExcludedGame = excludedIds.has(b.id);
  const cRec = catById.get(b.id);
  let state = 'approximate';
  if (isExcludedGame) state = 'excludedToForeground';
  else if (b.tier === 'substantially-photo-verified-exterior') state = 'verified';
  else if (b.tier === 'partially-photo-verified-architecture' || (b.flags && (b.flags & 8))) state = 'partial';

  stateCounts[state]++;

  let priority = 'P3-rowhouse-standard';
  let defectNote = 'Standard typological corridor parcel';
  if (!isExcludedGame) {
    if (/commercial|mixed-apartment/.test(b.kind) && /N BROAD ST/i.test(b.address || '')) {
      priority = 'P0-broad-commercial';
      defectNote = 'Needs recessed glazed storefront interior depth, cornice, and Broad St retail fascia';
    } else if (/church/.test(b.kind)) {
      priority = 'P1-corridor-church';
      defectNote = 'Needs subtle leaded stained-glass variation, stone hood molds & buttress caps';
    } else if (/institutional|school|garage|industrial/.test(b.kind) || b.id === 'li-1005865') {
      priority = 'P1-corridor-institution';
      defectNote = 'Needs institutional pier/bay articulation, glazed entry & parapet detailing';
    } else if (b.kind === 'rowhouse' && (b.zone === 'A' || Math.abs(b.cz) <= 125)) {
      priority = 'P2-corridor-rowhouse';
      defectNote = 'Needs reusable Philly template (porch/bay/stoop), interior window depth & party-wall coping';
    }
  }

  queue.push({
    id: b.id,
    bin: b.bin,
    address: b.address,
    name: b.name || undefined,
    zone: b.zone,
    kind: b.kind,
    stories: b.stories,
    heightMeters: b.h,
    cx: b.cx,
    cz: b.cz,
    currentTier: b.tier,
    auditState: state,
    priority,
    evidenceSource: cRec?.evidenceSource || 'LI_BUILDING_FOOTPRINTS + OSM Overpass',
    defectNote
  });
}

const prioOrder = { 'P0-broad-commercial': 0, 'P1-corridor-church': 1, 'P1-corridor-institution': 2, 'P2-corridor-rowhouse': 3, 'P3-rowhouse-standard': 4 };
queue.sort((a, b) => (prioOrder[a.priority] ?? 9) - (prioOrder[b.priority] ?? 9) || a.cx - b.cx);

const inventory = {
  schemaVersion: '1.0.0',
  generatedAt: new Date().toISOString(),
  corridorBoundsViewer: { minX: -920, maxX: 620, minZ: -125, maxZ: 125, plusZoneA: true },
  c02MappedForegroundCount: mapped.rows.length,
  c02HighlightedCommercial: [
    { id: '1005655', address: '2109-21 N BROAD ST', tenant: "McDonald's", owner: 'c02-mapped', modules: ['commercial-facades-20.mjs', 'mcdonalds-finishes.mjs', 'mcdonalds-roof-16.mjs'] },
    { id: '1003022', address: '2131 N BROAD ST', tenant: 'ArchWell Health / Former Rite Aid-CVS', owner: 'c02-mapped', modules: ['broad-frontage-pass20.mjs', 'block-ground-review37.mjs'] },
    { id: '1073318', address: '2431-45 N BROAD ST', tenant: 'AutoZone', owner: 'c02-mapped', modules: ['broad-frontage-pass18.mjs', 'block-ground-review37.mjs'] },
    { id: '1544523', address: '2413-29 N BROAD ST', tenant: 'Ruth Williams House', owner: 'c02-mapped', modules: ['broad-frontage-pass18.mjs'] },
    { id: '1011866', address: '2401-11 N BROAD ST', tenant: 'Shell Food Mart', owner: 'c02-mapped', modules: ['broad-frontage-pass18.mjs'] }
  ],
  expandedCorridorAndZoneACount: queue.length,
  auditStateSummary: stateCounts,
  priorityBreakdown: queue.reduce((acc, q) => { acc[q.priority] = (acc[q.priority] || 0) + 1; return acc; }, {}),
  buildings: queue
};

writeFileSync(path.join(REPO, 'docs/preview13/corridor-building-inventory-v1.json'), JSON.stringify(inventory, null, 2));
console.log(JSON.stringify({
  c02MappedForegroundCount: inventory.c02MappedForegroundCount,
  expandedCorridorAndZoneACount: inventory.expandedCorridorAndZoneACount,
  auditStateSummary: inventory.auditStateSummary,
  priorityBreakdown: inventory.priorityBreakdown
}, null, 2));
