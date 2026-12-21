// Run from a clean DD03 checkout (or pass its directory). No merge or push.
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]??'.');
const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url)));
const patch=readFileSync(new URL('./intake.patch',import.meta.url));
const git=(args,input)=>{const r=spawnSync('git',args,{cwd:root,input,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||String(r.error));return r.stdout.trim();};
const hash=p=>existsSync(resolve(root,p))?git(['hash-object','--',p]):null;
if(createHash('sha256').update(patch).digest('hex')!==manifest.patchSha256)throw Error('Patch checksum mismatch');
for(const e of manifest.unchangedRequired)if(hash(e.path)!==e.sha)throw Error('Dependency mismatch: '+e.path);
for(const e of manifest.files)if(hash(e.path)!==e.input)throw Error('Intake preimage mismatch: '+e.path);
git(['apply','--check','--whitespace=nowarn','-'],patch);
git(['apply','--whitespace=nowarn','-'],patch);
for(const e of manifest.files)if(hash(e.path)!==e.output)throw Error('Postimage mismatch: '+e.path);
console.log('DD06 intake verified: '+manifest.files.length+' exact output blobs; no commit or push.');
