import * as T from 'three';
import {createStructuralCity} from '../src/rendering/structural-city.js';
import {createViewerCityModels} from '../src/rendering/viewer-city-models.js';
import {createPersistentRubbleSystem} from '../src/rendering/persistent-rubble.js';
import {rubbleRandom} from '../src/simulation/rubble-material-ledger.js';

const ARCHITECTURE = {
 rowhouse: {name:'Brick rowhouse',w:7.8,d:12.5,h:10.1,stories:3,bays:3,kind:'residential',wall:0x995a44,trim:0xb9ab94,pattern:'brick'},
 masonry: {name:'Commercial masonry',w:14.5,d:16,h:12.7,stories:3,bays:4,kind:'commercial',wall:0xa58467,trim:0xbcaa8d,pattern:'brick'},
 timber: {name:'Timber workshop',w:9.4,d:12,h:8.4,stories:2,bays:3,kind:'timber',wall:0x857253,trim:0xc1b194,pattern:'wood'},
 concrete: {name:'Concrete office',w:19,d:16,h:18.9,stories:5,bays:5,kind:'concrete',wall:0x99988c,trim:0xb4b4a9,pattern:'concrete'},
 steel: {name:'Steel-frame loft',w:21,d:19,h:18,stories:4,bays:5,kind:'steel',wall:0x778282,trim:0x575b58,pattern:'metal'},
 institutional: {name:'Institutional hall',w:23,d:16,h:14.2,stories:3,bays:5,kind:'institutional',wall:0xa79575,trim:0xbbad94,pattern:'concrete'},
};
const material = color => new T.MeshStandardMaterial({color,roughness:.91});

function façadeMaterial(spec) {
 const mat=material(spec.wall),kind=spec.pattern;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d'),rand=rubbleRandom(196);
 const tone=()=>Math.round(165+rand()*58);
 if(kind==='brick'||kind==='wood'){
  ctx.fillStyle=kind==='brick'?'#8f897f':'#4c4b47';
  ctx.fillRect(0,0,256,256);
  for(let j=0;j<8;j++)for(let i=-1;i<4;i++){
   const x=i*64+(kind==='brick'&&j%2?32:0),y=j*32;
   const v=tone();
   ctx.fillStyle=`rgb(${v},${v},${v-3})`;
   ctx.fillRect(kind==='brick'?x:0,y,kind==='brick'?62:256,29);
   if(kind==='wood')break;
  }
 }else{
  ctx.fillStyle=kind==='metal'?'#b2b0af':'#dfd9d0';
  ctx.fillRect(0,0,256,256);
  ctx.fillStyle='#85807a';
  if(kind==='metal')for(let x=0;x<256;x+=32)ctx.fillRect(x,0,2,256);
  else ctx.fillRect(0,0,256,1);
 }
 for(let i=0;i<6500;i++){
  ctx.fillStyle=rand()>.51?'rgba(25,16,8,.12)':'rgba(255,249,233,.13)';
  ctx.fillRect(rand()*256,rand()*256,1+rand()*4,1+rand()*3);
 }
 const texture=new T.CanvasTexture(canvas);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=4;
 mat.map=texture;
 // World coordinates keep courses continuous across skinned bay pieces.
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vFacadePos; varying vec3 vFacadeNormal;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vec4 wp = vec4(transformed,1.0);
    #ifdef USE_INSTANCING
      wp=instanceMatrix*wp;
    #endif
    vFacadePos=(modelMatrix*wp).xyz;
    vFacadeNormal=abs(normal);`);
  shader.fragmentShader='varying vec3 vFacadePos; varying vec3 vFacadeNormal;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 uv = abs(dFdx(vFacadePos.x))+abs(dFdy(vFacadePos.x))>.001 ? vFacadePos.xy : vFacadePos.zy;
    diffuseColor *= texture2D(map, uv * vec2(${kind==='brick'?'0.83':'0.52'},${kind==='brick'?'1.32':'0.72'}));`);
 };
 mat.customProgramCacheKey=()=>`dd06-qa-skin-${kind}`;
 return mat;
}

