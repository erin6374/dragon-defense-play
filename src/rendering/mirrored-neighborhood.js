// World-aligned collapse cells drive the existing merged district shells.
// Cell weights are registered from the actual rendered building inventory.
const SIZE=64,CELL=48,MIN_X=-1536,MIN_Z=-1536,REAR=-86;

export function createMirroredNeighborhood(THREE){
 const cells=new Map(),animating=new Set();
 const pixels=new Uint8Array(SIZE*SIZE);
 const texture=new THREE.DataTexture(pixels,SIZE,SIZE,THREE.RedFormat);
 texture.minFilter=texture.magFilter=THREE.NearestFilter;
 texture.needsUpdate=true;
 const active={value:false};
 let total=0,damage=0,reserved=0,impacts=0;

 function register(x,z,height){
  if(z>=REAR)return;
  const u=Math.floor((x-MIN_X)/CELL),v=Math.floor((z-MIN_Z)/CELL);
  if(u<0||u>=SIZE||v<0||v>=SIZE)return;
  const id=v*SIZE+u;
  let cell=cells.get(id);
  if(!cell){
   cell={id,x,y:height,z,count:0,damage:0,shown:0,flight:0};
   cells.set(id,cell);
  }
  cell.count++;total++;
 }
 function reserve(target,cameraX){
  const loss=Math.min(1,Math.max(0,target));
  const pending=loss*total-damage-reserved;
  if(pending<.04)return null;
  let selected=null,score=-Infinity;
  for(const cell of cells.values()){
   if(cell.flight||cell.damage>=1)continue;
   const locality=1-Math.min(1,Math.abs(cell.x-cameraX)/900);
   const rating=locality*.38+(cell.z>-380?.32:0)-cell.damage*.95+((cell.id*73)%97)*.002;
   if(rating>score){score=rating;selected=cell;}
  }
  if(!selected)return null;
  const strength=Math.min(1-selected.damage,pending/selected.count);
  selected.flight=strength;reserved+=strength*selected.count;
  return selected;
 }
 function land(cell){
  if(!cell.flight)return false;
  reserved=Math.max(0,reserved-cell.flight*cell.count);
  damage+=cell.flight*cell.count;
  cell.damage=Math.min(1,cell.damage+cell.flight);
  cell.flight=0;impacts++;active.value=true;animating.add(cell);
  return true;
 }
 function step(dt){
  let dirty=false;
  for(const cell of animating){
   cell.shown=Math.min(cell.damage,cell.shown+dt*.8);
   pixels[cell.id]=Math.round(255*cell.shown);
   dirty=true;
   if(cell.shown>=cell.damage)animating.delete(cell);
  }
  if(dirty)texture.needsUpdate=true;
 }
 function reset(){
  for(const cell of cells.values())cell.damage=cell.shown=cell.flight=0;
  animating.clear();pixels.fill(0);texture.needsUpdate=true;
  active.value=false;
  damage=reserved=impacts=0;
 }
 function save(){
  return {impacts,cells:[...cells.values()].filter(cell=>cell.damage>0).map(cell=>[cell.id,cell.damage])};
 }
 function restore(saved){
  reset();
  impacts=saved.impacts;
  for(const [id,value] of saved.cells){
   const cell=cells.get(id);
   if(!cell)continue;
   cell.damage=cell.shown=value;
   pixels[id]=Math.round(255*value);
   damage+=value*cell.count;
  }
  active.value=damage>0;
  texture.needsUpdate=true;
 }
 function patch(material){
  const compile=material.onBeforeCompile;
  const cacheKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cacheKey+'|mirrored-neighborhood';
  material.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer);
   shader.uniforms.ddNeighborhood={value:texture};
   shader.uniforms.ddMirroredActive=active;
   shader.vertexShader='uniform sampler2D ddNeighborhood;\nuniform bool ddMirroredActive;\nvarying float ddDistrictDamage;\n'+shader.vertexShader
    .replace('#include <project_vertex>',`#include <project_vertex>
     ddDistrictDamage = 0.0;
     if (ddMirroredActive) {
      vec4 ddDistrictLocal = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
       ddDistrictLocal = instanceMatrix * ddDistrictLocal;
      #endif
      vec4 ddDistrictWorld = modelMatrix * ddDistrictLocal;
      vec2 ddCell = floor((ddDistrictWorld.xz - vec2(${MIN_X}.0,${MIN_Z}.0)) / ${CELL}.0);
      vec2 ddUV = (ddCell + 0.5) / ${SIZE}.0;
      if (ddDistrictWorld.z < ${REAR}.0 && all(greaterThan(ddUV, vec2(0.0))) && all(lessThan(ddUV, vec2(1.0)))) {
       ddDistrictDamage = texture2D(ddNeighborhood, ddUV).r;
       float ddHeight = max(0.0, ddDistrictWorld.y + 0.58);
       float ddDrop = ddHeight * ddDistrictDamage * (0.91 + 0.075 * sin(ddDistrictWorld.x * 0.43 + ddDistrictWorld.z * 0.22));
       mvPosition += viewMatrix * vec4(0.0, -ddDrop, 0.0, 0.0);
       gl_Position = projectionMatrix * mvPosition;
      }
     }`);
   shader.fragmentShader='varying float ddDistrictDamage;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .123, .098), ddDistrictDamage * .77);`);
  };
  return material;
 }
 return {register,reserve,land,step,reset,save,restore,patch,dispose:()=>texture.dispose(),
  snapshot:()=>({owners:total,damagedShare:total?damage/total:0,reservedShare:total?reserved/total:0,
   impacts,collapsedCells:[...cells.values()].filter(cell=>cell.shown===1).length})};
}
