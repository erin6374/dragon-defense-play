import fs from 'node:fs';
import path from 'node:path';
const out=process.argv[2]||'Assets/DD40/Resources';fs.mkdirSync(out,{recursive:true});
const mission={schema:1,title:'Guardian of the evening sky',reserve:8,interlude:3,stages:[
 {id:'dusk',title:'Dusk patrol',count:6,interval:2.8,fallSpeed:9,spawnHeight:42,radius:2.6,lighting:0},
 {id:'storm',title:'Meteor front',count:9,interval:2.15,fallSpeed:12,spawnHeight:49,radius:3.1,lighting:1},
 {id:'upper',title:'Upper sky',count:12,interval:1.65,fallSpeed:15,spawnHeight:68,radius:3.7,lighting:2}]};
const write=(name,obj)=>fs.writeFileSync(path.join(out,name),JSON.stringify(obj,null,2)+'\n');
write('GuardianMission.json',mission);
let seed=40026;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const round=v=>Math.round(v*100)/100,buildings=[];
for(let row=0;row<3;row++){
 let x=-485,ordinal=0;
 while(x<475){
  const typ=['rowhouse','masonry','glass'][row],width=round(row===0?9+rnd()*5:row===1?15+rnd()*11:21+rnd()*16);
  const floors=row===0?2+Math.floor(rnd()*2):row===1?4+Math.floor(rnd()*5):7+Math.floor(rnd()*14);
  const center=round(x+width/2);
  buildings.push({id:'fictional-'+row+'-'+ordinal++,typ,chunk:row*100+Math.floor((center+500)/80),x:center,z:30+row*38,width,depth:[10,15,20][row],floors,floorHeight:[3.6,4,4.2][row],palette:Math.floor(rnd()*3),windowSeed:Math.floor(rnd()*1000000)});
  x+=width+(row===0?(ordinal%7===0?12:1.8):row===1?5:9);
 }
}
write('CityPlan.json',{schema:1,title:'Fictional skyline',seed:40026,units:'preview metres',isGeographic:false,buildings});
console.log(mission.stages.length,'stages;',buildings.length,'static scenic buildings;',new Set(buildings.map(b=>b.chunk)).size,'chunks');
