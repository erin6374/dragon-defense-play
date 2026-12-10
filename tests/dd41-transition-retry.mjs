import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createPauloRig} from '../src/dragon/paulo-rig.js';
import {createPauloPoseDriver} from '../src/dragon/paulo-pose-driver.js';
import {collectPauloAnchors,capturePauloTransforms,samplePauloClip} from '../src/dragon/paulo-rig-export.js';
import {createPauloGroundTransition} from '../src/dragon/paulo-ground-transition.js';
const rig=createPauloRig(THREE),parent=new THREE.Group();parent.add(rig.root);
const driver=createPauloPoseDriver(rig),anchors=collectPauloAnchors(rig);
function replay(){driver.reset('hover');const out=[];for(let i=0;i<420;i++){driver.update(1/60,{moving:true,fireAttack:i>60&&i<100,health:i<200?100:40,healthMax:100,impactId:i===200?'hit':undefined,defeated:i>=350});if(i%30===0)out.push(capturePauloTransforms(anchors));}return out;}
assert.deepEqual(replay(),replay(),'retry reproduces complete seeded pose sequence');
for(const kind of ['landing','takeoff']){const make=()=>{const g=createPauloRig(THREE),p=new THREE.Group();p.add(g.root);const tr=createPauloGroundTransition(g,p,{kind});let planted=0;const c=samplePauloClip(g,{name:kind,duration:1,fps:30,initialPose:kind==='landing'?'flight':'idle',driverFactory:createPauloPoseDriver,signals:tr.signals,afterPose:(r,t)=>{tr.afterPose(r,t);planted+=r.legs.filter(l=>l.planted).length;}});g.dispose();assert.ok(planted>0,kind+' actual planted contacts');return c;};assert.deepEqual(make(),make());}
rig.dispose();console.log('PASS deterministic same-rig retry, 420-frame injury/attack/defeat sequence, landing and takeoff IK clip replays');
