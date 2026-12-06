import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FACADES,PUBLIC_REALM} from '../src/rendering/authored-corridor-geometry.mjs';
import {matchFacade,cutFacadeWall,partGeometry,canPlaceRealm,realmGeometry} from '../src/rendering/c02-authored-intake.js';
import {buildColoredExtrusion} from '../src/rendering/expanded-architecture-shell.js';
test('A01 exact source matching and real shell cut',()=>{
 let success=0;
 for(const f of FACADES){
  const b={id:f.id,h:f.sourceHeight,p:f.sourceRing};
  assert.equal(matchFacade(b),f);assert.equal(matchFacade({...b,h:b.h+.01}),null);
  const shell=buildColoredExtrusion(T,b.p,b.h+.26,0x8d5748,0x454849,-.26);
  const cut=cutFacadeWall(T,shell,f);if(!cut){shell.dispose();continue;}
  success++;assert.ok(cut.attributes.position.count>0);
  assert.ok(Array.from(cut.attributes.position.array).every(Number.isFinite));
  const p=cut.attributes.position,n=cut.attributes.normal,top=f.replaceWallSpan.y[1];
  for(let i=0;i<p.count;i+=3){
   const edge=f.origin,t=f.tangent,o=f.outward;
   const on=[i,i+1,i+2].every(j=>Math.abs(n.getY(j))<.01&&Math.abs((p.getX(j)-edge[0])*o[0]+(p.getZ(j)-edge[1])*o[1])<.002&&
    (p.getX(j)-edge[0])*t[0]+(p.getZ(j)-edge[1])*t[1]>=-.002&&
    (p.getX(j)-edge[0])*t[0]+(p.getZ(j)-edge[1])*t[1]<=f.replaceWallSpan.u[1]+.002);
   if(on)assert.ok([i,i+1,i+2].every(j=>p.getY(j)<=.001)||[i,i+1,i+2].every(j=>p.getY(j)>=top-.001),'opaque ground-level wall remained');
  }
  for(const part of f.parts){const geo=partGeometry(T,part,f);assert.equal(geo.attributes.position.count,36);assert.ok(Array.from(geo.attributes.normal.array).every(Number.isFinite));geo.dispose();}
  shell.dispose();cut.dispose();
 }
 assert.ok(success>0);console.log('A01 exact shell cuts',success,'of',FACADES.length);
});
test('A01 realm support, conflict and ground geometry',()=>{
 const site=PUBLIC_REALM[0];
 assert.equal(canPlaceRealm(site,{conflicts:()=>[]},()=>true),null);
 assert.equal(canPlaceRealm(site,{conflicts:()=>[{id:'road'}]},()=>true),'existing footprint or route');
 assert.equal(canPlaceRealm(site,{conflicts:()=>[]},()=>false),'terrain');
 const geo=realmGeometry(T,site);assert.ok(geo.attributes.position.count>0);geo.dispose();
});
