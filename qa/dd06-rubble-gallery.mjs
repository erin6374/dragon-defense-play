import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const dir=resolve(process.argv[2]||'qa/dd06-rubble-evidence');
const report=JSON.parse(readFileSync(resolve(dir,'report.json'),'utf8'));
const pair=report.pair??['v2','v3'];
const [beforeVersion,afterVersion]=pair;
const refined=afterVersion==='refined';
const versionNames=refined?['Published V3','Refined V3']:['V2','V3'];
const handoff=refined?'DD06-GEM09-HANDOFF.md':'DD06-RUBBLE-HANDOFF.md';
const {width,height}=report.dimensions??{width:810,height:540};
const names={rowhouse:'Brick rowhouse',masonry:'Commercial masonry',timber:'Timber workshop',concrete:'Concrete office',steel:'Steel-frame loft',institutional:'Institutional hall'};
const stages=[['intact','Intact'],['75','75%'],['50','50%'],['25','25%'],['19','Collapse triggered at 19%'],['settled','Settled'],['repaired','Repaired']];
const formats={ground:'Street level',elevated:'Elevated',detail:'Close-up'};
const images=new Set(report.captures);
const pathFor=(profile,version,stage,view)=>[profile,version,stage,view].join('-')+'.jpg';
function frame(profile,version,stage,view,label){
 const path=pathFor(profile,version,stage,view);
 assert.ok(images.has(path),path);
 return `<figure><a href="${path}"><img src="${path}" width="${width}" height="${height}" loading="lazy" alt="${names[profile]}, ${label}"></a><figcaption>${label}</figcaption></figure>`;
}
const labels={...formats,breach:'Breach close-up','night-breach':'Night breach','night-detail':'Night close-up',opposite:'Opposite side'};
const compare=(p,stage,view)=>`<div class="comparison">${pair.map((ver,i)=>frame(p,ver,stage,view,versionNames[i]+' · '+labels[view])).join('')}</div>`;
function sequence(profile,version,view){
 return `<div class="sequence">${stages.map(([id,title])=>frame(profile,version,id,view,title)).join('')}</div>`;
}
function settlement(profile){
 if(!report.settlement?.[profile])return '';
 return `<h2>Settlement at half-second intervals</h2>${pair.map((version,i)=>`
 <h3>${versionNames[i]}</h3><div class="sequence">${report.settlement[profile][version].map((_,index)=>
  frame(profile,version,'settlement',index,(index*.5).toFixed(1)+' s')).join('')}</div>`).join('')}`;
}
const cases=Object.entries(report.cases);
const body=cases.map(([profile,versions],index)=>{
 const settled=versions[afterVersion].find(row=>row.stage==='settled');
 const before=versions[beforeVersion].find(row=>row.stage==='settled');
 const r=settled.ledger,p=r.render.pieces;
 return `<details name="cases" ${index===0?'open':''}>
 <summary>${names[profile]}</summary>
 <article>
   ${compare(profile,'settled','detail')}
   <p>${r.settled.toFixed(1)} m³ solid component proxy · ${p.coarse} coarse · ${p.intermediate} intermediate · ${p.fine} fine · ${before.views.ground.calls} to ${settled.views.ground.calls} settled street-level draw calls</p>
   <h2>${versionNames[1]} progression</h2>
   ${Object.entries(formats).filter(([key])=>key!=='detail').map(([key,label])=>`<h3>${label}</h3>${sequence(profile,afterVersion,key)}`).join('')}
   ${refined?`<h2>${versionNames[0]} progression</h2>${sequence(profile,beforeVersion,'ground')}`:''}
   <h2>Matched 50% stage</h2>${compare(profile,'50',refined?'breach':'ground')}
   ${refined?`<h3>Opposite side at 50%</h3>${compare(profile,'50','opposite')}
      <h3>Night breach at 25%</h3>${compare(profile,'25','night-breach')}`:''}
   <h2>Matched collapse onset</h2>${compare(profile,'19','elevated')}
   <h2>Matched settled piles</h2>${compare(profile,'settled','elevated')}
   ${refined?`<h3>Night close-up</h3>${compare(profile,'settled','night-detail')}`:''}
   ${settlement(profile)}
 </article></details>`;
}).join('\n');
writeFileSync(resolve(dir,'index.html'),`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DD06 rubble comparisons</title>
<style>
:root {color-scheme:dark;--base:#171b1b;--panel:#222827;--line:#38423f;--text:#e6ebe7;--sub:#b6c4be;--accent:#b1d2bc;font:16px/1.45 system-ui,sans-serif}
* {box-sizing:border-box}
body {margin:0;background:var(--base);color:var(--text)}
main {max-width:1280px;margin:auto;padding:32px clamp(14px,4vw,42px) 56px}
h1 {font-size:clamp(1.7rem,4vw,3.1rem);margin:0 0 6px}
h2 {font-size:1.3rem;margin:26px 0 9px}
h3 {font-size:1rem;font-weight:600;margin:16px 0 7px;color:var(--sub)}
p {color:var(--sub);margin:8px 0 20px}
a {color:var(--accent)}
details {border:1px solid var(--line);border-radius:6px;margin:10px 0;background:var(--panel)}
summary {padding:14px 16px;cursor:pointer;font-weight:650}
article {padding:0 14px 18px}
figure {margin:0;min-width:0}
img {display:block;width:100%;height:auto;background:#111}
figcaption {color:var(--sub);padding:5px 0 0;font-size:.86rem}
.comparison {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.sequence {display:grid;grid-auto-flow:column;grid-auto-columns:minmax(175px,1fr);overflow:auto;gap:8px;padding-bottom:6px}
footer {padding-top:20px;font-size:.88rem}
</style>
<main>
<header><h1>DD06 rubble comparisons</h1>
<p>Matched Chromium renders of six generic game buildings. The 19% input triggers complete collapse under the existing integrity rule.</p></header>
${body}
<footer><a href="report.json">Replay and performance data</a> · <a href="../${handoff}">Integration handoff</a></footer>
</main></html>\n`.replace(/[ \t]+$/gm,''));
const rows=cases.map(([key])=>`| ${names[key]} | [Close-up](${pathFor(key,beforeVersion,'settled','detail')}) | [Close-up](${pathFor(key,afterVersion,'settled','detail')}) | [Street level](${pathFor(key,afterVersion,'settled','ground')}) · [Elevated](${pathFor(key,afterVersion,'settled','elevated')}) |`);
writeFileSync(resolve(dir,'README.md'),`# DD06 rubble render gallery

Open [index.html](index.html) from the checkout to browse the two-camera
progressions. The verified replay data is in [report.json](report.json).

| Archetype | ${versionNames[0]} settled | ${versionNames[1]} settled | After camera pair |
|---|---|---|---|
${rows.join('\n')}

[Review and integration handoff](../${handoff})
`);
