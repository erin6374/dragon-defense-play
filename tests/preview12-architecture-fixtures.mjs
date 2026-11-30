// Proposed Preview 12 architecture-side data contract; not a game runtime test.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const fixture=JSON.parse(readFileSync(new URL('docs/preview12/architecture-fixtures.json',root),'utf8'));
const raw=fixture.sourcePaths.map(path=>{const bytes=readFileSync(new URL(path,root));const sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');if(sha!==fixture.sourceBlobs[path])throw Error('Pinned source changed: '+path);return bytes.toString('utf8');});
function verify(f,raw){
 const primary=JSON.parse(raw[0]).rows, district=JSON.parse(raw[1].match(/^export const buildings=(.*?);/s)[1]), expansion=raw.slice(2,4).flatMap(x=>JSON.parse(x).records);
 const ids=[...primary.map(r=>String(r.id)),...district.map((r,i)=>`district-${i}`),...expansion.map(r=>r.id)];
 const results=[];const check=(name,ok)=>{results.push({name,pass:!!ok});if(!ok)throw Error(name)};
 const close=(a,b)=>Math.abs(a-b)<1e-7;const [dx,,dz]=f.transform.viewerToGameTranslation;
 check("source record counts",primary.length===f.counts.primary&&district.length===f.counts.legacyDistrict&&expansion.length===f.counts.expansion);
 check("unique namespace IDs",ids.length===f.counts.allMetadata&&new Set(ids).size===ids.length);
 check("primary string IDs with explicit non-BIN exception",primary.every(r=>typeof r.id==="string")&&JSON.stringify(primary.filter(r=>!/^\d+$/.test(r.id)).map(r=>r.id).sort())===JSON.stringify(f.primaryNonBinIds.slice().sort()));
 check("legacy index mapping",district.every((r,i)=>{const m=f.legacyDistrictMapping[i];return m.runtimeId===`district-${i}`&&m.sourceIndex===i&&m.sourceName===r[2]&&m.sourceHeight===r[1]}));
 check("original non-school count",primary.filter(r=>!r.school&&r.polys?.length).length+district.length===f.counts.originalNonSchool);
 check("expansion IDs/BINs",expansion.every(r=>r.id===`park13-${r.bin}`)&&new Set(expansion.map(r=>r.bin)).size===expansion.length);
 check("held BIN excluded",f.held.every(bin=>!expansion.some(r=>r.bin===bin)));
 check("expansion finite positive heights",expansion.every(r=>Number.isFinite(r.height)&&r.height>0));
 check("expansion finite closed rings",expansion.every(r=>r.polys.length&&r.polys.every(p=>p.length&&p.every(g=>g.length>=4&&g.every(pt=>pt.length===2&&pt.every(Number.isFinite))&&g[0].every((v,i)=>v===g.at(-1)[i])))));
 check("expansion replacement eligibility",expansion.every(r=>r.replaceable===true&&!r.provisionalOnly));
 check("translation constants match source",Number(raw[4].match(/VIEWER_TO_GAME_X\s*=\s*([\d.]+)/)[1])===dx&&Number(raw[4].match(/VIEWER_TO_GAME_Z\s*=\s*([\d.]+)/)[1])===dz);
 const school=primary.find(r=>r.school);
 check("school source center anchor",school.id===f.schoolAnchor.id&&school.x===f.schoolAnchor.viewerXZ[0]&&school.z===f.schoolAnchor.viewerXZ[1]&&close(school.x+dx,f.schoolAnchor.gameXZ[0])&&close(school.z+dz,f.schoolAnchor.gameXZ[1]));
 const inside=(x,z,ring)=>{let result=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)result=!result}return result};
 const contains=(r,x,z)=>r.polys.some(([outer,...holes])=>inside(x,z,outer)&&!holes.some(h=>inside(x,z,h)));
 for(const s of f.fixtures){const r=expansion.find(r=>r.id===s.id);
 check(s.id+" identity and source height",r?.address===s.address&&close(r.height,s.height)&&JSON.parse(raw[f.sourcePaths.indexOf(s.source)]).records.some(x=>x.id===s.id));
 const pts=r.polys.flat(2),xs=pts.map(p=>p[0]+dx),zs=pts.map(p=>p[1]+dz),bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 check(s.id+" world bounds",bounds.every((v,i)=>close(v,s.worldBoundsXZ[i])));
 check(s.id+" nonempty footprint area",r.polys.some(p=>Math.abs(p[0].slice(1).reduce((sum,pt,i)=>sum+p[0][i][0]*pt[1]-pt[0]*p[0][i][1],0))>1e-6));
 let sample=null;for(let i=1;i<20&&!sample;i++)for(let j=1;j<20&&!sample;j++){const x=bounds[0]+(bounds[1]-bounds[0])*i/20-dx,z=bounds[2]+(bounds[3]-bounds[2])*j/20-dz;if(contains(r,x,z)&&expansion.filter(q=>contains(q,x,z)).length===1)sample=[x,z]}
 check(s.id+" unique interior sample among expansion footprints",!!sample);
 }
 return results;
}
const results=verify(fixture,raw);
console.log(JSON.stringify({scope:'metadata and independent placement samples only',passed:results.length,results},null,2));
