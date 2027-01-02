import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./live.js',import.meta.url),'utf8');
const vector={toArray:()=>[11,23,15]};
let callback,frame,blob;
const fixture={URLSearchParams,location:{search:'?dd04live=1'},addEventListener:(key,fn)=>callback=fn,
 requestAnimationFrame:fn=>{frame=fn;return 1},cancelAnimationFrame:()=>frame=null,
 URL:{createObjectURL:b=>{blob=b;return 'blob:'}},Blob,setTimeout(){},performance:{now:()=>0},
 document:{hasFocus:()=>true,createElement:()=>({click(){}})},GAME_VERSION:'fixture',wave:17,
 active:true,paused:false,padOnline:true,readGamepads:()=>[{connected:true,mapping:'standard',id:'omit-me',buttons:Array(8).fill({value:.9}),axes:[1,0,0,1]}],
 gamepad:{stick:{x:1,y:0}},padHeading:null,input:{isDown:()=>true},ACTIONS:{FIRE:1},sessionStats:{shots:2},
 elapsed:1,megaFireBreathUntil:5,flightBurst:{direction:1},dragon:{position:vector},dragonVelX:35,dragonVelY:-5,
 aerobatics:{pose:()=>({state:'fly'})},camera:{position:vector,fov:56,zoom:.9}};
vm.runInNewContext(source,fixture);
const toggle=()=>callback({code:'F8',preventDefault(){}});
toggle();frame(10);frame(50);fixture.paused=true;frame(100);toggle();
assert.equal(frame,null);
const text=await blob.text();assert(!text.includes('omit-me'));
const {rows}=JSON.parse(text);assert.equal(rows.length,2);assert.equal(rows[0].rt,.9);assert.equal(rows[1].axes,null);
console.log('PASS observer stub start, stop, rate, pause, export and anonymous device data');
