import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const base='de9f1626ecd02a16e2c44c6d28a6b4a15639f79a';
const predecessor='6b242278b71e42f20b1c216830a0ef51a02ca6cf';
const dirs=resolve(process.argv[2]||'qa-output/dd06-v3');
mkdirSync(dirs,{recursive:true});
const root=mkdtempSync(resolve(dirs,'snapshot-'));
const run=(cwd,name,...args)=>execFileSync(name,args,{cwd,maxBuffer:100*1024*1024});
const git=(...args)=>run('.', 'git',...args);
const str=(data)=>data.toString().replaceAll('\r\n','\n');
const source=str(git('rev-parse','HEAD')).trim();
assert.equal(str(git('merge-base',predecessor,source)).trim(),predecessor);
const v2=str(git('show',predecessor+':qa/dd06-intake.patch'));
const paths=[...v2.matchAll(/^diff --git a\/(\S+) b\//gm)].map(r=>r[1]);
paths.push('src/rendering/rubble-realism.js','src/simulation/rubble-material-ledger.js');
assert.equal(paths.length,new Set(paths).size);
console.log('Snapshot',root);
console.log('Source',source,'AG',base,'runtime/test paths',paths.length);
const archive=resolve(root,'.dd06-ag-base.tar'),patch=resolve(dirs,'dd06-rubble-intake.patch');
try{
 git('archive','--format=tar','-o',archive,base);
 run(root,'tar','-xf',archive);
}finally{rmSync(archive,{force:true});}
writeFileSync(patch,git('diff','--binary',base,source,'--',...paths));
for(const args of [['--check'],[]])execFileSync('git',['apply','--no-index',...args,patch],{
 cwd:root,env:{...process.env,GIT_CEILING_DIRECTORIES:dirs}
});
for(const path of paths)assert.equal(str(readFileSync(resolve(root,path))),str(git('show',source+':'+path)),path);
for(const path of str(git('ls-tree','-r','--name-only',predecessor,'--','qa','tests')).trim().split('\n')){
 if(/^qa\/dd06[-a-z]+\.(json|mjs)$/.test(path)||/^tests\/dd06-.*\.test\.mjs$/.test(path)){
  writeFileSync(resolve(root,path),readFileSync(path));
 }
}
writeFileSync(resolve(root,'tests/dd06-rubble-realism.test.mjs'),readFileSync('tests/dd06-rubble-realism.test.mjs'));
const node=(...args)=>run(root,process.execPath,'--import','./qa/dd06-register.mjs',...args);
assert.equal(str(node('qa/dd06-coverage.mjs')),str(readFileSync('qa/dd06-coverage.json')));
const tests=node('--test','tests/dd06-*.mjs','tests/a09-exposed-interiors.mjs','tests/a10-interior-visibility.mjs',
 'tests/preview13-legacy-damage.mjs','tests/t01-destruction.mjs','tests/park13-integration-audit.mjs',
 'tests/e08-rubble-utilities.test.mjs');
writeFileSync(resolve(dirs,'regression.txt'),tests);
console.log(str(tests));
console.log('Runtime patch',patch);
