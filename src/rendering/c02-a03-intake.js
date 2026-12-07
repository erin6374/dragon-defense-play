// A03 selective append-only detail intake, using live placement and exact source identity.
import {NEW_PROFILES,ENHANCEMENTS,matchA03} from './authored-corridor-a03.mjs';
import {partBox,partFootprint} from './c02-authored-intake.js';
import {closedRing} from '../simulation/expanded-architecture-intake.js';
export const A03_SOURCE='8667f2884139a760cc20944077d88ac991953aae';
const profiles=new Map([...NEW_PROFILES,...ENHANCEMENTS].map(p=>[p.id,p]));
const enhancements=new Set(ENHANCEMENTS.map(p=>p.id));
const groundRole=r=>/^(entry-|rail-)/.test(r);
const porchRole=r=>/^porch-/.test(r);
export function matchA03Profile(b,prior,priorA02){
 const f=profiles.get(b.id);if(!f||!matchA03(f,b)||f.existingOwnerId!==null||f.occlusionGroup!==b.id)return null;
 if(enhancements.has(b.id)?(!priorA02||!prior||prior.edgeIndex!==f.edgeIndex):!!prior)return null;
 const ring=closedRing(b.p),a=ring[f.edgeIndex],z=ring[f.edgeIndex+1];
 if(!a||!z||Math.hypot(a[0]-f.origin[0],a[1]-f.origin[1])>.001)return null;
 const len=Math.hypot(z[0]-a[0],z[1]-a[1]);if(len<.01||Math.abs((z[0]-a[0])/len-f.tangent[0])>.001||Math.abs((z[1]-a[1])/len-f.tangent[1])>.001)return null;
 return {profile:f,enhancement:enhancements.has(b.id)};
}
export function overlapsBox(a,b,eps=.004){
 return Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX)>eps&&Math.min(a.maxY,b.maxY)-Math.max(a.minY,b.minY)>eps&&Math.min(a.maxZ,b.maxZ)-Math.max(a.minZ,b.minZ)>eps;
}
// New profile is atomic (keep old facade cards if any part fails).
// For additive profiles, all entry/rail/porch elements form one transaction,
// and any remaining stand-alone detail is independently checked.
export function selectA03Parts(match,{clear,support,priorBoxes=[]}){
 const {profile:f,enhancement}=match,groups=new Map(),accepted=[],held=[];
 for(const p of f.parts){
  const key=!enhancement?'new-profile':groundRole(p.role)||porchRole(p.role)?'entry-and-porch':p.id;
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);
 }
 for(const [key,parts] of groups){
  let reason=null;
  for(const p of parts){
   const box=partBox(p,f);
   if(p.occlusionGroup!==f.id||p.size.some(n=>!Number.isFinite(n)||n<=0)){reason='invalid geometry';break;}
   if(!clear(p,f)){reason='live placement conflict';break;}
   if(priorBoxes.some(q=>overlapsBox(box,q))){reason='prior detail overlap';break;}
   if((p.role==='entry-landing'||p.role==='entry-step')&&!support(partFootprint(p,f))){reason='terrain support';break;}
  }
  if(reason)held.push({id:f.id,group:key,reason,parts:parts.length});
  else accepted.push(...parts);
 }
 return {accepted,held};
}
