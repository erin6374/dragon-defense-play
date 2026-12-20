import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {stepAirFlight} from '../../../src/dragon/paulo-flight.js';
import {shotProfile,shotLifetime} from '../../../src/dragon/paulo-fire.js';
const {createCanvas,Path2D}=createRequire(import.meta.url)('@napi-rs/canvas');
const source=fs.readFileSync(new URL('flight.html',import.meta.url),'utf8');
const body=source.split('<script type=module>')[1].split('</script>')[0].replace(/^import .*$/gm,'');
const canvas=createCanvas(960,480),sheet=createCanvas(960,960),ctx=sheet.getContext('2d');
const state={};
const sim=new Function('stepAirFlight','shotProfile','shotLifetime','document','window','Path2D',
 'let onkeydown,onkeyup,onblur;const setInterval=()=>{},requestAnimationFrame=()=>{};'+body+';return {tick,draw,keys}')(stepAirFlight,shotProfile,shotLifetime,{querySelector:()=>canvas},state,Path2D);
sim.keys.add('Space');
for(const [i,[key,frames]] of [['KeyD',28],['KeyS',33],['KeyA',42],['KeyW',30]].entries()){
 const before=state.state?.count??0;
 sim.keys.add(key);
 for(let j=0;j<frames;j++){sim.tick();sim.draw()}
 sim.keys.delete(key);
 const {v,w,count}=state.state;
 assert.ok(count>before&&[v>30,w< -24,v< -25,w>20][i]);
 console.log(key,state.state);
 ctx.drawImage(canvas,0,240*i,480,240);
 ctx.fillStyle='#081931';ctx.fillRect(480,240*i,480,240);
 ctx.fillStyle='#7bffdf';ctx.font='bold 25px sans-serif';
 ctx.fillText(['01   Accelerate','02   Dive','03   Reverse','04   Pull up'][i],530,240*i+100);
 ctx.fillStyle='#ffffff';ctx.font='19px sans-serif';ctx.fillText((count-before)+' shots fired while maneuvering',530,240*i+142);
}
fs.writeFileSync('evidence.html','<title>DD04 software canvas test</title><h2>Guardian flight range · isolated software rendering</h2><img width="900" src="'+sheet.toDataURL('image/png')+'">');
fs.writeFileSync('sheet.png',sheet.toBuffer('image/png'));
