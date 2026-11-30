// Run once architecture A01 manifest is available locally.
import {readFileSync} from 'node:fs';
import {runChecks} from './preview12-physics-checks.mjs';
import {validateBuilding,createBuildingState} from '../src/simulation/building-components.js';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const load=(s,n)=>new Function(s.replace(/\bexport\s+(?=(?:const|function)\b)/g,'')+'\nreturn {'+n.join(',')+'};')();
const extract=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);if(start<0||end<0)throw Error('Source extraction marker missing');return s.slice(start,end);};
const fixtures=JSON.parse(read(process.argv[2]||'docs/preview12/architecture-fixtures.json'));
const records=[...new Set(fixtures.fixtures.map(f=>f.source))].flatMap(p=>JSON.parse(read(p)).records);
const deps={validateBuilding,createBuildingState,...load(extract(read('src/simulation/viewer-parcels.js'),'function insideRing','// Swept side contacts'),['containsParcel']),...load(extract(read('src/rendering/park13-expansion.js'),'export function park13DamageHeight','// User-supplied oblique'),['park13DamageHeight']),fixtures,records};
const results=runChecks(deps);for(const name of results)console.log('PASS '+name);console.log(results.length+' checks passed');
