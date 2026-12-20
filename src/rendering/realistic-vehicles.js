// Original procedural assets: curved bodywork, fitted glazing and mechanical detail.
// Generic silhouettes and liveries; no third-party model downloads.
import {batchRigidOpaqueVehicle,isRigidBatchMaterial} from './rigid-batch.js';
const ROTOR_DISC_VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const ROTOR_DISC_FRAG=`varying vec2 vUv;uniform float uOpacity;
 void main(){float r=length((vUv-0.5)*2.0);if(r>1.0||r<0.12)discard;
 float ring=smoothstep(0.12,0.45,r)*smoothstep(1.0,0.72,r);
 float tipRing=exp(-pow((r-0.94)/0.05,2.0))*0.45;
 gl_FragColor=vec4(0.76,0.80,0.84,(ring*0.42+tipRing)*uOpacity);}`;
const SEARCHLIGHT_CONE_VERT=`varying vec2 vUv;
 varying float vFresnel;
 void main(){
  vUv=uv;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vec3 n=normalize(normalMatrix*normal);
  vFresnel=pow(clamp(abs(dot(n,normalize(-mv.xyz))),0.0,1.0),1.35);
  gl_Position=projectionMatrix*mv;
 }`;
const SEARCHLIGHT_CONE_FRAG=`varying vec2 vUv;
 varying float vFresnel;
 uniform float uOpacity;
 void main(){
  float axial=smoothstep(0.0,0.72,vUv.y)*smoothstep(1.0,0.88,vUv.y);
  float a=axial*vFresnel*uOpacity;
  if(a<0.005)discard;
  gl_FragColor=vec4(0.86,0.95,1.0,a);
 }`;
const caches=new WeakMap();
function kit(T){if(caches.has(T))return caches.get(T);const mats=new Map(),geo=new Map();
 const mat=(c,metal=.15,rough=.55)=>{const k=[c,metal,rough].join();if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough}));return mats.get(k)};
 const sphere=new T.SphereGeometry(1,24,16),box=new T.BoxGeometry(1,1,1);
 function part(g,geometry,m,x,y,z,sx=1,sy=1,sz=1){const o=new T.Mesh(geometry,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);g.add(o);return o}
 const block=(g,m,x,y,z,w,h,d)=>part(g,box,m,x,y,z,w,h,d);
 const oval=(g,m,x,y,z,w,h,d)=>part(g,sphere,m,x,y,z,w,h,d);
 function rod(g,m,a,b,r=.05){const av=new T.Vector3(...a),bv=new T.Vector3(...b),v=bv.clone().sub(av);const key=r+':c';if(!geo.has(key))geo.set(key,new T.CylinderGeometry(r,r,1,12));const o=part(g,geo.get(key),m,...av.clone().add(bv).multiplyScalar(.5).toArray(),1,v.length(),1);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o}
 function profile(g,m,points,width){const key=JSON.stringify([points,width]);if(!geo.has(key)){const shape=new T.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const e=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.055,bevelThickness:.055,curveSegments:12});e.translate(0,0,-width/2);geo.set(key,e)}return part(g,geo.get(key),m,0,0,0)}
 const beaconGlowTex=createRadialGlowTexture(T);
 const result={mat,part,block,oval,rod,profile,geo,mats,sphere,box,beaconGlowTex};caches.set(T,result);return result}
