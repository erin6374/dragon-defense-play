// Run from Explorer checkout: node audit-canonical-environment.mjs <restored-checkout>
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {auditEnvironment,compareCanonicalShells,RESTORATION_PIN} from './environment-compatibility.mjs';
const root=process.argv[2];if(!root)throw Error('Supply the independently accepted restored checkout directory');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const raw=readFileSync(resolve(root,'handoff/showcase-restoration-crosswalk.json'));
const dataset=readFileSync(resolve(root,'broad-street/expanded-neighborhood-data.json'));
if(blob(raw)!==RESTORATION_PIN.crosswalkBlob||blob(dataset)!==RESTORATION_PIN.datasetBlob||createHash('sha256').update(dataset).digest('hex')!==RESTORATION_PIN.datasetSha256)throw Error('Restoration input hash mismatch; no admission');
const pack=JSON.parse(readFileSync(fileURLToPath(new URL('./expanded-shells.json',import.meta.url)),'utf8'));
const registry=auditEnvironment(JSON.parse(raw),pack);
const parity=compareCanonicalShells(JSON.parse(dataset),pack,registry);if(!parity.exactSourceParity)throw Error('canonical shell parity failed');
console.log(JSON.stringify({pin:RESTORATION_PIN,sourceFilesVerified:true,...registry.summary,sourceParity:parity},null,2));