function makeModel(owner,spec) {
 const model=new T.Group(), unit=new T.BoxGeometry();
 model.position.set(owner.x,0,owner.z);
 const trim=material(spec.trim), wall=façadeMaterial(spec), roof=material(0x3d4446), dark=material(0x292b28);
 const pane=new T.MeshStandardMaterial({color:0x35474b,metalness:.2,roughness:.34});
 const litPane=new T.MeshStandardMaterial({color:0x546c70,metalness:.2,roughness:.28});
 const groups=new Map(), dummy=new T.Object3D();
 function box(m,w,h,d,x,y,z,rx=0,ry=0,rz=0){
  if(!groups.has(m))groups.set(m,[]);
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
  groups.get(m).push(dummy.matrix.clone());
 }
 const {w,d,h,stories,bays}=spec,front=d/2,timber=spec.kind==='timber', steel=spec.kind==='steel';
 const wallHeight=timber?h-1.4:h-.38, story=wallHeight/stories, cell=w/bays;
 box(trim,w+.16,.30,d+.08,0,.15,0);
 box(wall,w,.24,d,0,wallHeight+.08,0);
 for(let iz=0;iz<stories;iz++){
  const y=iz*story;
  box(trim,w+.23,.12,.28,0,y+.06,front+.025);
  box(wall,w,.41,d*.008,0,y+story-.20,front-.10);
  for(let b=0;b<bays;b++){
   const x=(b+.5)*cell-w/2;
   const size=iz===0&&spec.kind==='commercial'?.79:.55;
   const opening=cell*size;
   const bottom=iz===0?.56:.58, top=story-.41, beam=(cell-opening)/2;
   box(wall,cell,bottom,.23,x,y+bottom/2,front-.12);
   box(wall,beam,top-bottom,.23,x-(opening+beam)/2,y+(top+bottom)/2,front-.12);
   box(wall,beam,top-bottom,.23,x+(opening+beam)/2,y+(top+bottom)/2,front-.12);
   box(dark,opening,top-bottom,.045,x,y+(top+bottom)/2,front-.21);
   box((b+iz)%4===1?litPane:pane,opening-.12,top-bottom-.13,.032,x,y+(top+bottom)/2,front-.18);
   box(trim,opening+.20,.13,.11,x,y+bottom,front+.06);
   box(trim,opening+.22,.13,.11,x,y+top,front+.06);
   for(const edge of [-1,1])box(trim,.07,top-bottom,.12,x+edge*opening/2,y+(top+bottom)/2,front-.018);
   if(spec.kind==='residential'||steel||timber)box(trim,.045,top-bottom,.09,x,y+(top+bottom)/2,front-.05);
  }
  for(const side of [-1,1]){
   const x=side*(w/2-.11), sideBays=spec.kind==='residential'?1:Math.max(2,Math.round(d/4.5));
   const span=d/sideBays;
   for(let b=0;b<sideBays;b++){
    const z=(b+.5)*span-d/2;
    if(sideBays===1||spec.kind==='timber'&&iz===0){box(wall,.22,story,span,x,y+story/2,z);continue;}
    box(wall,.22,.71,span,x,y+.355,z);
    box(wall,.22,.51,span,x,y+story-.255,z);
    for(const edge of [-1,1])box(wall,.22,story-1.22,span*.23,x,y+(story+.20)/2,z+edge*span*.385);
    box(pane,.08,story-1.24,span*.54,x-side*.12,y+(story+.20)/2,z);
    box(trim,.32,.11,span*.58,x,y+.72,z);
   }
   box(trim,.29,.10,d+.18,x,y+.06,0);
  }
  box(wall,w,story,.22,0,y+story/2,-front+.11);
 }
 if(timber){
  const roofAngle=Math.atan2(1.56,w/2),roofSpan=Math.hypot(w/2,1.56)+.24;
  for(const side of [-1,1])box(roof,roofSpan,.22,d+.52,side*w/4,wallHeight+.79,0,0,0,-side*roofAngle);
  for(const side of [-1,1])for(let j=0;j<12;j++){
   const x=(j+.5)*w/12-w/2, rise=1.56*(1-Math.abs(x)/(w/2));
   box(wall,w/12,rise,.16,x,wallHeight+rise/2,side*(front-.03));
  }
 }else{
  box(roof,w+.18,.22,d+.16,0,wallHeight+.25,0);
  for(const side of [-1,1]){
   box(trim,w+.25,.38,.23,0,h-.11,side*front);
   box(trim,.23,.38,d,side*w/2,h-.11,0);
  }
 }
 if(spec.kind==='institutional'||steel){
  for(let i=0;i<=bays;i++)box(trim,.19,wallHeight,.31,i*cell-w/2,wallHeight/2,front+.08);
 }
 if(spec.kind==='commercial'){
  box(roof,w*.86,.21,1.23,0,story-.28,front+.55);
  box(trim,w*.91,.11,.27,0,story-.11,front+.12);
 }
 if(spec.kind==='residential'){
  for(let i=0;i<3;i++)box(trim,1.55,.17,i*.28+.31,-w*.29,.085+i*.155,front+(3-i)*.17);
 }
 for(const [m,matrices] of groups){
  const mesh=new T.InstancedMesh(unit,m,matrices.length);
  for(const [i,matrix] of matrices.entries())mesh.setMatrixAt(i,matrix);
  if(m===pane||m===litPane)mesh.userData.parcelGlazing=true;
  model.add(mesh);
 }
 model.updateMatrixWorld(true);
 return {model,bounds:new T.Box3().setFromObject(model)};
}

