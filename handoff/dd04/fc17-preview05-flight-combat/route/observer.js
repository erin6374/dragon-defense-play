// Test server appends this read-only closure to the game module response.
if(motionQA)window.dd04Read=()=>{
 const r=pauloPreviewRig,p=dragon.position.clone().project(camera);
 return {state:aerobatics.pose().state,dash:flightBurst.direction,mega:elapsed<megaFireBreathUntil,mouth:getBreathMouthWorld(new THREE.Vector3()).toArray(),version:GAME_VERSION,active,paused,wave,ccGpuReady,focused:document.hasFocus(),elapsed,
 x:dragon.position.x,y:dragon.position.y,z:dragon.position.z,vx:dragonVelX,vy:dragonVelY,
 floor:CENTER_CITY_FLIGHT_FLOOR_Y,zoom:camera.zoom,fov:camera.fov,eye:camera.position.toArray(),
 ndc:p.toArray(),scale:r?.root.scale.x,visible:dragon.visible&&r?.root.visible&&pauloPreviewEnabled,
 body:r.root.rotation.toArray().slice(0,3),head:r.head.rotation.toArray().slice(0,3),tail:r.tail.at(-1).rotation.toArray().slice(0,3),
 toast:document.getElementById("toast").getBoundingClientRect().toJSON(),viewport:[innerWidth,innerHeight],
 angles:r?.wings.flatMap(w=>[w.shoulder,w.elbow,w.wrist].flatMap(j=>j.rotation.toArray().slice(0,3))),
 padOnline,stick:[gamepad.stick.x,gamepad.stick.y],aim:padHeading&&[padHeading.x,padHeading.y],
 fire:input.isDown(ACTIONS.FIRE),shots:sessionStats.shots,calls:renderer.info.render.calls};
};
if(motionQA){
 const draw=renderer.render.bind(renderer);
 renderer.render=(s,c)=>{if(window.skipDraw)c.updateMatrixWorld();else draw(s,c)};
 window.captureAir=()=>renderer.domElement.toDataURL('image/png');
}
// Isolated high-altitude visibility fixture after route telemetry has ended.
if(motionQA)window.highProbe=()=>{
 dragon.position.set(0,580,15);dragonVelX=dragonVelY=0;
 window.skipDraw=false;window.renderFrame(null,.05);
 const intensity=ccDragonRimLight.intensity;
 const take=value=>{ccDragonRimLight.intensity=value;renderer.render(scene,camera);return captureAir()};
 return {intensity,height:dragon.position.y,original:take(10.5),revised:take(intensity)};
};
