// Optional T01 sandbox presentation; never changes damage or campaign state.
import {T01_BAYS,T01_IDS,T01_ADDITIONAL_IDS} from './t01-destruction-kit.js';
import {VIEWER_TO_GAME_X as DX,VIEWER_TO_GAME_Z as DZ} from '../simulation/viewer-parcels.js';
export function t01InspectionPose(record){
 const s=T01_BAYS[record.id];if(!s)return null;
 const [a,b,c,d]=s.bay,x=(a+b)/2+DX,z=(c+d)/2+DZ,span=Math.max(b-a,d-c,10);
 // Preserve street-facing rowhouse orientation. For large footprints use
 // the closest exterior z crossing at the bay center rather than looking
 // through the entire campus from a fixed side. Geometry-only heuristic.
 const localX=(a+b)/2,localZ=(c+d)/2,edges=[];
 for(const [outer] of record.polys)for(let i=1;i<outer.length;i++){const [u,v]=outer[i-1],[p,q]=outer[i];if((u<=localX&&p>localX)||(p<=localX&&u>localX))edges.push(v+(q-v)*(localX-u)/(p-u));}
 const nearPlus=Math.min(Infinity,...edges.filter(v=>v>localZ).map(v=>v-localZ)),nearMinus=Math.min(Infinity,...edges.filter(v=>v<localZ).map(v=>localZ-v));
 const direction=s.type==='rowhouse'?(record.address.includes('PARK AVE')?1:-1):(nearPlus<nearMinus?1:-1);
 const boundary=direction>0?nearPlus:nearMinus,offset=Number.isFinite(boundary)?Math.max(span*1.2+4,boundary+span*.95+4):span*1.65+4;
 return {x,z,direction,position:[x+span*.22,Math.min(24,record.height*.72+span*.5),z+direction*offset],target:[x,record.height*.32,z]};
}
export function chooseT01Strike(record,trace){
 const s=T01_BAYS[record?.id];if(!s)return null;
 const [a,b,c,d]=s.bay,pose=t01InspectionPose(record);
 function scan(bounds,steps){
  const [loX,hiX,loZ,hiZ]=bounds;let best=null;
  for(let i=1;i<steps;i++)for(let j=1;j<steps;j++){
   const x=loX+(hiX-loX)*i/steps+DX,z=loZ+(hiZ-loZ)*j/steps+DZ;
   const hit=trace({x,y:80,z},{x,y:.7,z});
   if(hit?.kind!=='expansion'||hit.building?.id!==record.id)continue;
   // Favor highest actual roof/shell contact, then bay-local placement.
   // The first actual impact should be near the inspection-facing facade,
   // not hidden at the center of a deep roof. Subsequent hits still seek
   // the highest surviving shell contact, preserving owner selection.
   const intact=(hit.building.damage??0)===0,aimZ=intact?(pose.direction>0?d+DZ:c+DZ):pose.z;
   const score=hit.point.y*4-Math.hypot(x-pose.x,z-aimZ)*(intact?.65:.06);
   if(!best||score>best.score)best={x,z,score};
  }
  return best;
 }
 const local=scan([a,b,c,d],9);if(local)return local;
 const pts=record.polys.flat(2),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
 return scan([Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],16);
}
export function installT01Controls(doc,records,{focus,drop,street}){
 const toolbar=doc.getElementById('dd-sandbox-toolbar');if(!toolbar)return null;
 // Keep the focused building visible: the legacy toolbar collapses to a
 // narrow side panel only while the T01 inspection camera is active.
 const style=doc.createElement('style');style.textContent='#dd-sandbox-toolbar.t01-inspection{left:12px;top:106px;transform:none;width:min(245px,calc(100vw - 24px));max-height:calc(100vh - 136px);overflow:auto;padding:6px;justify-content:flex-start}#dd-sandbox-toolbar.t01-inspection > :not(#dd-t01-controls){display:none!important}#dd-sandbox-toolbar.t01-inspection #dd-t01-controls{width:100%;box-sizing:border-box;justify-content:flex-start}#dd-sandbox-toolbar.t01-inspection #dd-t01-owner{width:100%;max-width:100%!important}#dd-sandbox-toolbar:not(.t01-inspection) .t01-focused-only{display:none!important}';doc.head.append(style);
 const compact=on=>toolbar.classList.toggle('t01-inspection',!!on);
 const activate=id=>{if(focus(id))compact(true);};
 const strike=(id,size)=>{if(drop(id,size))compact(true);};
 new MutationObserver(()=>{if(toolbar.hidden)compact(false);}).observe(toolbar,{attributes:true,attributeFilter:['hidden']});
 const wrap=doc.createElement('div');wrap.id='dd-t01-controls';wrap.style.cssText='display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:4px;border:1px solid #63829b;border-radius:6px;background:#142437;';
 const select=doc.createElement('select');select.id='dd-t01-owner';select.setAttribute('aria-label','Neighborhood destruction building');select.style.cssText='max-width:190px;background:#152840;color:white;padding:4px;border:1px solid #4a759c;border-radius:5px;';
 for(const [label,ids] of [['Original 12 buildings',T01_IDS.slice(0,12)],['New destruction sites',T01_ADDITIONAL_IDS]]){const group=doc.createElement('optgroup');group.label=label;for(const id of ids){const r=records.find(r=>r.id===id);if(!r)continue;const o=doc.createElement('option');o.value=id;o.textContent=r.address+' · '+T01_BAYS[id].type;group.append(o);}select.append(group);}
 const button=(id,label,fn)=>{const b=doc.createElement('button');b.id=id;b.type='button';b.className='dd-tb-btn';b.textContent=label;b.addEventListener('click',fn);return b;};
 const status=doc.createElement('output');status.id='dd-t01-status';status.style.cssText='color:#dceaff;font-size:11px;min-width:100px;';status.textContent='T01 preview';
 const inspect=button('dd-t01-focus','Inspect building',()=>activate(select.value));
 const small=button('dd-t01-small','Small meteor',()=>strike(select.value,1.35));
 const large=button('dd-t01-large','Large meteor',()=>strike(select.value,3.6));
 const back=button('dd-t01-street','Street view',()=>{street();compact(false);});
 const repair=button('dd-t01-repair','Repair block',()=>{doc.getElementById('dd-tb-repair')?.click();activate(select.value);});repair.classList.add('t01-focused-only','success');
 const exit=button('dd-t01-exit','Exit sandbox',()=>{compact(false);doc.getElementById('dd-tb-exit')?.click();});exit.classList.add('t01-focused-only','danger');
 status.setAttribute('aria-live','polite');
 select.addEventListener('change',()=>activate(select.value));
 wrap.append(select,inspect,small,large,back,repair,exit,status);
 toolbar.prepend(wrap);
 function update(id,damage){const n=Math.round(damage*100);if(status.dataset.owner===id&&status.dataset.damage===String(n))return;status.dataset.owner=id;status.dataset.damage=String(n);status.textContent=n===100?'Collapsed · rubble remains':'Damage: '+n+'%';}
 return {update};
}
