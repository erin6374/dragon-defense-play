import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createShowcaseAtmosphere} from '../src/rendering/showcase-atmosphere.js';

test('actual Three camera view projects off-center Paulo into the local aperture and clears on inspection',()=>{
 const controller=createShowcaseAtmosphere(THREE);
 const camera=new THREE.PerspectiveCamera(52,16/9,.1,2000);
 camera.position.set(19,34,114);camera.lookAt(0,24,-8);camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
 for(const world of [new THREE.Vector3(-40,5,15),new THREE.Vector3(40,26,15)]){
  controller.update(camera,{focusWorld:world});
  const focus=controller.snapshot().focus,ndc=world.clone().project(camera);
  assert.equal(focus[3],1);assert.ok(focus[2]>0);
  assert.ok(Math.abs(focus[0]-ndc.x)<1e-6&&Math.abs(focus[1]-ndc.y)<1e-6);
 }
 controller.update(camera,{});assert.deepEqual(controller.snapshot().focus,[0,0,0,0]);
});
test('material and retained outline use the same local sightline uniforms and bounded depth',()=>{
 const controller=createShowcaseAtmosphere(THREE);
 const surface=controller.patch(new THREE.MeshStandardMaterial(),'masonry',true),outline=controller.createOutlineMaterial();
 const shader=()=>({uniforms:{},vertexShader:'#include <common>\n#include <worldpos_vertex>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\ngl_FragColor = vec4( outgoingLight, diffuseColor.a );'});
 const a=shader(),b=shader();surface.onBeforeCompile(a);outline.onBeforeCompile(b);
 assert.equal(a.uniforms.uExp3CorridorFocus,b.uniforms.uExp3CorridorFocus);
 for(const s of [a,b]){
  assert.match(s.fragmentShader,/along < uExp3CorridorFocus.z/);
  assert.match(s.fragmentShader,/eyeWedge = max\(eyeWedge, localWedge\)/);
 }
 surface.dispose();outline.dispose();controller.dispose();
});
