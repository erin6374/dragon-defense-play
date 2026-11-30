// Offline, explicit visual approval. Never infers approval from a CI pass.
// Usage: node qa/park13-visual-review.mjs <exact SHA> <artifact directory> <output.html> [--linked-images]
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const groups=[
 ['north','North end: imported footprint placement, scale, retained foreground, and no duplicate buildings',['north']],
 ['central','Central neighborhood: school context, building alignment, pavement continuity',['central']],
 ['south','Southern area: scope-appropriate massing, footprint and height; flag missing reference-backed detail',['south']],
 ['campus','Campus: building relationships, paths, road access and visible facade limitations',['campus']],
 ['street-seams','All five rear street ties plus broad view: continuous pavement, no obsolete parallel strips',['street-seams','rear-cumberland','rear-york','rear-dauphin','rear-susquehanna','rear-diamond']],
 ['damage-repair','Same parcel intact, breached and repaired; local damage, visible interior and exact restoration',[]]
];
function reviewPlan(source,report){
 if(!/^[a-f0-9]{40}$/.test(source)||report?.source!==source||report.passed!==true||!Array.isArray(report.errors)||report.errors.length||report.runs?.length!==2)throw Error('Exact passing paired browser evidence required');
 const modes=[false,true].map(enabled=>{
  const matching=report.runs.filter(r=>r.enabled===enabled);
  if(matching.length!==1||!matching[0].school||matching[0].parcels!==122||(enabled?matching[0].expansion?.buildings!==165:matching[0].expansion!==null))throw Error('Invalid runtime mode or geometry');
  return matching[0];
 });
 const views=modes.map((r,i)=>{
  const prefix=i?'expansion':'baseline',map=new Map();
  if(!Array.isArray(r.visualViews))throw Error('Missing visual inventory');
  for(const v of r.visualViews){if(map.has(v.name)||v.file!==prefix+'-view-'+v.name+'.png')throw Error('Invalid or duplicate visual inventory');map.set(v.name,v.file);}
  return map;
 });
 return groups.map(([name,criterion,names])=>{
  const files=name==='damage-repair'?['intact','damaged','repaired'].map(n=>'expansion-damage-'+n+'.png'):names.flatMap(n=>views.map(v=>v.get(n)));
  if(files.some(f=>typeof f!=='string'||!/^[a-z0-9-]+\.png$/.test(f)))throw Error('Missing review image: '+name);
  if(name==='damage-repair'&&(!Array.isArray(modes[1].damageViews?.files)||!files.every(f=>modes[1].damageViews.files.includes(f))))throw Error('Missing damage review inventory');
  return {name,criterion,files};
 });
}
function testPlan(){
 const source='a'.repeat(40);
 const all=groups.flatMap(g=>g[2]);
 const fixture={source,passed:true,errors:[],runs:[false,true].map(enabled=>({enabled,school:true,parcels:122,expansion:enabled?{buildings:165}:null,visualViews:all.map(name=>({name,file:(enabled?'expansion':'baseline')+'-view-'+name+'.png'})),damageViews:{files:['intact','damaged','repaired'].map(n=>'expansion-damage-'+n+'.png')}}))};
 let checks=0;
 const check=(ok)=>{checks++;if(!ok)throw Error('Review self-test failed: '+checks);};
 const plan=reviewPlan(source,fixture);check(plan.length===6);check(plan.flatMap(g=>g.files).length===23);
 for(const mutate of [r=>r.source='b'.repeat(40),r=>r.passed=false,r=>r.errors.push('error'),r=>r.runs.pop(),r=>r.runs[1].expansion.buildings=164,r=>r.runs[0].visualViews.pop(),r=>r.runs[0].visualViews.push(r.runs[0].visualViews[0]),r=>r.runs[1].visualViews[0].file='../bad.png',r=>r.runs[1].damageViews.files.pop()]){
  const copy=JSON.parse(JSON.stringify(fixture));mutate(copy);let rejected=false;try{reviewPlan(source,copy);}catch{rejected=true;}check(rejected);
 }
 return checks;
}

