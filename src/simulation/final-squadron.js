
import * as THREE from 'three';
// Chapter 4: realistic military attack jet squadron (F-16 / F-22 style).
// Tactical formations (lead + wingman) circle from background (z = -120) to foreground (z = 10) in 3D strafing sweeps.
export function createFinalSquadron(scene) {
 const root=new THREE.Group();scene.add(root);
 const hullMat=new THREE.MeshStandardMaterial({color:0x4d5b68,metalness:.62,roughness:.38});
 const darkMat=new THREE.MeshStandardMaterial({color:0x2c353f,metalness:.5,roughness:.5});
 const canopyMat=new THREE.MeshStandardMaterial({color:0xb89548,metalness:.85,roughness:.15,transparent:true,opacity:.78});
 const afterburnerMat=new THREE.MeshBasicMaterial({color:0xff7722});
 const burnerCoreMat=new THREE.MeshBasicMaterial({color:0xffffff});
 const missileMat=new THREE.MeshStandardMaterial({color:0xdfe4e8,metalness:.4,roughness:.4});
 const missileFlameMat=new THREE.MeshBasicMaterial({color:0xffaa33});

 const box=new THREE.BoxGeometry(1,1,1);
 const cone=new THREE.ConeGeometry(1,1,8);
 const cyl=new THREE.CylinderGeometry(1,1,1,8);
 const sphere=new THREE.SphereGeometry(1,6,5);

 const exhaustGeo=new THREE.SphereGeometry(.42,6,5);
 const exhaustMat=new THREE.MeshBasicMaterial({color:0xbcc3c9,transparent:true,opacity:.32,depthWrite:false});
 const _exhaustCap=120;
 const exhaust=[];
 const _exDummy=new THREE.Object3D();
 const _tmpExVec=new THREE.Vector3();
 const _tmpVelNorm=new THREE.Vector3();
 const _xAxis=new THREE.Vector3(1,0,0);
 const exhaustInst=new THREE.InstancedMesh(exhaustGeo,exhaustMat,_exhaustCap);
 exhaustInst.name='fighter-exhaust-instanced';
 exhaustInst.frustumCulled=false;
 exhaustInst.count=0;
 exhaustInst.instanceMatrix.setUsage?.(THREE.DynamicDrawUsage);
 root.add(exhaustInst);
 function smokeTrail(position,dt,intense=false){
  if(Math.random()<Math.min(1,dt*(intense?32:20))&&exhaust.length<_exhaustCap){
   exhaust.push({x:position.x,y:position.y,z:position.z,scale:(intense?.75:.55)+Math.random()*.8,life:1.1+Math.random()*.7,ttl:1.8});
  }
 }
 function updateExhaust(dt){
  for(let i=exhaust.length-1;i>=0;i--){
   const p=exhaust[i];p.life-=dt;p.y+=dt*.7;p.scale*=1+dt*.95;
   if(p.life<=0)exhaust.splice(i,1);
  }
  exhaustInst.count=exhaust.length;
  if(exhaust.length>0){
   for(let i=0;i<exhaust.length;i++){
    const p=exhaust[i];
    const fade=Math.max(0.05,p.life/p.ttl);
    _exDummy.position.set(p.x,p.y,p.z);
    _exDummy.rotation.set(0,0,0);
    _exDummy.scale.setScalar(p.scale*(0.5+0.5*fade));
    _exDummy.updateMatrix();
    exhaustInst.setMatrixAt(i,_exDummy.matrix);
   }
   exhaustInst.instanceMatrix.clearUpdateRanges?.();
   exhaustInst.instanceMatrix.addUpdateRange?.(0,exhaust.length*16);
   exhaustInst.instanceMatrix.needsUpdate=true;
  }
 }
 function clearExhaust(){exhaust.length=0;exhaustInst.count=0;}

 const fighters=[],missiles=[];
 let clock=0,spawn=0,enabled=false;

 function bx(parent,mat,x,y,z,w,h,d){const m=new THREE.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;}

 function buildFighterModel(g){
  // F-22 / F-16 stealth delta-wing fighter airframe
  // Central fuselage
  bx(g,hullMat,0,0,0,5.8,.65,1.4);
  // Nose radome cone
  const nose=new THREE.Mesh(cone,hullMat);
  nose.scale.set(.70,2.6,.55);
  nose.rotation.z=-Math.PI/2;
  nose.position.set(4.0,0,0);
  g.add(nose);
  // Golden bubble cockpit canopy
  const canopy=bx(g,canopyMat,1.2,.42,0,2.2,.55,.62);
  // Cropped swept delta wings
  const wingLeft=bx(g,darkMat,-.5,-.05,-2.2,3.6,.10,3.2);
  wingLeft.rotation.y=-0.22;
  const wingRight=bx(g,darkMat,-.5,-.05,2.2,3.6,.10,3.2);
  wingRight.rotation.y=0.22;
  // Twin canted vertical stabilizers (tilted 22 degrees outward)
  const finLeft=bx(g,darkMat,-2.1,.85,-.85,1.6,1.4,.10);
  finLeft.rotation.z=-.18;finLeft.rotation.x=-.38;
  const finRight=bx(g,darkMat,-2.1,.85,.85,1.6,1.4,.10);
  finRight.rotation.z=-.18;finRight.rotation.x=.38;
  // Horizontal tailplanes
  bx(g,darkMat,-2.4,-.02,-1.4,1.8,.08,1.2);
  bx(g,darkMat,-2.4,-.02,1.4,1.8,.08,1.2);
  // Wingtip missile rails & Sidewinder missiles + model-accurate nav/anti-collision strobes
  bx(g,missileMat,-.2,-.05,-3.8,1.8,.15,.15);
  bx(g,missileMat,-.2,-.05,3.8,1.8,.15,.15);
  const navPort=bx(g,new THREE.MeshBasicMaterial({color:0xff1818}),-.3,-.05,-3.88,.18,.14,.14);
  const navStarboard=bx(g,new THREE.MeshBasicMaterial({color:0x14ff62}),-.3,-.05,3.88,.18,.14,.14);
  const strobe=bx(g,new THREE.MeshBasicMaterial({color:0xff2820}),-2.25,1.58,0,.16,.16,.16);
  g.userData.fighterMounts={navPort:[-.3,-.05,-3.88],navStarboard:[-.3,-.05,3.88],strobe:[-2.25,1.58,0]};
  g.userData.strobe=strobe;
  // Twin afterburner exhaust nozzles
  for(const z of [-.38,.38]){
   const nozzle=new THREE.Mesh(cyl,darkMat);
   nozzle.scale.set(.32,.65,.32);
   nozzle.rotation.z=Math.PI/2;
   nozzle.position.set(-3.1,0,z);
   g.add(nozzle);
   const flame=new THREE.Mesh(cone,afterburnerMat);
   flame.scale.set(.28,1.6,.28);
   flame.rotation.z=Math.PI/2;
   flame.position.set(-4.0,0,z);
   g.add(flame);
   const core=new THREE.Mesh(cone,burnerCoreMat);
   core.scale.set(.12,.8,.12);
   core.rotation.z=Math.PI/2;
   core.position.set(-3.6,0,z);
   g.add(core);
  }
  g.rotation.order='YXZ';
 }

 function spawnFormation(side){
  // Spawn a 2-ship tactical echelon formation flying full Broad Street corridor circuits
  const formationId=Date.now()+Math.random();
  const leaderStartX=side*255;
  const leaderStartZ=-215;
  const leaderStartY=64;

  // Lead Jet (sweeps full Broad corridor then banks in a wide return circuit)
  const g1=new THREE.Group();buildFighterModel(g1);
  g1.position.set(leaderStartX,leaderStartY,leaderStartZ);
  root.add(g1);
  fighters.push({g:g1,side,formationId,isLead:true,wingOffset:new THREE.Vector3(),progress:0,speed:.135,startX:leaderStartX,fire:1.0+Math.random()*0.6,interceptCooldown:1.8,volleyRemaining:0,volleyTimer:0,life:46});

  // Wingman Jet (holds crisp lateral/altitudinal echelon offset from lead)
  const g2=new THREE.Group();buildFighterModel(g2);
  const wingOffset=new THREE.Vector3(-side*18,4.2,18);
  g2.position.set(leaderStartX+wingOffset.x,leaderStartY+wingOffset.y,leaderStartZ+wingOffset.z);
  root.add(g2);
  fighters.push({g:g2,side,formationId,isLead:false,wingOffset,progress:0,speed:.135,startX:leaderStartX,fire:1.7+Math.random()*0.6,interceptCooldown:2.4,volleyRemaining:0,volleyTimer:0,life:46});
 }

 function fireMissile(f,targetPos,targetMeteor=null){
  const mesh=new THREE.Group();
  bx(mesh,missileMat,0,0,0,1.8,.24,.24);
  const nose=new THREE.Mesh(cone,missileMat);nose.scale.set(.20,.7,.20);nose.rotation.z=-Math.PI/2;nose.position.set(1.0,0,0);mesh.add(nose);
  for(const ang of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const fin=bx(mesh,darkMat,-.7,Math.cos(ang)*.28,Math.sin(ang)*.28,.52,.32,.04);fin.rotation.x=ang;
  }
  // Fiery rocket booster cone with luminous core
  const booster=new THREE.Mesh(cone,missileFlameMat);booster.scale.set(.22,1.2,.22);booster.rotation.z=Math.PI/2;booster.position.set(-1.3,0,0);mesh.add(booster);
  const core=new THREE.Mesh(cone,burnerCoreMat);core.scale.set(.12,.7,.12);core.rotation.z=Math.PI/2;core.position.set(-1.0,0,0);mesh.add(core);
  mesh.position.copy(f.g.position);
  root.add(mesh);
  const aimPos=targetPos.clone().add(targetMeteor?new THREE.Vector3():new THREE.Vector3((Math.random()-.5)*2.5,(Math.random()-.5)*1.5,0));
  const vel=aimPos.sub(mesh.position).normalize().multiplyScalar(targetMeteor?46:35);
  missiles.push({mesh,vel,targetMeteor,life:6.5,age:0});
 }

 function clear(){
  clearExhaust();
  for(const f of fighters)root.remove(f.g);
  for(const m of missiles)root.remove(m.mesh);
  fighters.length=0;missiles.length=0;clock=0;spawn=0;enabled=false;root.visible=false;
 }

 function start(){clear();enabled=true;root.visible=true;spawn=.4;}

 function update(dt,dragon,onHit,onExplosion,meteors=null,onMeteorIntercept=null){
  if(!enabled)return;
  clock+=dt;spawn-=dt;
  if(spawn<=0&&fighters.length<4){
   spawnFormation(Math.random()<.5?-1:1);
   spawn=5.0+Math.random()*2.5;
  }
  for(let i=fighters.length-1;i>=0;i--){
   const f=fighters[i];
   f.life-=dt;f.fire-=dt;f.interceptCooldown=Math.max(0,(f.interceptCooldown??2.0)-dt);
   f.progress+=dt*f.speed;
   if(f.g.userData.strobe)f.g.userData.strobe.visible=Math.floor(clock*9+i)%2===0;

    // Dual-target volley: occasional air-to-air meteor interception (never powerup/boss) + coordinated strafing volley at Paulo
   if(f.interceptCooldown<=0&&meteors?.length&&Math.abs(f.g.position.x)<220){
    const targetM=meteors.find(m=>m&&!m.grounded&&!m.background&&!m.visualOnly&&!m.isPowerup&&!m.boss&&m.mesh&&m.mesh.position.y>14&&m.mesh.position.distanceTo(f.g.position)<125);
    if(targetM){
     f.interceptCooldown=4.2+Math.random()*1.8;
     const lead=targetM.vel?targetM.vel.clone().multiplyScalar(0.35):new THREE.Vector3();
     fireMissile(f,targetM.mesh.position.clone().add(lead),targetM);
    }
   }
   if(f.volleyRemaining>0){
    f.volleyTimer-=dt;
    if(f.volleyTimer<=0){
     fireMissile(f,dragon.position);
     f.volleyRemaining--;
     f.volleyTimer=.24;
    }
   } else if(f.fire<=0&&f.g.position.z>-110&&Math.abs(f.g.position.x)<185){
    f.volleyRemaining=f.isLead?3:2;
    f.volleyTimer=0;
    f.fire=6.5+Math.random()*2.5;
   }

   // Full Broad Street corridor circuit (-255..+255) with smooth climbing U-turn return arc
   const cycle=f.progress;
   let sweepX,sweepY,sweepZ;
   if(cycle<1.0){
    const t=cycle;
    sweepX=f.startX-f.side*t*510;
    sweepZ=-215+Math.sin(t*Math.PI)*205;
    sweepY=64-Math.sin(t*Math.PI)*10+Math.sin(clock*3+i)*.7;
   }else if(cycle<2.0){
    const t=cycle-1.0;
    sweepX=(f.startX-f.side*510)+f.side*t*510;
    sweepZ=-215-Math.sin(t*Math.PI)*55;
    sweepY=64+Math.sin(t*Math.PI)*18;
   }else{
    f.progress=0;
    f.fire=1.5+Math.random();
    continue;
   }

   if(!f.isLead&&f.wingOffset){
    // Offset perpendicularly & aft relative to travel direction so lead + wingman hold ~25m tactical echelon around entire loop
    const dx=(cycle<1?-f.side:f.side)*510;
    const dz=cycle<1?(Math.cos(cycle*Math.PI)*Math.PI*205):(-Math.cos((cycle-1)*Math.PI)*Math.PI*55);
    const len=Math.hypot(dx,dz)||1;
    const fx=dx/len,fz=dz/len;
    const rx=-fz,rz=fx;
    sweepX+=-fx*16+rx*(f.side*18);
    sweepY+=4.4;
    sweepZ+=-fz*16+rz*(f.side*18);
   }
   const prevPos=f.g.position.clone();
   f.g.position.set(sweepX,sweepY,sweepZ);
   const moveDir=f.g.position.clone().sub(prevPos);

   if(moveDir.lengthSq()>0.001){
    const heading=Math.atan2(-moveDir.z,moveDir.x);
    f.g.rotation.y=heading;
    const pitch=Math.atan2(moveDir.y,Math.sqrt(moveDir.x*moveDir.x+moveDir.z*moveDir.z));
    f.g.rotation.z=pitch;
    const bankTurn=Math.sin(cycle*Math.PI)*.68*(f.side)*(cycle<1?1:-1);
    f.g.rotation.x=bankTurn;
   }

   // Transform twin afterburner nozzle exhaust offset into world orientation
   _tmpExVec.set(-3.85,0,i%2===0?-.38:.38).applyQuaternion(f.g.quaternion).add(f.g.position);
   smokeTrail(_tmpExVec,dt,true);

   if(f.life<=0&&f.g.position.z<-190){
    root.remove(f.g);fighters.splice(i,1);
   }
  }

  updateExhaust(dt);
  for(let i=missiles.length-1;i>=0;i--){
   const m=missiles[i];
   m.life-=dt;m.age=(m.age||0)+dt;
   smokeTrail(m.mesh.position,dt,true);
   if(m.targetMeteor&&!m.targetMeteor.grounded&&m.targetMeteor.mesh){
    const aimDir=m.targetMeteor.mesh.position.clone().sub(m.mesh.position);
    if(aimDir.lengthSq()>1e-4)m.vel.lerp(aimDir.normalize().multiplyScalar(48),Math.min(1,dt*5));
   }
   m.mesh.position.addScaledVector(m.vel,dt);
   _tmpVelNorm.copy(m.vel).normalize();
   m.mesh.quaternion.setFromUnitVectors(_xAxis,_tmpVelNorm);
   if(m.targetMeteor&&meteors?.includes(m.targetMeteor)&&!m.targetMeteor.grounded&&m.targetMeteor.mesh){
    if(m.mesh.position.distanceTo(m.targetMeteor.mesh.position)<Math.max(2.6,(m.targetMeteor.size||1.5)+1.5)){
     onExplosion?.(m.mesh.position);
     if(m.targetMeteor.boss){m.targetMeteor.hp=Math.max(1,(m.targetMeteor.hp||100)-12);}
     else{m.targetMeteor.hp=0;onMeteorIntercept?.(m.targetMeteor,'fighter');}
     m.life=0;
    }
   }else if(!m.targetMeteor&&!m.deflected&&!m.resolved&&m.mesh.position.distanceTo(dragon.position)<2.6){
    m.resolved=true;
    onHit?.();
    m.life=0;
   }
   if(m.life<=0||Math.abs(m.mesh.position.x)>650||m.mesh.position.y<-2){
    root.remove(m.mesh);missiles.splice(i,1);
   }
  }
 }

 function intercept(position,radius,onExplosion){
  let count=0;
  for(let i=missiles.length-1;i>=0;i--){
   if(missiles[i].resolved||missiles[i].deflected)continue;
   if(missiles[i].mesh.position.distanceTo(position)<radius){
    missiles[i].resolved=true;
    onExplosion?.(missiles[i].mesh.position);root.remove(missiles[i].mesh);missiles.splice(i,1);count++;
   }
  }
  for(let i=fighters.length-1;i>=0;i--){
   if(fighters[i].g.position.distanceTo(position)<radius+2){
    onExplosion?.(fighters[i].g.position);root.remove(fighters[i].g);fighters.splice(i,1);count++;
   }
  }
  return count;
 }

 function deflectMissiles(origin,direction,range=18,power=1){
  let count=0;
  for(const m of missiles){
   if(m.resolved)continue;
   const toM=m.mesh.position.clone().sub(origin);
   const dist=toM.length();
   if(dist<range&&toM.dot(direction)>0){
    m.vel.addScaledVector(direction,power*28);
    m.targetMeteor=null;
    m.life=Math.min(m.life,1.4);
    if(!m.deflected){m.deflected=true;count++;}
   }
  }
  return count;
 }

 function applyGas(gasPos,radius=5.5){
  let count=0;
  for(let i=missiles.length-1;i>=0;i--){
   if(missiles[i].mesh.position.distanceTo(gasPos)<radius){
    root.remove(missiles[i].mesh);missiles.splice(i,1);count++;
   }
  }
  for(let i=fighters.length-1;i>=0;i--){
   if(fighters[i].g.position.distanceTo(gasPos)<radius+2){
    fighters[i].speed*=.6;fighters[i].life=Math.min(fighters[i].life,2.5);
    fighters[i].fire=99;count++;
   }
  }
  return count;
 }

 return {start,clear,update,intercept,deflectMissiles,applyGas,getFighters:()=>fighters,stats:()=>({fighters:fighters.length,missiles:missiles.length,active:enabled})};
}
