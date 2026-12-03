/**
 * Architectural Accuracy & Landmark Refinement — Catalog, Crosswalk & Manifest Rebuilder
 *
 * 1. Enforces strict provenance honesty across all 8,681 buildings:
 *    - Photo-verified tiers require explicit archival / NRHP / external photographic citations.
 *    - GIS + OPA assessment / Overpass parcels without photographic evidence are classified
 *      honestly as `surveyed-gis-and-assessment-refined` or `surveyed-gis-typological-refined`.
 * 2. Calibrates Zone A Broad/Cross-Street rowhouses & landmarks (including E.A. Wright Bank Note Bldg,
 *    James S. White Hall white brick, Spireless Church of the Advocate, 1964 Bright Hope Baptist).
 * 3. Emits:
 *    - `broad-street/expanded-neighborhood-data.json`
 *    - `docs/preview13/zone-a-evidence-catalog-v3.json`
 *    - `docs/preview13/exclusion-and-owner-crosswalk.json` (exact 8,681 -> 8,517 game ledger)
 *    - `docs/preview13/zone-a-reconciliation-v3.json`
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLandmarkCandidateV2 } from './neighborhood-landmarks-v2.mjs';
import { CORRIDOR_COMMERCIAL_SPECS } from './corridor-architecture-v4.mjs';
import { assessments } from './assessment.js';
import { viewerParcels, VIEWER_TO_GAME_X, VIEWER_TO_GAME_Z } from '../src/simulation/viewer-parcels.js';
import { preparePark13Expansion } from '../src/rendering/park13-expansion.js';
import { buildExpansion3ExclusionSet } from '../src/rendering/expansion3-game-adapter.js';
import { buildings as districtBuildings } from './district.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataset = JSON.parse(readFileSync(path.join(REPO, 'broad-street/expanded-neighborhood-data.json'), 'utf8'));
const mapped = JSON.parse(readFileSync(path.join(REPO, 'broad-street/mapped-data.json'), 'utf8'));

// Verified external photographic / NRHP / historical architectural records only
const VERIFIED_PHOTO_EVIDENCE = {
  'li-1000272': {
    tier: 'substantially-photo-verified-exterior', pct: 90,
    source: 'NRHP #82003817 (1982) + Magaziner, Eberhard & Harris (1929) + UEDC / Library of Congress & Hidden City exterior photos',
    note: 'Uptown Theater (2240-48 N Broad): Art Deco cream/green/gold terracotta chamfered prow (4-story office 23.6m), stepped ziggurat peaking at 32.07m, UPTOWN blade & marquee.',
    c: 0xc9b89b, tc: 0xe3d6bd, ac: 0x8d2022, rf: 'stepped-parapet', fm: 'art-deco-theater', sash: 0x3b444c, roof: 0x45494e
  },
  'li-1067440': {
    tier: 'substantially-photo-verified-exterior', pct: 90,
    source: 'Horace Trumbauer / Julian Abele (1929) + Hidden City Philly & Wikimedia Commons exterior photos',
    note: 'North Broad Street Station (2601 N Broad): Classical Revival Indiana limestone hall (15.2m) on Milford pink granite plinth, 6 Doric columns, triangular pediment + clock & stepped concourse <= 23.99m.',
    c: 0xd0c6b0, tc: 0xe4decb, ac: 0xb89f96, rf: 'flat-parapet', fm: 'classical-station', sash: 0x3b4448, roof: 0x5c6066
  },
  'li-1002344': {
    tier: 'substantially-photo-verified-exterior', pct: 88,
    source: 'NRHP #88002231 James Elverson Jr. School (Irwin T. Catharine, 1929-30) + Wikimedia Commons & NRHP exterior photos',
    note: 'Philadelphia Military Academy at Elverson (2118-60 N 13th): Late Gothic Revival 3-story + raised basement (11 bays), Tudor pavilion, castellated parapet (fake cupola removed), parcel/T04.4-reconciled picket fence.',
    c: 0x8e4c3d, tc: 0xd4cab6, ac: 0x2d241f, rf: 'stepped-parapet', fm: 'courtyard-school-masonry', sash: 0x31383c, roof: 0x4b5055
  },
  'li-1067443': {
    tier: 'substantially-photo-verified-exterior', pct: 88,
    source: 'Philadelphia Register of Historic Places (William Steele & Sons, 1913) + PHC designation exterior photos',
    note: 'E.A. Wright Bank Note Company Building (2527-37 N Broad): 6-story red brick & reinforced concrete loft (24.8m), rusticated terracotta base, Conkling-Armstrong trim & tan east "WRIGHT" stack <= 36.17m.',
    c: 0x8d473a, tc: 0xd4ccb8, ac: 0x353b40, rf: 'flat-parapet', fm: 'corridor-commercial', sash: 0x353b40, roof: 0x494d52
  },
  'li-1052293': {
    tier: 'partially-photo-verified-architecture', pct: 80,
    source: 'Preservation Alliance for Greater Philadelphia survey (Triune German Baptist Church, c.1890) + Street exterior survey',
    note: 'New Psalmist / Triune German Baptist Church (1409-13 W Dauphin): Victorian brick/stone sanctuary with slate gable roof, corner bell tower & street portal.',
    c: 0x8d5847, tc: 0xd1c7b2, ac: 0x4b2b25, rf: 'gable', fm: 'gothic-stone-church', sash: 0x3a4048, roof: 0x454952
  },
  'li-1000572': {
    tier: 'substantially-photo-verified-exterior', pct: 88,
    source: 'NRHP / NPS George W. South Memorial Church of the Advocate (Charles M. Burns, 1897) + Global Philadelphia exterior photos',
    note: 'Church of the Advocate (1801-19 Diamond St): Spireless French Rayonnant Gothic stone sanctuary, stepped buttresses, western rose window & slate gable roof.',
    c: 0x94897a, tc: 0xd2cab6, ac: 0x3b4046, rf: 'gable', fm: 'gothic-stone-church', sash: 0x383e46, roof: 0x42474f
  },
  'li-1537137': {
    tier: 'partially-photo-verified-architecture', pct: 78,
    source: 'Bright Hope Baptist Church archival groundbreaking/dedication records (1963-1964) + exterior photos',
    note: 'Bright Hope Baptist Church (1601-51 N 12th St): 1964 mid-century modern masonry/limestone sanctuary with flat roofline, vertical fins & slim corner beacon tower.',
    c: 0x968b7c, tc: 0xd8d2c4, ac: 0x333940, rf: 'flat-parapet', fm: 'institutional-civic', sash: 0x363d44, roof: 0x4e5359
  },
  'li-1000916': {
    tier: 'partially-photo-verified-architecture', pct: 76,
    source: 'Hidden City Philly architectural feature (1319-21 W Susquehanna, 1902 Jacob Naschold / Mosque No. 12) + exterior photos',
    note: 'Makkah Masjid (1319-21 W Susquehanna): 1902 brick/stone institutional hall with limestone belt courses, arched bays & octagonal verdigris dome.',
    c: 0x955342, tc: 0xd6cdb8, ac: 0x27473a, rf: 'flat-parapet', fm: 'gothic-stone-church', sash: 0x394246, roof: 0x4a4d52
  },
  'li-1002635': {
    tier: 'substantially-photo-verified-exterior', pct: 86,
    source: 'Temple University Housing & Residence Life exterior photos (James S. White Hall, 2112-50 N Broad)',
    note: 'James S. White Hall: 4-story signature white-brick Temple residence complex with limestone plinth, dark aluminum strip mullions & Broad St entrance lobby.',
    c: 0xd8d3c8, tc: 0xe6e1d6, ac: 0x343b42, rf: 'flat-parapet', fm: 'institutional-civic', sash: 0x343b42, roof: 0x5c6066
  },
  'li-1005625': {
    tier: 'substantially-photo-verified-exterior', pct: 84,
    source: 'Temple University Law Centennial & 1890 Bible Christian Church archival exterior photos',
    note: 'Shusterman Hall (1801-35 N Broad): 1890 Gothic Revival rough stone masonry, leaded tracery windows & corner stone bell tower.',
    c: 0x8f877b, tc: 0xc8bfa9, ac: 0x363b40, rf: 'gable', fm: 'gothic-stone-church', sash: 0x3b4045, roof: 0x454950
  },
  'li-1000797': {
    tier: 'substantially-photo-verified-exterior', pct: 84,
    source: 'Temple University / NRHP-era Sullivan Hall archival photos (1935 WPA Sullivan Library)',
    note: 'Sullivan Hall (1801-35 N Broad): 1935 Collegiate Gothic red-brown brick, limestone vertical piers, belt courses & matching brick/stone rooftop penthouse.',
    c: 0x8a4b3d, tc: 0xd4cbb7, ac: 0x333a40, rf: 'stepped-parapet', fm: 'institutional-civic', sash: 0x454f57, roof: 0x505459
  },
  'li-1004293': {
    tier: 'substantially-photo-verified-exterior', pct: 86,
    source: 'TVS Design project archive & Temple University Liacouras Center exterior photos (1724-76 N Broad)',
    note: 'The Liacouras Center: stepped arena bowl drum, Broad St vaulted glass lobby curtain wall & crimson Temple canopy.',
    c: 0x7c746c, tc: 0xc4beb3, ac: 0x9e1b34, rf: 'flat-parapet', fm: 'institutional-civic', sash: 0x424a52, roof: 0x4b5259
  },
  'li-1001862': {
    tier: 'partially-photo-verified-architecture', pct: 76,
    source: 'Temple University News dedication photos (Edward H. Rosen Hillel Center, 1441 W Norris St, Nov 2009)',
    note: 'Rosen Hillel Center (1441 W Norris): Contemporary 4-story brick & limestone student center with institutional curtain glazing (no church spire/cross).',
    c: 0x9a5946, tc: 0xd6cdb8, ac: 0x353c43, rf: 'flat-parapet', fm: 'institutional-civic', sash: 0x383e45, roof: 0x505458
  },
  'li-1005865': {
    tier: 'substantially-photo-verified-exterior', pct: 86,
    source: 'William Harold Lee (1929 Conwell/Carnell Hall) + Temple University Archives & Bryn Mawr/PhillyBuildings Collegiate Gothic exterior photos',
    note: 'Carnell Hall (1801-35 N Broad): 12-story Wissahickon schist & Indiana limestone Collegiate Gothic tower <= 66.49m with 2-story limestone base & Gothic parapet crown.',
    c: 0x7e786f, tc: 0xd4ccb8, ac: 0x2f373f, rf: 'stepped-parapet', fm: 'institutional-civic', sash: 0x2f373f, roof: 0x454950
  },
  'li-1071658': {
    tier: 'partially-photo-verified-architecture', pct: 76,
    source: 'Late-1950s UPS / School District of Philadelphia Broad Street Bus Depot industrial facility survey & historical aerials',
    note: '2600 N Broad St Bus Garage (2600-20 N Broad): Reinforced concrete fleet maintenance hall with rhythmic structural piers, clerestory glazing & rolled vehicle bays.',
    c: 0x87837a, tc: 0xc7c0b2, ac: 0x2e343a, rf: 'flat-parapet', fm: 'corridor-commercial', sash: 0x384148, roof: 0x565a5e
  }
};

const BROAD_COMMERCIAL_PALETTES = [
  { c: 0x8d4c3c, tc: 0xd6ccb6, ac: 0x243b4a, sash: 0xe6e0d2, roof: 0x3e4145, label: 'pressed-red-brick-limestone' },
  { c: 0x7c4134, tc: 0xcbc0aa, ac: 0x264436, sash: 0x2f353b, roof: 0x4a4d52, label: 'dark-philadelphia-brick-bronze' },
  { c: 0xb99d77, tc: 0xe2d8c2, ac: 0x34383e, sash: 0x2c3238, roof: 0x5e5c56, label: 'roman-buff-brick-cast-stone' },
  { c: 0x725849, tc: 0xc9b9a3, ac: 0x5d2828, sash: 0xe4ded0, roof: 0x43464b, label: 'brownstone-trim-brick' },
  { c: 0x83888c, tc: 0xd8d4c8, ac: 0x233847, sash: 0x2a2f34, roof: 0x676a6e, label: 'modern-gray-masonry-aluminum' },
  { c: 0xa45f46, tc: 0xd8ceb9, ac: 0x2c3338, sash: 0xe8e2d5, roof: 0x54524e, label: 'burnt-orange-clay-brick' }
];

const ROWHOUSE_PALETTES = [
  { c: 0x8f4b3b, tc: 0xd5cbb7, ac: 0x243d32, sash: 0xe6e0d2, roof: 0x43464b, label: 'red-brick-limestone' },
  { c: 0x9c5742, tc: 0xdcd3be, ac: 0x5c2827, sash: 0xe8e3d6, roof: 0x5d5b56, label: 'orange-red-philly-brick' },
  { c: 0x735746, tc: 0x9c8672, ac: 0x26323d, sash: 0x2d3238, roof: 0x3f4348, label: 'brownstone-front' },
  { c: 0x847e72, tc: 0xd1c8b4, ac: 0x2a3538, sash: 0xe4dfd2, roof: 0x6b6d6a, label: 'wissahickon-schist-stone' },
  { c: 0xc6beac, tc: 0xe2dbd0, ac: 0x2e3b48, sash: 0x343a40, roof: 0x8b9094, label: 'painted-cream-brick-silver-roof' },
  { c: 0x7b3c34, tc: 0xcfc4b0, ac: 0x273b31, sash: 0xe3ddd0, roof: 0x45484e, label: 'deep-crimson-brick' },
  { c: 0xb09673, tc: 0xdcd2bc, ac: 0x3b3532, sash: 0x2f353b, roof: 0x55585c, label: 'blond-roman-brick' }
];

// Protected Park 2429 / 2431 stay untouched visually as original photo-backed references
const PRESERVED_PARK_IDS = new Set(['li-1049207', 'li-1049203']);

const catalogEntries = [];
let individualLandmarkCount = 0;
let individualBroadCount = 0;
let individualCrossCount = 0;
let individualOtherZoneACount = 0;
let downgradedFakePhotoClaims = 0;

for (const b of dataset.buildings) {
  if (PRESERVED_PARK_IDS.has(b.id)) continue;

  const isZoneA = b.zone === 'A';
  const isLandmark = isLandmarkCandidateV2(b);
  const addrUpper = (b.address || '').toUpperCase();
  const assessment = assessments[addrUpper] || null;
  const curEvidence = VERIFIED_PHOTO_EVIDENCE[b.id];

  const isPrimaryBroad = isZoneA && /N BROAD ST/i.test(addrUpper);
  const isCrossCorridor = isZoneA && /SUSQUEHANNA|DAUPHIN|DIAMOND|YORK|CUMBERLAND|NORRIS|HAGERT|LETTERLY|CARLISLE|N 15TH|N 13TH|N PARK/i.test(addrUpper);
  const isPlayableCorridor = b.cx >= -920 && b.cx <= 620 && Math.abs(b.cz) <= 155;
  const isAssessedZoneA = isZoneA && Boolean(assessment);
  const isZoneACornerOrLarge = isZoneA && (b.area >= 90 || b.kind === 'urban-block' || b.kind === 'commercial' || b.kind === 'mixed-apartment');
  const corridorSpec = CORRIDOR_COMMERCIAL_SPECS[b.id] || null;
  const isReviewed = Boolean(curEvidence || corridorSpec || isLandmark || isPrimaryBroad || isCrossCorridor || isPlayableCorridor || isAssessedZoneA || isZoneACornerOrLarge);

  if (!isReviewed) {
    // Reconcile tier counts strictly: non-reviewed parcels must NEVER retain refined/photo tiers outside the catalog
    if (/photo|surveyed-gis-and-assessment-refined|surveyed-gis-typological-refined/i.test(b.tier || '')) {
      if (/photo/i.test(b.tier || '')) downgradedFakePhotoClaims++;
      b.tier = 'surveyed-footprint-and-height-only';
      b.pct = assessment ? 48 : 42;
    }
    continue;
  }

  if (isLandmark) individualLandmarkCount++;
  else if (isPrimaryBroad) individualBroadCount++;
  else if (isCrossCorridor) individualCrossCount++;
  else individualOtherZoneACount++;

  if (curEvidence) {
    b.c = curEvidence.c;
    b.tc = curEvidence.tc;
    b.ac = curEvidence.ac;
    b.rf = curEvidence.rf;
    b.fm = curEvidence.fm;
    b.sash = curEvidence.sash;
    b.roofColor = curEvidence.roof;
    b.tier = curEvidence.tier;
    b.pct = curEvidence.pct;
  } else {
    if (assessment) {
      const yb = parseInt(assessment.year_built, 10);
      const desc = (assessment.building_code_description || '').toUpperCase();
      if (Number.isFinite(assessment.number_stories) && assessment.number_stories >= 1 && assessment.number_stories <= 10) {
        b.stories = assessment.number_stories;
      }
      if (/VACANT LAND|APT 5-50|201[0-9]|202[0-9]/.test(desc + ' ' + (yb || ''))) {
        b.fm = b.kind === 'rowhouse' ? 'italianate-brick-3s' : 'corridor-commercial';
        b.rf = 'flat-parapet';
      } else if (yb && yb <= 1905 && b.stories >= 3) {
        b.fm = b.kind === 'rowhouse' ? 'bay-window-brownstone-3s' : b.fm;
        b.rf = (b.seed % 3 === 0) ? 'mansard-cornice' : 'bracketed-cornice';
      } else if (yb && yb >= 1920 && b.stories === 2 && b.kind === 'rowhouse') {
        b.fm = 'porch-front-2s';
        b.flags = (b.flags || 0) | 2;
      }
    }

    const palList = (b.kind === 'commercial' || b.kind === 'mixed-apartment' || isPrimaryBroad)
      ? BROAD_COMMERCIAL_PALETTES
      : ROWHOUSE_PALETTES;
    const pal = palList[(b.seed + Math.round(b.area)) % palList.length];
    b.c = corridorSpec?.wallHex ?? pal.c;
    b.tc = corridorSpec?.trimHex ?? pal.tc;
    b.ac = corridorSpec?.awningHex ?? pal.ac;
    b.sash = corridorSpec ? 0x2c3238 : pal.sash;
    b.roofColor = pal.roof;
    b.flags = (b.flags || 0) | 8;

    if (b.kind === 'urban-block' && isZoneA) {
      b.fm = b.h >= 12 ? 'corridor-commercial' : 'italianate-brick-3s';
      b.rf = b.h >= 14 ? 'flat-parapet' : 'bracketed-cornice';
    }

    // Strict provenance honesty: without direct external photographic/NRHP citation, NEVER classify as photo-verified!
    if (/photo/i.test(b.tier || '')) downgradedFakePhotoClaims++;
    b.tier = assessment ? 'surveyed-gis-and-assessment-refined' : 'surveyed-gis-typological-refined';
    b.pct = corridorSpec ? (assessment ? 72 : 66) : (assessment ? 64 : 58);
  }

  catalogEntries.push({
    id: b.id,
    bin: b.bin,
    address: b.address,
    name: b.name || corridorSpec?.name || undefined,
    zone: b.zone,
    kind: b.kind,
    family: b.fm,
    roofType: b.rf,
    stories: b.stories,
    heightMeters: b.h,
    areaSqM: b.area,
    completenessTier: b.tier,
    completenessPct: b.pct,
    opaAssessment: assessment ? {
      yearBuilt: assessment.year_built,
      stories: assessment.number_stories,
      code: assessment.building_code_description
    } : null,
    evidenceSource: curEvidence
      ? curEvidence.source
      : (corridorSpec
        ? `LI_BUILDING_FOOTPRINTS + Philadelphia OPA Assessments + Playable Corridor commercial profile (${corridorSpec.name})`
        : (assessment
          ? 'LI_BUILDING_FOOTPRINTS + Philadelphia OPA Assessments + aerial footprint alignment'
          : 'LI_BUILDING_FOOTPRINTS + OSM Overpass + corridor typology calibration')),
    refinementSummary: curEvidence
      ? curEvidence.note
      : (corridorSpec
        ? `${corridorSpec.name} storefront profile: ${corridorSpec.note || 'translucent reflective glazing, lit interior core, brand fascia/awning'}, masonry ${b.c.toString(16)} & recessed upper-floor window depth`
        : `Calibrated masonry (${b.c.toString(16)}), sash mullions, ${b.rf} cornice, transom/porch & roof coping`)
  });
}

// Recompute exact completeness counts
const tierCounts = {};
for (const b of dataset.buildings) {
  const t = b.tier || 'surveyed-footprint-and-height-only';
  tierCounts[t] = (tierCounts[t] || 0) + 1;
}
const REFINED_TIERS = new Set([
  'substantially-photo-verified-exterior',
  'partially-photo-verified-architecture',
  'surveyed-gis-and-assessment-refined',
  'surveyed-gis-typological-refined'
]);
const refinedDatasetSum = dataset.buildings.filter((b) => REFINED_TIERS.has(b.tier) && !PRESERVED_PARK_IDS.has(b.id)).length;
if (refinedDatasetSum !== catalogEntries.length) {
  throw new Error(`Tier reconciliation mismatch: dataset refined sum (${refinedDatasetSum}) != catalogEntries (${catalogEntries.length})`);
}

writeFileSync(path.join(REPO, 'broad-street/expanded-neighborhood-data.json'), JSON.stringify(dataset));

const catalog = {
  schemaVersion: '3.1.0',
  generatedAt: new Date().toISOString(),
  totalDatasetBuildings: dataset.buildings.length,
  individuallyReviewedRefinedCount: catalogEntries.length,
  downgradedUnsupportedPhotoClaims: downgradedFakePhotoClaims,
  breakdownByScope: {
    landmarksReconstructed: individualLandmarkCount,
    primaryNorthBroadZoneA: individualBroadCount,
    crossStreetsZoneA: individualCrossCount,
    assessedOrCornerZoneA: individualOtherZoneACount
  },
  datasetCompletenessSummary: tierCounts,
  honestyPolicy: 'Strict zero-inflation provenance: ONLY landmarks with verified external NRHP, Preservation Alliance, Temple archive, PHC designation, or Hidden City photographic evidence carry photo-verified tiers. All GIS + OPA / OSM typologically calibrated buildings carry honest surveyed-gis-and-assessment-refined or surveyed-gis-typological-refined tiers.',
  records: catalogEntries
};
writeFileSync(path.join(REPO, 'docs/preview13/zone-a-evidence-catalog-v3.json'), JSON.stringify(catalog, null, 2));

// Build exact 8,681 -> 8,517 Exclusion & Polygon/Owner/Placeholder Crosswalk Ledger
const vParcels = viewerParcels(mapped.rows).filter((b) => !b.school);
const park13Files = [
  'park13-GIS-precise-20261127.json',
  'park13-southern-20261127.json',
  'park13-public-realm-20261127.json',
  'park13-southern-realm-full-20261127.json',
  'park13-diamond-seam-20261127.json',
  'park13-campus-links-20261127.json'
];
const park13Data = preparePark13Expansion(...park13Files.map((f) => JSON.parse(readFileSync(path.join(REPO, 'broad-street/park13-integration', f), 'utf8'))));
const excludedSet = buildExpansion3ExclusionSet({ buildings: vParcels, park13Data });

const park13ByRawId = new Map(park13Data.records.map((r) => [String(r.id).replace(/^park13-/, ''), r]));
const excludedRecords = [];
const renderedGameRecordsCount = dataset.buildings.filter((b) => {
  const rawId = String(b.id || '').replace(/^li-/, '');
  const rawBin = String(b.bin || '').replace(/^li-/, '');
  const isEx = excludedSet.has(rawId) || (rawBin && excludedSet.has(rawBin));
  if (isEx) {
    const pRec = park13ByRawId.get(rawId) || park13ByRawId.get(rawBin);
    excludedRecords.push({
      expandedId: b.id,
      bin: b.bin,
      address: b.address,
      name: b.name || undefined,
      zone: b.zone,
      kind: b.kind,
      expandedHeightMeters: b.h,
      replacementOwner: pRec ? pRec.id : 'c02-mapped-parcel',
      replacementHeightMeters: pRec ? +Number(pRec.height).toFixed(3) : undefined,
      reason: pRec ? 'park13-destructible-foreground-owner' : 'c02-mapped-parcel-owner',
      preserveParkOriginal: PRESERVED_PARK_IDS.has(b.id)
    });
  }
  return !isEx;
}).length;

const dsIdSet = new Set(dataset.buildings.map((b) => String(b.bin || b.id).replace(/^li-/, '')));
const park13NotInDataset = park13Data.records
  .filter((r) => !dsIdSet.has(String(r.id).replace(/^park13-/, '')))
  .map((r) => ({ park13Id: r.id, address: r.address, heightMeters: r.height }));

const crosswalk = {
  schemaVersion: '1.0.0',
  generatedAt: new Date().toISOString(),
  sourceTotalBuildings: dataset.buildings.length,
  gameAdapterExcludedCount: excludedRecords.length,
  gameAdapterRenderedCount: renderedGameRecordsCount,
  reconciliationFormula: `${dataset.buildings.length} - ${excludedRecords.length} = ${renderedGameRecordsCount}`,
  preservedC02MappedParcels: vParcels.length,
  preservedTechFreireSchool: 1,
  preservedDistrictParcels: districtBuildings.length,
  preservedPark13TotalRecords: park13Data.records.length,
  park13NotInExpandedDataset: park13NotInDataset,
  protectedReferenceHighlightIds: ['li-1049207', 'li-1049203', 'li-1002344', 'li-1000916', 'li-1003184', 'li-1007541'],
  retiredObsoletePlaceholders: {
    module: 'src/rendering/distant-neighborhood.js',
    suppressionPoint: 'src/rendering/expansion3-game-adapter.js#L83-100',
    policy: 'Visually hides obsolete RC174 procedural box tiers while preserving logical longRange combustion/telemetry hooks'
  },
  groundDatumAlignment: {
    viewerAndPortabilityDatumY: 0,
    gameAdapterRootOffset: [VIEWER_TO_GAME_X, -0.34, VIEWER_TO_GAME_Z],
    expandedBaseTerrainYViewer: -0.24,
    expandedBaseTerrainYGame: -0.58,
    extrusionFoundationBaseYViewer: -0.26
  },
  excludedRecords
};
writeFileSync(path.join(REPO, 'docs/preview13/exclusion-and-owner-crosswalk.json'), JSON.stringify(crosswalk, null, 2));

console.log(JSON.stringify({
  ok: true,
  totalBuildings: dataset.buildings.length,
  catalogRecords: catalog.individuallyReviewedRefinedCount,
  downgradedUnsupportedPhotoClaims: downgradedFakePhotoClaims,
  datasetCompletenessSummary: tierCounts,
  exclusionLedger: `${dataset.buildings.length} - ${excludedRecords.length} = ${renderedGameRecordsCount}`
}, null, 2));