if(process.argv[2]==='--self-test'){console.log('PARK13_VISUAL_REVIEW_SELF_TEST '+testPlan());process.exit(0);}
const [source,dir,out,mode,...extra]=process.argv.slice(2);
if(!dir||!out||!/^[a-f0-9]{40}$/.test(source??'')||(mode!==undefined&&mode!=='--linked-images')||extra.length)throw Error('Usage: node qa/park13-visual-review.mjs <exact SHA> <artifact directory> <output.html> [--linked-images]');
const root=resolve(dir),linked=mode==='--linked-images';
if(linked&&dirname(resolve(out))!==root)throw Error('Linked review HTML must be beside its verified PNG files');
const raw=await readFile(resolve(root,'report.json'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const report=JSON.parse(raw);
const plan=reviewPlan(source,report);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sections=[],evidence=[];
for(const group of plan){
 const images=[],files=[];
 for(const file of group.files){
  const png=await readFile(resolve(root,file));
  if(png.length<1000||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Not a rendered PNG: '+file);
  const hash=digest(png);files.push({file,sha256:hash});
  const imageSource=linked?file:'data:image/png;base64,'+png.toString('base64');
  images.push('<figure><img loading="lazy" src="'+esc(imageSource)+'" alt="'+esc(file)+'"><figcaption>'+esc(file)+'</figcaption></figure>');
 }
 evidence.push({name:group.name,files});
 sections.push('<section><h2>'+esc(group.name)+'</h2><p>'+esc(group.criterion)+'</p><div class="images">'+images.join('')+'</div><label>Decision <select data-decision="'+esc(group.name)+'"><option value="">Not reviewed</option><option value="approve">Approve within pilot scope</option><option value="reject">Needs correction</option></select></label><label>Review notes <textarea data-notes="'+esc(group.name)+'" rows="3" placeholder="Describe observed defects or why the view meets its criterion."></textarea></label></section>');
}
const meta={source,reportSHA256:digest(raw),views:evidence};
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dragon Defense Preview 11 visual review</title><style>body{font:16px system-ui;margin:0;background:#101722;color:#e8eef5}main{max-width:1400px;margin:auto;padding:24px}section{background:#192432;border:1px solid #405164;padding:20px;margin:16px 0;border-radius:10px}h1,h2{margin-top:0}h2{text-transform:capitalize}.images{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:12px}figure{margin:0}img{width:100%;display:block}figcaption{font-size:13px;color:#b3c1d4}label{display:block;margin:12px 0}input,textarea,select,button{font:inherit;padding:8px;color:inherit;background:#111b27;border:1px solid #607188;border-radius:4px}textarea{display:block;width:95%;margin-top:6px}button{cursor:pointer;background:#254c70}button:disabled{opacity:.5;cursor:not-allowed}code{overflow-wrap:anywhere}p{line-height:1.45}</style><main><h1>Dragon Defense · Preview 11 visual review</h1><p>Exact candidate: <code>'+source+'</code></p><p>Review the actual renders. This pilot uses provisional GIS massing, not photo-exact facades. Do not approve unresolved defects. No decision is preselected. The exported JSON is a review record, not release certification.</p><label>Reviewer <input id="reviewer" autocomplete="off" placeholder="Reviewer name or role"></label>'+sections.join('')+'<button id="export" disabled>Export visual.json</button> <span id="status"></span></main><script>const meta='+JSON.stringify(meta).replace(/</g,'\\u003c')+';const reviewer=document.getElementById("reviewer"),button=document.getElementById("export"),status=document.getElementById("status");function decisions(){return meta.views.map(v=>{const d=document.querySelector("[data-decision="+v.name+"]").value,n=document.querySelector("[data-notes="+v.name+"]").value.trim();return {name:v.name,decision:d,notes:n,approved:d==="approve",evidence:v.files.map(f=>f.file+" sha256:"+f.sha256).join("; "),files:v.files}})}function refresh(){const rows=decisions();const count=rows.filter(r=>r.decision&&r.notes).length;button.disabled=!reviewer.value.trim()||count!==rows.length;status.textContent=count+" / "+rows.length+" reviewed; notes required for each."}document.addEventListener("input",refresh);document.addEventListener("change",refresh);button.onclick=()=>{refresh();if(button.disabled)return;const rows=decisions();const payload={source:meta.source,reportSHA256:meta.reportSHA256,reviewer:reviewer.value.trim(),reviewedAt:new Date().toISOString(),approved:rows.every(r=>r.approved),views:rows};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+"\\n"],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="visual.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};refresh();</script></html>';
await writeFile(resolve(out),html);
console.log(JSON.stringify({source,output:resolve(out),groups:plan.length,images:plan.flatMap(g=>g.files).length,linkedImages:linked,approved:false,reportSHA256:meta.reportSHA256}));
