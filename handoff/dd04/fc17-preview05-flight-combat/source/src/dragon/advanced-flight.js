// City flight. Positions in world units, speeds in units/s, angles in radians.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(v,t,k,dt)=>t+(v-t)*Math.exp(-k*dt);
const TAU=2*Math.PI;
export function createAdvancedFlight(){
 let climbing=0,excessLift=0,skim=0,roll=0,tuckBlend=0,unfurl=0,recoveryAge=1;
 let state,age,phase,down,bankDir,speed,power,armed,launchDir,hoverY,cool,beat;
 function reset(){
  climbing=excessLift=roll=skim=tuckBlend=unfurl=0;recoveryAge=1;state='fly';age=phase=down=bankDir=speed=power=launchDir=hoverY=cool=0;
  armed=beat=false;
 }
 reset();
 function enter(s){if(state!==s){age=0;state=s;}}
 function prepare(dt,{enabled,ground,roof,move,rise,burst,facing,hover}){
  beat=false;
  if(!enabled||burst){reset();return {};}
  age+=dt;cool=Math.max(0,cool-dt);
  if(ground||roof){
   if(state!=='coil'){reset();enter('rest');}
   if(state==='rest'&&(rise>0||roof&&move&&rise===0)){
    launchDir=move||facing;enter('coil');
   }
   if(state==='coil'){
    if(age<.15)return {hold:true};
    enter('vault');return {launch:true};
   }
   return {hold:roof};
  }
  if(state==='coil'||state==='rest')reset();
  if(state==='vault'&&age>=.21)enter('fly');
  if(state==='vault'&&rise<0)enter('fly');
  down=rise<0?down+dt:0;
  if(state==='stoop'&&rise>=0)enter('pull');
  if(state==='pull'&&(age>=.32||rise<0||hover))enter('fly');
  if(state==='turn'&&(age>=.84||move!==bankDir||rise<0))enter('fly');
  if(state==='stall'&&(age>=.48||rise<=0)){enter('fly');cool=1.5;}
  if(state==='hover'&&(!hover||rise||move))enter('fly');
  return {};
 }
 function step(dt,{airFloor=false,extendedClimb=false,throttleY=1,x,y,vx,vy,move,rise,facing,alt,ceiling,gap,hover,neutral,energy}){
  // Preserve forward speed through vertical stick travel and recovery to cruise.
  if(state==='fly'&&!hover&&move*vx>=0&&Math.abs(x)<Math.abs(vx)){
   const coast=vx*Math.exp(-.42*dt);
   if(Math.abs(coast)>Math.abs(x))x=coast;
  }
  // Clearance controls the pullout. Tuck progressively reduces drag.
  // Only solid ground needs landing clearance. The atmospheric limit is
  // already raised above the street and must never act as a perch.
  const room=Math.max(0,gap-(airFloor?0:2.6));
  const descent=Math.min(Math.sqrt(2*205*room),room*7);
  if(state==='vault'){
   x=launchDir*(8+age*18);y=19+age*9;energy=0;
  }else{
   if(state==='fly'&&rise>0&&move*vx<-19&&ceiling-alt>9&&gap>3){
    enter('turn');bankDir=move;speed=Math.min(55,Math.abs(vx));armed=false;
   }
   if(airFloor&&gap<=6&&state==='stoop')enter('fly');
   if(state==='stoop'&&throttleY<.55)enter('pull');
   if(throttleY>.59&&down>=.15&&gap>7&&state!=='stoop'){enter('stoop');armed=false;}
   if(hover&&!move&&!rise&&state==='fly'&&(airFloor||gap>.1)){
    enter('hover');phase=0;hoverY=airFloor?Math.max(alt,alt-gap+.3):alt;armed=false;
   }
   if(state==='turn'){
    // Bank visually. The base controller owns both velocity axes.
    if(move*vx>=0)enter('fly');
   }else if(state==='stoop'){
    const tuck=clamp(age/.18,0,1);
    const fall=Math.max(0,-vy);
    const accel=(115+85*tuck)*(1-.64*(fall/126)**2);
    y=Math.max(-126,vy-accel*dt);
    // Never replace the pilot's reversal or Super Speed with a slower dive target.
    if(move*vx>=0){
     const dir=move||Math.sign(vx);
     const glide=move?approach(vx,dir*Math.min(70,35+energy),3,dt):vx*Math.exp(-.18*dt);
     if(Math.abs(glide)>Math.abs(x))x=glide;
    }
   }else if(state==='pull'){
    y=approach(vy,rise>0?Math.min(26,12+energy*.42):move?0:-2.6,10.5,dt);
    // FC10: Convert part of the stoop pullout into horizontal glide carry instead of dumping energy.
    const pullCarry=Math.min(Math.max(0,-vy),Math.max(0,y-vy))*.22;
    if(move*vx>=0){
     const dir=move||Math.sign(vx);
     const boosted=Math.min(70,Math.abs(vx)+pullCarry);
     if(dir&&boosted>Math.abs(x))x=dir*Math.max(Math.abs(x),boosted*Math.exp(-.035*dt));
    }
    energy=Math.max(0,energy-11.5*dt);
   }else if(state==='hover'){
    phase+=TAU*1.65*dt;
    if(phase>=TAU){phase-=TAU;beat=true;}
    x=vx*Math.exp(-6*dt);
    y=clamp(approach(vy,1.9*Math.cos(phase)+3*(hoverY-alt),20,dt),-6,6);
   }else if(rise>0&&gap>8&&alt<ceiling-3){
    // Add lift without overriding steering or forcing a stall.
    y=Math.min(38,y+Math.max(0,Math.abs(vx)-24)*.22*(-Math.expm1(-9.2*dt)));
   }
  }
  // Keep taps and pullouts on the existing curve. Sustained intent
  // earns cruise lift without spending dive energy or locking steering.
  // A bank changes heading, not the pilot's sustained lift demand.
  const ascending=extendedClimb&&airFloor&&(state==='fly'||state==='turn')&&!hover&&rise>0&&throttleY>=.67;
  // On an immediate dive, shed only the added ascent speed over the
  // pre-tuck interval. Never add downward impulse to a normal dive.
  if(!extendedClimb||!airFloor||rise>=0||state!=='fly'||throttleY<.55)excessLift=0;
  else if(climbing>.75){
   const t=(climbing-.75)/1.25;
   excessLift=clamp(vy-24,0,14*t*t*(3-2*t));
  }
  if(excessLift>0){
   const shed=Math.min(excessLift,115*dt,Math.max(0,y));
   y-=shed;
   excessLift-=shed;
  }
  climbing=ascending?Math.min(2,climbing+dt):0;
  if(climbing>.75){
   const t=(climbing-.75)/1.25;
   const cruise=24+14*t*t*(3-2*t);
   const lift=Math.max(y,approach(vy,cruise,9.2,dt));
   // Ease into the upper boundary without pulling the pilot back down.
   const remaining=Math.max(0,ceiling-alt);
   // Average braking speed over this step, including the last partial step.
   const brake=dt>0&&remaining<=27.5*dt*dt?remaining/dt:Math.sqrt(110*remaining)-27.5*dt;
   y=Math.min(lift,brake);
  }
  // Follow a braking curve into a level pass. Never force a forward heading.

  const flying=!neutral&&!hover&&rise<=0&&state!=='vault';
  if(flying&&y<0)y=Math.max(y,-descent);
  // Releasing late still decelerates into the landing flare.
  if(airFloor&&y<0)y=Math.max(y,-room*5);
  if(!airFloor&&neutral&&y<0)y=Math.max(y,-Math.max(3,Math.sqrt(410*Math.max(0,gap-1.5))));
  const level=flying?clamp(1-room/Math.max(20,Math.min(44,Math.max(0,-vy)*.39)),0,1):0;
  skim=level>skim?level:approach(skim,level,12,dt);
  const landing=!airFloor&&neutral&&vy<=0&&gap<=1.8;
  if(landing&&['fly','stoop'].includes(state)&&gap<=5)enter('flare');
  if(state==='flare'){
   if(!landing)enter('fly');
   else{
    // Enter flare without stepping on the brakes. Ramp drag over the last
    // 1.8 units and limit touchdown speed without forcing a faster descent.
    const close=clamp(1-gap/1.8,0,1);
    x=vx*Math.exp(-(1+6*close*close)*dt);
    y=Math.max(y,-(1.4+.8*gap));
    if(age===0)beat=true;}
  }
  // Lean into changes of heading, including level turns. Relax over several frames.
  const braking=move*vx<0;
  roll=approach(roll,braking?-move*Math.min(.68,Math.abs(vx)/42):0,braking?13:7,dt);
  // A shallow stick dip should not trigger a full pullout pose. Carry the
  // achieved tuck across release and ease out the wing tips after the arms.
  // Finish the visual pullout when a quick second dive interrupts it.
  // Steering and the simulation state still change on the input tick.
  recoveryAge=state==='pull'?age:(state==='fly'||state==='turn')?Math.min(1,recoveryAge+dt):1;
  if(state==='stoop'){
   tuckBlend=approach(tuckBlend,clamp(-y/65,0,1)*(1-skim),15,dt);
   unfurl=tuckBlend;
  }else{
   tuckBlend=approach(tuckBlend,0,14,dt);
   if(recoveryAge>=.34)unfurl=0;
  }
  if(state!=='fly')armed=false;
  return {x:clamp(x,-70,70),y:clamp(y,-126,40),energy};
 }
 function pose(){
  return {skim,state,age,beat,phase,tuckBlend,unfurl,recoveryAge,bank:roll,
    face:0,
    flare:state==='flare'?clamp(age*6,0,1):0,
    coil:state==='coil'?clamp(age/.15,0,1):0};
 }
 return {reset,prepare,step,pose};
}
export function poseFlight(p,body,rig,facing){
 const {phase,bank,flare,coil}=p;
 const finishing=(p.state==='fly'||p.state==='turn')&&p.recoveryAge<.34&&p.unfurl>0;
 const state=finishing?'pull':p.state,age=finishing?p.recoveryAge:p.age;
 body.rotation.x=clamp(body.rotation.x+bank*.60,-1.15,1.15);
 if(state==='flare')body.rotation.z+=(facing*1.22-body.rotation.z)*flare;
 if(state==='stall')body.rotation.z=facing*(.95-1.62*clamp(age/.42,0,1));
 if(state==='coil')body.rotation.z*=1-coil*.65;
 if(state==='vault'){const vBlend=clamp(age/.12,0,1);body.rotation.z+=(facing*.84-body.rotation.z)*vBlend;}
 if(state==='stoop'){const sBlend=p.tuckBlend??clamp(age/.18,0,1);body.rotation.z+=(-facing*1.02-body.rotation.z)*sBlend;}
 if(state==='pull'){const pBlend=Math.pow(clamp(1-age/.32,0,1),1.35)*(1-p.skim)*(p.unfurl??1);body.rotation.z+=(-facing*.96-body.rotation.z)*pBlend;}
 if(p.skim)body.rotation.z+=(facing*.045-body.rotation.z)*p.skim;
 if(!rig)return;
 for(const {shoulder,elbow,wrist,side} of rig.wings){
  if(state==='stoop'){
   const fold=p.tuckBlend??(clamp(age*6,0,1)*(1-(p.skim||0)));
   shoulder.rotation.y+=(side*1.15-shoulder.rotation.y)*fold;
   elbow.rotation.y+=(side*.85-elbow.rotation.y)*fold;
   wrist.rotation.y+=(-side*1.1-wrist.rotation.y)*fold*fold;
   shoulder.rotation.x*=1-fold;
  }else if(flare||state==='pull'||state==='hover'||state==='stall'){
   // Keep the ongoing stroke underneath the flare. Release from the
   // shoulder outward, so the wing tip follows the leading edge.
   const recovery=state==='pull';
   const weight=lag=>recovery?(p.unfurl??1)*clamp((.29+lag-age)/.21,0,1):1;
   shoulder.rotation.y+=(-side*.12-shoulder.rotation.y)*weight(0);
   elbow.rotation.y*=1-weight(.025);wrist.rotation.y*=1-weight(.05);
   const target=side*(state==='hover'?.14+.77*Math.sin(phase):state==='stall'?.48:.84);
   shoulder.rotation.x+=(target-shoulder.rotation.x)*weight(0);
   if(recovery){
    // Crossfade out of the achieved tuck from shoulder to tip. At
    // release retain the same folded angles as the preceding dive.
    const open=lag=>{
     const t=clamp((age-lag)/.14,0,1);
     return 1-t*t*(3-2*t);
    };
    const fold=p.unfurl??1;
    shoulder.rotation.y+=side*1.27*fold*open(0);
    shoulder.rotation.x-=target*fold*open(0);
    elbow.rotation.y+=side*.85*fold*open(.018);
    wrist.rotation.y-=side*1.1*fold*fold*open(.036);
   }
  }else if(coil||state==='vault'){
   shoulder.rotation.x=side*(coil?1.17*coil:1.17-1.85*age/.21);
   elbow.rotation.x=side*.6;
  }
 }
 if(coil||state==='vault')for(const {hip,knee,fore} of rig.legs){
  const bend=coil||-Math.sin(Math.PI*age/.21);
  hip.rotation.z+=bend*(fore?-.42:.55);knee.rotation.z+=bend*(fore?.78:-.94);
 }
}
