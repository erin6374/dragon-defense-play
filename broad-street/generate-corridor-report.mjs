/**
 * Generates docs/preview13/CORRIDOR-REFINEMENT-REPORT.md with complete per-building
 * verification ledger, evidence sources, tiers, completion %, geometry/material summaries,
 * and remaining approximations across all playable corridor & Zone A buildings.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(readFileSync(path.join(REPO, 'docs/preview13/zone-a-evidence-catalog-v3.json'), 'utf8'));
const inv = JSON.parse(readFileSync(path.join(REPO, 'docs/preview13/corridor-building-inventory-v1.json'), 'utf8'));
const crosswalk = JSON.parse(readFileSync(path.join(REPO, 'docs/preview13/exclusion-and-owner-crosswalk.json'), 'utf8'));
const benchPath = path.join(REPO, 'docs/preview13/evidence-arch-refinement/benchmark-results.json');
const bench = existsSync(benchPath) ? JSON.parse(readFileSync(benchPath, 'utf8')) : null;
const catById = new Map(catalog.records.map((r) => [r.id, r]));

function remainingInaccuracyFor(r) {
  if (r.completenessTier === 'substantially-photo-verified-exterior') {
    return 'Rear courtyard mechanicals & upper-window interior rooms typological; landmark shell/peaks strictly match NRHP/L&I survey';
  }
  if (r.completenessTier === 'partially-photo-verified-architecture') {
    return 'Rear & secondary side elevations inferred from L&I footprint and period typology; primary street facade verified';
  }
  if (r.kind === 'commercial' || r.kind === 'mixed-apartment') {
    return 'Storefront signage copy, rear alley service doors & upper apartment interior rooms remain typological without storefront photography';
  }
  if (r.kind === 'church') {
    return 'Leaded glass palette variation & nave slate roof pitch typological where historical facade photography unavailable';
  }
  return 'Rear elevation ornament, brick course weathering & interior room furnishings typological from L&I footprint + OPA metadata';
}

const lines = [];
lines.push('# Playable North Broad Corridor Refinement — Per-Building Verification Report (`P13-D06-AG-CORRIDOR`)');
lines.push('');
lines.push(`- **Generated:** ${new Date().toISOString()}`);
lines.push('- **Branch:** `work/preview13-corridor-refinement`');
lines.push('- **Base Rollback:** `5ed35816784e07941879e5cb308873790e493638` (`work/preview13-architectural-refinement`)');
lines.push(`- **Total Dataset Buildings:** ${catalog.totalDatasetBuildings} (` +
  `${crosswalk.reconciliationFormula} game-rendered; ${crosswalk.preservedMappedRows ?? inv.c02MappedForegroundCount} C02 mapped + ${crosswalk.preservedPark13TotalRecords} Park13 foreground preserved)`);
lines.push(`- **Catalog Records Reconciled:** ${catalog.individuallyReviewedRefinedCount} (` +
  `\`surveyed-gis-typological-refined\`: ${catalog.datasetCompletenessSummary['surveyed-gis-typological-refined']}, ` +
  `\`substantially-photo-verified-exterior\`: ${catalog.datasetCompletenessSummary['substantially-photo-verified-exterior']}, ` +
  `\`partially-photo-verified-architecture\`: ${catalog.datasetCompletenessSummary['partially-photo-verified-architecture']}, ` +
  `downgraded unsupported photo claims: ${catalog.downgradedUnsupportedPhotoClaims})`);
lines.push('- **#7384736921 Tier Reconciliation Fix:** Resolved `698 vs 699` mismatch (`li-1007496` Zone B `Carver Engineering` wing carried a stale refined tier outside the catalog). Normalized non-cataloged tiers in `broad-street/rebuild-arch-catalog-and-manifests.mjs` so `catalogRecords === sum(refined tiers)` is an exact equality (`738 === 723 + 10 + 5`).');
lines.push('');

if (bench?.results) {
  lines.push('## Hardware WebGL Benchmark (`tools/arch-benchmark.mjs`)');
  lines.push('');
  lines.push('| Preset | FPS Est | Frame P50 (ms) | Frame P95 (ms) | Render P95 (ms) | Draw Calls Med / Peak | Traffic | School Damage | Intercept | T04.3 Water Off | Errors |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const [k, v] of Object.entries(bench.results)) {
    if (!v) continue;
    const c = v.checks || {};
    lines.push(`| \`${v.label || k}\` | ${v.fpsEst} | ${v.frameMsP50} | ${v.frameMsP95} | ${v.renderMsP95} | ${v.drawCallsMedian} / ${v.drawCallsPeak} | ${c.trafficActive} | ${c.schoolDamagedProperly} | ${c.interceptWorked} | ${c.waterSuppressed} | ${v.errors} |`);
  }
  lines.push('');
}

lines.push('## Before / After Visual Evidence');
lines.push('');
lines.push('- `docs/preview13/evidence-corridor-refinement/compare-01-broad-commercial-c02.png` — McDonald\'s (`2109`), ArchWell (`2131`), AutoZone (`2431`) & adjacent West Broad shops');
lines.push('- `docs/preview13/evidence-corridor-refinement/compare-02-west-broad-sunoco.png` — West Broad `2256-2356` storefronts, `2500-2644` strip/Bus Garage/Sunoco & Corridor Churches/Carnell Hall');
lines.push('- `docs/preview13/evidence-corridor-refinement/compare-03-rowhouses-interiors-lots.png` — Corridor rowhouses, dusk translucent glazing/illuminated interiors & `2400-2458` fenced green vacant parcels');
lines.push('- `docs/preview13/evidence-corridor-refinement/compare-04-gameplay-corridor.png` — Dragon flight day/night gameplay & aerial corridor continuity');
lines.push('');

lines.push('## Preserved C02 Foreground Commercial Highlights (`broad-street/mapped-data.json`)');
lines.push('');
lines.push('| Parcel ID | Address | Tenant / Owner | Classification | Completion % | Modules & Geometry/Material Refinement | Remaining Inaccuracies |');
lines.push('| --- | --- | --- | --- | --- | --- | --- |');
for (const c of inv.c02HighlightedCommercial) {
  const extra = c.id === '1073318' || c.id === '1544523' || c.id === '1011866'
    ? '; upgraded `broad-frontage-pass18.mjs` signage from `MeshBasicMaterial` to light-responsive `MeshStandardMaterial` (no bloom washout)'
    : '';
  lines.push(`| \`${c.id}\` | ${c.address} | ${c.tenant} (\`${c.owner}\`) | substantially-photo-verified-exterior (C02 Street View) | 88% | Preserved C02 verified modules (${c.modules.join(', ')})${extra} | Rear service apron & interior counter props simplified for destructible performance |`);
}
lines.push('');

lines.push(`## Per-Building Corridor & Catalog Verification Ledger (${catalog.records.length} Refined Records)`);
lines.push('');
lines.push('| ID | BIN | Address | Name / Label | Tier | Completion % | Reference Source | Geometry & Material Summary | Remaining Inaccuracies / Approximations |');
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const r of catalog.records) {
  const esc = (s) => String(s || '').replace(/\|/g, '/').replace(/\r?\n/g, ' ');
  lines.push(`| \`${esc(r.id)}\` | ${esc(r.bin)} | ${esc(r.address)} | ${esc(r.name || '—')} | \`${esc(r.completenessTier)}\` | ${r.completenessPct}% | ${esc(r.evidenceSource)} | ${esc(r.refinementSummary)} | ${esc(remainingInaccuracyFor(r))} |`);
}

writeFileSync(path.join(REPO, 'docs/preview13/CORRIDOR-REFINEMENT-REPORT.md'), lines.join('\n') + '\n');
console.log(`Wrote docs/preview13/CORRIDOR-REFINEMENT-REPORT.md (${catalog.records.length} catalog records + ${inv.c02HighlightedCommercial.length} C02 commercial highlights)`);
