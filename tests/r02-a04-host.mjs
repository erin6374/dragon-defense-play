import * as T from '../vendor/three/build/three.module.js';
import {FACADES,PUBLIC_REALM,boxMesh} from '../src/rendering/authored-corridor-geometry.mjs';
import {ROWHOUSE_DETAILS,COMMERCIAL_DETAILS} from '../src/rendering/authored-corridor-a02.mjs';
import {NEW_PROFILES,ENHANCEMENTS} from '../src/rendering/authored-corridor-a03.mjs';
import {A04} from '../src/rendering/authored-corridor-a04.mjs';
import {getA04B,compileBatches} from '../src/rendering/authored-corridor-a04b.mjs';
import {getA04C,testA04CHandoff} from '../src/rendering/authored-corridor-a04c.mjs';
import {createR02Host} from '../src/rendering/r02-a04-host.mjs';
import {testR01ArchitectureIntake} from '../src/rendering/authored-corridor-r01-intake.mjs';

export function runR02HostTests(T){
 const groupsByPhase={'A01':FACADES,'A02':[...ROWHOUSE_DETAILS,...COMMERCIAL_DETAILS],'A03':[...NEW_PROFILES,...ENHANCEMENTS],'A01-realm':PUBLIC_REALM};
 const records=[...A04.replacements,...getA04B().groups,...getA04C().groups];
 let checks=0,disposed=0;
 const check=(ok,msg)=>{checks++;if(!ok)throw Error(msg);};
 const geo=positions=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(Float32Array.from(positions),3));const old=g.dispose.bind(g);g.dispose=()=>{disposed++;old();};return g;};
 const fixture=r=>{
   const frame=groupsByPhase[r.priorPhase].find(f=>f.id===r.sourceId);
   if(!frame)throw Error('missing frame '+r.id);
   const part=frame.parts[r.priorPartIndex],raw=boxMesh(part,r.sourceGround?null:frame);
   const priorGeo=geo(raw.indices.flatMap(i=>raw.positions.slice(i*3,i*3+3)));
   return {phase:r.priorPhase,frame,part,priorGeo,nearWest:false,clear:()=>true,realmAdmitted:!!r.sourceGround,terrainTopWorld:r.sourceGround?r.sourceGround.top-.34-.015:null};
 };
 // Exercise every exact source replacement with a constructed prior geometry witness.
 const host=createR02Host({T}),phaseCounts={};let triangles=0;
 for(const r of records){
   const f=fixture(r),groups=new Map(),ticket=host.prepare(f);
   check(ticket!==null,'prepare '+r.id);
   check(groups.size===0,'detached '+r.id);
   const before=disposed;
   check(host.commit(ticket,groups,f.priorGeo),'commit '+r.id);
   check(disposed===before+1,'prior disposed once '+r.id);
   const replacement=[...groups.values()].flat();
   check(replacement.every(g=>g.userData.occlusionGroup===(r.sourceGround?null:r.sourceId)&&g.attributes.position.count%3===0),'owner/vertices '+r.id);
   check(replacement.every(g=>g.attributes.position.count===g.attributes.color.count&&g.attributes.position.count===g.attributes.normal.count),'attribute parity '+r.id);
   triangles+=replacement.reduce((n,g)=>n+g.attributes.position.count/3,0);
   phaseCounts[r.priorPhase]=(phaseCounts[r.priorPhase]||0)+1;
   host.merged(replacement);for(const g of replacement)g.dispose();
 }
 const s=host.stats();
 check(s.replaced===records.length&&s.pending===0&&s.held.length===0,'full replacement coverage');
 check(s.interiorHeld===23,'interior held');
 check(s.triangles===triangles,'triangle accounting');
 check(s.verifiedPriorSpans===records.length&&s.priorDisposed===records.length,'verified span and prior disposal');
 check(s.geometryAllocated===s.geometryMerged+s.geometryReleased&&s.geometryMerged>0,'resource transfer balanced');
 const r=records[0],m=new Map([['existing',[]]]);
 for(const mutate of [f=>({...f,clear:()=>false}),f=>({...f,protectedOwner:true}),f=>({...f,nearWest:null}),f=>({...f,part:{...f.part}})]){
   const h=createR02Host({T}),f=fixture(r),b=disposed;
   check(h.prepare(mutate(f))===null,'reject invalid evidence');check(disposed===b&&m.size===1,'prior remains');f.priorGeo.dispose();
 }
 const badVertex=fixture(r),vb=disposed;badVertex.priorGeo.attributes.position.array[0]+=.02;
 check(createR02Host({T,records:[r]}).prepare(badVertex)===null&&disposed===vb,'corrupt actual vertex rejected; prior retained');badVertex.priorGeo.dispose();
 const wrongFrame=fixture(r),wf=disposed;wrongFrame.frame={...wrongFrame.frame,origin:[0,0]};
 check(createR02Host({T,records:[r]}).prepare(wrongFrame)===null&&disposed===wf,'wrong frame rejected');wrongFrame.priorGeo.dispose();
 const realm=records.find(g=>g.sourceGround),rf=fixture(realm),rd=disposed;
 check(createR02Host({T,records:[realm]}).prepare({...rf,terrainTopWorld:null})===null&&disposed===rd,'absent measured terrain rejected');
 check(createR02Host({T,records:[realm]}).prepare({...rf,terrainTopWorld:-.2})===null&&disposed===rd,'incorrect measured terrain rejected');rf.priorGeo.dispose();
 const fail=createR02Host({T,records:[r],compile(){throw Error('injected compile');}}),f=fixture(r),before=disposed;
 check(fail.prepare(f)===null&&disposed===before,'compile fail retains prior');f.priorGeo.dispose();
 let allocated=0;const partial=createR02Host({T,records:[r],compile(rs,bm){const c=compileBatches(rs,bm);return {...c,batches:[c.batches[0],{...c.batches[0],id:'injection-second'}]};},allocate(d){if(++allocated===2)throw Error('injected allocation');return geo(d.position);}}),p=fixture(r),d=disposed;
 check(partial.prepare(p)===null&&allocated===2&&disposed===d+1,'partial allocation cleaned, prior retained');p.priorGeo.dispose();
 const pending=createR02Host({T,records:[r],allocate:d=>geo(d.position)}),q=fixture(r),ticket=pending.prepare(q),pendingGroups=new Map();
 check(pending.commit(ticket,pendingGroups,q.priorGeo),'pending commit');const n=pending.stats().pending,b=disposed;
 pending.dispose();check(disposed===b+n&&pending.stats().pending===0,'abort pending resources');pending.dispose();check(disposed===b+n,'idempotent disposal');
 const adapter=testA04CHandoff(),lifecycle=testR01ArchitectureIntake();
 return {checks,phaseCounts,triangles,replaced:s.replaced,interiorHeld:s.interiorHeld,adapterChecks:adapter.checks,lifecycleChecks:lifecycle.checks,verifiedPriorSpans:s.verifiedPriorSpans,allocated:s.geometryAllocated,merged:s.geometryMerged,released:s.geometryReleased};
}
console.log('R02_HOST_TESTS',JSON.stringify(runR02HostTests(T)));
