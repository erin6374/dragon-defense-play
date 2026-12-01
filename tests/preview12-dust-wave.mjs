// Focused visual-only check. No Three.js, browser, game state or event bus needed.
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/rendering/cinematic-effects.js',import.meta.url),'utf8');
function verify(source){
 const helper=source.slice(source.indexOf('export function planDemolitionDustWave('),source.indexOf('// BufferAttribute'));
 const wave=source.slice(source.indexOf(' function demolitionDustWave('),source.indexOf('\n function waterJet('));
 const cap=Number(source.match(/const MAX_DUST_PUFFS=(\d+);/)[1]);
 class V {
  constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}
  subVectors(a,b){this.x=a.x-b.x;this.y=a.y-b.y;this.z=a.z-b.z;return this;}
  length(){return Math.hypot(this.x,this.y,this.z);}
  copy(a){Object.assign(this,a);return this;}
  addScaledVector(a,t){this.x+=a.x*t;this.y+=a.y*t;this.z+=a.z*t;return this;}
 }
 const calls=[];
 const api=new Function('MAX_DUST_PUFFS','_delta','_v1','dustBurst',helper.replace('export function','function')+wave+';return {planDemolitionDustWave,demolitionDustWave};')(cap,new V(),new V(),(p,power,opts)=>calls.push({p:{...p},power,opts}));
 const check=(ok,label)=>{if(!ok)throw Error(label);console.log('PASS '+label);};
 const invoke=(length,opts={},from=new V(2,0.1,3))=>{calls.length=0;api.demolitionDustWave(from,new V(from.x+length,from.y,from.z),2.4,opts);return calls.slice();};
 const total=a=>a.reduce((n,c)=>n+c.opts.count,0);
 const short=invoke(14,{brick:true});
 check(short.length===5&&total(short)===60,'short wave retains 5 sites / 60 puffs');
 check(short[0].p.x===2&&short.at(-1).p.x===16&&short.every(c=>c.p.y===0.3&&c.p.z===3),'short endpoints and grade clamp');
 check(short.every(c=>c.power===2.4&&c.opts.brick===true&&c.opts.radial===true&&c.opts.upward===0.75),'visual options preserved');
 const long=invoke(100);
 check(long.length===11&&total(long)===132&&total(long)<=cap,'long wave fits pool');
 check(long[0].p.x===2&&long.at(-1).p.x===102&&long.every((c,i)=>Math.abs(c.p.x-(2+10*i))<1e-9),'long wave uniformly covers both endpoints');
 const custom=invoke(100,{count:1000,radial:false,upward:0.5});
 check(total(custom)<=cap&&custom.every(c=>c.opts.radial===false&&c.opts.upward===0.5),'custom count capped; overrides preserved');
 check(invoke(0).length===1,'coincident endpoints emit once');
 check(invoke(Infinity).length===0&&invoke(NaN).length===0,'nonfinite geometry emits nothing');
 check(invoke(100,{count:0}).every(c=>c.opts.count===12),'zero count defaults to 12');
 check(invoke(100,{count:1}).length===30&&total(invoke(100,{count:1}))===30,'low count preserves long sampling');
 check(invoke(-100).at(-1).p.x===-98,'reverse direction retains endpoint');
 const p=api.planDemolitionDustWave(1e300,cap,12);
 check(p.sites*p.count<=cap&&p.sites===11,'extreme finite length bounded');
 console.log('12/12 focused dust-wave checks passed');
}
verify(source);
