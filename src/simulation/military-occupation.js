// Campaign Preview 4: chapter-three military occupation. All meshes and projectiles are owned here.
import * as THREE from 'three';
import {batchRigidOpaqueVehicle} from '../rendering/rigid-batch.js';
import {detectMilitaryCollateral,segmentSphereEntry,nearestSegmentSphereHit} from './military-collateral.js';
import {slewSearchlightDirection} from './military-searchlight.js';
import {militaryWindImpulse} from './military-wind.js';
const shotCenter=shot=>shot.mesh.position,shotRadius=()=>1.8;
const shotEligible=shot=>!shot.hostile&&!shot.fireTarget&&shot.life>0;
const meteorCenter=meteor=>meteor.mesh.position,meteorRadius=meteor=>meteor.size+1;
export function createMilitaryOccupation({scene,dragon,getWave,onDragonHit,onMeteorHit,onMeteorContact=null,onBlast,onImpact=null,onIgnite=null,onMessage,onCollateral,getCollateralStructures,minWave=11,enableFinaleWaves=false}){
 const exhaustGeo=new THREE.SphereGeometry(.32,5,4);
 const exhaustMat=new THREE.MeshBasicMaterial({color:0x879096,transparent:true,opacity:.22,depthWrite:false});
  const _dummy = new THREE.Object3D();
  const _exhaustPoolCount = 48;
  const _exhaustState = [];
  const exhaustInst = new THREE.InstancedMesh(exhaustGeo, exhaustMat, _exhaustPoolCount);
  exhaustInst.name = 'military-exhaust-puffs';
  exhaustInst.frustumCulled = false;
  exhaustInst.count = 0;
  exhaustInst.instanceMatrix.setUsage?.(THREE.DynamicDrawUsage);
  scene.add(exhaustInst);
  function smokeTrail(position, dt) {
    if (Math.random() < Math.min(1, dt * 18) && _exhaustState.length < _exhaustPoolCount) {
      _exhaustState.push({ x: position.x, y: position.y, z: position.z, scale: 0.55 + Math.random() * 0.5, life: 0.7 + Math.random() * 0.5, ttl: 1.2 });
    }
  }
  function updateExhaust(dt) {
    for (let i = _exhaustState.length - 1; i >= 0; i--) {
      const p = _exhaustState[i];
      p.life -= dt;
      p.y += dt * 0.9;
      p.scale *= 1 + dt * 0.7;
      if (p.life <= 0) _exhaustState.splice(i, 1);
    }
    exhaustInst.count = _exhaustState.length;
    if (_exhaustState.length > 0) {
      for (let i = 0; i < _exhaustState.length; i++) {
        const p = _exhaustState[i];
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        exhaustInst.setMatrixAt(i, _dummy.matrix);
      }
      exhaustInst.instanceMatrix.clearUpdateRanges?.();
      exhaustInst.instanceMatrix.addUpdateRange?.(0, _exhaustState.length * 16);
      exhaustInst.instanceMatrix.needsUpdate = true;
    }
  }
  function clearExhaust() { _exhaustState.length = 0; exhaustInst.count = 0; }
  const TANK_STATIONS = [
    { homeX: -155, minX: -245, maxX: -42 },
    { homeX: 155, minX: 42, maxX: 255 },
    { homeX: -335, minX: -435, maxX: -255 },
    { homeX: 365, minX: 270, maxX: 495 }
  ];
  const ROCKET_STATIONS = [
    { homeX: 72, minX: 34, maxX: 148 },
    { homeX: -215, minX: -315, maxX: -125 },
    { homeX: 325, minX: 225, maxX: 440 }
  ];
  const vehicles = [], missiles = [], wrecks = [], debris = [];
 const hullMat=new THREE.MeshStandardMaterial({color:0x48533c,roughness:.88,metalness:.12});
 const gasHullMat=hullMat.clone();gasHullMat.color.setHex(0x60b946);
 const scorchHullMat=hullMat.clone();scorchHullMat.color.setHex(0x2d2824);scorchHullMat.roughness=.95;
 const steel=new THREE.MeshStandardMaterial({color:0x29342e,roughness:.7,metalness:.28});
 const warning=new THREE.MeshBasicMaterial({color:0xffb04a});
 const muzzleMat=new THREE.MeshBasicMaterial({color:0xffd86b,transparent:true,opacity:.92});
 const samGlowMat=new THREE.MeshBasicMaterial({color:0xff5a2a});
 const rocketMat=new THREE.MeshStandardMaterial({color:0xb5bab0,metalness:.45,roughness:.45});
 const tubeMat=new THREE.MeshStandardMaterial({color:0x1b211d,roughness:.8,metalness:.35});
 const cube=new THREE.BoxGeometry(1,1,1),ball=new THREE.SphereGeometry(1,8,6),cone=new THREE.ConeGeometry(1,1,8),wheelGeo=new THREE.CylinderGeometry(.55,.55,.42,12);
 wheelGeo.rotateX(Math.PI/2);
 // Two/three bounded draw calls, shared mesh/material, NO shadow-casting lights.
 // A subtle tapered visible cone creates volumetric-style searchlight pursuit.
 const searchlightGeo=new THREE.CylinderGeometry(2.65,.06,1,12,1,true);
 searchlightGeo.translate(0,.5,0); // cone starts at launcher lens, ends at far aim point
 const searchlightMat=new THREE.MeshBasicMaterial({color:0xd4e6ff,transparent:true,opacity:.075,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
 const searchlightLensMat=new THREE.MeshBasicMaterial({color:0xeef6ff});
 const searchlightUp=new THREE.Vector3(0,1,0);
 let spawnClock=0,enabled=false,collateralNotice=0,stationWave=0;
 function box(root,mat,x,y,z,w,h,d){const mesh=new THREE.Mesh(cube,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);root.add(mesh);return mesh;}
  function deploy(x, advanced = false, presentation = false, variant = 'tank', bounds = null) {
    const isRocket = variant === 'rocket_array';
    const root = new THREE.Group();
    root.position.set(x, -.36, isRocket ? 25.5 : 24);
  let hull,turret,cannonGroup,muzzleFlash,radarDish=null;
  const samTips=[];
  if(isRocket){
   // Fictional 8x8 Mobile Surface-to-Air / Ballistic Rocket Array Carrier
   hull=box(root,hullMat,0,1.08,0,8.2,1.15,2.75);
   box(root,hullMat,3.35,1.55,0,2.1,1.35,2.55); // Armored forward crew cab
   box(root,steel,4.35,1.65,0,.18,.42,2.15); // Armored windshield visor
   box(root,steel,-2.9,.65,0,2.2,.45,2.9); // Rear hydraulic stabilizer beam
   for(const z of [-1.42,1.42]){
    for(const xx of [-3.1,-1.1,1.3,3.2]){
     const w=new THREE.Mesh(wheelGeo,steel);w.position.set(xx,.52,z*.94);root.add(w);
    }
   }
   turret=new THREE.Group();turret.position.set(-1.35,1.72,0);root.add(turret);
   box(turret,steel,0,.22,0,2.3,.36,2.1); // Turret slew ring platform
   cannonGroup=new THREE.Group();cannonGroup.position.set(-.1,.55,0);turret.add(cannonGroup);
   // 12-tube multi-rocket launcher array pod (3 rows x 4 cols)
   box(cannonGroup,hullMat,.45,.65,0,3.2,1.55,2.15);
   for(let row=-1;row<=1;row++){
    for(let col=0;col<4;col++){
     const tz=-0.72+col*0.48,ty=0.65+row*0.44;
     box(cannonGroup,tubeMat,2.08,ty,tz,.14,.32,.32);
     const tip=box(cannonGroup,samGlowMat,2.12,ty,tz,.06,.16,.16);
     tip.userData.tubeIndex=col;
     samTips.push(tip);
    }
   }
   muzzleFlash=new THREE.Mesh(ball,muzzleMat);muzzleFlash.position.set(2.35,.65,0);muzzleFlash.scale.set(1.25,.85,1.15);muzzleFlash.visible=false;cannonGroup.add(muzzleFlash);
   radarDish=box(turret,steel,-1.35,1.35,.55,.22,.75,1.15);
  }else{
   // Recovered & upgraded M1 Abrams Main Battle Tank chassis
   hull=box(root,hullMat,0,1.0,0,advanced?7.2:6.4,1.15,2.8);
   box(root,hullMat,2.8,.85,0,1.4,.75,2.6); // sloped glacis
   box(root,steel,2.55,1.25,0,1.2,.22,2.45); // upper glacis ERA blocks
   box(root,steel,-2.4,1.15,0,1.8,.65,2.5); // rear engine deck grilles
   for(const z of [-1.35,1.35]){
    box(root,hullMat,0,.85,z,6.2,.85,.2); // armored side skirt
    box(root,steel,0,.45,z*.92,6.4,.65,.38); // rubber/steel tread belt
    for(const xx of [-2.4,-1.4,-.4,.6,1.6,2.4]){
     const wheel=new THREE.Mesh(ball,steel);
     wheel.position.set(xx,.45,z*.92);wheel.scale.set(.45,.45,.2);root.add(wheel);
    }
   }
   turret=new THREE.Group();turret.position.set(0,1.65,0);root.add(turret);
   box(turret,hullMat,-.3,.55,0,advanced?3.4:2.9,.95,2.4);
   box(turret,hullMat,-1.8,.55,0,1.2,.85,2.1); // bustle rack
   box(turret,steel,-.4,1.15,.55,.65,.32,.65); // commander cupola
   if(advanced){radarDish=box(turret,steel,-1.65,1.25,-.4,.18,.68,.88);}
   cannonGroup=new THREE.Group();cannonGroup.position.set(.9,.55,0);turret.add(cannonGroup);
   box(cannonGroup,steel,.5,0,0,1.0,.72,.75); // mantlet
   const barrel=new THREE.Mesh(cube,steel);barrel.position.set(3.2,0,0);barrel.scale.set(4.6,.26,.26);cannonGroup.add(barrel);
   const evac=new THREE.Mesh(ball,steel);evac.position.set(2.8,0,0);evac.scale.set(.65,.38,.38);cannonGroup.add(evac);
   const muzzle=new THREE.Mesh(cube,steel);muzzle.position.set(5.5,0,0);muzzle.scale.set(.45,.36,.36);cannonGroup.add(muzzle);
   muzzleFlash=new THREE.Mesh(ball,muzzleMat);muzzleFlash.position.set(5.85,0,0);muzzleFlash.scale.set(.85,.45,.45);muzzleFlash.visible=false;cannonGroup.add(muzzleFlash);
  }

  const beacon=new THREE.Mesh(ball,warning);beacon.scale.set(.25,.25,.25);beacon.position.set(-.4,isRocket?1.85:1.45,-.55);turret.add(beacon);
  const searchlight=new THREE.Mesh(searchlightGeo,searchlightMat);
  searchlight.name='military-searchlight-beam';searchlight.position.set(.5,1.15,-.65);
  searchlight.frustumCulled=false;searchlight.renderOrder=2;
  searchlight.scale.set(1,12,1);turret.add(searchlight);
  const searchLens=new THREE.Mesh(ball,searchlightLensMat);
  searchLens.scale.setScalar(.20);searchLens.position.set(.5,1.15,-.65);turret.add(searchLens);
  // Harmonized with Perf f571baf1: batch rigid static opaque geometry while keeping hull tintable & radar/muzzle/tips live
  const baked=[batchRigidOpaqueVehicle(THREE,root,{exclude:[hull],batchName:isRocket?'batched-rocket-hull':'batched-tank-hull'}),
  batchRigidOpaqueVehicle(THREE,turret,{exclude:[beacon,searchlight,searchLens,radarDish],batchName:isRocket?'batched-rocket-turret':'batched-tank-turret'}),
  batchRigidOpaqueVehicle(THREE,cannonGroup,{exclude:[muzzleFlash,...samTips],batchName:isRocket?'batched-rocket-pod':'batched-tank-cannon'})];
  root.userData.ownedMilitaryGeometry=baked.map(part=>part.mergedMesh?.geometry).filter(Boolean);
  root.userData.vehicleVariant=isRocket?'mobile-rocket-launcher':(advanced?'advanced-tank':'m1-tank');
  if(presentation){searchlight.visible=false;return root;}
  scene.add(root);
  const stationMinX = bounds?.minX ?? Math.max(-440, x - 95);
  const stationMaxX = bounds?.maxX ?? Math.min(540, x + 95);
  vehicles.push({root,hull,turret,cannonGroup,muzzleFlash,radarDish,beacon,variant,isRocket,advanced,
   minX: stationMinX, maxX: stationMaxX, station:bounds,
   hp:isRocket?5:(advanced?7:5),maxHp:isRocket?5:(advanced?7:5),
   cooldown:isRocket?2.6:(advanced?2.8:2.1),flash:0,
   patrolDir:Math.random()<.5?1:-1,speed:isRocket?5.6:(4.2+Math.random()*2.8),
   gasTime:0,smokeClock:0,searchlight,searchDir:new THREE.Vector3(0,1,0),searchTarget:new THREE.Vector3(0,1,0),searchClock:0,targetMode:'dragon'});
  return root;
 }
 function updateSearchlight(v,dt){
  v.searchClock+=Math.min(.1,Math.max(0,dt));
  const origin=v.root.position.clone().add(v.searchlight.position);
  const desired=dragon.position.clone().sub(origin);
  // Deliberate slow sweeping offset: government pursuit tracks imperfectly.
  desired.x+=Math.sin(v.searchClock*.69+v.root.position.x*.14)*1.1;
  desired.y+=Math.cos(v.searchClock*.52+v.root.position.x*.11)*.48;
  const tracked=slewSearchlightDirection(v.searchDir,desired,dt,v.advanced?2.2:1.7);
  v.searchDir.set(tracked.x,tracked.y,tracked.z);
  v.searchTarget.copy(desired).normalize();
  v.searchlight.quaternion.setFromUnitVectors(searchlightUp,v.searchDir);
  v.searchlight.scale.y=Math.min(70,Math.max(5,desired.length()));
 }
 function deflectWind(origin,direction,dt){
  let affected=0,homingDisrupted=0,newlyDeflected=0;
  if(!origin||!direction||dt<=0)return {affected,homingDisrupted,newlyDeflected};
  for(const rocket of missiles){
   if(rocket.resolved)continue;
   const effect=militaryWindImpulse(rocket.mesh.position,origin,direction,dt);
   if(!effect)continue;
   rocket.vel.x+=effect.x*1.25;rocket.vel.y+=effect.y*1.25;rocket.vel.z+=effect.z*1.25;
   rocket.disruptTime=Math.max(rocket.disruptTime||0,effect.disrupt);
   if(rocket.homing)homingDisrupted++;
   rocket.homing=false;
   rocket.targetMeteor=null;
   if(!rocket.deflected){
    rocket.deflected=true;
    rocket.life=Math.min(rocket.life,1.35);
    newlyDeflected++;
    onImpact?.(rocket.mesh.position.x,rocket.mesh.position.y,rocket.mesh.position.z,18,0.45);
   }
   affected++;
  }
  return {affected,homingDisrupted,newlyDeflected};
 }
 function interceptProjectiles(startPos,endPos,radius=2.2){
  let destroyed=0;
  if(!startPos||!endPos)return 0;
  const hit=nearestSegmentSphereHit(startPos,endPos,missiles,m=>m.mesh.position,()=>radius,m=>!m.resolved&&!m.deflected&&m.life>0);
  if(hit){
   const m=hit.target;
   m.resolved=true;
   m.life=0;
   onBlast(hit.contact.x,hit.contact.y,hit.contact.z,1.8);
   onImpact?.(hit.contact.x,hit.contact.y,hit.contact.z,32,0.72);
   scene.remove(m.mesh);
   const idx=missiles.indexOf(m);
   if(idx>=0)missiles.splice(idx,1);
   destroyed=1;
  }
  return destroyed;
 }
 // Shared dual-target selector: picks descending airborne meteors or Paulo for SAM & tank batteries
 function selectMilitaryTarget(v,meteors){
  const list=meteors??[];
  const preferMeteor=v.isRocket||v.advanced||(vehicles.indexOf(v)%2===1);
  if(preferMeteor&&list.length){
   let best=null,bestScore=Infinity;
   for(let i=0;i<list.length;i++){
    const m=list[i];
    if(!m||m.grounded||m.background||m.visualOnly||m.isPowerup||m.boss||!m.mesh)continue;
    if(m.mesh.position.y<8||m.mesh.position.y>150)continue;
    const dist=m.mesh.position.distanceTo(v.root.position);
    if(dist<125&&dist<bestScore){bestScore=dist;best=m;}
   }
   if(best){
    v.targetMode='meteor';
    // Lead descending meteor cleanly so surface-to-air interceptors actually connect mid-air
    const lead=best.vel?best.vel.clone().multiplyScalar(Math.min(0.65,bestScore/62)):new THREE.Vector3();
    return {type:'meteor',meteor:best,point:best.mesh.position.clone().add(lead)};
   }
  }
   const horizDist = Math.abs(dragon.position.x - v.root.position.x);
   const totalDist = dragon.position.distanceTo(v.root.position);
   const inRange = horizDist <= 105 && totalDist <= 140;
   v.targetMode = inRange ? 'dragon' : 'patrol';
   return { type: 'dragon', point: dragon.position.clone(), inRange };
  }
 function fire(v,targetInfo=null){
  const aimPoint=targetInfo?.point??dragon.position;
  v.root.updateMatrixWorld(true);
  const origin=new THREE.Vector3();
  if(v.muzzleFlash)v.muzzleFlash.getWorldPosition(origin);
  else origin.copy(v.root.position).add(new THREE.Vector3(0,v.isRocket?2.9:2.6,0));
  const aim=aimPoint.clone().sub(origin);
  if(aim.lengthSq()<1e-4)aim.set(0,1,0);else aim.normalize();
  const speed=v.isRocket?(targetInfo?.type==='meteor'?54:30):(v.advanced?26:30);
  const count=(v.isRocket&&targetInfo?.type==='meteor')?2:1;
  for(let k=0;k<count;k++){
   const off=v.isRocket?new THREE.Vector3(0,0,(k===0?-0.45:0.45)):new THREE.Vector3();
   const mesh=new THREE.Mesh(cone,v.isRocket?samGlowMat:rocketMat);
   mesh.scale.set(v.isRocket?.28:.35,v.isRocket?1.15:1.4,v.isRocket?.28:.35);
   mesh.position.copy(origin).add(off);scene.add(mesh);
   const spreadAim=v.isRocket?aim.clone().add(new THREE.Vector3((k-.5)*.03,0,(k-.5)*.02)).normalize():aim.clone();
   missiles.push({mesh,vel:spreadAim.multiplyScalar(speed),homing:(targetInfo?.type==='meteor')||v.advanced,targetMeteor:targetInfo?.meteor??null,
    isRocket:!!v.isRocket,life:7,age:0,smoke:0,disruptTime:0,ballistic:!v.isRocket||(targetInfo?.type!=='meteor')});
  }
  v.flash=.28;if(v.muzzleFlash)v.muzzleFlash.visible=true;
 }
 function retireVehicle(root){
  scene.remove(root);
  for(const geometry of root.userData.ownedMilitaryGeometry??[])geometry.dispose();
  root.userData.ownedMilitaryGeometry=[];
 }
 function destroy(v,cause='combat'){
  const p=v.root.position;
  onBlast(p.x,2.2,p.z,v.isRocket?4.8:4.2);
  onImpact?.(p.x,1.6,p.z,54,.92);
  // Varied vehicle destruction: blast turret/pod debris + lingering charred hull wreck + street fire
  const idx=vehicles.indexOf(v);
  if(idx>=0)vehicles.splice(idx,1);
  retireVehicle(v.root);
  const wreckType=cause==='meteor'?((wrecks.length)%3):((wrecks.length+1)%3);
  const wreck=new THREE.Group();
  wreck.position.set(p.x,-.36,p.z);
  wreck.rotation.y=wreckType===0?.14:(wreckType===1?-.22:.06);
  wreck.rotation.z=wreckType===2?-.12:.04;
  box(wreck,scorchHullMat,0,.85,0,v.isRocket?7.6:6.2,.95,2.6);
  const fallenTurret=box(wreck,scorchHullMat,wreckType===1?2.1:-.4,wreckType===1?.65:1.55,wreckType===2?.8:0,v.isRocket?2.6:2.8,.85,1.9);
  fallenTurret.rotation.set(.24,.65,wreckType===0?.45:-.32);
  scene.add(wreck);
  wrecks.push({root:wreck,life:10.5,smokeClock:0});
  for(let d=0;d<4;d++){
   const piece=new THREE.Mesh(d%2===0?cube:wheelGeo,scorchHullMat);
   piece.scale.set(0.55+Math.random()*.4,0.35,0.45);
   piece.position.set(p.x,1.4,p.z);scene.add(piece);
   debris.push({mesh:piece,vel:new THREE.Vector3((Math.random()-.5)*14,6+Math.random()*9,(Math.random()-.5)*8),life:2.6});
  }
  if(cause==='meteor')onIgnite?.(p.x,.25,p.z);
  spawnClock=Math.min(spawnClock,5);
 }
 function update(dt,meteors,playerShots){const wave=getWave();collateralNotice=Math.max(0,collateralNotice-dt);
  const activeMaxWave=enableFinaleWaves?17:14;
  if(wave<minWave||wave>activeMaxWave){if(enabled)reset();return;}
  // Admit newly unlocked stations on natural wave transitions, not only when
  // starting directly at a later wave. Destroyed stations refill at a bounded cadence.
  const stationsFor=w=>[
   ...TANK_STATIONS.slice(0,w>=minWave+2?4:3).map((station,index)=>({station,advanced:index===3,variant:'tank'})),
   ...ROCKET_STATIONS.slice(0,Math.min(3,w-minWave+1)).map(station=>({station,advanced:false,variant:'rocket_array'}))
  ];
  const occupied=({station,variant})=>vehicles.some(v=>v.station===station&&v.variant===variant);
  const deployStation=({station,advanced,variant})=>deploy(station.homeX,advanced,false,variant,station);
  const desired=stationsFor(wave);
  if(!enabled||stationWave!==wave){
   const previous=enabled?stationsFor(stationWave):[];
   for(const entry of desired)if(!previous.some(p=>p.station===entry.station)&&!occupied(entry))deployStation(entry);
   if(!enabled)onMessage('MILITARY OCCUPATION — DISTRIBUTED BROAD ST. ARMOR & SAM STATIONS DEPLOYED');
   if(wave>=minWave+2&&(!enabled||stationWave<minWave+2))onMessage('WARNING: ADVANCED RADAR TANK DEPLOYED ALONG EAST BROAD');
   enabled=true;stationWave=wave;spawnClock=9;
  }
  spawnClock-=dt;
  if(spawnClock<=0){
   const missing=desired.find(entry=>!occupied(entry));
   if(missing)deployStation(missing);
   spawnClock=9;
  }
  for(let i=vehicles.length-1;i>=0;i--){const v=vehicles[i];v.cooldown-=dt;v.flash=Math.max(0,v.flash-dt);v.beacon.visible=v.flash>0;if(v.muzzleFlash)v.muzzleFlash.visible=v.flash>.14;
   if(v.radarDish)v.radarDish.rotation.y+=dt*2.4;
   // Distributed bounded patrol stations along North Broad (never clustering on school entrance)
   if(v.gasTime<=0){
    v.root.position.x+=v.patrolDir*v.speed*dt;
    if(v.root.position.x>v.maxX){v.root.position.x=v.maxX;v.patrolDir=-1;}
    else if(v.root.position.x<v.minX){v.root.position.x=v.minX;v.patrolDir=1;}
   }
   const targetInfo=selectMilitaryTarget(v,meteors);
   const aimPoint=targetInfo.point;
   const dx=aimPoint.x-v.root.position.x,dz=aimPoint.z-v.root.position.z,dy=aimPoint.y-2.2;
   if(v.turret)v.turret.rotation.y=Math.atan2(-dz,dx);
   if(v.cannonGroup)v.cannonGroup.rotation.z=THREE.MathUtils.clamp(Math.atan2(dy,Math.sqrt(dx*dx+dz*dz)),v.isRocket?.12:-.05,1.28);
   v.gasTime=Math.max(0,v.gasTime-dt);
   v.hull.material=v.gasTime>0?gasHullMat:(v.hp<v.maxHp*.5?scorchHullMat:hullMat);
   v.searchlight.visible=v.gasTime<=0;
   if(v.hp<v.maxHp*.55){v.smokeClock-=dt;if(v.smokeClock<=0){v.smokeClock=.18;smokeTrail(v.root.position.clone().add(new THREE.Vector3(0,1.9,0)),dt+.12);}}
   if(v.gasTime<=0)updateSearchlight(v,dt);
   if(v.gasTime<=0&&v.cooldown<=0&&(targetInfo.type==='meteor'||targetInfo.inRange!==false)){fire(v,targetInfo);v.cooldown=(v.isRocket?(targetInfo.type==='meteor'?2.6:5.2):(v.advanced?3.2:4.6))*(0.85+Math.random()*.4);}
   for(const meteor of meteors){if(meteor.mesh&&!meteor.isPowerup&&meteor.mesh.position.distanceTo(v.root.position)<meteor.size+2.5){const src=v.isRocket?'rocket_array':'tank';if(!onMeteorContact?.({meteor,projectile:null,point:meteor.mesh.position,vehicle:v,source:src})){if(meteor.boss)meteor.hp=Math.max(1,(meteor.hp||100)-12);else{meteor.hp=0;onMeteorHit(meteor,src);}}destroy(v,'meteor');break;}}
   if(!vehicles.includes(v))continue;
   for(const shot of playerShots){if(shot.hostile||shot.fireTarget||shot.life<=0)continue;if(shot.mesh.position.distanceTo(v.root.position)<3.3){shot.life=0;v.hp--;if(v.hp<=0){destroy(v,'combat');break;}}}
  }
  for(let i=wrecks.length-1;i>=0;i--){const w=wrecks[i];w.life-=dt;w.smokeClock-=dt;if(w.smokeClock<=0){w.smokeClock=.14;smokeTrail(w.root.position.clone().add(new THREE.Vector3(0,1.3,0)),.22);}if(w.life<=0){scene.remove(w.root);wrecks.splice(i,1);}}
  for(let i=debris.length-1;i>=0;i--){const d=debris[i];d.life-=dt;d.vel.y-=22*dt;d.mesh.position.addScaledVector(d.vel,dt);d.mesh.rotation.x+=dt*8;d.mesh.rotation.z+=dt*6;if(d.mesh.position.y<0){d.mesh.position.y=0;d.vel.y*=-.3;d.vel.x*=.6;}if(d.life<=0){scene.remove(d.mesh);debris.splice(i,1);}}
  updateExhaust(dt);for(let i=missiles.length-1;i>=0;i--){const m=missiles[i];m.life-=dt;m.age=(m.age||0)+dt;smokeTrail(m.mesh.position,dt);
   if(m.disruptTime>0)m.disruptTime=Math.max(0,m.disruptTime-dt);
   else if(m.homing){const goalPos=(m.targetMeteor&&!m.targetMeteor.grounded&&m.targetMeteor.mesh)?m.targetMeteor.mesh.position:dragon.position;const wanted=goalPos.clone().sub(m.mesh.position).normalize().multiplyScalar(m.isRocket?42:21);m.vel.lerp(wanted,Math.min(1,dt*(m.isRocket?3.2:.9)));}
   if(m.ballistic){m.vel.y-=14.0*dt;} // realistic ballistic gravity drop
   const previousPosition=m.mesh.position.clone();
   m.mesh.position.addScaledVector(m.vel,dt);m.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),m.vel.clone().normalize());
   let hit=false;
   if(m.deflected){
    m.vel.y-=9.8*dt;
   }else{
    // Keep established shot > meteor > dragon > collateral priority, but sweep
    // each target so low frame rates cannot let a rocket tunnel through it.
    const shotHit=nearestSegmentSphereHit(previousPosition,m.mesh.position,playerShots,shotCenter,shotRadius,shotEligible);
    if(shotHit){const {target:shot,contact}=shotHit;
     m.mesh.position.set(contact.x,contact.y,contact.z);m.resolved=true;shot.life=0;hit=true;}
    if(!hit){const meteorHit=nearestSegmentSphereHit(previousPosition,m.mesh.position,meteors,meteorCenter,meteorRadius,met=>met&&!met.grounded&&!met.isPowerup&&!met.background&&!met.visualOnly);
     if(meteorHit){const {target:meteor,contact}=meteorHit;
      m.mesh.position.set(contact.x,contact.y,contact.z);const src=m.isRocket?'rocket_array':'tank';if(!onMeteorContact?.({meteor,projectile:m,point:contact,velocity:m.vel,isRocket:!!m.isRocket,source:src})){if(meteor.boss)meteor.hp=Math.max(1,(meteor.hp||100)-10);else{meteor.hp=0;onMeteorHit(meteor,src);}}m.resolved=true;hit=true;}}
    if(!hit){const contact=segmentSphereEntry(previousPosition,m.mesh.position,dragon.position,2.2);
     if(contact){m.mesh.position.set(contact.x,contact.y,contact.z);m.resolved=true;onDragonHit(m.isRocket?'SAM ROCKET':'HOMING MISSILE');hit=true;}}
    // When Paulo evades, a military rocket can strike the neighborhood below.
    let collateral=false;
    if(!hit&&typeof onCollateral==='function'){
     const impact=detectMilitaryCollateral(m.mesh.position,m.age,getCollateralStructures?.()||[],previousPosition);
     if(impact){m.mesh.position.set(impact.x,impact.y,impact.z);onCollateral(impact);collateral=true;m.resolved=true;hit=true;
      if(collateralNotice<=0){onMessage(impact.type==='structure'?'MILITARY ROCKET HITS A BUILDING!':'MILITARY STRIKE CRATERS BROAD STREET!');collateralNotice=3.4;}
     }
    }
    if(hit){if(!collateral)onBlast(m.mesh.position.x,m.mesh.position.y,m.mesh.position.z,1.5);m.life=0;}
   }
   if(m.life<=0||Math.abs(m.mesh.position.x)>650||m.mesh.position.y<0){scene.remove(m.mesh);missiles.splice(i,1);}
  }
 }
 function reset(){clearExhaust();for(const v of vehicles)retireVehicle(v.root);for(const m of missiles)scene.remove(m.mesh);for(const w of wrecks)scene.remove(w.root);for(const d of debris)scene.remove(d.mesh);vehicles.length=0;missiles.length=0;wrecks.length=0;debris.length=0;spawnClock=0;collateralNotice=0;enabled=false;stationWave=0;}
 function suppress(seconds=10){for(const v of vehicles)v.cooldown=Math.max(v.cooldown,seconds);for(const m of missiles)scene.remove(m.mesh);missiles.length=0;}
 // A production-model rocket, staged only by the ?qa=1 bridge; the normal
 // gameplay creates identical objects in fire(). This never awards player score.
 function stageWindRocket(position){
  const mesh=new THREE.Mesh(cone,rocketMat);mesh.scale.set(.35,1.4,.35);mesh.position.copy(position);scene.add(mesh);
  const rocket={mesh,vel:new THREE.Vector3(-11,0,0),homing:true,life:7,age:1,smoke:0,disruptTime:0};
  missiles.push(rocket);return rocket;
 }
 function windRocketStates(){return missiles.map(m=>({position:m.mesh.position.toArray(),velocity:m.vel.toArray(),disruptTime:m.disruptTime||0,homing:m.homing}));}
 function applyGas(point,radius=5.6,seconds=7){
  let affected=0;
  for(const v of vehicles){
   // Gas settles across the street lanes, not just the dragon's flight plane.
   if(point.y<7.2&&Math.abs(v.root.position.x-point.x)<radius&&Math.abs(v.root.position.z-point.z)<22){
    v.gasTime=Math.max(v.gasTime,seconds);v.cooldown=Math.max(v.cooldown,seconds);affected++;
   }
  }
  return affected;
 }
 function applyBreath(point,radius=3.5,isMega=false,isStream=false){
  let affected=0;
  const xReach=radius+(isMega?3.2:isStream?1.6:0.8);
  for(let i=missiles.length-1;i>=0;i--){
   const m=missiles[i];
   if(m.mesh.position.distanceTo(point)<xReach){
    onBlast(m.mesh.position.x,m.mesh.position.y,m.mesh.position.z,1.4);
    scene.remove(m.mesh);missiles.splice(i,1);affected++;
   }
  }
  if(point.y>8.5)return affected;
  const disableSeconds=isMega?7.5:isStream?5.0:3.5;
  for(let i=vehicles.length-1;i>=0;i--){
   const v=vehicles[i];
   if(Math.abs(v.root.position.x-point.x)<xReach&&Math.abs(v.root.position.z-point.z)<22){
    v.gasTime=Math.max(v.gasTime,disableSeconds);
    v.cooldown=Math.max(v.cooldown,disableSeconds);
    v.hp-=(isMega?3:1);
    affected++;
    if(v.hp<=0)destroy(v,'combat');
   }
  }
  return affected;
 }
 return {deploy,selectMilitaryTarget,update,reset,suppress,applyGas,applyBreath,interceptProjectiles,presentVehicle:()=>deploy(0,true,true),presentRocketArray:()=>deploy(0,false,true,'rocket_array'),firstVehicle:()=>vehicles[0]?.root,gasStates:()=>vehicles.map(v=>({x:v.root.position.x,z:v.root.position.z,gasTime:v.gasTime,cooldown:v.cooldown})),deflectWind,stageWindRocket,windRocketStates,counts:()=>({batteries:vehicles.length,tanks:vehicles.filter(v=>!v.isRocket).length,rocketArrays:vehicles.filter(v=>v.isRocket).length,homingBatteries:vehicles.filter(v=>v.advanced||v.isRocket).length,missiles:missiles.length,wrecks:wrecks.length,searchlights:vehicles.filter(v=>v.searchlight.visible).length}),
  footprints:()=>vehicles.map(({root,hull})=>{
   root.updateWorldMatrix(true,false);
   const {min,max}=new THREE.Box3().setFromObject(hull);
   return {minX:min.x,maxX:max.x,minZ:min.z,maxZ:max.z};
  }),
  searchlightStates:()=>vehicles.map(v=>({x:v.root.position.x,visible:v.searchlight.visible,length:+v.searchlight.scale.y.toFixed(2),
   direction:v.searchDir.toArray(),targetDot:+v.searchDir.dot(v.searchTarget).toFixed(4)}))};
}