function createRadialGlowTexture(T){
 const size=64;
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++){
  for(let x=0;x<size;x++){
   const nx=(x+0.5)/size*2-1;
   const ny=(y+0.5)/size*2-1;
   const d=Math.hypot(nx,ny);
   const i=(y*size+x)*4;
   if(d>=1){data[i]=0;data[i+1]=0;data[i+2]=0;data[i+3]=0;continue;}
   const core=Math.exp(-d*d*8.5);
   const outer=Math.pow(1-d,2.6)*0.42;
   const alpha=Math.min(1,core*0.88+outer);
   data[i]=255;
   data[i+1]=Math.round(255*(0.28+0.72*core));
   data[i+2]=Math.round(255*(0.18+0.82*core));
   data[i+3]=Math.round(alpha*255);
  }
 }
 const tex=new T.DataTexture(data,size,size,T.RGBAFormat);
 tex.needsUpdate=true;
 return tex;
}
export function createRadialBeaconSprite(T,{color=0xff2418,opacity=0.72,scale=1.35}={}){
 const {beaconGlowTex}=kit(T);
 const mat=new T.SpriteMaterial({
  map:beaconGlowTex,
  color,
  transparent:true,
  opacity,
  depthWrite:false,
  blending:T.AdditiveBlending,
  fog:false,
  toneMapped:false
 });
 const sprite=new T.Sprite(mat);
 sprite.scale.setScalar(scale);
 sprite.renderOrder=4;
 return sprite;
}
// Capture only builder-owned resources, never shared cache assets or later
// gameplay attachments. Retain pre-bake resources until the model is retired.
const modelResources=new WeakMap();
export function captureVehicleResources(T,root,isBorrowed){
 const k=kit(T),shared=new Set([k.sphere,k.box,...k.geo.values(),...k.mats.values()]);
 let owned=modelResources.get(root);
 if(!owned){owned=new Set();modelResources.set(root,owned);}
 root.traverse(node=>{
  if(!node.isMesh&&!node.isLine&&!node.isSprite)return;
  if(!node.isSprite&&node.geometry&&!shared.has(node.geometry)&&!isBorrowed?.(node.geometry))owned.add(node.geometry);
  for(const m of [node.material].flat())if(m&&!shared.has(m)&&!isRigidBatchMaterial(T,m))owned.add(m);
 });
 return owned.size;
}
export function releaseVehicleResources(root){
 const owned=modelResources.get(root);
 if(!owned)return 0;
 modelResources.delete(root);
 for(const resource of owned)resource.dispose?.();
 return owned.size;
}
export function createRoadHeadlightBeam(T,L){
 // A feathered road pool follows the chassis without adding dynamic lights.
 const beamMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,
  blending:T.AdditiveBlending,uniforms:{strength:{value:0}},
  vertexShader:'varying vec2 beamUV;void main(){beamUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 beamUV;uniform float strength;
   void main(){float reach=beamUV.x;float lateral=abs(beamUV.y-.5);
    float width=mix(.14,.48,reach);float edge=1.-smoothstep(width*.35,width,lateral);
    float fade=smoothstep(0.,.06,reach)*pow(1.-reach,1.6);
    gl_FragColor=vec4(1.,.86,.61,edge*fade*strength);}`});
 const beam=new T.Mesh(new T.PlaneGeometry(9,3.8),beamMaterial);
 beam.name='vehicle-headlight-road-pool';beam.rotation.x=-Math.PI/2;
 beam.position.set(L/2+4.5,.045,0);beam.visible=false;return beam;
}
export function buildRoadVehicle(T,root,o){
 const k=kit(T),{mat,block,oval,rod,profile,part,geo}=k,L=o.length,body=mat(o.bodyHex,o.showcaseVisual?.metalness??.32,o.showcaseVisual?.roughness??.36),chrome=mat(0xaeb6ba,.78,.27),rubber=mat(0x171a1e,.03,.95),glass=o.showcaseVisual?mat(0x182a38,.30,.16):mat(0x325264,.48,.16),black=mat(0x272e35,.22,.64),white=mat(0xe5e5df,.24,.42); const busGlass=mat(0xffe2a4,.15,.1); busGlass.emissive.setHex(0xe8be72); busGlass.emissiveIntensity=.38;
 const brakes=[];const tailDim=mat(0x7d1715,.1,.3),tailBright=new T.MeshStandardMaterial({color:0xff3023,emissive:0xff2014,emissiveIntensity:2.2,roughness:.2});
 const frontSteer=[];
 const wheel=(x,z,r=.44)=>{
  if(!geo.has('wheel'+r))geo.set('wheel'+r,new T.CylinderGeometry(r,r,.24,24));
  // The front axle is articulated independently from the chassis. Keep each
  // front wheel as a child group so vehicle batching cannot freeze its steering.
  const front=x>0&&!o.bike;
  const pivot=front?new T.Group():root;
  if(front){pivot.position.set(x,0,z);root.add(pivot);frontSteer.push(pivot);}
  const px=front?0:x,pz=front?0:z;
  const w=part(pivot,geo.get('wheel'+r),rubber,px,r,pz);w.rotation.x=Math.PI/2;
  const hub=part(pivot,new T.CylinderGeometry(r*.52,r*.52,.252,16),chrome,px,r,pz);hub.rotation.x=Math.PI/2;
  for(let n=0;n<5;n++){const a=n*Math.PI*.4;rod(pivot,black,[px,r,pz+Math.sign(z)*.13],[px+Math.cos(a)*r*.42,r+Math.sin(a)*r*.42,pz+Math.sign(z)*.13],.025)}
 };

 if(o.bike){for(const x of [-1,1])wheel(x,0,.43);rod(root,chrome,[-1,.45,0],[.1,1.1,0],.06);rod(root,chrome,[.1,1.1,0],[1,.45,0],.06);oval(root,body,0,.85,0,.7,.26,.25);block(root,black,-.45,1.1,0,.6,.15,.42);rod(root,chrome,[.75,.55,0],[.85,1.5,0],.06);rod(root,chrome,[.85,1.5,-.3],[.85,1.5,.3],.04);const rider=buildPerson(T,2);rider.position.set(-.2,.35,0);rider.scale.setScalar(.85);root.add(rider);return {brakes,tailDim,tailBright,beacon:null}}
 const heavy=o.bus||o.truck||o.fireTruck||o.ambulance,top=o.fireTruck?2.4:o.bus?2.6:heavy?2.2:o.van?1.95:1.42;
 if(o.fireTruck){
  profile(root,body,[[-L/2,.52],[L/2,.52],[L/2,1.85],[L/2-.35,2.4],[L/2-2.3,2.4],[L/2-2.55,1.95],[-L/2,1.95]],1.78);
  block(root,white,L/2-1.3,2.38,0,2.15,.15,1.85);
  for(const z of [-.97,.97]){block(root,white,0,1.05,z,L-.3,.15,.03);block(root,glass,L/2-1.2,1.98,z,1.85,.52,.03);
   for(let bay=0;bay<4;bay++){const x=-L/2+.55+bay*.88;block(root,chrome,x,1.32,z,.78,.91,.04);for(let slat=0;slat<6;slat++)block(root,black,x,1+slat*.12,z*1.025,.74,.015,.02);block(root,black,x,1.55,z*1.03,.24,.04,.025)}
   for(let outlet=0;outlet<3;outlet++)oval(root,chrome,.75,1.12+outlet*.19,z*1.03,.09,.09,.04);
  }
  for(const z of [-.6,.6])rod(root,chrome,[-L/2+.4,2.16,z],[.2,2.16,z],.09);
  if(o.ladder){const ladder=new T.Group();ladder.position.set(-1.2,2.35,0);root.add(ladder);for(let stage=0;stage<3;stage++){const half=.5-stage*.1;for(const z of [-half,half]){rod(ladder,chrome,[-2,stage*.14,z],[4.5-stage*.5,stage*.14,z],.055);rod(ladder,chrome,[-2,.34+stage*.14,z],[4.5-stage*.5,.34+stage*.14,z],.045)}for(let rung=-2;rung<4.5-stage*.5;rung+=.38){rod(ladder,chrome,[rung,stage*.14,-half],[rung,stage*.14,half],.035);for(const z of [-half,half])rod(ladder,chrome,[rung,stage*.14,z],[rung+.35,.34+stage*.14,z],.03)}}root.userData.ladder=ladder;
  }else{for(let hose=0;hose<5;hose++)rod(root,mat(0xc3ae88),[-L/2+.5,2.12,-.6+hose*.27],[.1,2.12,-.6+hose*.27],.105);rod(root,chrome,[1,2.1,0],[1,2.65,0],.13);rod(root,chrome,[1,2.65,0],[1.7,2.8,0],.12)}
 }else if(o.showcaseVisual&&o.bus){
  // AG transit livery on the existing bus envelope; no new route sign or light owner.
  const navy=mat(0x24446c,.24,.48),red=mat(0xa02e35,.15,.55);
  profile(root,navy,[[-L/2,.48],[L/2,.48],[L/2,top-.5],[L/2-.45,top],[-L/2+.18,top],[-L/2,top-.2]],1.75);
  block(root,white,-.08,1.98,0,L-1.0,1.11,1.76);
  block(root,new T.MeshBasicMaterial({color:0xffe070}),L/2+.08,top-.24,0,.02,.18,1.05);
  for(const z of [-.96,.96]){
   block(root,red,0,1.36,z,L-.3,.11,.025);block(root,navy,0,1.24,z,L-.3,.12,.025);
   for(let x=-L/2+.7;x<L/2-.4;x+=.86){block(root,busGlass,x,1.93,z,.73,.77,.025);block(root,black,x+.39,1.93,z,.055,.78,.025);}
  }
 }else if(o.showcaseVisual&&!o.military&&(o.truck||o.garbage||o.ambulance)){
  // Modular cab and rear body, within existing vehicle width/length and top envelope.
  const cabFront=L/2,cabBack=cabFront-2.05,rearLen=L-2.16;
  const cargo=o.ambulance?white:o.garbage?mat(0x467c5a,.15,.65):mat(0x858b8c,.20,.61);
  profile(root,o.ambulance?white:o.garbage?body:white,[[cabBack,.48],[cabFront,.48],[cabFront,top-.5],[cabFront-.45,top],[cabBack,top]],1.75);
  block(root,cargo,-L/2+rearLen/2+.06,(top+.50)/2,0,rearLen,top-.50,1.75);
  for(const z of [-.91,.91]){
   block(root,glass,cabFront-.86,top-.43,z,1.25,.58,.03);
   if(o.ambulance){block(root,mat(0xb82824),-L/2+rearLen/2,1.00,z,rearLen-.12,.16,.025);block(root,mat(0xb82824),-L/2+rearLen/2,1.48,z,.15,.58,.025);block(root,mat(0xb82824),-L/2+rearLen/2,1.48,z,.58,.15,.025);}
   else if(!o.garbage)block(root,body,-L/2+rearLen/2,1.45,z,rearLen-.18,.30,.025);
   else block(root,black,-L/2+.38,1.23,z,.40,.42,.025);
  }
 }else if(heavy||o.van){
  profile(root,body,[[-L/2,.48],[L/2,.48],[L/2,top-.5],[L/2-.45,top],[-L/2+.18,top],[-L/2,top-.2]],1.75);
  if(o.bus)block(root,new T.MeshBasicMaterial({color:0xffe070}),L/2+.08,top-.24,0,.02,.18,1.05);
  for(const z of [-.96,.96]){if(o.bus){for(let x=-L/2+.7;x<L/2-.4;x+=.86)block(root,busGlass,x,1.93,z,.73,.77,.025);block(root,white,0,.88,z,L-.2,.14,.025)}else block(root,glass,L/2-.86,top-.43,z,1.25,.58,.03)}
  if(o.ambulance)for(const z of [-.91,.91]){block(root,mat(0xb82824),-.5,1.35,z,.16,.65,.025);block(root,mat(0xb82824),-.5,1.35,z,.65,.16,.03)}
 }else{
  const cabin=o.style==='crossover'?1.78:1.49,rear=o.style==='wagon'||o.style==='crossover'?-L/2+.28:-.97;
  profile(root,body,[[-L/2,.47],[L/2,.47],[L/2,.87],[L/2-.55,.98],[.65,1.06],[.18,cabin],[rear,cabin],[-L/2,1.01],[-L/2,.88]],1.65);
  if(o.style==='wagon'||o.style==='crossover')for(const z of [-.60,.60])rod(root,chrome,[-1.35,cabin+.10,z],[.1,cabin+.10,z],.025);
  for(const z of [-.83,.83]){profile(root,glass,[[-1.3,1.04],[-.9,cabin-.1],[.12,cabin-.1],[.49,1.04]],.015).position.z=z;block(root,black,-.48,1.24,z*1.01,.075,.40,.035);block(root,chrome,-.7,.95,z*1.02,.20,.035,.035)}
 }
 if(o.fireTruck){const screen=block(root,glass,L/2-.065,2.12,0,.045,.51,1.5);screen.rotation.z=.56;rod(root,black,[L/2+.07,1.90,0],[L/2-.20,2.36,0],.035);}
 else if(heavy||o.van){block(root,glass,L/2+.07,top-.58,0,.045,.70,1.45);block(root,black,L/2+.10,top-.58,0,.02,.74,.045);}
 else {const tall=o.style==='crossover',long=o.style==='wagon'||tall;const screen=block(root,glass,.40,tall?1.40:1.28,0,.035,tall?.76:.56,1.43);screen.rotation.z=tall?.61:.83;const rear=block(root,glass,long?-L/2+.20:-1.24,tall?1.38:1.25,0,.025,tall?.73:.53,1.40);rear.rotation.z=long?-.28:-.93;}

 for(const z of [-.95,.95]){oval(root,body,L/2-1.15,heavy?1.85:1.16,z,.17,.10,.17);rod(root,chrome,[L/2-1.2,heavy?1.77:1.1,z*.85],[L/2-1.15,heavy?1.85:1.16,z],.025)}
 for(const x of [-L*.31,L*.31])for(const z of [-.9,.9])wheel(x,z,heavy?.50:.40);
 if(o.ladder||o.bus||o.garbage)for(const z of [-.9,.9])wheel(-L*.31+.98,z,.5);
 block(root,chrome,L/2+.07,.57,0,.14,.16,1.8);block(root,chrome,-L/2-.07,.57,0,.14,.16,1.8);
 for(let i=0;i<5;i++)block(root,black,L/2+.09,.78+i*.055,0,.035,.025,.74);
 const head=mat(0xffffd6,.08,.12);head.emissive.setHex(0xffedb4);head.emissiveIntensity=.15;
 const beam=createRoadHeadlightBeam(T,L);root.add(beam);
 root.userData.headlightBeam=beam;root.userData.headlightMaterial=head;
 for(const z of [-.65,.65]){block(root,head,L/2+.08,.88,z,.06,.19,.35);brakes.push(block(root,tailDim,-L/2-.09,.88,z,.06,.18,.31))}
 // Narrow AG presentation intake: chassis-mounted trim only, no new owners or pivots.
 if(o.showcaseVisual){
  const plate=mat(0xf3f2e8,.08,.50),trim=mat(0x272e35,.16,.68);
  block(root,plate,-L/2-.09,.72,0,.03,.18,.36);
  if(!heavy&&!o.van){for(const z of [-.855,.855]){
   block(root,chrome,.10,.96,z,.18,.032,.025);
   block(root,trim,.24,.74,z,.018,.33,.018);
  }}
  if(o.police){const navy=mat(0x24446c,.22,.48),gold=mat(0xc8a04b,.23,.48);for(const z of [-.885,.885]){
   block(root,navy,0,.72,z,L*.62,.30,.025);block(root,gold,-.02,.90,z,L*.68,.055,.025);
  }}
  if(o.van&&!o.military){for(const z of [-.935,.935])block(root,trim,-.45,.98,z,L*.48,.06,.025);}
 }
 if(o.taxi)block(root,mat(0xfff2b4),-.4,top+.12,0,.55,.18,.4);
 let beacon=null;if(o.emergency){if(o.police){const bar=new T.Group();bar.position.set(L/2-1.1,top+.13,0);root.add(bar);block(bar,chrome,0,-.04,0,.55,.05,.85);block(bar,mat(0xee2211,.1,.2),0,.02,-.28,.28,.14,.32);block(bar,mat(0x1177ee,.1,.2),0,.02,.28,.28,.14,.32);beacon=block(bar,mat(0xffffff,.1,.1),0,.02,0,.26,.14,.22);}else beacon=block(root,mat(0x287eff),L/2-1.1,top+.13,0,.7,.17,.8);}
 root.userData.frontSteer=frontSteer;root.userData.brakes=brakes;root.userData.tailDim=tailDim;root.userData.tailBright=tailBright;
 return {beacon,brakes,tailDim,tailBright};
}
export function setRoadVehicleNight(root,darkness,moving=true){
 const strength=Math.max(0,Math.min(1,(darkness-.15)/.62));
 const beam=root.userData.headlightBeam;
 if(beam){beam.visible=moving&&strength>.001;beam.material.uniforms.strength.value=strength*.32;}
 if(root.userData.headlightMaterial)root.userData.headlightMaterial.emissiveIntensity=.15+strength*1.85;
}
const STREET_WASH_VERT = `varying vec2 vWorldOffset;
void main() {
  vWorldOffset = vec2(position.x * 23.0, -position.y * 16.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const STREET_WASH_FRAG = `uniform float uTime;
uniform float uStrength;
uniform float uNight;
uniform float uPhaseCode;
uniform float uFlash;
uniform float uSweepAngle;
varying vec2 vWorldOffset;
void main() {
  if (uStrength <= 0.005) discard;
  vec2 n = vec2(vWorldOffset.x / 23.0, vWorldOffset.y / 16.0);
  float r2 = dot(n, n);
  if (r2 >= 1.0) discard;
  float r = sqrt(r2);
  float edgeFade = 1.0 - smoothstep(0.68, 1.0, r);
  float core = exp(-r2 * 2.1);
  float midWash = exp(-r2 * 1.05);
  float invR2 = 1.0 / max(1e-5, r2);
  float cos2t = (n.x * n.x - n.y * n.y) * invR2;
  float sin2t = (2.0 * n.x * n.y) * invR2;
  float sweepCos = cos2t * cos(uSweepAngle) + sin2t * sin(uSweepAngle);
  float sweep = pow(max(0.0, sweepCos), 3.6) * smoothstep(0.06, 0.42, r) * (1.0 - smoothstep(0.75, 1.0, r));
  // Explicit North sidewalk/facade apron & South Broad St curb red splash bands
  float curbA = (vWorldOffset.y + 10.6) * 0.34;
  float curbB = (vWorldOffset.y - 10.6) * 0.34;
  float curbX = vWorldOffset.x / 15.5;
  float curbBand = (exp(-curbA * curbA) + exp(-curbB * curbB)) * exp(-curbX * curbX);
  float phaseRing = 0.0;
  float amberMix = 0.0;
  if (uPhaseCode < 0.5) {
    float waveR = fract(1.0 - uTime * 0.85);
    float dRing = (r - waveR) * 14.0;
    phaseRing = exp(-dRing * dRing) * 0.80;
  } else if (uPhaseCode < 1.5) {
    float holdR = 0.54 + 0.03 * sin(uTime * 6.0);
    float dHold = (r - holdR) * 16.0;
    phaseRing = exp(-dHold * dHold) * (0.58 + 0.42 * uFlash);
    float ax = (vWorldOffset.x + 3.0) / 5.5;
    float ay = vWorldOffset.y / 4.2;
    amberMix = exp(-ax * ax - ay * ay) * 0.45;
  } else {
    float liftR = clamp(1.0 - uFlash * 0.85, 0.25, 0.96);
    float dLift = (r - liftR) * 13.0;
    phaseRing = exp(-dLift * dLift) * (0.44 + 0.78 * uFlash);
  }
  float dayBoost = mix(1.24, 0.98, uNight);
  float pattern = clamp((core * 0.66 + midWash * 0.46 + sweep * 0.54 + curbBand * 0.92 + phaseRing * 0.66 + uFlash * core * 0.48) * uStrength, 0.0, 0.99);
  vec3 deepRed = vec3(0.90, 0.05, 0.02);
  vec3 hotRed = vec3(1.0, 0.36, 0.18);
  vec3 tint = mix(deepRed, hotRed, clamp(core * 0.55 + sweep * 0.45 + phaseRing * 0.5 + uFlash * 0.38 + uNight * 0.24, 0.0, 1.0));
  tint = mix(tint, vec3(1.0, 0.72, 0.28), amberMix * uStrength);
  float alpha = clamp(pattern * mix(0.80, 0.92, uNight) * dayBoost, 0.0, 0.94) * edgeFade;
  if (alpha <= 0.005) discard;
  gl_FragColor = vec4(tint, alpha);
}`;
export function createRescueStreetWash(T) {
  const geo = new T.CircleGeometry(1, 32);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uNight: { value: 0 },
      uPhaseCode: { value: 0 },
      uFlash: { value: 0 },
      uSweepAngle: { value: 0 }
    },
    vertexShader: STREET_WASH_VERT,
    fragmentShader: STREET_WASH_FRAG
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.07, 16);
  mesh.scale.set(23, 16, 1);
  mesh.renderOrder = 2;
  mesh.visible = false;
  mesh.name = 'rescue-lz-street-wash';
  return { mesh, uniforms: mat.uniforms, dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); } };
}
export function buildHelicopter(T,root,variant=0){
 const {mat,block,oval,rod,part,geo}=kit(T),fire=variant===2,heavy=variant>0,color=mat(fire?0xb83525:heavy?0xe6e5dc:0x294f70,.30,.37),glass=mat(0x254450,.52,.14),metal=mat(0x5d6268,.65,.35),dark=mat(0x22292e,.2,.62),white=mat(0xe9e6d8);
 oval(root,color,-.25,0,0,heavy?2.15:1.75,.82,.91);oval(root,glass,1.13,.04,0,1.0,.68,.82);oval(root,color,1.24,-.42,0,.90,.24,.77);
 rod(root,color,[2.10,-.10,0],[1.56,.63,0],.045);rod(root,color,[1.56,.63,0],[.72,.72,0],.045);
 // Windscreen framing and segmented cabin glazing.
 for(const z of [-.76,.76]){rod(root,color,[1.84,-.2,z*.55],[1.45,.62,z*.6],.045);rod(root,color,[1.45,.62,z*.6],[.6,.66,z],.045);for(const x of [-1.15,-.25]){oval(root,glass,x,.16,z,.37,.39,.10);rod(root,metal,[x-.43,-.45,z],[x-.43,.64,z],.018)}block(root,white,-.7,-.35,z,1.8,.12,.025)}
 const tailBoom=part(root,new T.CylinderGeometry(.10,.36,4.3,20),color,-3.65,.27,0);tailBoom.rotation.z=-Math.PI/2;
 const fin=block(root,color,-5.6,.87,0,.65,1.4,.12);fin.rotation.z=-.24;block(root,color,-4.85,.3,0,1,.10,2);
 for(const z of heavy?[]:[-.95,.95]){rod(root,metal,[-1.7,-1,z],[1.8,-1,z],.065);rod(root,metal,[1.8,-1,z],[2,-.8,z],.065);for(const x of [-1,1])rod(root,metal,[x,-.48,z*.6],[x,-1,z],.055)}
 if(heavy){for(const x of [-1.25,1.15])for(const z of [-.86,.86]){rod(root,metal,[x,-.5,z*.7],[x,-1.05,z],.065);const wheel=part(root,new T.CylinderGeometry(.21,.21,.15,20),dark,x,-1.07,z);wheel.rotation.x=Math.PI/2;}block(root,white,-.75,-.60,0,1.9,.16,1.4);}
 for(const z of heavy?[-.4,.4]:[0]){oval(root,color,-.5,.73,z,.85,.30,.24);const exhaust=part(root,new T.CylinderGeometry(.18,.18,.5,18),dark,-1.35,.75,z);exhaust.rotation.z=Math.PI/2}
 rod(root,metal,[0,.6,0],[0,1.5,0],.09);oval(root,metal,0,1.42,0,.28,.12,.28);
 const rotor=new T.Group();rotor.position.y=1.5;root.add(rotor);for(let i=0;i<(heavy?5:4);i++){const blade=block(rotor,dark,2.1,.01,0,4.2,.035,.23);blade.rotation.y=i*Math.PI*2/(heavy?5:4);blade.position.set(Math.cos(blade.rotation.y)*2.1,0,-Math.sin(blade.rotation.y)*2.1)}
 if(!geo.has('rotorBlurDisc')){const d=new T.CircleGeometry(4.45,28);d.rotateX(-Math.PI/2);geo.set('rotorBlurDisc',d);}
 const rotorBlurMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uOpacity:{value:.72}},vertexShader:ROTOR_DISC_VERT,fragmentShader:ROTOR_DISC_FRAG});
 const rotorBlurDisc=new T.Mesh(geo.get('rotorBlurDisc'),rotorBlurMat);rotorBlurDisc.position.y=.03;rotor.add(rotorBlurDisc);
 const tail=new T.Group();tail.position.set(-5.62,.85,.18);root.add(tail);for(let i=0;i<4;i++){const a=i*Math.PI/2;const blade=block(tail,dark,Math.cos(a)*.43,Math.sin(a)*.43,0,.85,.07,.035);blade.rotation.z=a}
 if(fire){oval(root,white,-.35,-.72,0,1.25,.35,.64);rod(root,metal,[.2,-.85,0],[.5,-1.45,0],.14)}
 // Model-accurate Bell/Airbus utility helicopter aviation lighting:
 // Port/Starboard nav lights on horizontal stabilizer wingtips, steady white aft fin light,
 // dorsal vertical-fin red anti-collision beacon, ventral belly red strobe, upper tailboom white strobe, and chin searchlight.
 const navPort=oval(root,new T.MeshBasicMaterial({color:0xff1818,fog:false,toneMapped:false}),-4.85,.32,-1.04,.075,.075,.075);
 const navStarboard=oval(root,new T.MeshBasicMaterial({color:0x14ff62,fog:false,toneMapped:false}),-4.85,.32,1.04,.075,.075,.075);
 const navAftWhite=oval(root,new T.MeshBasicMaterial({color:0xffffff,fog:false,toneMapped:false}),-5.96,1.08,0,.07,.07,.07);
 const beacon=oval(root,new T.MeshBasicMaterial({color:0xff2418,transparent:true,opacity:.96,fog:false,toneMapped:false}),-5.65,1.63,0,.115,.115,.115);
 const bellyStrobe=oval(root,new T.MeshBasicMaterial({color:0xff2818,transparent:true,opacity:.92,fog:false,toneMapped:false}),-1.65,-.46,0,.10,.09,.10);
 const strobe=oval(root,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.92,fog:false,toneMapped:false}),-2.35,.50,0,.095,.095,.095);
 const cockpitGlow=oval(root,new T.MeshBasicMaterial({color:0xaef0ff,transparent:true,opacity:.72,depthWrite:false}),1.05,.05,0,.65,.45,.55);
 const searchlightMount=new T.Group();
 searchlightMount.position.set(1.35,-.62,0);
 root.add(searchlightMount);
 const gimbalBracket=part(searchlightMount,new T.CylinderGeometry(.12,.12,.14,12),metal,0,.07,0);
 const searchlightGimbal=new T.Group();
 searchlightMount.add(searchlightGimbal);
 const lampHousing=part(searchlightGimbal,new T.CylinderGeometry(.18,.24,.36,14),dark,0,-.16,0);
 const lens=new T.Mesh(new T.CircleGeometry(.20,14),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}));
 lens.rotation.x=-Math.PI/2;lens.position.y=-.34;searchlightGimbal.add(lens);

 if(!geo.has('searchlightCone')){const g=new T.CylinderGeometry(.22,5.4,36,20,1,true);g.translate(0,-18,0);geo.set('searchlightCone',g);}
 const searchlightConeMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,uniforms:{uOpacity:{value:.28}},vertexShader:SEARCHLIGHT_CONE_VERT,fragmentShader:SEARCHLIGHT_CONE_FRAG});
 const searchlightCone=new T.Mesh(geo.get('searchlightCone'),searchlightConeMat);
 searchlightCone.position.y=-.34;
 searchlightGimbal.add(searchlightCone);
 const innerCore=null;

 root.userData.rotorBlurDisc=rotorBlurDisc;
 root.userData.navPort=navPort;
 root.userData.navStarboard=navStarboard;
 root.userData.navAftWhite=navAftWhite;
 root.userData.beacon=beacon;
 root.userData.bellyStrobe=bellyStrobe;
 root.userData.strobe=strobe;
 root.userData.cockpitGlow=cockpitGlow;
 root.userData.searchlightCone=searchlightCone;
 root.userData.innerCore=innerCore;
 root.userData.searchlightGimbal=searchlightGimbal;
 root.userData.searchlightMount=searchlightMount;
 root.userData.lightingMounts={
  model:'utility-single-rotor',
  navPort:[-4.85,.32,-1.04],
  navStarboard:[-4.85,.32,1.04],
  navAftWhite:[-5.96,1.08,0],
  beaconUpper:[-5.65,1.63,0],
  beaconBelly:[-1.65,-.46,0],
  whiteStrobe:[-2.35,.50,0],
  searchlightMount:[1.35,-.62,0]
 };
 batchRigidOpaqueVehicle(T,root,{exclude:[navPort,navStarboard,navAftWhite,beacon,bellyStrobe,strobe,cockpitGlow],batchName:'batched-helicopter-hull'});
 batchRigidOpaqueVehicle(T,tail,{batchName:'batched-helicopter-tail'});
 root.userData.aircraftVariant=['news-camera-helicopter','police-patrol-helicopter','firefighting-tanker'][variant];return {rotor,rotorBlurDisc,tail,beacon,bellyStrobe,strobe,navPort,navStarboard,navAftWhite,cockpitGlow,searchlightCone,searchlightGimbal,firefighting:fire};
}
export function buildPerson(T,seed=0,showcase=false){const {mat,oval,rod}=kit(T),g=new T.Group(),cloth=showcase?mat([0x385470,0x8f3a34,0x3b4d3f,0xc29838,0x4b465c,0x2a2f36,0x9b5a3c,0x5c7282,0x7c435a,0xd1cdc4][seed%10],.02,.88):mat([0x4f687c,0x865853,0x5e685c,0xada394][seed%4]),skin=showcase?mat([0xc99672,0x84573e,0xdcb896,0x5c3c2a,0xb58160][seed%5],.02,.72):mat([0xb98564,0x76503a,0xd5ac87][seed%3]),pants=showcase?mat([0x24303c,0x1e2024,0x3c3732,0x4e483c,0x293b52][seed%5],.02,.90):mat(0x303942),shoe=mat(0x252629);
 oval(g,cloth,0,.93,0,.20,.32,.14);oval(g,skin,0,1.39,0,.125,.16,.12);oval(g,showcase?mat([0x241d18,0x453224,0x6b4b2f,0x161618,0x8d8882][seed%5],.04,.86):mat(0x45382c),0,1.49,-.02,.128,.09,.12);
 if(showcase&&seed%4===0)oval(g,mat(0x283440,.04,.85),0,.98,-.12,.14,.18,.08);
 const limbs=[];
 for(const side of [-1,1]){const leg=new T.Group();leg.position.set(side*.105,.71,0);g.add(leg);rod(leg,pants,[0,0,0],[0,-.58,0],.073);oval(leg,shoe,0,-.6,.055,.09,.06,.16);limbs.push(leg);const arm=new T.Group();arm.position.set(side*.22,1.12,0);g.add(arm);rod(arm,cloth,[0,0,0],[side*.04,-.35,0],.055);oval(arm,skin,side*.04,-.39,0,.055,.07,.05);limbs.push(arm)}g.userData.limbs=limbs;return g}
