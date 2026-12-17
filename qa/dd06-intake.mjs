import {execFileSync as exec} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const base='de9f1626ecd02a16e2c44c6d28a6b4a15639f79a';
const paths='src/rendering/park13-expansion.js src/rendering/park13-breach.js src/rendering/park13-fragments.js src/rendering/parcel-damage-mask.js src/rendering/viewer-building-fit.js src/rendering/viewer-city-models.js src/rendering/structural-city.js src/rendering/opposite-frontage-destruction.js src/simulation/interior-profiles.js src/simulation/legacy-building-damage.js src/simulation/frontage-rubble.js tests/park13-integration-audit.mjs'.split(' ');
const run=(cwd,cmd,...args)=>exec(cmd,args,{cwd,maxBuffer:100*1024*1024});
const git=(...args)=>run('.', 'git',...args);
const cwd=mkdtempSync(resolve('../DD06-replay-'));
console.log(cwd);
git('archive','--format=tar','-o',cwd+'/base.tar',base);
run(cwd,'tar','-xf','base.tar');
const patch=git('diff','--binary',base,'HEAD','--',...paths);
writeFileSync('qa/dd06-intake.patch',patch);
for(const args of [['--check'],[]])run(cwd,'git','apply','--no-index',...args,resolve('qa/dd06-intake.patch'));
for(const path of paths)assert.equal(readFileSync(cwd+'/'+path,'utf8').replaceAll('\r',''),git('show','HEAD:'+path).toString());
for(const path of git('ls-files','qa/dd06*','tests/dd06-*.test.mjs').toString().trim().split('\n')){
 if(/\.(json|mjs)$/.test(path)&&!path.includes('evidence/'))writeFileSync(cwd+'/'+path,readFileSync(path));
}
const node=(...args)=>run(cwd,process.execPath,'--import','./qa/dd06-register.mjs',...args);
assert.deepEqual(node('qa/dd06-coverage.mjs'),Buffer.from(readFileSync('qa/dd06-coverage.json','utf8').replaceAll('\r','')));
console.log(node('--test','tests/dd06-*.mjs','tests/a09-exposed-interiors.mjs','tests/a10-interior-visibility.mjs','tests/preview13-legacy-damage.mjs','tests/t01-destruction.mjs','tests/park13-integration-audit.mjs').toString());
