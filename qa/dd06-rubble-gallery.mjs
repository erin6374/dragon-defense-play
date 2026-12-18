import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const dir=resolve(process.argv[2]||'qa/dd06-rubble-evidence');
const report=JSON.parse(readFileSync(resolve(dir,'report.json'),'utf8'));
const names={rowhouse:'Brick rowhouse',masonry:'Commercial masonry',timber:'Timber workshop',concrete:'Concrete office',steel:'Steel-frame loft',institutional:'Institutional hall'};
const stages=[['intact','Intact'],['75','75%'],['50','50%'],['25','25%'],['19','Collapse triggered at 19%'],['settled','Settled'],['repaired','Repaired']];
const formats={ground:'Street level',elevated:'Elevated',detail:'Close-up'};
const images=new Set(report.captures);
const pathFor=(profile,version,stage,view)=>[profile,version,stage,view].join('-')+'.jpg';
function frame(profile,version,stage,view,label){
 const path=pathFor(profile,version,stage,view);
 assert.ok(images.has(path),path);
 return `<figure><a href="${path}"><img src="${path}" width="810" height="540" loading="lazy" alt="${names[profile]}, ${label}"></a><figcaption>${label}</figcaption></figure>`;
}
const compare=(p,stage,view)=>`<div class="comparison">${['v2','v3'].map(ver=>frame(p,ver,stage,view,ver.toUpperCase()+' · '+formats[view])).join('')}</div>`;
const cases=Object.entries(report.cases);
const body=cases.map(([profile,versions],index)=>{
 const settled=versions.v3.find(row=>row.stage==='settled');
 const before=versions.v2.find(row=>row.stage==='settled');
 const r=settled.ledger,p=r.render.pieces;
 return `<details name="cases" ${index===0?'open':''}>
 <summary>${names[profile]}</summary>
 <article>
   ${compare(profile,'settled','detail')}
   <p>${r.settled.toFixed(1)} m³ solid component proxy · ${p.coarse} coarse · ${p.intermediate} intermediate · ${p.fine} fine · ${before.views.ground.calls} to ${settled.views.ground.calls} settled street-level draw calls</p>
   <h2>V3 progression</h2>
   ${Object.entries(formats).filter(([key])=>key!=='detail').map(([key,label])=>`<h3>${label}</h3><div class="sequence">${stages.map(([id,title])=>frame(profile,'v3',id,key,title)).join('')}</div>`).join('')}
   <h2>Matched 50% stage</h2>${compare(profile,'50','ground')}
   <h2>Matched collapse onset</h2>${compare(profile,'19','elevated')}
   <h2>Matched settled piles</h2>${compare(profile,'settled','elevated')}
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
<footer><a href="report.json">Replay and performance data</a> · <a href="../DD06-RUBBLE-HANDOFF.md">Integration handoff</a></footer>
</main></html>\n`);
const rows=cases.map(([key])=>`| ${names[key]} | [Close-up](${pathFor(key,'v2','settled','detail')}) | [Close-up](${pathFor(key,'v3','settled','detail')}) | [Street level](${pathFor(key,'v3','settled','ground')}) · [Elevated](${pathFor(key,'v3','settled','elevated')}) |`);
writeFileSync(resolve(dir,'README.md'),`# DD06 rubble render gallery

Open [index.html](index.html) from the checkout to browse the two-camera
progressions. The verified replay data is in [report.json](report.json).

| Archetype | V2 settled | V3 settled | V3 camera pair |
|---|---|---|---|
${rows.join('\n')}

[Review and integration handoff](../DD06-RUBBLE-HANDOFF.md)
`);
