import {readFileSync} from 'node:fs';
import {runP02} from './preview12-physics-contact-checks.mjs';
const paths=["src/simulation/viewer-parcels.js","src/simulation/meteor-collision.js","src/rendering/park13-expansion.js","src/game.js","broad-street/mapped-data.json","broad-street/park13-integration/park13-GIS-precise-20261127.json","broad-street/park13-integration/park13-southern-20261127.json","broad-street/district.js","src/rendering/park13-breach.js"];
const results=runP02(paths.map(p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')));
for(const result of results)console.log('PASS '+result);
console.log(results.length+' checks passed');
