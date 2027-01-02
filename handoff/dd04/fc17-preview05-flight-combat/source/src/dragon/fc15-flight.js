// Distances in world units. Only velocity lead is filtered, never the pilot's
// position. This avoids a delayed catch-up after stopping or reversing.
const limit=(x,r)=>Math.max(-r,Math.min(r,x));
export function createCityView(floor=-Infinity){
 let lead=0,lift=0,requestedX=0,requestedY=0;
 return {
  reset(){lead=lift=requestedX=requestedY=0;},
  track({x,y},vx,vy,dt){
   // Smooth changes in lead velocity as well as lead itself. Position
   // remains directly coupled so a bank cannot stretch the camera tether.
   const a=-Math.expm1(-12*dt);
   const clearance=Math.max(0,y-floor);
   const down=Math.min(1,clearance/45);
   requestedX+=(limit(vx*.20,13)-requestedX)*a;
   requestedY+=(limit(vy*.072,8)*(vy<0?down*down*(3-2*down):1)-requestedY)*a;
   lead+=(requestedX-lead)*a;
   lift+=(requestedY-lift)*a;
   return {x:x+lead,y:y+6+lift,z:15};
  }
 };
}
// Camera-space depth includes the downward pitch. Normalize to Paulo's
// reference size on the center lane with the neutral six-unit framing lead.
export function visualScale(z,eyeAbove=29){
 const depth=166*(181-z)+23*eyeAbove;
 return .91*Math.max(.35,depth/(166*166+23*29));
}

// Angular interpolation avoids an antipodal deadlock when the stick snaps
// from right to left. A committed flick should respond within one frame.
export function steerAim(p,t,dt,orbital=false){
 const cross=p.x*t.y-p.y*t.x,dot=p.x*t.x+p.y*t.y;
 const a=-Math.expm1(-Math.min(.05,dt)*(22+30*t.mag));
 // At the rim, a committed sector switch should reach the next target
 // before the next shot. Small corrections keep the original fine filter.
 const rim=orbital?Math.min(1,Math.max(0,(t.mag-.68)/.26)):0;
 const sector=Math.min(1,Math.max(0,(.985-dot)/.20));
 const turn=a+(1-a)*rim*sector*sector*(3-2*sector);
 const theta=Math.atan2(p.y,p.x)+Math.atan2(cross,dot)*(dot<-.65&&t.mag>.65?1:turn);
 p.x=Math.cos(theta);p.y=Math.sin(theta);p.mag+=(t.mag-p.mag)*a;
}
export function trimThrust(v,prior,axis,cruise,dt){
 if(!axis||axis*v<=0||Math.abs(axis)>=.94)return v;
 // Throttle limits new thrust. Banking into a diagonal must not act as a brake.
 const speed=Math.max(cruise*Math.abs(axis)/.94,Math.sign(v)*prior*Math.exp(-.24*dt));
 return Math.sign(v)*Math.min(Math.abs(v),speed);
}
export function createWingFilter(){
 const previous=new WeakMap();
 return (rig,dt)=>{
  if(!rig)return;
  if(!(dt>0))return;
  const a=-Math.expm1(-40*dt);
  for(const w of rig.wings)for(const joint of [w.shoulder,w.elbow,w.wrist]){
   const r=joint.rotation;
   let last=previous.get(joint);
   if(!last||dt>.10){
    previous.set(joint,{x:r.x,y:r.y,z:r.z,velocity:{x:0,y:0,z:0}});
    continue;
   }
   for(const axis of ['x','y','z']){
    // Rate and acceleration limits survive transitions between different
    // authored poses. Keep angular velocity when changing animation state.
    const error=r[axis]-last[axis],v=last.velocity[axis];
    const desired=limit(error*a/dt,Math.min(12,Math.sqrt(300*Math.abs(error))));
    const next=v+limit(desired-v,180*dt);
    last.velocity[axis]=next;
    r[axis]=last[axis]+=next*dt;
   }
  }
 };
}

const coverTime=new WeakMap();
// Test the torso and the span on either side. Keep cover through tiny gaps
// between buildings, keyed by camera so QA views do not affect gameplay.
export function needsCover(camera,p,map,dt){
 if(!map||p.y>110){coverTime.delete(camera);return false;}
 const e=camera.position;
 for(let i=1;i<32;i++){
  const u=i/32,x=p.x+(e.x-p.x)*u,y=p.y+(e.y-p.y)*u,z=p.z+(e.z-p.z)*u;
  const width=4*(1-u);
  if(!map.isFlightClear(x,y,z)||!map.isFlightClear(x-width,y,z)||!map.isFlightClear(x+width,y,z)){
   coverTime.set(camera,.06);return true;
  }
 }
 const left=Math.max(0,(coverTime.get(camera)||0)-dt);
 coverTime.set(camera,left);return left>0;
}

export function drawThroughBuildings(renderer,scene,camera,dragon,map,lights,dt=1/60){
 if(!dragon.visible||!needsCover(camera,dragon.position,map,dt))return;
  const saved=[],mask=camera.layers.mask,clear=renderer.autoClear,bg=scene.background;
  function add(o){saved.push([o,o.layers.mask]);o.layers.enable(29);}
  try{
   dragon.traverse(add);
   for(const light of lights)if(light&&!dragon.getObjectById(light.id))add(light);
   camera.layers.set(29);scene.background=null;renderer.autoClear=false;
   renderer.clearDepth();renderer.render(scene,camera);
  }finally{
   for(const [o,m] of saved)o.layers.mask=m;
   camera.layers.mask=mask;scene.background=bg;renderer.autoClear=clear;
  }
}
