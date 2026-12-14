// Historical C19 comparison plus the current approachability contract.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createMeteorEncounter} from '../src/simulation/meteor-encounters.js';
const base='d97451249b9d007c0311559d07059aa675ef2391';
const deliveredC01='7c742f75d38bd4e02a4f4f5c021d7d877302f637';
function runComparison(audit,oldGame,oldFire,newGame,newFire,balance,target){
 const fn=audit.slice(audit.indexOf("function runOpeningAudit("),audit.indexOf("\nconst read=p"));
 const mod=fn.replace("remaining=openingMeteorWave(w).count","remaining=openingMeteorWave(w,mode).count").replace("spawnMeteor(Math.random,openingMeteorWave(wave))","spawnMeteor(Math.random,openingMeteorWave(wave,mode))").replace("initial.remaining===openingMeteorWave(w).count","initial.remaining===openingMeteorWave(w,mode).count").replace("final.roots.length===openingMeteorWave(w).count","final.roots.length===openingMeteorWave(w,mode).count").replace("assert(easy.roots===normal.roots&&hard.roots===normal.roots,'counts');","assert(easy.roots===4&&normal.roots===6&&hard.roots===6,'counts');");
 const run=(s,gs,fs)=>new Function(s+"\nreturn runOpeningAudit;")()(gs,fs,balance,target);
 const before=run(fn,oldGame,oldFire),after=run(mod,newGame,newFire);
 for(const row of before.rows){const x=after.rows.find(z=>z.mode===row.mode&&z.wave===row.wave);if(row.mode!=="easy"&&JSON.stringify(row)!==JSON.stringify(x))throw Error("normal/hard changed");if(row.mode==="easy"&&(x.roots!==[4,6,9,12][x.wave-1]||JSON.stringify(row.firstRoot)!==JSON.stringify(x.firstRoot)))throw Error("easy first root or budget");}
 return {before,after};
}
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const at=(sha,p)=>execFileSync('git',['show',sha+':'+p],{encoding:'utf8',maxBuffer:4*1024*1024});
const result=runComparison(at(base,'tests/preview12-opening-audit.mjs'),at(base,'src/game.js'),at(base,'src/simulation/fireball-balance.js'),at(deliveredC01,'src/game.js'),at(deliveredC01,'src/simulation/fireball-balance.js'),read('src/core/balance.js'),read('src/simulation/meteor-target.js'));
for(const c of result.after.checks)console.log('PASS '+c);
for(const wave of [1,2,3,4]){
 const easy=createMeteorEncounter(wave,'easy',{opening:false}),normal=createMeteorEncounter(wave,'normal',{opening:false});
 assert.equal(easy.barrages.length,2);
 assert.equal(easy.entries.filter(entry=>entry.stage==='parent').length,wave===1?4:6);
 assert.ok(easy.entries[0].speed<normal.entries[0].speed);
 assert.ok(easy.barrages[1].time>normal.barrages[1].time);
}
console.log('PASS M01 Easy opening keeps two barrages, fewer or equal parents, and more time to intercept');
console.log('G05_SOURCE_SUMMARY '+JSON.stringify(result));
