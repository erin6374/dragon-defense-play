/**
 * Neighborhood Expansion III — Zone A 626 vs 616 Reconciliation & Geometry Audit
 *
 * Reconciles the Checkpoint 2 (626) vs Final Expansion II (616) vs Total Zone A (628)
 * counts, identifies missed landmarks (Shusterman Hall, Alliance for Progress, small
 * churches), and catalogs party walls vs exposed street/alley elevations and ground/rail
 * continuity defects prior to Expansion III architectural refinements.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataset = JSON.parse(readFileSync(path.join(REPO, 'broad-street/expanded-neighborhood-data.json'), 'utf8'));

const zoneA = dataset.buildings.filter((b) => b.zone === 'A');
const zoneAChurches = zoneA.filter((b) => b.kind === 'church');
const zoneAAccessories = zoneA.filter((b) => b.kind === 'accessory');
const zoneATemplated = zoneA.filter((b) => b.kind !== 'church' && b.kind !== 'accessory');

const missedLandmarks = dataset.buildings.filter((b) =>
  (b.kind === 'institutional' && b.area < 450 && /HALL|CENTER|CHAPEL|TEMPLE|ACADEMY/i.test(b.name || '')) ||
  (b.kind === 'school' && b.area < 350 && b.area >= 120) ||
  (b.kind === 'church' && b.h < 7.0)
).map((b) => ({
  id: b.id,
  address: b.address,
  name: b.name,
  zone: b.zone,
  kind: b.kind,
  h: b.h,
  area: b.area
}));

const bridgeRails = (dataset.railways || []).filter((r) => r.bridge);
const broadCrossingBridges = bridgeRails.filter((r) => Math.min(r.z0, r.z1) <= 12 && Math.max(r.z0, r.z1) >= -12);

const reconciliation = {
  schemaVersion: '3.0.0',
  generatedAt: new Date().toISOString(),
  expansionIICandidateRef: 'work/preview13-neighborhood-expansion-v2@daabb356b1aa7127aa46f1c81a2b2634d91b8590',
  expansionIICheckpoint2Ref: '4b7805a47aa8686010bce0c849e8eb4a9db1f4c5',
  zoneACountReconciliation: {
    totalZoneABuildings: zoneA.length,
    checkpoint2Count_626: {
      count: zoneATemplated.length + zoneAChurches.length,
      explanation: 'At commit 4b7805a4, populateBuildingTemplates() emitted rowhouse/trim openings onto the 10 Zone A churches (616 + 10 = 626), while skipping the 2 Zone A accessory parcels (li-1004896, li-1008734).'
    },
    finalExpansionIICount_616: {
      count: zoneATemplated.length,
      explanation: 'At commit daabb356, commit added `if (isMonumentLandmark) continue;` inside populateBuildingTemplates() to stop rowhouse windows from overlapping church stained-glass lancets. That excluded the 10 Zone A churches from zoneARefinedCount (626 - 10 = 616), even though all 10 Zone A churches were reconstructed in neighborhood-landmarks-v2.mjs.'
    },
    expansionIIIReconciledTotal_628: {
      templatedAndCorridorZoneA: zoneATemplated.length,
      monumentChurchZoneA: zoneAChurches.length,
      refinedAccessoryZoneA: zoneAAccessories.length,
      totalZoneARefined: zoneATemplated.length + zoneAChurches.length + zoneAAccessories.length,
      churchIds: zoneAChurches.map((b) => ({ id: b.id, address: b.address, name: b.name })),
      accessoryIds: zoneAAccessories.map((b) => ({ id: b.id, address: b.address, name: b.name }))
    }
  },
  geometricAndVisualDefectsFound: {
    missedLandmarkCandidates: missedLandmarks,
    militaryAcademySolidWallFence: {
      id: 'li-1002344',
      issue: 'neighborhood-landmarks-v2.mjs rendered 2.1m solid black boxes around 2118-60 N 13th St instead of open wrought-iron pickets on a stone curb with brick piers.'
    },
    uptownTheaterGenericShell: {
      id: 'li-1000272',
      issue: '2240-48 N Broad St lacked stepped Art Deco terracotta corner pilasters, chevron frieze, UPTOWN blade lettering, recessed marquee soffit, and office window mullions.'
    },
    northBroadStationAndViaduct: {
      id: 'li-1067440',
      bridgeSegmentsTotal: bridgeRails.length,
      broadCrossingBridgeSegments: broadCrossingBridges.length,
      issue: '2601 N Broad St lacked triangular classical pediment, arched portico portal, and steel plate-girder viaduct + stone abutments under elevated tracks crossing Broad St.'
    },
    terrainElevationGap: {
      baseTerrainY: -0.24,
      buildingBaseY: 0,
      issue: 'baseTerrain at y=-0.24 left 0.24m vertical drop outside central aerial tiles and open-space patches.'
    },
    sidewalkCornerGaps: {
      issue: 'Flanking sidewalk strips terminated without corner curb returns, leaving dark asphalt gaps at cross-street intersections.'
    },
    westBroadPropClearance: {
      issue: 'Uniform x-stepped lamp posts and trees on z=+6.6..+6.8 risked sitting near angled/set-forward building edges without polygon clearance filtering.'
    }
  }
};

writeFileSync(path.join(REPO, 'docs/preview13/zone-a-reconciliation-v3.json'), JSON.stringify(reconciliation, null, 2));
console.log('ZONE A RECONCILIATION WRITTEN:', JSON.stringify(reconciliation.zoneACountReconciliation, null, 2));
