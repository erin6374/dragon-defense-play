import fs from 'node:fs';
import * as THREE from '../vendor/three/build/three.module.js';
import {createPauloRig} from '../src/dragon/paulo-rig.js';
import {createPauloPoseDriver} from '../src/dragon/paulo-pose-driver.js';
import {samplePauloClip,mirrorZTransform} from '../src/dragon/paulo-rig-export.js';
const clips=[['hover',()=>({})],['climb',()=>({moving:true,verticalVelocity:18})],['dive',()=>({moving:true,gliding:true,verticalVelocity:-18})],['brake',()=>({braking:true,horizontalVelocity:12})],['landing',t=>({landing:t>.4,ground:t>.6})],['takeoff',()=>({takingOff:true})],['fire',t=>({fireAttack:t<.5})],['ram',t=>({health:t<.3?100:35,healthMax:100,lives:3,impactId:t>=.3?'ram':undefined})],['defeat',()=>({defeated:true,active:false})],['school',()=>({defeatReason:'school',active:false})]];
const result={schema:'dd41-paulo-local-curves-v1',sourceAxes:{forward:'+X',up:'+Y'},target:'Unity candidate mirror-Z basis; preserve local pivots and validate actual host scale',clips:clips.map(([name,signals])=>{const rig=createPauloRig(THREE);const clip=samplePauloClip(rig,{name,duration:1,fps:30,signals,driverFactory:createPauloPoseDriver});rig.dispose();return {...clip,samples:clip.samples.map(s=>({...s,transforms:s.transforms.map(mirrorZTransform)}))};})};
fs.writeFileSync(process.argv[2]||'paulo-unity-curves.json',JSON.stringify(result));console.log('Exported '+result.clips.length+' clips');
