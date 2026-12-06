import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createShowcaseAtmosphere} from '../src/rendering/showcase-atmosphere.js';
import {createUrbanLifeRealism} from '../src/rendering/showcase-urban-halos.js';
test('camera aperture tracks actual aspect, zoom, yaw and altitude; shader callback restored',()=>{
 const a=createShowcaseAtmosphere(T), c=new T.PerspectiveCamera(52,16/9,1,1600);
 c.position.set(19,54,114);c.lookAt(0,24,-8);a.update(c);
 const low=a.snapshot();c.aspect=9/16;c.zoom=1.2;c.updateProjectionMatrix();c.position.y=75;c.lookAt(50,24,-8);a.update(c);
 const high=a.snapshot();assert.ok(high.projection[0]<low.projection[0]);assert.notDeepEqual(high.forward,low.forward);assert.equal(high.eye[3],1);
 c.position.y=92;a.update(c);assert.equal(a.snapshot().eye[3],0);
 const m=new T.MeshStandardMaterial(),original=m.onBeforeCompile;a.patch(m,'masonry',true);assert.equal(a.snapshot().patched,1);assert.notEqual(m.onBeforeCompile,original);a.dispose();assert.equal(m.onBeforeCompile,original);m.dispose();
});
test('urban halo overlay does not mutate shared vehicle, parked or rescue visual state',()=>{
 const scene=new T.Scene(),c=new T.PerspectiveCamera(),u=createUrbanLifeRealism(scene,{enabled:true});
 const root=new T.Group();root.userData.headlightBeam={visible:true};root.position.set(0,0,-3);
 const car={root,length:4,emergency:true,police:true,braking:true};
 const parked={root:new T.Group(),destroyed:true};parked.root.visible=false;
 const heli={root:new T.Group(),crashing:true};heli.root.userData.rotorBlurDisc={material:{uniforms:{uOpacity:{value:.7}}}};
 u.update(.05,{camera:c,darkness:1,cars:[car],parkedCars:[parked],helicopters:[heli]});
 assert.ok(u.stats().activeHalos>0);assert.equal(root.userData.headlightBeam.visible,true);assert.equal(parked.root.visible,false);assert.equal(heli.root.userData.rotorBlurDisc.material.uniforms.uOpacity.value,.7);
 u.setEnabled(false);assert.equal(u.root.visible,false);assert.equal(u.warmupObjects().length,0);u.dispose();assert.equal(scene.children.length,0);
});
