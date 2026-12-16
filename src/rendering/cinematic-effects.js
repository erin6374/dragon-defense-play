// Bound each visual wave to its existing dust pool; never mutate simulation state.
export function planDemolitionDustWave(length,capacity,requestedCount=12){
 if(!Number.isFinite(length)||length<0||!Number.isInteger(capacity)||capacity<5)return null;
 const count=Number.isFinite(requestedCount)&&requestedCount>0?Math.max(1,Math.floor(requestedCount)):12;
 const desiredSites=length===0?1:Math.max(4,Math.round(length/3.5))+1;
 const sites=Math.min(desiredSites,Math.max(1,Math.floor(capacity/Math.min(count,12))));
 return {sites,count:Math.min(count,Math.floor(capacity/sites))};
}

// BufferAttribute update ranges are expressed in scalar elements, not instances.
export function uploadActivePrefix(attribute,instances,stride){
 if(instances<=0)return false;
 if(typeof attribute.addUpdateRange==='function'&&typeof attribute.clearUpdateRanges==='function'){
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0,instances*stride);
 }
 attribute.needsUpdate=true;
 return true;
}
// Billboard geometry is generated once per rendered frame, not per fixed
// simulation substep. Store the last step's effect descriptors in reusable arrays.
export function createEffectDescriptors(capacity){
 const values=new Float64Array(capacity*10),owners=new Array(capacity).fill(null);
 let count=0;
 return {values,clear(){owners.fill(null,0,count);count=0;},count:()=>count,
  removeOwned(owner=null){
   let write=0;const previous=count;
   for(let read=0;read<previous;read++){
    const key=owners[read];if(key!==null&&(owner===null||key===owner))continue;
    if(write!==read){values.copyWithin(write*10,read*10,read*10+10);owners[write]=key;}write++;
   }
   owners.fill(null,write,previous);count=write;return previous-write;
  },
  add(pos,w,h,opacity,rotation,col,owner=null){
   if(count>=capacity||opacity<=0||w<=0||h<=0)return false;
   owners[count]=owner??null;const i=count++*10;
   values[i]=pos.x;values[i+1]=pos.y;values[i+2]=pos.z;
   values[i+3]=w;values[i+4]=h;values[i+5]=opacity;values[i+6]=rotation;
   values[i+7]=col?.r??1;values[i+8]=col?.g??1;values[i+9]=col?.b??1;return true;
  }};
}

