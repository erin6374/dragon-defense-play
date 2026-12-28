// Exercise actual host poll, projection and release callbacks with a virtual pad.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from './vendor/three/build/three.module.js';
import {createGamepadInput} from './src/input/gamepad.js';
import {ACTIONS,createInputState} from './src/input/actions.js';
import {steerAim} from './src/dragon/fc15-flight.js';
const host=readFileSync('src/game.js','utf8');
function part(a,b){
 const start=host.indexOf(a),end=host.indexOf(b,start);
 assert(start>=0&&end>start);return host.slice(start,end);
}
const make=Function('THREE','input','ACTIONS','createGamepadInput','steerAim',`
 const camera=new THREE.PerspectiveCamera(56,16/9,.1,6000);
 camera.position.set(0,0,181);camera.updateMatrixWorld();
 const getBreathMouthWorld=v=>v.set(0,0,15);
 const document={hidden:false,hasFocus:()=>true},active=true,cinematicActive=false,canUsePauloManeuvers=()=>true;
 const gamepadStatus={},activeMouseButtons=0,cancelGasHold=()=>{};
 const releases=[],pad={index:0,id:'Xbox',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const readGamepads=()=>pad.connected?[pad]:[];
 let padOnline=false,holdOwner=null,aim=null;
 function startBreathHold(owner){holdOwner=owner}
 function cancelBreathHold(){holdOwner=null}
 function aimFromScreen(x,y){aim=[x,y]}
 function releaseWind(){releases.push(aim);cancelBreathHold()}
 ${part('let padHeading=null','function aim(e)')}
 ${part('const gamepad=createGamepadInput(input,',"window.addEventListener('blur',()=>gamepad.clear()")}
 ${part('function update(dt){\n const padConnected=', ' if(active&&!paused&&!campaignOnboarding.current&&!centerCityActive())')}
 }
 return {pad,update,releases};`);
let errors=0,cases=0;
for(const hz of [30,60,120])for(const axis of [2,3])for(const sign of [-1,1]){
 const input=createInputState(),{pad,update,releases}=make(THREE,input,ACTIONS,createGamepadInput,steerAim);
 const tick=()=>update(1/hz);
 tick();pad.axes[axis]=sign;pad.buttons[6].value=1;pad.buttons[7].value=1;tick();
 pad.axes[axis]=-sign;pad.buttons[6].value=0;tick();tick();
 assert.equal(releases.length,1);assert(input.isDown(ACTIONS.FIRE));
 if(releases[0][axis-2]*(axis===2?-sign:sign)<=0)errors++;
 cases++;
 pad.buttons[6].value=1;tick();pad.connected=false;tick();
 assert.equal(releases.length,1);assert(!input.isDown(ACTIONS.FIRE));
}
console.log({cases,staleAim:errors});assert.equal(errors,0);
