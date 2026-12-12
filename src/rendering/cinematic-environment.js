import {craterHolesUniform} from './crater-holes.js';

export const stormSurfaceWetness={value:0};

// Distant catastrophe atmosphere is a screen-space shader treatment, not a
// new light, draw call or collision effect. Damage remains a separate system.
export function disasterSkyIntensity(wave=1,skylineDamage=0){
 const chapter=Number.isFinite(wave)?Math.max(0,Math.min(1,(wave-1)/14)):0;
 const damage=Number.isFinite(skylineDamage)?Math.max(0,Math.min(1,skylineDamage)):0;
 return (chapter*0.35+damage*0.55);
}

// v4.2 cinematic sky and street surface treatment.
export function createCinematicSky(THREE,scene){
 const uniforms={phase:{value:0},darkness:{value:0},aspect:{value:1.78},time:{value:0},disaster:{value:.12},altitude:{value:0},storm:{value:0}};
 const material=new THREE.ShaderMaterial({depthWrite:false,depthTest:false,uniforms,
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.9999,1.0);}`,
 fragmentShader:`uniform float phase,darkness,aspect,time,disaster,altitude,storm;varying vec2 vUv;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){float night=darkness;float dusk=exp(-pow((phase-.34)*12.,2.))+exp(-pow((phase-.84)*12.,2.));
 vec3 horizon=mix(vec3(.81,.86,.90),vec3(.14,.17,.26),night),zenith=mix(vec3(.33,.49,.67),vec3(.012,.022,.065),night);
 horizon=mix(horizon,vec3(.98,.62,.42),dusk*.88);zenith=mix(zenith,vec3(.18,.12,.28),dusk*.75);
 vec3 col=mix(horizon,zenith,pow(vUv.y,.72));
 float altFactor=clamp((altitude-32.)/78.,0.,1.);
 vec3 stratosphere=mix(vec3(.08,.15,.28),vec3(.003,.005,.018),night);
 stratosphere=mix(stratosphere,vec3(.08,.04,.16),dusk*.90);
 vec3 deepCosmos=mix(vec3(.004,.006,.016),vec3(.0006,.001,.004),night);
 stratosphere=mix(stratosphere,deepCosmos,altFactor*.88);
 float upperAtmo=smoothstep(.52,1.0,vUv.y);
 col=mix(col,stratosphere,max(upperAtmo*.74,altFactor*.82));
 float airglow=smoothstep(.78,1.0,vUv.y);
 col+=mix(vec3(.025,.055,.095),vec3(.045,.018,.075),dusk)*airglow*(1.-night*.55);
 float limb=exp(-pow((vUv.y-.26+altFactor*.12)*11.,2.))*altFactor;
 col+=vec3(.09,.46,.92)*limb*.90;
 vec2 uv=vUv*vec2(aspect,1.);
 vec2 cloudUV=uv*vec2(2.6,8.5)+vec2(time*.0015,0.);
 float cloud=0.,weight=.5;
 for(int octave=0;octave<5;octave++){cloud+=noise(cloudUV)*weight;cloudUV=cloudUV*2.03+vec2(17.1,9.2);weight*=.5;}
 float sheet=smoothstep(.43,.71,cloud)*smoothstep(.12,.52,vUv.y)*(1.-altFactor*.85);
 float rim=smoothstep(.48,.58,cloud)*(1.-smoothstep(.58,.72,cloud));
 vec3 cloudColor=mix(vec3(.82,.85,.88),vec3(.09,.12,.19),night);
 cloudColor=mix(cloudColor,vec3(1.0,.62,.48),dusk*rim*.75);
 col=mix(col,cloudColor,sheet*(.38+.25*dusk));
 col=mix(col,mix(vec3(.38,.45,.53),vec3(.58,.65,.71),1.-vUv.y),storm*.62*(1.-altFactor*.65));
 vec2 moonUV=(vUv-vec2(.82,.86))*vec2(aspect,1.);float md=length(moonUV);float disc=1.-smoothstep(.025,.026,md);
 if(night>0.){
  col+=vec3(.42,.49,.68)*exp(-md*55.)*night*.3;
  if(disc>0.){
   float craters=noise(moonUV*580.)*.14+noise(moonUV*230.)*.12;
   col=mix(col,vec3(.89,.90,.83)-craters,disc*night);
  }
 }
 vec2 grid=uv*340.,cell=floor(grid),st=fract(grid)-.5;float chance=hash(cell);
 if(chance>=.991){
  float starDistance=length(st);
  if(starDistance<.20&&night>0.){
   float star=(1.-smoothstep(.025,.20,starDistance))*(.5+.5*hash(cell+5.));
   col+=mix(vec3(.7,.80,1.),vec3(1.,.85,.64),hash(cell+17.))*star*night*smoothstep(.25,.65,vUv.y)*(1.-sheet*.8);
  }
  if(chance>=.994&&starDistance<.18){
   float highStar=1.-smoothstep(.025,.18,starDistance);
   col+=vec3(.85,.9,.98)*highStar*(smoothstep(.70,1.,vUv.y)+altFactor*.75)*(1.-sheet)*(.15+.85*night+altFactor*.75);
  }
 }
 float sun=exp(-length((vUv-vec2(.18,.82))*vec2(aspect,1.))*38.);col+=vec3(1.0,.78,.52)*sun*(1.-night)*(.24+dusk*0.65);
 // Distant skyline impact glows extend above the roofline instead of
 // disappearing behind the foreground. Restrained radiance, no extra draw calls.
 float impactWest=exp(-pow((vUv.x-.31)*9.5,2.)-pow((vUv.y-.49)*7.8,2.));
 float impactEast=exp(-pow((vUv.x-.68)*6.8,2.)-pow((vUv.y-.55)*7.2,2.));
 float emberPulse=.80+.12*sin(time*.95)+.08*sin(time*1.73+2.);
 float distantFire=disaster*(impactWest*.34+impactEast*.43)*emberPulse*(.62+.38*night)*(1.-altFactor*.65);
 float horizonHaze=exp(-pow((vUv.y-.36)*8.5,2.))*disaster*.26*(1.-altFactor*.7);
 col+=vec3(.90,.24,.08)*distantFire+vec3(.85,.34,.10)*horizonHaze;
 gl_FragColor=vec4(col,1.);}`});
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);plane.frustumCulled=false;plane.renderOrder=-1000;scene.add(plane);
 return {mesh:plane,setPhase(p,d=0,dt=0,disasterLevel=.12,alt=0,storm=0){uniforms.storm.value=storm;uniforms.phase.value=p;uniforms.darkness.value=d;uniforms.disaster.value=Math.max(0,Math.min(1,disasterLevel));uniforms.aspect.value=globalThis.innerWidth/Math.max(1,globalThis.innerHeight);uniforms.time.value+=dt;uniforms.altitude.value=THREE.MathUtils.lerp(uniforms.altitude.value,alt,0.12);}};
}

function pavementMaterial(THREE,color,kind){
 const mat=new THREE.MeshStandardMaterial({color,roughness:kind==='road'?.38:.84,metalness:kind==='road'?.18:0});
 mat.onBeforeCompile=(shader)=>{
  shader.uniforms.uCraterHoles=craterHolesUniform;
  shader.uniforms.uStormWetness=stormSurfaceWetness;
  shader.vertexShader='varying vec3 vRoadPos;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
 vec4 roadLocal=vec4(transformed,1.0);
 #ifdef USE_INSTANCING
 roadLocal=instanceMatrix*roadLocal;
 #endif
 vRoadPos=(modelMatrix*roadLocal).xyz;`);
  shader.fragmentShader='uniform float uStormWetness;\nuniform vec4 uCraterHoles[8];\nvarying vec3 vRoadPos;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 for(int i=0;i<8;i++){
  if(uCraterHoles[i].z>0.01){
   float dx=vRoadPos.x-uCraterHoles[i].x;
   float dz=vRoadPos.z-uCraterHoles[i].y;
   if(dx*dx+dz*dz<uCraterHoles[i].z){
    discard;
   }
  }
 }`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float grain=fract(sin(dot(floor(vRoadPos.xz*20.),vec2(12.9898,78.233)))*43758.5453);
 float grain2=fract(sin(dot(floor(vRoadPos.xz*4.2),vec2(54.1,21.7)))*21457.1);
 diffuseColor.rgb*=mix(.82,1.12,grain)*mix(.88,1.10,grain2);
 ${kind==='road'?
 `float patch=step(.94,fract(vRoadPos.x*.17+floor(vRoadPos.z*.22)*.07)); diffuseColor.rgb*=1.-patch*.14;
  float oil=step(.985,fract(sin(dot(floor(vRoadPos.xz*1.3),vec2(2.3,7.1)))*418.2)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.17,.18),oil*.10);
  vec2 dampCell=fract(vRoadPos.xz*vec2(.29,.51))-.5;
  float puddle=(1.-smoothstep(.11,.24,length(dampCell*vec2(.75,1.35)+(grain2-.5)*.055)))*uStormWetness;
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.70+vec3(.055,.071,.09),puddle*.55);
  diffuseColor.rgb*=1.-uStormWetness*.13;`:
 `float joint=max(step(fract(vRoadPos.x*.58),.012),step(fract(vRoadPos.z*.55),.012)); diffuseColor.rgb*=1.-joint*.20;`}
 `);
 };
 mat.customProgramCacheKey=()=>`dragon-pavement-${kind}-v43`;
 return mat;
}
export function addStreetSurfaceDetail(THREE,root){
 const road=pavementMaterial(THREE,0x35383f,'road');
 const walk=pavementMaterial(THREE,0xb8b1a6,'walk');
 let roads=0,walks=0;
 root.traverse(o=>{if(!o.isMesh||!o.material||!o.geometry?.isBoxGeometry||!o.position)return;
 if(o.position.y<-.28&&o.position.y>-.58&&o.scale.y<.30){
  if(o.material.color?.getHex()===0x34373b && o.scale.x>9){o.material=road;roads++;}
  else if(o.material.color?.getHex()===0xa9a8a0&&o.scale.x>3){o.material=walk;walks++;}
 }
 });
 return {roads,walks};
}