function environment(scene, spec) {
 const rand=rubbleRandom(771);
 const data=new Uint8Array(128*128*4);
 for(let i=0;i<data.length;i+=4){
  const c=104+rand()*28;
  data.set([c,c+2,c+1,255],i);
 }
 const tex=new T.DataTexture(data,128,128);
 tex.needsUpdate=true;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(31,31);
 tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;
 const ground=new T.Mesh(new T.PlaneGeometry(250,250),new T.MeshStandardMaterial({map:tex,roughness:1}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.082;scene.add(ground);
 const walk=new T.Mesh(new T.BoxGeometry(spec.w+16,.12,2.5),material(0x8b8980));
 walk.position.set(0,-.018,spec.d/2+1.22);scene.add(walk);
 const foundation=new T.Mesh(new T.BoxGeometry(spec.w+.48,.11,spec.d+.28),material(0x807b6d));
 foundation.position.y=-.024;scene.add(foundation);
 const light=new T.DirectionalLight(0xffedcf,2.35);
 light.position.set(-9,15,13);
 scene.add(light,new T.HemisphereLight(0xe9f1fc,0x494037,1.63));
 scene.background=new T.Color(0xc4d3da);
 scene.fog=new T.FogExp2(0xc4d3da,.007);
}
function placeBuilding(city,id,profile,x=0,z=0){
 const s=ARCHITECTURE[profile],u=s.w/2,v=s.d/2;
 return city.addBuilding({...s,id,rubbleArchetype:profile,viewerParcel:true,x,z,streetFacingZ:1,
  polys:[[[[x-u,z-v],[x+u,z-v],[x+u,z+v],[x-u,z+v],[x-u,z-v]]]]});
}
const stageData={
 intact:{integrity:1, steps:0},
 '75':{integrity:.75,steps:265,budget:.25,u:-.25,y:.28,strength:1.02},
 '50':{integrity:.5,steps:310,budget:.25,u:-.06,y:.42,strength:1.55},
 '25':{integrity:.25,steps:285,budget:.25,u:.11,y:.65,strength:1.64,roof:true},
 '19':{integrity:.19,steps:58,budget:.06,u:.24,y:.40,strength:1.64},
 settled:{integrity:0,steps:660},
 repaired:{integrity:1,steps:2},
};
export const profiles=Object.keys(ARCHITECTURE);
export const stages=['intact','75','50','25','19','settled','repaired'];
export const views=['ground','elevated'];

const matForCity={
 getBuilding:(_,color)=>material(color),concrete:material(0x89877b),roof:material(0x504943),blackMetal:material(0x47413b),
};
function dustMap(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(32,32,1,32,32,32);
 fade.addColorStop(0,'rgba(255,255,255,.83)');
 fade.addColorStop(.42,'rgba(255,255,255,.47)');
 fade.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
 return new T.CanvasTexture(canvas);
}
export function setup(profile, version, {width=810,height=540}={}) {
 const spec=ARCHITECTURE[profile],isV3=version!=='v2';
 const rnd=rubbleRandom(3500);
 Math.random=rnd;
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(width,height);
 renderer.toneMapping=T.NeutralToneMapping;
 document.body.appendChild(renderer.domElement);
 const camera=new T.PerspectiveCamera(43,1.5,.09,240), scene=new T.Scene();
 environment(scene,spec);
 const lights=scene.children.filter(o=>o.isLight).map(light=>[light,light.intensity]);
 const daylight=scene.background.clone(),night=new T.Color(0x273447);
 const city=createStructuralCity(T,scene,{...matForCity,images:{dust:dustMap()}},{componentRubble:isV3,sparsePresentationRestore:true});
 const b=placeBuilding(city,'fixture-'+profile,profile);
 city.finalize();
 const layer=createViewerCityModels(scene,city,{makeBuilding:owner=>makeModel(owner,spec)});
 const oldRubble=isV3?null:createPersistentRubbleSystem(T,scene);
 function view(name){
  const span=Math.max(b.h,b.w*.93,b.d*.85);
  const dark=name.startsWith('night-');
  if(dark)name=name.slice(6);
  scene.background.copy(dark?night:daylight);
  scene.fog.color.copy(scene.background);
  for(const [light,intensity] of lights)light.intensity=intensity*(dark?.24:1);
  if(name==='detail'){
   camera.position.set(b.w*.55,2.1,b.front+span*.42);
   camera.lookAt(-b.w*.11,.64,b.front-b.d*.26);
  }else if(name==='breach'){
   camera.position.set(b.w*.39,b.h*.27,b.front+span*.68);
   camera.lookAt(-b.w*.13,b.h*.34,b.front-.5);
  }else if(name==='opposite'){
   camera.position.set(-span*.53,2.0,b.z-span*1.63);
   camera.lookAt(0,b.h*.43,b.z);
  }else if(name==='ground'){
   camera.position.set(span*.53,1.72,b.front+span*1.52);
   camera.lookAt(0,b.h*.43,b.front-b.d*.29);
  }else{
   camera.position.set(span*.71,span*.95,b.front+span*1.36);
   camera.lookAt(0,b.h*.26,b.front-b.d*.34);
  }
  let submitted;
  const start=performance.now();
  layer.renderCuller.render(camera,()=>renderer.render(scene,camera));
  submitted=performance.now()-start;
  renderer.getContext().finish();
  return {submittedMs:submitted,drawAndSyncMs:performance.now()-start,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
   memory:{...renderer.info.memory}};
 }
 function step(stage,steps){
  const s=stageData[stage]??{steps:30};
  if(s.budget){
   const point=new T.Vector3(b.w*s.u,b.h*s.y,b.front-.14);
   if(s.roof)point.set(b.w*.04,b.h-.06,b.front-b.d*.37);
   if(!layer.impactBuilding(b.id,point,Math.min(5.4,b.w*.52),s.strength,true,s.budget))throw Error('Contact rejected');
   oldRubble?.syncBuildings([b]);
  }
  if(stage==='repaired'){city.restore();layer.restore();oldRubble?.syncBuildings([b]);}
  let peak=city.stats().activeFragments;
  const start=performance.now();
  for(let i=0;i<(steps??s.steps);i++){
   city.update(1/60);
   if(i%6===0)peak=Math.max(peak,city.stats().activeFragments);
  }
  layer.update();
  return {stage,requestedIntegrity:s.integrity,integrity:1-b.damage,standing:layer.findEntry(b.id).model.visible,
   maskStrikes:layer.findEntry(b.id).impactMask?.strikes()??0, exposed:b.exposedInteriorParts?.size??0,
   active:city.stats().activeFragments, peak, simulationMs:performance.now()-start,
   ledger:city.rubbleReport(b), prior:oldRubble?.stats()??null,
   pending:city.rubbleRebuildStats?.()?.pending??0};
 }
 return {view,step,renderer};
}

export function stress(version,rendered=false){
 Math.random=rubbleRandom(805);
 const renderer=new T.WebGLRenderer({antialias:true});
 renderer.setSize(810,540);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1.5,.10,420);
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const graphicsRenderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 const city=createStructuralCity(T,scene,matForCity,{componentRubble:version!=='v2',sparsePresentationRestore:true});
 const owners=[];
 for(let i=0;i<12;i++)owners.push(placeBuilding(city,'stress-'+i,profiles[i%profiles.length],(i%6-2.5)*26,Math.floor(i/6)*28));
 city.finalize();
 const layer=createViewerCityModels(scene,city,{makeBuilding:b=>makeModel(b,ARCHITECTURE[b.rubbleArchetype])});
 const old=version==='v2'?createPersistentRubbleSystem(T,scene):null;
 const rubbleRoot=scene.getObjectByName('DD06 settled component rubble');
 environment(scene,{w:60,d:29});
 function draw(position,target){
  camera.position.set(...position);
  camera.lookAt(...target);
  const samples=[];
  for(let i=0;i<4;i++){
   const start=performance.now();
   layer.renderCuller.render(camera,()=>renderer.render(scene,camera));
   renderer.getContext().finish();
   samples.push(performance.now()-start);
  }
  return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometry:renderer.info.memory.geometries,
   samplerMs:samples,sourceCulling:layer.renderCuller.stats()};
 }
 const cameraNear=[[-13,8,33],[-13,1,8]];
 const before=draw(...cameraNear);
 const burstStart=performance.now();
 for(const b of owners)city.forceDamage(b,1);
 const burstMs=performance.now()-burstStart;
 layer.update();
 old?.syncBuildings(owners);
 const peak=city.stats().activeFragments;
 const start=performance.now();
 const updates=[];
 for(let f=0;f<665;f++){
  const now=performance.now();
  city.update(1/60);
  if(rendered){
   layer.renderCuller.render(camera,()=>renderer.render(scene,camera));
   gl.finish();
  }
  updates.push(performance.now()-now);
 }
 const simulationMs=performance.now()-start;
 updates.sort((a,b)=>a-b);
 const near=draw(...cameraNear),lodNear=rubbleRoot?.children.filter(g=>g.children[1].getCurrentLevel()===0).length??0;
 const far=draw([0,32,190],[0,0,8]),lodFar=rubbleRoot?.children.filter(g=>g.children[1].getCurrentLevel()===0).length??0;
 const simpleHullFar=rubbleRoot?.children.filter(g=>g.children[0].getCurrentLevel()===1).length??0;
 const cameraAway=draw([0,32,190],[0,42,230]);
 const records=owners.map(b=>city.rubbleReport(b)).filter(Boolean),activeAfter=city.stats().activeFragments;
 const rebuild=city.rubbleRebuildStats?.()??null;
 city.restore();layer.restore();old?.syncBuildings(owners);
 const repaired=draw(...cameraNear);
 return {before,near,far,cameraAway,repaired,peak,activeAfter,simulationMs,burstMs,rebuild,lodNear,lodFar,simpleHullFar,graphicsRenderer,rendered,
  updateP95Ms:updates[Math.floor(updates.length*.95)],peakUpdateMs:updates.at(-1),
  settledOwners:records.filter(x=>x.settled>0).length,bypassed:records.reduce((n,x)=>n+x.bypassed,0),
  unsampledSolidResidual:records.reduce((n,x)=>n+Math.abs(x.residual),0),repairedRubbleMeshes:rubbleRoot?.children.length??0};
}
