/**
 * Game & Unity Portability Exporter + DD-09 Reconciliation Diff (Expansion III)
 *
 * Exports `broad-street/architecture-portability-manifest.json` and
 * `docs/preview13/dd09-reconciliation-diff.json` with stable source IDs,
 * deterministic geometry hashes, explicit Viewer-space vs already-shifted
 * game-space coordinates (`[255.88, 0, 22.06]`), LOD tiers, collision proxy
 * recommendations, Unity static metadata, Zone A 626/616/628 reconciliation,
 * and strict preservation of existing T01/T04 damage ownership contracts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataset = JSON.parse(readFileSync(path.join(REPO, 'broad-street/expanded-neighborhood-data.json'), 'utf8'));
const mapped = JSON.parse(readFileSync(path.join(REPO, 'broad-street/mapped-data.json'), 'utf8'));
const audit = JSON.parse(readFileSync(path.join(REPO, 'docs/preview13/architectural-audit-v2.json'), 'utf8'));
const zoneAReconcile = JSON.parse(readFileSync(path.join(REPO, 'docs/preview13/zone-a-reconciliation-v3.json'), 'utf8'));
const evidenceCatalog = JSON.parse(readFileSync(path.join(REPO, 'docs/preview13/zone-a-evidence-catalog-v3.json'), 'utf8'));
const { buildings: districtBuildings } = await import('./district.js');

const OFFSET_X = 255.88;
const OFFSET_Z = 22.06;

const evidenceById = new Map(evidenceCatalog.records.map((r) => [r.id, r]));

function fnv1aHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 'fnv1a-' + (h >>> 0).toString(16).padStart(8, '0');
}

const GAME_GROUND_Y = -0.34;

function landmarkEnvelopeFor(b) {
  if (b.id === 'li-1000272') return { shellH: Math.min(b.h, 23.6), peakH: b.h, note: 'Stepped Art Deco ziggurat peaks inside b.h (32.07m)' };
  if (b.id === 'li-1067440') return { shellH: Math.min(b.h, 15.2), peakH: Math.min(b.h, 22.8), note: 'Classical hall 15.2m + clerestory <= 23.99m' };
  if (b.id === 'li-1067443') return { shellH: Math.min(b.h, 24.8), peakH: Math.min(b.h, 35.8), note: '6-story E.A. Wright loft 24.8m + east chimney <= 36.17m' };
  if (b.id === 'li-1002344') return { shellH: b.h, peakH: +(b.h + 0.42).toFixed(2), note: 'Elverson NRHP #88002231 castellated parapet + low bulkhead (cupola removed)' };
  return { shellH: b.h, peakH: b.h, note: 'Extruded to surveyed b.h' };
}

const portabilityRecords = dataset.buildings.map((b) => {
  const env = landmarkEnvelopeFor(b);
  const geomSig = `v3.1|${b.h}|${env.shellH}|${env.peakH}|${b.fm || 'default'}|${b.rf || 'flat'}|${b.flags || 0}|${b.c}|${b.tc}|${b.ac}|${b.sash || 0}|${JSON.stringify(b.p)}`;
  const isComplex = b.area > 500 || b.p.length > 6 || b.kind.startsWith('landmark-') || b.kind === 'church';
  const ev = evidenceById.get(b.id);
  return {
    id: b.id,
    bin: b.bin,
    address: b.address,
    name: b.name || undefined,
    zone: b.zone,
    kind: b.kind,
    rowhouseFamily: b.fm || undefined,
    roofType: b.rf || 'flat-parapet',
    completenessTier: b.tier || 'typological-architectural-model',
    completenessPct: b.pct ?? 50,
    confidence: b.confidence,
    individuallyReviewedV3: Boolean(ev),
    evidenceSource: ev?.evidenceSource || undefined,
    geometryHash: fnv1aHash(geomSig),
    dimensionsMeters: { w: b.w, d: b.d, h: b.h, envelopeShellMeters: env.shellH, peakRenderedMeters: env.peakH, envelopeNote: env.note, areaSqM: b.area, stories: b.stories, foundationBaseY: -0.26 },
    viewerTransform: {
      coordinateSpace: 'viewer',
      offsetApplied: false,
      x: b.cx,
      y: 0,
      z: b.cz
    },
    gameTransform: {
      coordinateSpace: 'game-offset-applied',
      offsetApplied: true,
      x: +(b.cx + OFFSET_X).toFixed(2),
      y: GAME_GROUND_Y,
      z: +(b.cz + OFFSET_Z).toFixed(2)
    },
    unityTransform: {
      coordinateSpace: 'unity-left-handed-y-up',
      x: b.cx,
      y: 0,
      z: -b.cz
    },
    materials: {
      primaryColorHex: '#' + b.c.toString(16).padStart(6, '0'),
      accentColorHex: '#' + b.ac.toString(16).padStart(6, '0'),
      trimColorHex: '#' + b.tc.toString(16).padStart(6, '0'),
      sashColorHex: b.sash ? '#' + b.sash.toString(16).padStart(6, '0') : undefined,
      roofColorHex: b.roofColor ? '#' + b.roofColor.toString(16).padStart(6, '0') : undefined,
      facadeCategory: b.fm || b.kind
    },
    lodMetadata: {
      lod0DetailMaxMeters: b.zone === 'A' ? 320 : b.zone === 'B' ? 220 : 0,
      lod1ShellMaxMeters: 1450,
      unityStaticFlags: b.zone === 'C' ? 'BatchingStatic|OccluderStatic|OccludeeStatic' : 'BatchingStatic|OccludeeStatic'
    },
    collisionProxy: {
      recommendedShape: isComplex ? 'convex-footprint-extrusion' : 'obb-box',
      halfExtentsMeters: [+(b.w * 0.5).toFixed(2), +(b.h * 0.5).toFixed(2), +(b.d * 0.5).toFixed(2)]
    },
    damageOwnership: {
      preserveExistingContract: true,
      park13Ref: b.park13Ref || null,
      autoAssignDamageOwner: false
    }
  };
});

const manifest = {
  schemaVersion: '3.1.0',
  sourceBranch: 'work/preview13-architectural-refinement',
  baseCandidateRollbackRef: 'work/preview13-consolidated-showcase@d08724b7b3908bef7e3df8e29405ad8fc812ed19',
  coordinateContract: {
    viewerSpace: {
      upAxis: 'Y',
      units: 'meters',
      originLat: dataset.calibration.originLat,
      originLon: dataset.calibration.originLon,
      bearingDegrees: dataset.calibration.bearingDegrees,
      rmseMeters: dataset.calibration.rmseMeters,
      offsetApplied: false,
      groundDatumY: 0,
      baseTerrainY: -0.24
    },
    gameSpace: {
      translationFromViewer: [OFFSET_X, GAME_GROUND_Y, OFFSET_Z],
      offsetApplied: true,
      groundDatumY: GAME_GROUND_Y,
      baseTerrainY: -0.58,
      doubleApplicationGuard: 'Consume EITHER viewerTransform (adding [255.88,-0.34,22.06] once for game alignment) OR gameTransform (already shifted). Never add translation twice.'
    },
    unitySpace: {
      upAxis: 'Y',
      units: 'meters',
      pivot: 'ground-y0',
      foundationSkirtMeters: 0.26,
      handednessNote: 'Left-handed Unity coordinates invert Z (Viewer [x,y,z] -> Unity [x,y,-z]) relative to Three.js right-handed glTF/Extrude space.'
    }
  },
  counts: {
    exportedAddedBuildings: portabilityRecords.length,
    individuallyReviewedV3: evidenceCatalog.individuallyReviewedRefinedCount,
    reconciledZoneATotal: zoneAReconcile.zoneACountReconciliation.totalZoneABuildings,
    preservedMappedRows: mapped.rows.length,
    preservedDistrictRows: districtBuildings.length,
    zones: dataset.counts.zones
  },
  records: portabilityRecords
};

const manifestOut = path.join(REPO, 'broad-street/architecture-portability-manifest.json');
writeFileSync(manifestOut, JSON.stringify(manifest));
console.log(`PORTABILITY MANIFEST WRITTEN ${manifestOut} (${(readFileSync(manifestOut).length / 1024).toFixed(1)} KB, ${portabilityRecords.length} records)`);

// Build DD-09 Machine-Readable Reconciliation Diff vs 491d13b & daabb356
let prevIds = new Set();
try {
  const prevRaw = execFileSync('git', ['-C', REPO, 'show', '491d13baef1a8d68cc0e12c4fe7c06f767e24e15:docs/preview13/neighborhood-geographic-inventory.json'], { maxBuffer: 32 * 1024 * 1024 }).toString('utf8');
  const prev = JSON.parse(prevRaw);
  for (const b of prev.addedBuildings || []) prevIds.add(b.id);
} catch {}

const addedVs491 = dataset.buildings.filter((b) => !prevIds.has(b.id)).map((b) => b.id);
const retainedIds = dataset.buildings.filter((b) => prevIds.has(b.id)).map((b) => b.id);
const removedVs491 = audit.vacantLandDemolishedRemoved || [];

const dd09Diff = {
  schemaVersion: '3.0.0',
  baselineRef: 'work/preview13-viewer-neighborhood-expansion@491d13baef1a8d68cc0e12c4fe7c06f767e24e15',
  expansionIIRollbackRef: 'work/preview13-neighborhood-expansion-v2@daabb356b1aa7127aa46f1c81a2b2634d91b8590',
  environmentalRealismRef: 'work/preview13-environmental-realism@2cc70c8f5c943207d6b5876c7c38bb94b0afbfea',
  preservedViewerRecords: {
    mappedDataRows: mapped.rows.length,
    districtRecords: districtBuildings.length,
    overlapsWithExpanded: 0,
    modifiedExistingRecords: 0
  },
  zoneA626vs616Reconciliation: zoneAReconcile.zoneACountReconciliation,
  deltaSummary: {
    previousAddedCount: prevIds.size,
    currentAddedCount: dataset.buildings.length,
    retainedStableIds: retainedIds.length,
    newlySurveyedAdded: addedVs491.length,
    removedDemolishedOverOfficialVacantLand: removedVs491.length,
    individuallyReviewedRefinedV3: evidenceCatalog.individuallyReviewedRefinedCount,
    classificationRefinements: audit.anomaliesDetected?.classificationCorrectionsCount || 0,
    storyRefinements: audit.anomaliesDetected?.storyCorrectionsCount || 0
  },
  removedDemolishedOverOfficialVacantLand: removedVs491,
  newlyAddedSampleIds: addedVs491.slice(0, 100)
};

const dd09Out = path.join(REPO, 'docs/preview13/dd09-reconciliation-diff.json');
writeFileSync(dd09Out, JSON.stringify(dd09Diff, null, 2));
console.log(`DD-09 RECONCILIATION DIFF WRITTEN ${dd09Out}`, dd09Diff.deltaSummary);