export function animatePerson(g,t,moving=true,panicked=false){
 if(!g.userData.limbs)return;
 g.userData.limbs.forEach((limb,i)=>{
  if(i<2){
   limb.rotation.x=moving?Math.sin(t)*(panicked?.65:.32)*(i===0?1:-1):0;
  }else{
   if(panicked){
    limb.rotation.x=Math.sin(t*1.4+(i===2?0:Math.PI))*.85-.45;
    limb.rotation.z=(i===2?-.32:.32);
   }else{
    limb.rotation.x=moving?Math.sin(t)*.32*(i===3?1:-1):0;
    limb.rotation.z=0;
   }
  }
 });
}

export function buildChinookHelicopter(T,root,options={}){
 const {mat,block,oval,rod,part}=kit(T);
 const olive=mat(0x384736,.25,.65),darkMetal=mat(0x232726,.45,.55),glass=mat(0x28424e,.65,.15),black=mat(0x1a1e1d,.2,.8),white=mat(0xdfdbcb,.2,.4);
 block(root,olive,0,1.45,0,9.6,2.1,2.1);
 const nose=block(root,olive,4.95,1.35,0,1.6,1.8,1.8);nose.rotation.z=-0.15;
 oval(root,glass,5.25,1.55,0,.85,.65,1.6);
 for(const z of [-1.22,1.22]){
  block(root,olive,-.4,.85,z,6.8,.85,.55);
  for(let w=-3;w<=3;w++)oval(root,glass,w*1.05,1.65,z*.92,.22,.22,.08);
 }
 block(root,olive,3.8,2.65,0,1.5,.85,1.1);
 block(root,olive,-4.2,3.15,0,1.9,1.65,1.2);
 const rampGroup=new T.Group();rampGroup.position.set(-4.8,.55,0);root.add(rampGroup);
 const rampDoor=block(rampGroup,darkMetal,-.95,.05,0,1.9,.15,1.6);rampDoor.rotation.z=-0.35;
 for(const x of [-3.2,2.8]){
  for(const z of [-1.35,1.35]){
   rod(root,darkMetal,[x,.85,z],[x,.35,z],.08);
   const wheel=part(root,new T.CylinderGeometry(.32,.32,.22,16),black,x,.32,z);wheel.rotation.x=Math.PI/2;
  }
 }
 const rotorFront=new T.Group();rotorFront.position.set(3.8,3.2,0);root.add(rotorFront);
 for(let i=0;i<3;i++){
  const a=(i*Math.PI*2)/3;
  const blade=block(rotorFront,black,Math.cos(a)*2.3,.02,Math.sin(a)*2.3,4.6,.035,.32);blade.rotation.y=a;
 }
 const rotorAft=new T.Group();rotorAft.position.set(-4.2,4.1,0);root.add(rotorAft);
 for(let i=0;i<3;i++){
  const a=(i*Math.PI*2)/3;
  const blade=block(rotorAft,black,Math.cos(a)*2.3,.02,Math.sin(a)*2.3,4.6,.035,.32);blade.rotation.y=a;
 }
 // CH-47 Chinook model-accurate aviation lighting:
 // Dorsal red beacons on forward roof spine & aft pylon fairing (clear of hubs/blades),
 // ventral keel red anti-collision strobe, port/starboard sponson navigation lights, white aft pylon light, and nose landing flood.
 const beaconFront=oval(root,new T.MeshBasicMaterial({color:0xff2018,transparent:true,opacity:0.96,fog:false,toneMapped:false}),2.85,2.54,0,.22,.22,.22);
 const beaconRotor=new T.Group();beaconRotor.position.set(2.85,2.62,0);root.add(beaconRotor);
 block(beaconRotor,new T.MeshBasicMaterial({color:0xff1e1e,transparent:true,opacity:0.96,fog:false,toneMapped:false}),0,0,0,.95,.16,.20);
 const beaconFlare=createRadialBeaconSprite(T,{color:0xff2820,opacity:0.74,scale:1.28});
 beaconFlare.position.set(2.85,2.58,0);root.add(beaconFlare);
 const beaconAft=oval(root,new T.MeshBasicMaterial({color:0xff2418,transparent:true,opacity:0.96,fog:false,toneMapped:false}),-3.45,3.98,0,.22,.22,.22);
 const bellyLight=oval(root,new T.MeshBasicMaterial({color:0xff2418,transparent:true,opacity:0.94,fog:false,toneMapped:false}),.35,0.34,0,.16,.13,.16);
 const bellyStrobe=createRadialBeaconSprite(T,{color:0xff2818,opacity:0.68,scale:1.08});
 bellyStrobe.position.set(.35,0.34,0);root.add(bellyStrobe);
 const cockpitGlow=oval(root,new T.MeshBasicMaterial({color:0xffe299,transparent:true,opacity:0.85}),4.8,1.45,0,0.55,0.40,0.75);
 const landingLight=oval(root,new T.MeshBasicMaterial({color:0xfff4d8,transparent:true,opacity:0.92,fog:false,toneMapped:false}),5.38,1.02,0,.18,.18,.22);
 const rampFlood=block(root,new T.MeshBasicMaterial({color:0xffa040,transparent:true,opacity:0.65,fog:false}),-4.9,.95,0,.35,.22,1.5);
 const lzGeo=new T.CircleGeometry(10.5,24);lzGeo.rotateX(-Math.PI/2);
 const lzPool=new T.Mesh(lzGeo,new T.MeshBasicMaterial({color:0xff2818,transparent:true,opacity:0.0,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));
 lzPool.position.set(0,-.88,0);lzPool.visible=false;root.add(lzPool);
 const navPort=oval(root,new T.MeshBasicMaterial({color:0xff1414,fog:false,toneMapped:false}),1.45,0.96,-1.52,0.16,0.16,0.16);
 const navStarboard=oval(root,new T.MeshBasicMaterial({color:0x14ff62,fog:false,toneMapped:false}),1.45,0.96,1.52,0.16,0.16,0.16);
 const navAftWhite=oval(root,new T.MeshBasicMaterial({color:0xffffff,fog:false,toneMapped:false}),-5.22,3.35,0,0.15,0.15,0.15);
 root.userData.aircraftVariant='chinook-evacuation';
 root.userData.lightingMounts={
  model:'chinook-tandem-rotor',
  navPort:[1.45,0.96,-1.52],
  navStarboard:[1.45,0.96,1.52],
  navAftWhite:[-5.22,3.35,0],
  beaconUpperFwd:[2.85,2.54,0],
  beaconUpperAft:[-3.45,3.98,0],
  beaconBelly:[0.35,0.34,0],
  landingLight:[5.38,1.02,0]
 };
 batchRigidOpaqueVehicle(T,root,{exclude:[beaconFront,beaconFlare,beaconAft,bellyLight,bellyStrobe,cockpitGlow,landingLight,rampFlood,lzPool,navPort,navStarboard,navAftWhite],batchName:'batched-chinook-hull'});
 batchRigidOpaqueVehicle(T,rotorFront,{batchName:'batched-chinook-rotor'});
 batchRigidOpaqueVehicle(T,rotorAft,{batchName:'batched-chinook-rotor'});
 return {root,rotorFront,rotorAft,rampGroup,rampDoor,beaconFront,beaconRotor,beaconFlare,beaconAft,bellyLight,bellyStrobe,cockpitGlow,landingLight,rampFlood,lzPool,navPort,navStarboard,navAftWhite};
}

// Tandem-seat twin-turbine military helicopter gunship (Evaluation08 Waves 15-16 + finale)
export function buildGunshipHelicopter(T,root,options={}){
 const {mat,block,oval,rod,part,geo}=kit(T);
 const hull=mat(0x363d38,.28,.58),dark=mat(0x1f2326,.35,.68),glass=mat(0x1f3640,.65,.14),metal=mat(0x4b5158,.55,.42),podMat=mat(0x474f42,.32,.52);
 // Tandem slender fuselage, stepped armored gunner/pilot cockpit, tapered tailboom & swept fin
 block(root,hull,-0.35,0.12,0,4.8,1.12,1.18);
 oval(root,hull,2.05,0.02,0,1.45,0.52,0.52);
 oval(root,glass,1.35,0.52,0,1.65,0.44,0.48); // Stepped tandem canopy
 block(root,hull,0.15,0.72,0,2.2,0.52,0.92); // Twin turbine shroud & IR suppressor nacelles
 for(const z of [-0.56,0.56]){
  const eng=part(root,new T.CylinderGeometry(0.24,0.28,1.65,12),dark,0.0,0.72,z);eng.rotation.z=Math.PI/2;
  block(root,dark,-0.92,0.74,z,0.42,0.34,0.34); // Exhaust baffles
 }
 // Stub weapon wings + 7-tube rocket pods + wingtip missiles
 block(root,hull,-0.15,0.05,0,0.95,0.14,4.2);
 for(const z of [-1.42,1.42]){
  const pod=part(root,new T.CylinderGeometry(0.22,0.22,1.35,10),podMat,-0.05,-0.20,z);pod.rotation.z=Math.PI/2;
  oval(root,new T.MeshBasicMaterial({color:0xff6632}),0.64,-0.20,z,0.12,0.14,0.14);
 }
 for(const z of [-2.05,2.05]){
  const wingRocket=part(root,new T.CylinderGeometry(0.06,0.06,1.25,8),metal,0.08,-0.08,z);wingRocket.rotation.z=Math.PI/2;
 }
 // Chin chain-gun turret & optical sensor nose ball
 const noseSensor=oval(root,dark,2.92,0.04,0,0.34,0.30,0.30);
 const turret=new T.Group();turret.position.set(1.95,-0.52,0);root.add(turret);
 block(turret,dark,0,0,0,0.48,0.28,0.38);
 const gunBarrel=block(turret,metal,0.68,-0.02,0,1.25,0.09,0.09);
 const muzzleFlash=oval(turret,new T.MeshBasicMaterial({color:0xffdf72,transparent:true,opacity:.9}),1.38,-0.02,0,0.28,0.16,0.16);
 muzzleFlash.visible=false;
 // Tailboom, swept vertical fin & stabilizer wings
 const tailBoom=part(root,new T.CylinderGeometry(0.14,0.38,4.6,14),hull,-4.2,0.32,0);tailBoom.rotation.z=-Math.PI/2;
 const fin=block(root,hull,-6.25,1.05,0,0.85,1.65,0.14);fin.rotation.z=-0.28;
 block(root,hull,-5.95,0.42,0,0.85,0.10,1.95);
 // Fixed wheeled taildragger landing gear
 for(const z of [-0.72,0.72]){
  rod(root,dark,[0.85,-0.32,z*0.7],[1.05,-0.92,z],0.06);
  const w=part(root,new T.CylinderGeometry(0.24,0.24,0.16,12),dark,1.08,-0.94,z);w.rotation.x=Math.PI/2;
 }
 rod(root,dark,[-5.6,0.10,0],[-5.75,-0.48,0],0.05);
 const tailWheel=part(root,new T.CylinderGeometry(0.16,0.16,0.12,10),dark,-5.78,-0.50,0);tailWheel.rotation.x=Math.PI/2;
 // 4-blade main rotor + shared rotorBlurDisc & 4-blade tail rotor
 rod(root,dark,[0,0.8,0],[0,1.65,0],0.11);
 const rotor=new T.Group();rotor.position.set(0,1.68,0);root.add(rotor);
 for(let i=0;i<4;i++){
  const blade=block(rotor,dark,2.25,0.02,0,4.5,0.04,0.26);
  blade.rotation.y=i*Math.PI/2;
  blade.position.set(Math.cos(blade.rotation.y)*2.25,0,-Math.sin(blade.rotation.y)*2.25);
 }
 if(!geo.has('rotorBlurDisc')){const d=new T.CircleGeometry(4.45,28);d.rotateX(-Math.PI/2);geo.set('rotorBlurDisc',d);}
 const rotorBlurDisc=new T.Mesh(geo.get('rotorBlurDisc'),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uOpacity:{value:.76}},vertexShader:ROTOR_DISC_VERT,fragmentShader:ROTOR_DISC_FRAG}));
 rotorBlurDisc.position.y=0.04;rotor.add(rotorBlurDisc);
 const tail=new T.Group();tail.position.set(-6.35,1.25,0.20);root.add(tail);
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2;
  const b=block(tail,dark,Math.cos(a)*0.48,Math.sin(a)*0.48,0,0.92,0.08,0.04);b.rotation.z=a;
 }
 // Model-accurate nav/anti-collision lighting: wingtip red/green nav, aft fin white light, fin crown red beacon, ventral strobe
 const navPort=oval(root,new T.MeshBasicMaterial({color:0xff1818}),-0.12,0.06,-2.12,0.09,0.09,0.09);
 const navStarboard=oval(root,new T.MeshBasicMaterial({color:0x14ff62}),-0.12,0.06,2.12,0.09,0.09,0.09);
 const navAftWhite=oval(root,new T.MeshBasicMaterial({color:0xffffff}),-6.68,1.52,0,0.08,0.08,0.08);
 const beacon=oval(root,new T.MeshBasicMaterial({color:0xff2018}),-6.38,1.88,0,0.13,0.13,0.13);
 const bellyStrobe=oval(root,new T.MeshBasicMaterial({color:0xff2818}),-1.45,-0.46,0,0.11,0.09,0.11);
 const cockpitGlow=oval(root,new T.MeshBasicMaterial({color:0xffb858,transparent:true,opacity:0.82,depthWrite:false}),1.45,0.45,0,0.68,0.30,0.38);
 // Nighttime legibility trim & tactical IR/amber nose sensor illumination
 const navMeshes=[navPort,navStarboard,navAftWhite];
 batchRigidOpaqueVehicle(T,root,{exclude:[...navMeshes,beacon,bellyStrobe,cockpitGlow,noseSensor],batchName:'batched-gunship-hull'});
 batchRigidOpaqueVehicle(T,rotor,{batchName:'batched-gunship-rotor'});
 batchRigidOpaqueVehicle(T,tail,{batchName:'batched-gunship-tail'});

 root.userData.aircraftVariant='military-attack-gunship';
 root.userData.rotorBlurDisc=rotorBlurDisc;
 root.userData.navPort=navPort;root.userData.navStarboard=navStarboard;root.userData.navAftWhite=navAftWhite;
 root.userData.beacon=beacon;root.userData.bellyStrobe=bellyStrobe;root.userData.cockpitGlow=cockpitGlow;
 root.userData.lightingMounts={
  model:'attack-gunship-tandem',
  navPort:[-0.12,0.06,-2.12],navStarboard:[-0.12,0.06,2.12],navAftWhite:[-6.68,1.52,0],
  beaconUpper:[-6.38,1.88,0],beaconBelly:[-1.45,-0.46,0],chinTurret:[1.95,-0.52,0]
 };
 return {rotor,rotorBlurDisc,tail,turret,gunBarrel,muzzleFlash,beacon,bellyStrobe,navPort,navStarboard,navAftWhite,cockpitGlow,noseSensor};
}