export function createCinematicEffects(T,scene,camera,bank,options={}){
 const dummy=new T.Object3D();let clock=0;
 const windOrigin=new T.Vector3(),windDirection=new T.Vector3(1,0,0);
 let windStrength=0;
 let structureSmokeEnabled=options.structureSmoke!==false,ruptureSprayEnabled=options.ruptureSpray===true;
 let waterVisualsEnabled=options.waterVisuals===true,blockedWaterCalls=0;
 let farStructureSmokeEnabled=options.farStructureSmoke===true,smokeDarkness=0;

 // Pre-allocated scratch objects to completely eliminate runtime garbage collection
 const _v1=new T.Vector3(),_v2=new T.Vector3(),_v3=new T.Vector3(),_v4=new T.Vector3();
 const _delta=new T.Vector3(),_right=new T.Vector3(),_up=new T.Vector3(),_offset=new T.Vector3();
 const _col1=new T.Color(),_col2=new T.Color();

 function pool(capacity,material,geometry=new T.PlaneGeometry(1,1)){
  const m=new T.InstancedMesh(geometry,material,capacity);
  m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(m);
  const alpha=new T.InstancedBufferAttribute(new Float32Array(capacity),1);alpha.setUsage(T.DynamicDrawUsage);
  m.geometry.setAttribute('fxAlpha',alpha);
  const colors=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);colors.setUsage(T.DynamicDrawUsage);
  m.geometry.setAttribute('fxColor',colors);
  material.onBeforeCompile=s=>{
   s.vertexShader='attribute float fxAlpha;attribute vec3 fxColor;varying float vFxAlpha;varying vec3 vFxColor;varying vec2 vFxUv;\n'+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFxAlpha=fxAlpha;vFxColor=fxColor;vFxUv=uv;');
   s.fragmentShader='varying float vFxAlpha;varying vec3 vFxColor;varying vec2 vFxUv;\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat fxEdgeR=length((vFxUv-vec2(0.5))*2.0);float fxRaw=clamp(1.0-smoothstep(0.06,0.94,fxEdgeR),0.0,1.0);float fxFeather=fxRaw*fxRaw*(3.0-2.0*fxRaw);diffuseColor.rgb*=vFxColor;diffuseColor.a*=vFxAlpha*fxFeather;');
  };
  const descriptors=createEffectDescriptors(capacity);
  const lastCamera=new T.Quaternion();let hasCamera=false;
  return {
   m,alpha,colors,capacity,n:0,dirty:false,
   clear(){descriptors.clear();this.n=0;this.dirty=true;},
   add(pos,w,h,opacity=1,rotation=0,col=null,owner=null){
    if(descriptors.add(pos,w,h,opacity,rotation,col,owner)){this.n=descriptors.count();this.dirty=true;}
   },
   removeOwned(owner){const removed=descriptors.removeOwned(owner);if(removed){this.n=descriptors.count();this.dirty=true;}return removed;},
   flush(renderCamera){
    m.count=this.n;
    const cameraChanged=!hasCamera||Math.abs(lastCamera.dot(renderCamera.quaternion))<0.9999995;
    if(this.n>0&&(this.dirty||cameraChanged)){
     const v=descriptors.values,matArr=m.instanceMatrix.array;
     _right.set(1,0,0).applyQuaternion(renderCamera.quaternion);
     _up.set(0,1,0).applyQuaternion(renderCamera.quaternion);
     const rx=_right.x,ry=_right.y,rz=_right.z;
     const ux=_up.x,uy=_up.y,uz=_up.z;
     const fx=ry*uz-rz*uy,fy=rz*ux-rx*uz,fz=rx*uy-ry*ux;
     const dirtyColors=this.dirty;
     for(let j=0;j<this.n;j++){
      const i=j*10,off=j*16;
      const w=v[i+3],h=v[i+4],rot=v[i+6];
      if(rot===0){
       matArr[off]=rx*w;matArr[off+1]=ry*w;matArr[off+2]=rz*w;matArr[off+3]=0;
       matArr[off+4]=ux*h;matArr[off+5]=uy*h;matArr[off+6]=uz*h;matArr[off+7]=0;
      }else{
       const c=Math.cos(rot),s=Math.sin(rot);
       matArr[off]=(rx*c+ux*s)*w;matArr[off+1]=(ry*c+uy*s)*w;matArr[off+2]=(rz*c+uz*s)*w;matArr[off+3]=0;
       matArr[off+4]=(-rx*s+ux*c)*h;matArr[off+5]=(-ry*s+uy*c)*h;matArr[off+6]=(-rz*s+uz*c)*h;matArr[off+7]=0;
      }
      matArr[off+8]=fx;matArr[off+9]=fy;matArr[off+10]=fz;matArr[off+11]=0;
      matArr[off+12]=v[i];matArr[off+13]=v[i+1];matArr[off+14]=v[i+2];matArr[off+15]=1;
      if(dirtyColors){colors.setXYZ(j,v[i+7],v[i+8],v[i+9]);alpha.setX(j,v[i+5]);}
     }
     lastCamera.copy(renderCamera.quaternion);hasCamera=true;
     uploadActivePrefix(m.instanceMatrix,this.n,16);
     if(dirtyColors){uploadActivePrefix(colors,this.n,3);uploadActivePrefix(alpha,this.n,1);}
    }
    this.dirty=false;
   }
  };
 }

 const defaultSmokeColor=new T.Color(0x605c56);
 const sootColor=new T.Color(0x181512);
 const steamColor=new T.Color(0xe6f0fa);
 const waterWhiteColor=new T.Color(0xffffff);
 const waterMistColor=new T.Color(0xf0f7ff);
 const waterFoamColor=new T.Color(0xe6f4fc);
 const defaultDustColor=new T.Color(0xbab09e);
 const brickDustColor=new T.Color(0xb2533e);
 const hazeSmokeColor=new T.Color(0xb0b8c2);
 const farNightSmokeColor=new T.Color(0x9da8b8);

 const flame=pool(220,new T.MeshBasicMaterial({map:bank.images.flame,color:0xffffff,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending}));
 const smoke=pool(450,new T.MeshBasicMaterial({map:bank.images.smoke,color:0xffffff,transparent:true,opacity:.85,depthWrite:false}));

 // RC165: Photorealistic aerated water droplet & vapor mist texture (fast, white, transparent)
 // Dual-lobe Gaussian core with micro-turbulent internal droplets and guaranteed asymptotic zero edge falloff
 const waterSize=128;
 const waterPixels=new Uint8Array(waterSize*waterSize*4);
 const halfW=(waterSize-1)*0.5;
 for(let y=0;y<waterSize;y++){
  for(let x=0;x<waterSize;x++){
   const idx=(y*waterSize+x)*4;
   const nx=(x-halfW)/halfW;
   const ny=(y-halfW)/halfW;
   const r=Math.hypot(nx,ny);
   if(r>=1.0){
    waterPixels[idx]=255;waterPixels[idx+1]=255;waterPixels[idx+2]=255;waterPixels[idx+3]=0;
    continue;
   }
   const env=Math.exp(-3.6*r*r)*Math.pow(Math.max(0,1.0-r*r),1.65);
   const subNoise=Math.sin(nx*14.2+ny*18.7)*Math.cos(nx*21.3-ny*12.5)*0.14;
   const density=Math.min(1.0,Math.max(0,env+subNoise*env));
   waterPixels[idx]=255;
   waterPixels[idx+1]=255;
   waterPixels[idx+2]=255;
   waterPixels[idx+3]=Math.round(255*density);
  }
 }
 const waterMap=new T.DataTexture(waterPixels,waterSize,waterSize,T.RGBAFormat);
 waterMap.needsUpdate=true;

 const spray=pool(350,new T.MeshBasicMaterial({map:bank.images.smoke||waterMap,color:0xffffff,transparent:true,opacity:.70,depthWrite:false}));
 const ring=pool(32,new T.MeshBasicMaterial({color:0xffdfb4,transparent:true,opacity:.27,depthWrite:false,blending:T.AdditiveBlending}),new T.RingGeometry(.90,1,64));
 const dust=pool(240,new T.MeshBasicMaterial({map:bank.images.dust||bank.images.smoke,color:0xbab09e,transparent:true,opacity:.78,depthWrite:false}));

 const sparkPixels=new Uint8Array(16*16*4);
 for(let y=0;y<16;y++){
  for(let x=0;x<16;x++){
   const idx=(y*16+x)*4,r=Math.hypot((x-7.5)/7.5,(y-7.5)/7.5);
   sparkPixels[idx]=180;sparkPixels[idx+1]=235;sparkPixels[idx+2]=255;
   sparkPixels[idx+3]=Math.round(255*Math.max(0,1-r)**1.8);
  }
 }
 const sparkMap=new T.DataTexture(sparkPixels,16,16,T.RGBAFormat);
 sparkMap.needsUpdate=true;
 const spark=pool(160,new T.MeshBasicMaterial({map:sparkMap,color:0xaeeaff,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending}));

 const pools=[flame,smoke,spray,ring,dust,spark];

 // PRE-ALLOCATED ZERO-GC POOLS
 const MAX_PUFFS=120;
 const puffs=[];
 for(let i=0;i<MAX_PUFFS;i++)puffs.push({active:false,p:new T.Vector3(),v:new T.Vector3(),age:0,life:1,size:1,isSteam:false});
 let puffHead=0;

 const MAX_RINGS=24;
 const rings=[];
 for(let i=0;i<MAX_RINGS;i++)rings.push({active:false,p:new T.Vector3(),radius:5,age:0,life:0.55});
 let ringHead=0;

 const MAX_DUST_PUFFS=140;
 const dustPuffs=[];
 for(let i=0;i<MAX_DUST_PUFFS;i++)dustPuffs.push({active:false,p:new T.Vector3(),v:new T.Vector3(),age:0,life:1,initialSize:1,targetSize:3,rot:0,rotSpeed:0,maxOpacity:0.6,col:defaultDustColor});
 let dustHead=0;

 const MAX_SPARK_PUFFS=100;
 const sparkPuffs=[];
 for(let i=0;i<MAX_SPARK_PUFFS;i++)sparkPuffs.push({active:false,p:new T.Vector3(),v:new T.Vector3(),age:0,life:0.25,size:0.2,power:1});
 let sparkHead=0;

 // DEDICATED HIGH-VELOCITY PARTICLE WATER ENGINE
 const MAX_WATER=120;
 let subwayCraters=[];
 function syncSubwayCraters(craters=[]){
  subwayCraters=craters.filter(c=>c&&c.isSubway&&c.life>0&&c.subwayGroup);
 }
 const waterParticles=[];
 for(let i=0;i<MAX_WATER;i++){
  waterParticles.push({
   active:false,p:new T.Vector3(),v:new T.Vector3(),age:0,life:1.0,
   initialSize:0.4,targetSize:2.0,maxOpacity:0.8,rot:0,rotSpeed:0,
   isMist:false,color:new T.Color(0xffffff)
  });
 }
 let waterHead=0;

 function spawnWaterParticle(x,y,z,vx,vy,vz,life,initialSize,targetSize,opacity,isMist,col,rupture=false){
  const wp=waterParticles[waterHead];
  waterHead=(waterHead+1)%MAX_WATER;
  wp.active=true;
  wp.p.set(x,y,z);
  wp.v.set(vx,vy,vz);
  wp.age=0;
  wp.life=life;
  wp.initialSize=initialSize;
  wp.targetSize=targetSize;
  wp.maxOpacity=opacity;
  wp.rot=Math.random()*Math.PI*2;
  wp.rotSpeed=(Math.random()-0.5)*3.2;
  wp.isMist=!!isMist;wp.rupture=rupture;
  if(col)wp.color.copy(col);else wp.color.setHex(0xffffff);
  return wp;
 }

 function burst(pos,power=1,owner=null){
  const num=Math.min(24,Math.round(10*power));
  for(let i=0;i<num;i++){
   const p=puffs[puffHead];puffHead=(puffHead+1)%MAX_PUFFS;
   p.active=true;
   p.p.copy(pos);
   p.v.set((Math.random()-.5)*power*5,Math.random()*3+1,(Math.random()-.5)*power*4);
   p.age=0;p.life=2+Math.random()*2.5;p.size=.5+Math.random()*power;p.isSteam=false;p.owner=owner??null;
  }
  shock(pos,power*4);
 }

 function shock(pos,radius=5,life=0.55){
  const r=rings[ringHead];ringHead=(ringHead+1)%MAX_RINGS;
  r.active=true;r.p.copy(pos);r.radius=radius;r.age=0;r.life=life;
 }

 function sparks(pos,count=10,power=1.0){
  const num=Math.min(24,Math.max(3,Math.round(count)));
  for(let i=0;i<num;i++){
   const angle=Math.random()*Math.PI*2;
   const speed=(3.0+Math.random()*8.0)*power;
   const s=sparkPuffs[sparkHead];sparkHead=(sparkHead+1)%MAX_SPARK_PUFFS;
   s.active=true;
   s.p.set(pos.x+(Math.random()-.5)*.35,pos.y+(Math.random()-.5)*.35,pos.z+(Math.random()-.5)*.35);
   s.v.set(Math.cos(angle)*speed,(Math.random()*6.0+2.0)*power,Math.sin(angle)*speed);
   s.age=0;s.life=0.18+Math.random()*0.28;s.size=0.12+Math.random()*0.22*power;s.power=power;
  }
 }

 function dustBurst(pos,power=1,opts={}){
  const num=opts.count||Math.min(32,Math.max(8,Math.round(12*power)));
  const originY=Math.max(0.2,pos.y);
  const dustCol=(opts.brick||opts.kind==='brick'||opts.color==='brick')?brickDustColor:(opts.col||defaultDustColor);
  for(let i=0;i<num;i++){
   const angle=Math.random()*Math.PI*2;
   const speed=(opts.radial!==false?4.0+Math.random()*7.0:2.0+Math.random()*4.0)*power;
   const vx=Math.cos(angle)*speed;
   const vz=Math.sin(angle)*speed;
   const vy=(Math.random()*1.6+0.5)*(opts.upward||1.0)*Math.min(2.5,power);
   const life=1.8+Math.random()*2.4;
   const initialSize=0.9+Math.random()*1.2*power;
   const targetSize=initialSize*(3.2+Math.random()*2.8);
   const d=dustPuffs[dustHead];dustHead=(dustHead+1)%MAX_DUST_PUFFS;
   d.active=true;
   d.p.set(pos.x+(Math.random()-0.5)*1.8,originY+Math.random()*0.4,pos.z+(Math.random()-0.5)*1.8);
   d.v.set(vx,vy,vz);
   d.age=0;d.life=life;d.initialSize=initialSize;d.targetSize=targetSize;
   d.rot=Math.random()*Math.PI*2;d.rotSpeed=(Math.random()-0.5)*1.5;
   d.maxOpacity=0.50+Math.random()*0.25;
   d.col=dustCol;d.owner=opts.owner??null;
  }
  if(opts.shock)shock(pos,Math.min(18,power*3.5));
 }

 function demolitionDustWave(fromPos,toPos,power=1.8,opts={}){
  _delta.subVectors(toPos,fromPos);
  const plan=planDemolitionDustWave(_delta.length(),MAX_DUST_PUFFS,opts.count);
  if(!plan)return;
  for(let i=0;i<plan.sites;i++){
   const t=plan.sites===1?0:i/(plan.sites-1);
   _v1.copy(fromPos).addScaledVector(_delta,t);
   _v1.y=Math.max(0.3,_v1.y);
   dustBurst(_v1,power,{radial:true,upward:0.75,...opts,count:plan.count});
  }
 }

 function waterJet(pos,dt,opts={}){
  if(!waterVisualsEnabled){blockedWaterCalls++;return;}
  if(opts.rupture&&!ruptureSprayEnabled)return;
  const rate=opts.rate||4;
  const power=opts.power||1.0;
  const originY=pos.y||0.2;

  // High-velocity upward pressurized water droplets (fast, white, transparent)
  for(let i=0;i<rate;i++){
   const spreadR=Math.random()*0.18*power;
   const angle=Math.random()*Math.PI*2;
   const ox=pos.x+Math.cos(angle)*spreadR;
   const oz=pos.z+Math.sin(angle)*spreadR;
   const speed=(24.0+Math.random()*12.0)*power;
   const tiltAngle=Math.random()*(opts.spread||0.15);
   const tiltDir=Math.random()*Math.PI*2;
   const vx=Math.cos(tiltDir)*Math.sin(tiltAngle)*speed*0.35;
   const vz=Math.sin(tiltDir)*Math.sin(tiltAngle)*speed*0.35;
   const vy=Math.cos(tiltAngle)*speed;
   const life=0.85+Math.random()*0.45;
   const initSize=0.22+Math.random()*0.20;
   const targetSize=initSize*(3.2+Math.random()*2.0);
   const alpha=0.45+Math.random()*0.25;
   spawnWaterParticle(ox,originY,oz,vx,vy,vz,life,initSize,targetSize,alpha,false,waterWhiteColor,!!opts.rupture);
  }

  // Soft billowing white mist canopy at apex
  if(Math.random()<0.65){
   const mistAngle=Math.random()*Math.PI*2;
   const mistR=Math.random()*0.45;
   const mx=pos.x+Math.cos(mistAngle)*mistR;
   const mz=pos.z+Math.sin(mistAngle)*mistR;
   const mvy=(15.0+Math.random()*8.0)*power;
   const mvx=(Math.random()-0.5)*2.5;
   const mvz=(Math.random()-0.5)*2.5;
   const life=1.2+Math.random()*0.7;
   const initSize=0.65+Math.random()*0.45;
   const targetSize=initSize*(3.2+Math.random()*2.2);
   const alpha=0.25+Math.random()*0.18;
   spawnWaterParticle(mx,originY+0.4,mz,mvx,mvy,mvz,life,initSize,targetSize,alpha,true,waterMistColor,!!opts.rupture);
  }

  // Ground churning boiling foam around rupture
  if(Math.random()<0.55){
   const foamAngle=Math.random()*Math.PI*2;
   const foamDist=Math.random()*0.9*power;
   const fx=pos.x+Math.cos(foamAngle)*foamDist;
   const fz=pos.z+Math.sin(foamAngle)*foamDist;
   const fvx=Math.cos(foamAngle)*(2.0+Math.random()*2.0);
   const fvz=Math.sin(foamAngle)*(2.0+Math.random()*2.0);
   const fvy=0.4+Math.random()*0.8;
   const life=0.35+Math.random()*0.25;
   const initSize=0.55+Math.random()*0.35;
   const targetSize=initSize*1.8;
   const alpha=0.48+Math.random()*0.22;
   spawnWaterParticle(fx,originY+0.1,fz,fvx,fvy,fvz,life,initSize,targetSize,alpha,false,waterFoamColor,!!opts.rupture);
  }
 }

 function waterSpray(pos,dir,dt,opts={}){
  if(!waterVisualsEnabled){blockedWaterCalls++;return;}
  if(opts.rupture&&!ruptureSprayEnabled)return;
  const rate=opts.rate||3;
  const power=opts.power||1.0;
  for(let i=0;i<rate;i++){
   const speed=(18.0+Math.random()*10.0)*power;
   const spread=0.18;
   const vx=(dir.x+(Math.random()-0.5)*spread)*speed;
   const vy=(dir.y+(Math.random()-0.5)*spread)*speed*0.6+1.2;
   const vz=(dir.z+(Math.random()-0.5)*spread)*speed;
   const life=0.60+Math.random()*0.35;
   const initSize=0.20+Math.random()*0.18;
   const targetSize=initSize*3.2;
   const alpha=0.42+Math.random()*0.20;
   spawnWaterParticle(pos.x,pos.y,pos.z,vx,vy,vz,life,initSize,targetSize,alpha,false,waterWhiteColor,!!opts.rupture);
  }
 }

 function begin(dt){
  clock+=dt;
  for(const p of pools)p.clear();

  // Update smoke & steam puffs
  for(let i=0;i<MAX_PUFFS;i++){
   const p=puffs[i];
   if(!p.active)continue;
   p.age+=dt;
   if(p.age>=p.life){p.active=false;continue;}
   p.p.addScaledVector(p.v,dt);
   p.v.multiplyScalar(Math.max(0,1-dt*.6));
   p.v.y+=dt*.35;
   const alt=p.p.y;
   const altFade=Math.max(0.08,1.0-Math.max(0,alt-6.0)*0.042);
   const altExpand=1.0+Math.min(2.2,Math.max(0,alt-5.0)*0.075);
   const currentSize=(p.size+p.age*1.2)*altExpand;
   const progress=Math.min(1.0,p.age/p.life);
   const smokeAlpha=(1-progress)*(p.isSteam?0.55:0.62)*altFade;
   if(p.isSteam){
    _col1.copy(steamColor);
   }else{
    const altLerp=Math.min(1.0,Math.max(0,(alt-8.0)*0.05));
    _col1.copy(defaultSmokeColor).lerp(hazeSmokeColor,altLerp*0.5);
   }
   smoke.add(p.p,currentSize,currentSize,smokeAlpha,p.age*.1,_col1,p.owner);
  }

  // Update dust puffs
  for(let i=0;i<MAX_DUST_PUFFS;i++){
   const d=dustPuffs[i];
   if(!d.active)continue;
   d.age+=dt;
   if(d.age>=d.life){d.active=false;continue;}
   d.v.x*=Math.max(0,1-dt*0.85);
   d.v.z*=Math.max(0,1-dt*0.85);
   d.v.y*=Math.max(0,1-dt*0.7);
   d.v.y+=dt*0.22;
   d.p.addScaledVector(d.v,dt);
   if(d.p.y<0.3){d.p.y=0.3;d.v.y=Math.abs(d.v.y)*0.25;}
   d.rot+=d.rotSpeed*dt;
   const progress=Math.min(1,d.age/d.life);
   const currentSize=d.initialSize+(d.targetSize-d.initialSize)*Math.pow(progress,0.65);
   const alpha=d.maxOpacity*Math.max(0,Math.sin(progress*Math.PI));
   dust.add(d.p,currentSize,currentSize,alpha,d.rot,d.col,d.owner);
  }

  // Update spark puffs
  for(let i=0;i<MAX_SPARK_PUFFS;i++){
   const s=sparkPuffs[i];
   if(!s.active)continue;
   s.age+=dt;
   if(s.age>=s.life){s.active=false;continue;}
   s.p.addScaledVector(s.v,dt);
   s.v.y-=dt*19.0;
   s.v.x*=Math.max(0,1-dt*3.0);
   s.v.z*=Math.max(0,1-dt*3.0);
   s.p.x+=(Math.random()-.5)*0.08*s.power;
   s.p.z+=(Math.random()-.5)*0.08*s.power;
   const progress=s.age/s.life;
   const size=s.size*(1-progress*.6);
   const alpha=(1-progress)*(.75+Math.random()*.25);
   spark.add(s.p,size,size*2.2,alpha,Math.atan2(s.v.y,s.v.x));
  }

  // Update shockwave rings
  for(let i=0;i<MAX_RINGS;i++){
   const r=rings[i];
   if(!r.active)continue;
   r.age+=dt;
   if(r.age>=r.life){r.active=false;continue;}
   const size=r.radius*Math.min(1,r.age/.55);
   ring.add(r.p,size,size,Math.max(0,1-r.age/.65));
  }

  // Update high-velocity water mist and spray particles
  for(let i=0;waterVisualsEnabled&&i<MAX_WATER;i++){
   const wp=waterParticles[i];
   if(!wp.active)continue;
   wp.age+=dt;
   if(wp.age>=wp.life){wp.active=false;continue;}

   // Dynamic gravity & aerodynamic drag
   wp.v.y-=(wp.isMist?4.8:19.5)*dt;
   wp.v.x*=Math.max(0,1-dt*(wp.isMist?1.1:0.42));
   wp.v.z*=Math.max(0,1-dt*(wp.isMist?1.1:0.42));

   // Urban wind deflection
   if(windStrength>0){
    wp.v.x+=windDirection.x*windStrength*dt*(wp.isMist?3.2:1.1);
    wp.v.z+=windDirection.z*windStrength*dt*(wp.isMist?3.2:1.1);
   }

   wp.p.addScaledVector(wp.v,dt);

   // Dynamic subway chasm check: if over an open breach, water cascades down into tunnel!
   let chasmFloorY=0.22;
   for(let scIdx=0;scIdx<subwayCraters.length;scIdx++){
    const sc=subwayCraters[scIdx];
    const dx=wp.p.x-sc.x,dz=wp.p.z-sc.z;
    const rSq=sc.radius*sc.radius*0.82;
    if(dx*dx+dz*dz<rSq){
     chasmFloorY=sc.subwayGroup.userData.floodBaseY??-5.0; // Actual cavity depth
     break;
    }
   }

   // Ground or subterranean track bed collision
   if(wp.p.y<chasmFloorY){
    wp.p.y=chasmFloorY;
    wp.v.y=Math.abs(wp.v.y)*0.15;
    wp.v.x*=0.55;
    wp.v.z*=0.55;
    if(chasmFloorY<0&&Math.random()<0.25){
     wp.isMist=true;
     wp.color.copy(waterFoamColor);
    }
   }

   wp.rot+=wp.rotSpeed*dt;
   const progress=wp.age/wp.life;
   const size=wp.initialSize+(wp.targetSize-wp.initialSize)*Math.pow(progress,0.68);
   const alpha=wp.maxOpacity*Math.sin(Math.pow(progress,0.45)*Math.PI);
   spray.add(wp.p,size,size,alpha,wp.rot,wp.color,wp.rupture?'rupture-spray':null);
  }
 }

 function setWind(origin,direction,strength=0){
  windStrength=Math.max(0,Math.min(1,strength));
  if(windStrength&&origin&&direction){windOrigin.copy(origin);windDirection.copy(direction);}
 }

 function fire(pos,age,size=1,suppression=0,style='structure',sootFactor=0,owner=null){
  if(flame.n>=flame.capacity&&smoke.n>=smoke.capacity)return;
  const intensity=Math.max(0,1-suppression);
  const relX=pos.x-windOrigin.x,relY=pos.y-windOrigin.y,relZ=pos.z-windOrigin.z;
  const along=relX*windDirection.x+relY*windDirection.y+relZ*windDirection.z;
  const distanceSquared=relX*relX+relY*relY+relZ*relZ;
  const across=Math.sqrt(Math.max(0,distanceSquared-along*along));
  const windAtFire=windStrength&&along>0&&along<50&&across<10+along*.33
   ?windStrength*(1-along/80)*(1-across/(12+along*.40)):0;

  const fastTrail=style==='meteor';
  if(!fastTrail&&Math.abs(pos.x-camera.position.x)>135)return;
  const flameCount=fastTrail?3:5;
  const distance=fastTrail?0:camera.position.distanceTo(pos);
  const smokeCount=fastTrail?5:structureSmokeEnabled?structureSmokeCount(distance):0;
  const far=farStructureSmokeProfile(distance,smokeDarkness,!fastTrail&&farStructureSmokeEnabled);

  for(let i=0;i<flameCount&&flame.n<flame.capacity;i++){
   const t=age*(1.7+i*.19)+i*2.3;
   _offset.set(Math.sin(i*4)*size*(fastTrail?.34:.65),
    (fastTrail?.5:1)+Math.sin(t)*.24,Math.cos(i)*size*.3);
   _v1.copy(pos).add(_offset);
   flame.add(_v1,size*(fastTrail?.85:1.6+Math.sin(t)*.35),
    size*(fastTrail?1.55:3.6+Math.sin(t*1.3)*1.0)*intensity,
    (fastTrail?.61:.75)*intensity,Math.sin(t)*.12,null,owner);
  }

  for(let i=0;i<smokeCount&&smoke.n<smoke.capacity;i++){
   const cycle=fastTrail?2.6:16.0;
   const t=fastTrail?(age*.75+i*.43)%cycle:(age*.38+i*(cycle/smokeCount))%cycle;
   const progress=t/cycle;
   const curlAngle=age*0.48+i*0.58;
   const curlR=Math.pow(progress,1.18)*(fastTrail?0.32:2.2);
   const swirlX=Math.cos(curlAngle)*curlR*(fastTrail?.25:.65);
   const swirlZ=Math.sin(curlAngle)*curlR*(fastTrail?.25:.65);
   const wandering=Math.sin(age*0.7+i*1.8)*size*(fastTrail?.25:.55);
   // Compact, fuller lower plume: the old structure sheets extended far above the source
   // and multiplied a low-alpha atlas by a steep second attenuation. Preserve meteor trail.
   const baseScale=fastTrail?size*(.85+t*.30):Math.min(18,size*(2.0+progress*5.0));
   const scale=far.weight?Math.min(20,baseScale*far.scale):baseScale;
   const y=fastTrail?.5+t*.80:1.2+Math.min(32,progress*size*14);
   const highWind=fastTrail?0:progress*4.0;

   _offset.set(
    wandering+swirlX+t*(fastTrail?.12:.28)+windDirection.x*windAtFire*t*2.0-highWind,
    y+windDirection.y*windAtFire*t*.75,
    swirlZ+.3+Math.cos(i*.8)*.25+windDirection.z*windAtFire*t*2.0
   );
   _v1.copy(pos).add(_offset);

   const alt=Math.max(0,_v1.y-pos.y);
   const altFade=Math.max(0.20,1-progress*.78);
   const altitudeDissipation=fastTrail?1.0:altFade;
   const baseAlpha=Math.sin(Math.pow(progress,0.60)*Math.PI)*(fastTrail?.20:(.98-.28*suppression)*altitudeDissipation)*(1-windAtFire*.55);
   const puffAlpha=far.weight?Math.min(.92,baseAlpha*far.alpha):baseAlpha;
   const sootLerp=Math.min(1.0,Math.max(0.0,sootFactor));

   if(sootLerp>0.04){
    _col1.copy(defaultSmokeColor).lerp(sootColor,sootLerp);
   }else{
    _col1.copy(defaultSmokeColor);
   }
   if(far.nightTint)_col1.lerp(farNightSmokeColor,far.nightTint);
   smoke.add(_v1,scale,scale*(fastTrail?1.20:1.28),puffAlpha,Math.sin(i*1.2+age*.25)*0.5,_col1,owner);
  }
 }

 function steamBurst(pos,power=1){
  const num=Math.min(20,Math.max(4,Math.round(7*power)));
  for(let i=0;i<num;i++){
   const p=puffs[puffHead];puffHead=(puffHead+1)%MAX_PUFFS;
   p.active=true;
   p.p.set(pos.x+(Math.random()-.5)*1.8,0.2,pos.z+(Math.random()-.5)*1.8);
   p.v.set((Math.random()-.5)*1.4,3.2+Math.random()*3.5,(Math.random()-.5)*1.4);
   p.age=0;p.life=1.1+Math.random()*1.4;p.size=1.2+Math.random()*power*1.1;p.isSteam=true;p.owner=null;
  }
 }

 function water(from,to,width=.14){
  if(!waterVisualsEnabled){blockedWaterCalls++;return;}
  _delta.subVectors(to,from);
  const length=_delta.length();
  if(length<0.1)return;
  _right.set(1,0,0).applyQuaternion(camera.quaternion);
  _up.set(0,1,0).applyQuaternion(camera.quaternion);
  const angle=Math.atan2(-_delta.dot(_right),_delta.dot(_up));

  // RC165: High-speed aerated stream droplets (fast, white, transparent)
  const streamSpeed=32.0+Math.random()*8.0;
  const flightTime=length/streamSpeed;
  for(let k=0;k<3;k++){
   const pvx=(_delta.x/length)*streamSpeed+(Math.random()-0.5)*1.2;
   const pvz=(_delta.z/length)*streamSpeed+(Math.random()-0.5)*1.2;
   const pvy=(_delta.y/length)*streamSpeed+Math.min(6.5,length*0.16)+(Math.random()-0.5)*0.8;
   const dropletWidth=width*(0.9+Math.random()*0.6);
   spawnWaterParticle(from.x,from.y,from.z,pvx,pvy,pvz,flightTime*(1.0+k*0.1),dropletWidth,dropletWidth*3.6,0.45,false,waterWhiteColor);
  }

  // Aerodynamically-elongated continuous stream core
  const steps=Math.min(9,Math.max(4,Math.ceil(length*0.55)));
  for(let i=0;i<steps;i++){
   const t=(i+(clock*12.0%1))/steps;
   _v1.copy(from).addScaledVector(_delta,t);
   _v1.y+=Math.sin(t*Math.PI)*Math.min(4.8,length*0.13);
   const w=width*(1.0+t*1.8);
   const lenFactor=1.8+t*1.2; // Forward droplet elongation
   spray.add(_v1,w,w*lenFactor,0.40*(1.0-t*0.28),angle,waterWhiteColor);
  }

  // Terminal foaming splash and fine atomized white mist
  for(let i=0;i<3;i++){
   const a=clock*10.0+i*2.09,r=0.25+Math.random()*0.45;
   _v1.set(to.x+Math.cos(a)*r,to.y+Math.abs(Math.sin(a))*r*0.6+0.1,to.z+Math.sin(a)*r);
   spray.add(_v1,0.36,0.36,0.34,0,waterFoamColor);
  }
 }

 // Renderer-local ownership only; unowned effects (water, meteor trails, road dust) survive.
 function clearBuildingEffects(owner=null){
  let persistent=0,submitted=0;
  for(const p of [...puffs,...dustPuffs])if(p.active&&p.owner!=null&&(owner===null||p.owner===owner)){p.active=false;p.owner=null;persistent++;}
  for(const pool of [flame,smoke,dust]){const n=pool.removeOwned(owner);if(n){pool.flush(camera);submitted+=n;}}
  return {persistent,submitted};
 }
 return {
  begin,fire,setWind,water,waterJet,waterSpray,syncSubwayCraters,burst,shock,dustBurst,demolitionDustWave,sparks,steamBurst,clearBuildingEffects,
  // Structure plume switch takes effect on the next begin/fire cycle. Steam and meteor smoke remain.
  setVisualOptions(opts={}){
   if(typeof opts.structureSmoke==='boolean')structureSmokeEnabled=opts.structureSmoke;
   if(typeof opts.farStructureSmoke==='boolean')farStructureSmokeEnabled=opts.farStructureSmoke;
   if(typeof opts.waterVisuals==='boolean'){
    waterVisualsEnabled=opts.waterVisuals;
    if(!waterVisualsEnabled){for(const p of waterParticles)p.active=false;waterHead=0;spray.clear();spray.flush(camera);}
   }
   if(typeof opts.ruptureSpray==='boolean'){
    ruptureSprayEnabled=opts.ruptureSpray;
    if(!ruptureSprayEnabled){for(const p of waterParticles)if(p.active&&p.rupture)p.active=false;if(spray.removeOwned('rupture-spray'))spray.flush(camera);}
   }
   return {structureSmoke:structureSmokeEnabled,ruptureSpray:ruptureSprayEnabled,waterVisuals:waterVisualsEnabled};
  },
  setStructureSmokeLighting(darkness){smokeDarkness=Number.isFinite(darkness)?Math.max(0,Math.min(1,darkness)):0;},
  ownedEffects(owner=null){const matches=p=>p.active&&p.owner!=null&&(owner===null||p.owner===owner);return {smoke:puffs.filter(matches).length,dust:dustPuffs.filter(matches).length};},
  waterVisualsEnabled:()=>waterVisualsEnabled,
  getWaterParticleCount:()=>waterParticles.filter(p=>p.active).length,
  flush(renderCamera=camera){for(const p of pools)p.flush(renderCamera);},
  reset(){
   puffs.forEach(p=>p.active=false);
   rings.forEach(r=>r.active=false);
   dustPuffs.forEach(d=>d.active=false);
   sparkPuffs.forEach(s=>s.active=false);
   waterParticles.forEach(w=>w.active=false);
   windStrength=0;subwayCraters=[];clock=0;
   puffHead=ringHead=dustHead=sparkHead=waterHead=0;blockedWaterCalls=0;
   for(const p of pools){p.clear();p.flush(camera);}
  },
  setVisible(on){for(const p of pools)p.m.visible=on;},
  stats:()=>({
   drawBatches:pools.length,
   waterVisualsEnabled,blockedWaterCalls,waterBillboards:spray.n,renderedWaterBillboards:spray.m.count,
   activeWaterParticles:waterParticles.filter(p=>p.active).length,
   activeRuptureParticles:waterParticles.filter(p=>p.active&&p.rupture).length,
   structureSmokeEnabled,ruptureSprayEnabled,farStructureSmokeEnabled,
   activeDustPuffs:dustPuffs.filter(d=>d.active).length,
   activeBrickDustPuffs:dustPuffs.filter(d=>d.active&&d.col===brickDustColor).length,
   activeSparks:sparkPuffs.filter(s=>s.active).length,
   smokePuffs:smoke.n,
   windStrength,
   submittedBillboards:pools.reduce((n,p)=>n+p.n,0),billboardCapacity:pools.reduce((n,p)=>n+p.capacity,0)
  })
 };
}

// Camera distance in game metres. Keep the existing shared batch; no added draw calls.
export function structureSmokeCount(distance){return distance<70?10:distance<140?6:4;}

// T04.2: smooth distance compensation inside the existing structure pool.
// Near, meteor, steam, dust and water treatment stay exactly unchanged.
export function farStructureSmokeProfile(distance,darkness,enabled){
 const x=enabled&&Number.isFinite(distance)?Math.max(0,Math.min(1,(distance-70)/110)):0;
 const weight=x*x*(3-2*x),d=Number.isFinite(darkness)?Math.max(0,Math.min(1,darkness)):0;
 return {weight,scale:1+weight*.22,alpha:1+weight*.55,nightTint:weight*d*.50};
}
