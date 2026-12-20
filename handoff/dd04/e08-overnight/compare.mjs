import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const path='src/dragon/paulo-flight.js';
const old=execFileSync('git',['show','af5e0cf264285c91e6c20443bf3ce32a4383037d:'+path]);
for(const [name,source] of [['base',old],['patched',fs.readFileSync(path)]]){
 const {stepAirFlight}=await import('data:text/javascript;base64,'+source.toString('base64'));
 for(const [label,start,move,energy] of [['accelerate',0,1,0],['reverse',36,-1,0],['brake',36,0,0],['glide',36,0,18]]){
  let v=start,e=energy;
  for(let i=0;i<60;i++){
   const f=stepAirFlight('assisted',v,0,e,move,0,false,0,80,1/120,true);
   v=f.x;e=f.energy;
   if((move===1&&v>=30)||(move===-1&&v<=0)||i===59){
    console.log(name,label,(i+1)/120,v);break;
   }
  }
 }
}
