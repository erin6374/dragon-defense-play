// Focused Preview 12 input contract; real source slices with stubbed DOM and attack effects.
import {readFileSync} from 'node:fs';
function runTests(inputSource,gameSource){
 const check=(condition,msg)=>{if(!condition)throw Error(msg);};
 const {ACTIONS,KEY_BINDINGS,createInputState}=new Function(inputSource.replaceAll('export ','')+'\nreturn {ACTIONS,KEY_BINDINGS,createInputState};')();
 const input=createInputState(),results=[];
 function test(name,fn){fn();results.push(name);}
 test('WASD and arrow aliases release independently',()=>{
  for(const [key,arrow,action] of [['KeyA','ArrowLeft',ACTIONS.LEFT],['KeyD','ArrowRight',ACTIONS.RIGHT],['KeyW','ArrowUp',ACTIONS.UP],['KeyS','ArrowDown',ACTIONS.DOWN]]){
   input.keyDown(key);input.keyDown(arrow);input.keyUp(key);check(input.isDown(action),key+' released alias');input.keyUp(arrow);check(!input.isDown(action),'stuck '+arrow);
  }
 });
 test('repeat and unmatched release are idempotent',()=>{input.keyDown('KeyD');input.keyDown('KeyD');input.keyUp('KeyA');check(input.isDown(ACTIONS.RIGHT),'unexpected release');input.keyUp('KeyD');check(!input.isDown(ACTIONS.RIGHT),'repeat stuck');});
 test('keyboard and two touch pointers share one action without premature release',()=>{input.keyDown('KeyW');input.press(ACTIONS.UP,'mobile:1');input.press(ACTIONS.UP,'mobile:2');input.keyUp('KeyW');input.release(ACTIONS.UP,'mobile:1');check(input.isDown(ACTIONS.UP),'touch 2 lost');input.release(ACTIONS.UP,'mobile:2');check(!input.isDown(ACTIONS.UP),'touch stuck');});
 test('clear empties every action and source',()=>{input.keyDown('KeyD');input.press(ACTIONS.FIRE,'mobile:4');input.clear();check(!input.isDown(ACTIONS.RIGHT)&&!input.isDown(ACTIONS.FIRE),'clear failed');input.keyDown('KeyD');input.keyUp('KeyD');check(!input.isDown(ACTIONS.RIGHT),'old source survived clear');});
 const slice=(from,to)=>{const i=gameSource.indexOf(from),j=gameSource.indexOf(to,i);check(i>=0&&j>i,'missing source region '+from);return gameSource.slice(i,j);};
 const hold=slice('let holdStart=0;','let windActive');
 const events=slice('let gasHolding=false;','const sharedShotGeometry');
 const continueLesson=slice('function continueCampaignLesson()', 'function pollCampaignLesson(');
 function makeTarget(){const handlers=new Map();return {addEventListener(name,fn){if(!handlers.has(name))handlers.set(name,[]);handlers.get(name).push(fn);},emit(name,props={}){for(const fn of handlers.get(name)||[])fn({preventDefault(){},buttons:0,pointerId:1,button:0,pointerType:'mouse',...props});},setPointerCapture(){},releasePointerCapture(){}};}
 function fixture(){
  const win=makeTarget(),doc=makeTarget(),canvas=makeTarget(),buttons={};
  doc.getElementById=id=>buttons[id]??=makeTarget();
  const state=createInputState();
  const get=new Function('window','document','renderer','input','ACTIONS','KEY_BINDINGS','performance',hold+`
   let dragonEnabled=true,freeFlightMode=false,sandboxTool='',t01InspectId=null,dragonStun=0,elapsed=0,fireStreamUntil=0,megaFireBreathUntil=0,rapidFireUntil=0;
   let attacks=0,shots=0,gas=0,pauses=0;
   const campaignOnboarding={current:null,skip(){this.current=null;},continue(){this.current=null;}};
   const CAMPAIGN_LESSONS=['meteor'];
   let paused=false,frontLessonIndex=0;
   function aim(){} const flightBurst={brake(){}};
   function releaseWind(){if(holdOwner!==null){attacks++;cancelBreathHold();}}
   function shoot(){shots++;} function gasAttack(){gas++;} function togglePause(){pauses++;} const profiler={toggle(){}};
   `+continueLesson+events+`
   return {snapshot:()=>({holdOwner,holdStart,gasHolding,activeMouseButtons,attacks,shots,gas,pauses}),campaignOnboarding,input,window,document,canvas:renderer.domElement};`)(win,doc,{domElement:canvas},state,ACTIONS,KEY_BINDINGS,{now:()=>1000});
  return {...get,buttons};
 }
 test('keyboard flight alias through actual listeners',()=>{const f=fixture();f.window.emit('keydown',{code:'KeyD'});f.window.emit('keydown',{code:'ArrowRight'});f.window.emit('keyup',{code:'KeyD'});check(f.input.isDown(ACTIONS.RIGHT),'flight lost');f.window.emit('keyup',{code:'ArrowRight'});check(!f.input.isDown(ACTIONS.RIGHT),'stuck');});
 test('touch movement and keyboard remain independent',()=>{const f=fixture();f.window.emit('keydown',{code:'KeyW'});f.buttons['mobile-up'].emit('pointerdown',{pointerType:'touch',pointerId:5});f.window.emit('keyup',{code:'KeyW'});check(f.input.isDown(ACTIONS.UP),'touch flight lost');f.buttons['mobile-up'].emit('pointercancel',{pointerType:'touch',pointerId:5});check(!f.input.isDown(ACTIONS.UP),'touch flight stuck');});
 test('mouse cancel clears hold without attack',()=>{const f=fixture();f.canvas.emit('pointerdown',{buttons:1});f.window.emit('pointercancel');f.window.emit('mouseup');check(f.snapshot().attacks===0&&f.snapshot().holdOwner===null,'canceled attack');});
 test('mouse normal release triggers once despite compatibility mouseup',()=>{const f=fixture();f.canvas.emit('pointerdown',{buttons:1});f.window.emit('pointerup');f.window.emit('mouseup');check(f.snapshot().attacks===1,'duplicate or missing release');});
 test('touch cancel and lost capture never trigger attacks',()=>{for(const type of ['pointercancel','lostpointercapture']){const f=fixture();const p={pointerType:'touch',pointerId:7};f.buttons['mobile-fire'].emit('pointerdown',p);f.window.emit(type,p);f.buttons['mobile-fire'].emit(type,p);f.buttons['mobile-fire'].emit('pointerup',p);check(f.snapshot().attacks===0&&f.snapshot().holdOwner===null&&!f.input.isDown(ACTIONS.FIRE),type+' unsafe');}});
 test('touch normal release triggers once; global touch release does not consume hold',()=>{const f=fixture(),p={pointerType:'touch',pointerId:7};f.buttons['mobile-fire'].emit('pointerdown',p);f.window.emit('pointerup',p);check(f.snapshot().attacks===0,'global consumed touch');f.buttons['mobile-fire'].emit('pointerup',p);f.buttons['mobile-fire'].emit('lostpointercapture',p);check(f.snapshot().attacks===1,'touch release duplicated');});
 test('unrelated touch cancel and Space release preserve mouse breath',()=>{const f=fixture();f.canvas.emit('pointerdown',{buttons:1});f.window.emit('pointercancel',{pointerType:'touch'});f.window.emit('keyup',{code:'Space'});check(f.snapshot().holdOwner==='mouse','breath lost');f.window.emit('pointerup');check(f.snapshot().attacks===1,'mouse release lost');});
 test('keyboard and right mouse gas holds survive release of either source',()=>{for(const first of ['mouse','key']){const f=fixture();f.window.emit('keydown',{code:'KeyF'});f.canvas.emit('pointerdown',{button:2,buttons:2});if(first==='mouse'){f.window.emit('pointerup',{button:2,buttons:0});check(f.snapshot().gasHolding,'key gas lost');f.window.emit('keyup',{code:'KeyF'});}else{f.window.emit('keyup',{code:'KeyF'});check(f.snapshot().gasHolding,'mouse gas lost');f.window.emit('mouseup',{button:2,buttons:0});}check(!f.snapshot().gasHolding,'gas stuck');}});
 test('blur, hide and pagehide clear all input without firing',()=>{for(const event of ['blur','visibilitychange','pagehide']){const f=fixture();f.window.emit('keydown',{code:'KeyW'});f.canvas.emit('pointerdown',{buttons:1});if(event==='visibilitychange'){f.document.hidden=true;f.document.emit(event);}else f.window.emit(event);check(!f.input.isDown(ACTIONS.UP)&&f.snapshot().holdOwner===null&&f.snapshot().attacks===0,'cleanup '+event);}});
 test('Objective instruction suspends combat controls and keeps pause and Continue bindings',()=>{
  const f=fixture();f.campaignOnboarding.current={id:'meteor',persistent:true};
  f.window.emit('keydown',{code:'KeyW'});f.window.emit('keydown',{code:'Space'});f.window.emit('keydown',{code:'KeyF'});
  f.canvas.emit('pointerdown',{buttons:1});f.buttons['mobile-up'].emit('pointerdown',{pointerType:'touch'});
  check(!f.input.isDown(ACTIONS.UP)&&f.snapshot().holdOwner===null&&!f.snapshot().shots&&!f.snapshot().gas,'control ran during cut');
  let prevented=false;
  f.window.emit('keyup',{code:'Space',preventDefault(){prevented=true;}});
  check(prevented,'Space release can activate a focused button during the cut');
  f.window.emit('keydown',{code:'KeyP'});check(f.snapshot().pauses===1,'pause binding unavailable');
  f.window.emit('keydown',{code:'Enter'});check(!f.campaignOnboarding.current,'Continue binding unavailable');
  f.window.emit('keydown',{code:'KeyW'});check(f.input.isDown(ACTIONS.UP),'flight did not resume');
 });
 return results;
}
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const passed=runTests(read('src/input/actions.js'),read('src/game.js'));
for(const name of passed)console.log('PASS '+name);
console.log(passed.length+'/'+passed.length+' focused input fixtures passed (mocked DOM, not browser QA)');
