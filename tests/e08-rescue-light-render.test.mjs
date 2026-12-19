import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as THREE from 'three';
import {createStableLightPool} from '../src/rendering/stable-light-pool.js';

const source=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
const start=source.indexOf('const activeRescueLights=[];'),end=source.indexOf('const helicopterModels=',start);
const actor=(id,x,role='evacuation',phase='ready',y=14)=>({id,role,phase,chopperPos:[x,y,15],landingPoint:[x,0,15]});

test('render synchronization assigns four distinct evacuation lights before support and facade fills; reset retires ownership',()=>{
 const scene=new THREE.Scene(),pool=createStableLightPool(scene,8,()=>new THREE.PointLight(0xffffff,0));
 let actors=[actor('support-near',0,'support'),actor('evac-1',-60),actor('evac-2',-20),actor('evac-3',30),actor('evac-4',70)];
 const context={THREE,explosionLightPool:pool,evacuationChapter:{activeAircraft:()=>actors},
  inspect:()=>pool.lights.filter(l=>l.userData.rescueOwner).map(l=>({id:l.userData.rescueOwner,role:l.userData.rescueRole,kind:l.userData.rescueKind,intensity:l.intensity}))};
 assert.ok(start>=0&&end>start);
 runInNewContext(source.slice(start,end)+'\nthis.sync=syncRescueLightPool;this.release=releaseRescueLights;',context);
 const sceneCount=scene.children.length;
 context.sync({x:0},3,.8);
 assert.equal(pool.activeCount,4);
 assert.deepEqual(context.inspect().map(l=>l.id).sort(),['evac-1','evac-2','evac-3','evac-4']);
 assert.ok(context.inspect().every(l=>l.kind==='primary'&&l.intensity>0));
 context.sync({x:50},4,.8);
 assert.equal(pool.activeCount,4);assert.equal(scene.children.length,sceneCount);
 assert.deepEqual(context.inspect().map(l=>l.id).sort(),['evac-1','evac-2','evac-3','evac-4']);
 // A departure retires the primary slot; the available extra may be support or facade fill.
 actors=actors.filter(a=>a.id!=='evac-3');
 context.sync({x:0},5,.8);
 assert.ok(!context.inspect().some(l=>l.id==='evac-3'));
 assert.ok(pool.activeCount<=4);
 // Existing explosion slots must remain untouched, including their intensity.
 context.release();const blast=pool.acquire();blast.intensity=10;
 context.sync({x:0},6,.8);assert.equal(blast.intensity,10);
 context.release();assert.equal(pool.activeCount,1);assert.equal(blast.intensity,10);
 assert.equal(context.inspect().length,0);assert.equal(scene.children.length,sceneCount);
 pool.release(blast);assert.equal(pool.activeCount,0);
});

test('HUD wave is the global 17-wave campaign index; chapter title retains context',()=>{
 assert.match(source,/setHudText\(document\.getElementById\('wave'\),freeFlightMode\?'∞ SANDBOX':\(isTr\?'TRAIN':wave\+'\/'\+E08_TOTAL_WAVES\)\);/);
 assert.match(source,/mission\?'CH '\+mission\.chapter\+' · '\+mission\.title/);
});
