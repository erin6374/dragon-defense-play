// C19 comparison using pinned G04 source audit; mock renderer, not browser.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base='d97451249b9d007c0311559d07059aa675ef2391';
function runComparison(audit,oldGame,oldFire,newGame,newFire,balance,target){
 const fn=audit.slice(audit.indexOf("function runOpeningAudit("),audit.indexOf("\nconst read=p"));
 const mod=fn.replace("remaining=openingMeteorWave(w).count","remaining=openingMeteorWave(w,mode).count").replace("spawnMeteor(Math.random,openingMeteorWave(wave))","spawnMeteor(Math.random,openingMeteorWave(wave,mode))").replace("initial.remaining===openingMeteorWave(w).count","initial.remaining===openingMeteorWave(w,mode).count").replace("final.roots.length===openingMeteorWave(w).count","final.roots.length===openingMeteorWave(w,mode).count").replace("assert(easy.roots===normal.roots&&hard.roots===normal.roots,'counts');","assert(easy.roots===4&&normal.roots===6&&hard.roots===6,'counts');");
 const run=(s,gs,fs)=>new Function(s+"\nreturn runOpeningAudit;")()(gs,fs,balance,target);
 const before=run(fn,oldGame,oldFire),after=run(mod,newGame,newFire);
 for(const row of before.rows){const x=after.rows.find(z=>z.mode===row.mode&&z.wave===row.wave);if(row.mode!=="easy"&&JSON.stringify(row)!==JSON.stringify(x))throw Error("normal/hard changed");if(row.mode==="easy"&&(x.roots!==[4,6,9,12][x.wave-1]||JSON.stringify(row.firstRoot)!==JSON.stringify(x.firstRoot)))throw Error("easy first root or budget");}
 return {before,after};
}
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const old=p=>execFileSync('git',['show',base+':'+p],{encoding:'utf8',maxBuffer:4*1024*1024});
const result=runComparison(old('tests/preview12-opening-audit.mjs'),old('src/game.js'),old('src/simulation/fireball-balance.js'),read('src/game.js'),read('src/simulation/fireball-balance.js'),read('src/core/balance.js'),read('src/simulation/meteor-target.js'));
for(const c of result.after.checks)console.log('PASS '+c);
console.log('G05_SOURCE_SUMMARY '+JSON.stringify(result));
