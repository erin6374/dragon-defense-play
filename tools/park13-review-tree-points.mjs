import {makePark13TreeReviewMap} from './park13-tree-review-map.mjs';
// Offline review only. Input directory is the exact acquisition artifact.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {viewerParcels,schoolGameEnvelope,VIEWER_TO_GAME_X,VIEWER_TO_GAME_Z} from '../src/simulation/viewer-parcels.js';
import {calibratePark13TreeProjection,reviewPark13TreeInventory} from '../broad-street/park13-integration/park13-tree-import.mjs';
const input=process.argv[2];
if(!input)throw Error('Usage: node tools/park13-review-tree-points.mjs <acquisition directory>');
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const root=new URL('../broad-street/park13-integration/',import.meta.url);
const read=name=>json(new URL(name,root));
const [manifest,pilot,realm,south,campus,seam,grid,land]=await Promise.all([
 read('park13-southern-20261127.json'),read('park13-GIS-precise-20261127.json'),
 read('park13-public-realm-20261127.json'),read('park13-southern-realm-full-20261127.json'),
 read('park13-campus-links-20261127.json'),read('park13-diamond-seam-20261127.json'),
 json(new URL('../broad-street/mapped-data.json',import.meta.url)),
 readFile(new URL('../broad-street/public-landscape-review39.mjs',import.meta.url),'utf8')
]);
const provenance=await json(join(input,'campus-tree-point-provenance.json'));
const raw=await readFile(join(input,'campus-tree-points.geojson'));
if(createHash('sha256').update(raw).digest('hex')!==provenance.sha256)throw Error('Tree source hash mismatch');
if(provenance.item!=='30844aba4e1d45f5ac64393210768838'||provenance.inventoryYear!==2025||provenance.renderApproved!==false||
 provenance.source!=='https://services.arcgis.com/6fiE7QkLWSPMd0N5/arcgis/rest/services/trees_data_2025/FeatureServer/0')throw Error('Unexpected tree provenance');
const collection=JSON.parse(raw);
if(collection.features.length!==provenance.inScope)throw Error('Source count mismatch');
const projection=calibratePark13TreeProjection(manifest);
const dx=VIEWER_TO_GAME_X,dz=VIEWER_TO_GAME_Z;
const buildings=viewerParcels(grid.rows).map(p=>({id:p.id,polys:p.polys.map(poly=>poly.map(r=>r.map(([x,z])=>[x-dx,z-dz])))}));
const school=schoolGameEnvelope(grid.rows);
buildings.push({id:'school',polys:[[[[school.minX-dx,school.minZ-dz],[school.maxX-dx,school.minZ-dz],[school.maxX-dx,school.maxZ-dz],[school.minX-dx,school.maxZ-dz],[school.minX-dx,school.minZ-dz]]]]});
buildings.push(...pilot.records,...manifest.records);
const roads=[...realm.roads,...realm.roadJoints,...south.roads,...south.roadJoints,...campus.roads,...campus.roadJoints,...seam.roadSeams];
const sites=land.match(/const TREE_SITES=(.*?);/);
if(!sites)throw Error('Review39 source tree inventory changed');
const existingTrees=JSON.parse(sites[1]).map(([x,z],i)=>({id:'review39-'+i,x,z}));
const options={projection,bounds:{minX:4,maxX:377,minZ:-201,maxZ:-40},buildings,roads,existingTrees,source:provenance.source,sourceDate:new Date(provenance.itemModified).toISOString().slice(0,10)};
const result=reviewPark13TreeInventory(collection,options);
const reverse=reviewPark13TreeInventory({...collection,features:collection.features.slice().reverse()},options);
if(JSON.stringify(reverse)!==JSON.stringify(result))throw Error('Review depends on input order');
const conflicts={};
for(const p of result.held)for(const k of new Set(p.reasons.map(x=>x.split(':')[0])))conflicts[k]=(conflicts[k]??0)+1;
const summary={sourceHash:provenance.sha256,inventoryYear:2025,sourceDateMeaning:'item modification, not observation date',controlPoints:projection.controlPoints,maxResidual:projection.maxResidual,buildingRecords:buildings.length,importedRoadRecords:roads.length,review39TreeRecords:existingTrees.length,received:collection.features.length,candidates:result.candidates.length,held:result.held.length,outside:result.outside.length,conflicts,orderIndependent:true,renderApproved:false,limitations:['Checks mapped footprints and imported road polygons only; legacy procedural roads and other vegetation still require scene audit.','No canopy clearance, measurement-unit validation, license determination or rendering approval.']};
await writeFile(join(input,'campus-tree-placement-review.json'),JSON.stringify({summary,result},null,2));
await writeFile(join(input,'campus-tree-placement-review.html'),makePark13TreeReviewMap({bounds:options.bounds,buildings,roads,existingTrees,result,summary}));
console.log('PARK13_TREE_PLACEMENT_REVIEW '+JSON.stringify(summary));
