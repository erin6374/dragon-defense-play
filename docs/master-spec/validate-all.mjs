// Run from repository root: node docs/master-spec/validate-all.mjs
// Dependency-free aggregate runner; no game execution.
import {readFileSync} from 'node:fs';
import {selfTest,loadBundle} from './validate-spec.mjs';
import {checkSelfTests} from './validate-contract.mjs';
import {selfTestGap} from './validate-gap-review.mjs';
import {runReferenceFixtures} from './reference-physics.mjs';
try {
 const base=loadBundle();
 const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
 const dec=read('decision-register.json'),router=read('agent-routing.json'),gate=read('release-gate-snapshot.json'),readiness=read('spec-readiness.json'),later=read('later-directives.json'),backlog=read('development-backlog.json');
 const checks={metadata:selfTest(base),contract:checkSelfTests({...base,dec,router,gate,readiness}),gap:selfTestGap({...base,dec,router,gate,ready:readiness,later,backlog}),reference:runReferenceFixtures()};
 const ok=Object.values(checks).every(x=>x.ok===true);
 console.log(JSON.stringify({ok,checks,release_certified:false},null,2));process.exitCode=ok?0:1;
} catch(e){console.error(e);process.exitCode=1;}
