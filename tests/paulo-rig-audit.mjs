import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createPauloRig} from '../src/dragon/paulo-rig.js';
import {PAULO_POSES} from '../src/dragon/paulo-animation-intent.js';
import {samplePauloRig,assertPauloRig} from '../qa/paulo-rig-audit.mjs';
const result=samplePauloRig(THREE,createPauloRig,PAULO_POSES);
assertPauloRig(assert,result);
console.log('PASS shared Paulo rig audit '+JSON.stringify({poses:result.visits.length,earlyHitRecoil:result.earlyHitRecoil,lateHitRecoil:result.lateHitRecoil,seekHitRecoil:result.seekHitRecoil}));
const rig=createPauloRig(THREE);
const snapshot=()=>[rig.root.position.toArray(),rig.root.rotation.toArray(),rig.head.rotation.toArray(),...rig.wings.map(w=>w.shoulder.rotation.toArray())];
for(const pose of PAULO_POSES){
 rig.seekPose(.4,pose,1);const first=snapshot();
 rig.seekPose(.8,'fire',-1);rig.seekPose(.4,pose,1);
 assert.deepEqual(snapshot(),first,pose+' seek is independent of prior state');
}
rig.dispose();
console.log('PASS deterministic seek across all 13 poses');
