// Stateless host adapter: bounded streaming forecast, no scheduler.
import {stepMeteor,aimedLaunch} from './meteor-trajectory-v2.js';
import {travelLead} from './meteor-geometry-helpers.js';
const ok=(v,m)=>{if(!v)throw new RangeError(m);};
const vec=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
export function streamForecast({position,velocity,stage,easy=false,dt=1/60,maxTicks=7200,trace,wind,dragon,travel,entryDelay=0}){
 ok(vec(position)&&vec(velocity)&&typeof trace==='function'&&Number.isInteger(maxTicks)&&maxTicks>0&&maxTicks<=100000&&Number.isFinite(dt)&&dt>0&&Number.isFinite(entryDelay)&&entryDelay>=0,'invalid forecast');
 let p={...position},v={...velocity},intercept=null;
 for(let i=0;i<maxTicks;i++){
  const seconds=i*dt;
  if(!intercept&&dragon){const lead=travelLead({...travel,from:dragon,to:p});if(lead<=seconds+entryDelay)intercept={position:{...p},seconds,lead};}
  if(wind){v=wind({...v},i,{...p});ok(vec(v),'invalid wind');}
  const next=stepMeteor(p,v,{stage,easy,dt}),h=trace({...p},{...next.position},i);
  if(h){ok(Number.isFinite(h.fraction)&&h.fraction>=0&&h.fraction<=1&&typeof h.regionId==='string'&&h.regionId.length>0,'invalid trace');
   const f=h.fraction,t=(i+f)*dt;
   return {status:'impact',ticks:i+1,impact:{seconds:t,regionId:h.regionId,ownerId:h.ownerId??null,position:{x:p.x+(next.position.x-p.x)*f,y:p.y+(next.position.y-p.y)*f,z:p.z+(next.position.z-p.z)*f}},intercept:intercept&&intercept.seconds<t?intercept:null};}
  p=next.position;v=next.velocity;
 }
 return {status:'horizon',ticks:maxTicks,impact:null,intercept:null};
}
export function admitRegionalLaunch({region,launch,trace,dragon,travel,now,entryDelay=0,wind,maxTicks=7200}){
 ok(region&&typeof region.id==='string'&&vec(region.target)&&Number.isFinite(now),'invalid region');
 const shot=aimedLaunch({...launch,target:region.target,maxSeconds:maxTicks*(launch.dt??1/60)});
 if(!shot)return {status:'unreachable-target'};
 const f=streamForecast({...launch,...shot,trace,dragon,travel,entryDelay,wind,maxTicks});
 if(f.status!=='impact')return f;
 if(f.impact.regionId!==region.id)return {status:'region-mismatch',actual:f.impact};
 return {...f,status:'ready',shot,impactAt:now+entryDelay+f.impact.seconds,interceptAt:f.intercept?now+entryDelay+f.intercept.seconds:null};
}
