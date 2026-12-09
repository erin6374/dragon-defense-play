import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createPauloRig} from '../src/dragon/paulo-rig.js';
import {createPauloPoseDriver} from '../src/dragon/paulo-pose-driver.js';
import {collectPauloAnchors,capturePauloTransforms,mirrorZTransform,samplePauloClip} from '../src/dragon/paulo-rig-export.js';
const create=()=>createPauloRig(THREE);
const rig=create(),anchors=collectPauloAnchors(rig);
assert.ok(anchors.length>=30);
for(const a of anchors)if(a.parent)assert.equal(a.node.parent,anchors.find(p=>p.id===a.parent).node,a.id);
const neutral=capturePauloTransforms(anchors);
for(const t of neutral){assert.ok([...t.translation,...t.rotation,...t.scale].every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...t.rotation)-1)<1e-5);const m=mirrorZTransform(mirrorZTransform(t));for(const k of ['translation','rotation','scale'])assert.ok(t[k].every((v,i)=>Math.abs(v-m[k][i])<1e-7));}
const sequences=[
 ['climb',t=>({moving:true,verticalVelocity:18,horizontalVelocity:12})],
 ['dive',t=>({moving:true,gliding:true,verticalVelocity:-18,horizontalVelocity:28})],
 ['bank',t=>({turning:true,steer:t<.5?1:-1,horizontalVelocity:t<.5?18:-18})],
 ['landing',t=>({landing:t>.4,ground:t>.6,verticalVelocity:t>.6?0:-10})],
 ['takeoff',t=>({takingOff:t<.5,moving:true,verticalVelocity:12})],
 ['breath',t=>({windCharging:t<.3,windGust:t>=.3&&t<.6,moving:true})],
 ['impact',t=>({moving:true,health:t<.4?100:30,healthMax:100,lives:3,impactId:t>=.4?'ram1':undefined})],
 ['regeneration',t=>({health:25+t*5,healthMax:100,lives:3,regenerating:true})],
 ['defeat',t=>({defeated:true,active:false})],
 ['school',t=>({defeatReason:'school',active:false})]
];
for(const [name,signals] of sequences){
 const a=create(),b=create();const opts={name,duration:1,fps:30,signals,driverFactory:createPauloPoseDriver};
 const c=samplePauloClip(a,opts),d=samplePauloClip(b,opts);assert.deepEqual(c,d,name+' repeatability');
 assert.equal(c.samples.length,31);assert.equal(c.samples.at(-1).time,1);
 for(const s of c.samples)for(const t of s.transforms){assert.ok([...t.translation,...t.rotation,...t.scale].every(Number.isFinite),name);assert.ok(Math.abs(Math.hypot(...t.rotation)-1)<1e-5,name);}
 assert.notDeepEqual(c.samples[0].transforms,c.samples.at(-1).transforms,name+' motion');
 a.dispose();b.dispose();
}
assert.throws(()=>samplePauloClip(rig,{fps:0,driverFactory:createPauloPoseDriver}),RangeError);
rig.dispose();console.log('PASS DD41 10 real procedural rig clips, hierarchy, finite transforms, reflection and deterministic sampling');
