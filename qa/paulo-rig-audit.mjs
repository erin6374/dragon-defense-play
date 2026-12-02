// Shared actual-geometry rig audit: offline Node and browser use the same assertions.
// Live poses are stateful; only explicit inspection seeks reset history.
export function samplePauloRig(THREE,createPauloRig,poses){
      const rig=createPauloRig(THREE);
      const states=poses;
      const visits=states.map(name=>{
        rig.seekPose(.75,name,1);
        return {name,jaw:rig.jaw.rotation.z,chest:rig.chest.scale.y};
      });
      rig.seekPose(.75,'bank',1);
      const right={roll:rig.root.rotation.x,yaw:rig.root.rotation.y,
        pitch:rig.root.rotation.z,headYaw:rig.head.rotation.y,
        wings:rig.wings.map(w=>w.shoulder.rotation.x)};
      rig.seekPose(.75,'bank',-1);
      const left={roll:rig.root.rotation.x,yaw:rig.root.rotation.y,
        pitch:rig.root.rotation.z,headYaw:rig.head.rotation.y,
        wings:rig.wings.map(w=>w.shoulder.rotation.x)};
      const sampleWings=()=>rig.wings.map(({shoulder,elbow,wrist})=>({
        shoulderSweep:shoulder.rotation.y,elbowLift:elbow.rotation.x,wristSweep:wrist.rotation.y
      }));
      const sampleLegs=()=>rig.legs.map(({hip,knee,foot})=>({
        hip:hip.rotation.z,knee:knee.rotation.z,foot:foot.rotation.z,
        // The center claw cone extends 0.155 along +X from its center at 0.53.
        clawY:hip.parent.worldToLocal(foot.localToWorld(new THREE.Vector3(.685,-.07,0))).y
      }));
      rig.seekPose(0,'ground-turn',1);
      const groundTurnStart={pitch:rig.root.rotation.z,yaw:rig.root.rotation.y};
      rig.seekPose(.4,'ground-turn',1);
      const groundTurnRight={pitch:rig.root.rotation.z,yaw:rig.root.rotation.y,
        rise:rig.root.position.y,headYaw:rig.head.rotation.y,legs:sampleLegs()};
      rig.seekPose(.4,'ground-turn',-1);
      const groundTurnLeft={pitch:rig.root.rotation.z,yaw:rig.root.rotation.y,
        headYaw:rig.head.rotation.y};
      rig.seekPose(.9,'ground-turn',1);
      const groundTurnEnd={pitch:rig.root.rotation.z,yaw:rig.root.rotation.y};
      rig.seekPose(.75,'idle',1);
      const idleLegs=sampleLegs();
      rig.seekPose(.75,'hover',1);
      const hoverLegs=sampleLegs();
      rig.seekPose(.75,'flight',1);
      const flightLegs=sampleLegs();
      rig.seekPose(.75,'glide',1);
      const glideLegs=sampleLegs();
      rig.seekPose(.75,'bank',-1);
      const bankLegs=sampleLegs();
      rig.seekPose(0,'takeoff',1);
      const takeoffStart=sampleLegs();
      rig.seekPose(.75,'takeoff',1);
      const takeoffEnd=sampleLegs();
      rig.seekPose(0,'land',1);
      const landingStart=sampleLegs();
      rig.seekPose(.25,'land',1);const landingWingStart=sampleWings();
      rig.seekPose(.75,'land',1);
      const landingEnd=sampleLegs(),landingWingEnd=sampleWings();
      // A late-game hit must recoil exactly as visibly as an early hit;
      // global wingbeat time is intentionally much larger in the first call.
      const recoilAt=start=>{
        const probe=createPauloRig(THREE);
        probe.applyPose(start,'hover',1,0);
        let peak=0;
        for(let i=1;i<=30;i++){
          probe.applyPose(start+i/60,'hit',1,(i-1)/60);
          peak=Math.max(peak,Math.abs(probe.root.rotation.z));
        }
        probe.dispose();return peak;
      };
      const lateHitRecoil=recoilAt(120),earlyHitRecoil=recoilAt(0);
      rig.seekPose(.1,'hit',1);
      const seekHitRecoil=rig.root.rotation.z;
      const mounted=!!rig.root.parent;
      const holder=new THREE.Group();holder.add(rig.root);
      const cleanup=rig.dispose();
      const detached=rig.root.parent===null;
      const jawAfterDispose=rig.jaw.rotation.z;
      rig.applyPose(.25,'fire',1);
      const writesGuarded=rig.jaw.rotation.z===jawAfterDispose;
      const secondCleanup=rig.dispose();
      const membraneSample=rig.membranePanels[0].mesh.geometry;
      const tint=membraneSample.getAttribute('color');
      const tintRoot=tint?.getX(0),tintEdge=tint?.getX(6*13+6);
      const tintCoverage=rig.membranePanels.every(p=>
        p.mesh.material.vertexColors&&
        p.mesh.geometry.getAttribute('color')?.count===
        p.mesh.geometry.getAttribute('position').count);
      return {mounted,panels:rig.membranePanels.length,
        tintRoot,tintEdge,tintCoverage,
        joints:rig.rigMarkers.length,tail:rig.tailProfile.length,
        toothCount:[rig.upperTeeth.count,rig.lowerTeeth.count],
        breath:rig.breathPreview.snapshot(),visits,right,left,
        idleLegs,hoverLegs,flightLegs,glideLegs,bankLegs,takeoffStart,takeoffEnd,landingStart,landingEnd,
        landingWingStart,landingWingEnd,
        groundTurnStart,groundTurnRight,groundTurnLeft,groundTurnEnd,
        lateHitRecoil,earlyHitRecoil,seekHitRecoil,
        cleanup,detached,writesGuarded,secondCleanup};
}
export function assertPauloRig(assert,reusableRig){
    assert.equal(reusableRig.mounted,false,'shared Paulo rig is not scene-bound');
    assert.ok(reusableRig.earlyHitRecoil>.1&&reusableRig.lateHitRecoil>.1,
      'continuous early and late hit transitions both produce perceptible physical recoil');
    assert.ok(Math.abs(reusableRig.lateHitRecoil-reusableRig.earlyHitRecoil)<.05,
      'recoil remains comparable despite continuous wing phase differences');
    assert.ok(Math.abs(reusableRig.seekHitRecoil)>.05,'lab seeks replay a fresh hit impulse');
    assert.equal(reusableRig.detached,true,'disposal removes the rig from its scene parent');
    assert.equal(reusableRig.writesGuarded,true,'disposed rig no longer writes to released buffers');
    assert.ok(reusableRig.cleanup.geometries>5&&reusableRig.cleanup.materials>5,
      'disposal releases the factory-owned geometry and material resources');
    assert.deepEqual(reusableRig.secondCleanup,{geometries:0,materials:0},
      'repeated cleanup is a no-op and cannot dispose resources twice');
    assert.equal(reusableRig.panels,12,'shared geometry retains every membrane');
    assert.equal(reusableRig.tintCoverage,true,
      'every Paulo membrane panel has a GPU vertex color for each position vertex');
    assert.ok(reusableRig.tintEdge>reusableRig.tintRoot+.15,
      'outer wing membranes are visibly brighter than the wing roots');
    assert.equal(reusableRig.tail,7,'shared geometry retains seven tail joints');
    assert.deepEqual(reusableRig.toothCount,[12,12],'shared geometry retains animated teeth');
    assert.equal(reusableRig.visits.length,15,'independent factory supports all animation states');
    assert.ok(reusableRig.visits.every(p=>Number.isFinite(p.jaw)&&Number.isFinite(p.chest)),
      'standalone rig produces finite jaw and chest transforms');
    assert.equal(reusableRig.breath.visibleEmitters,0,
      'gameplay factory does not instantiate laboratory-only breath particles');
    assert.equal(reusableRig.flightLegs.length,4,'all four dragon legs are articulated');
    assert.ok(reusableRig.flightLegs.every((leg,i)=>
      leg.hip<reusableRig.idleLegs[i].hip-.9 &&
      leg.knee<reusableRig.idleLegs[i].knee-.4),
      'forward flight tucks all four legs rearward');
    for(const legs of [reusableRig.flightLegs,reusableRig.glideLegs,reusableRig.bankLegs]){
      assert.ok(legs.every(leg=>leg.clawY> -1.15),
        'all four claw tips stay near the belly in torso space during flight, glide and bank');
    }
    assert.ok(reusableRig.hoverLegs.every((leg,i)=>
      leg.hip>reusableRig.flightLegs[i].hip &&
      leg.hip<reusableRig.idleLegs[i].hip),
      'hover retains a partial leg tuck between flight and planted poses');
    assert.ok(reusableRig.takeoffStart.every((leg,i)=>
      Math.abs(leg.hip-reusableRig.idleLegs[i].hip)<1e-8) &&
      reusableRig.takeoffEnd.every((leg,i)=>
      Math.abs(leg.hip-reusableRig.flightLegs[i].hip)<.02),
      'takeoff folds legs over the first 0.6 seconds');
    assert.ok(reusableRig.landingStart.every((leg,i)=>
      Math.abs(leg.hip-reusableRig.flightLegs[i].hip)<1e-8) &&
      reusableRig.landingEnd.every((leg,i)=>
      Math.abs(leg.hip-reusableRig.idleLegs[i].hip)<.08),
      'landing extends legs before touchdown');
    assert.ok(reusableRig.landingWingStart.every((wing,i)=>
      Math.abs(wing.shoulderSweep)>Math.abs(reusableRig.landingWingEnd[i].shoulderSweep)+.15 &&
      Math.abs(wing.wristSweep)>Math.abs(reusableRig.landingWingEnd[i].wristSweep)+.1 &&
      Math.abs(wing.elbowLift-reusableRig.landingWingEnd[i].elbowLift)>.15),
      'landing flares both wing shoulders, elbows and wingtips before settling');
    assert.ok(Math.abs(reusableRig.groundTurnStart.pitch)<.02 &&
      Math.abs(reusableRig.groundTurnEnd.pitch)<.02 &&
      reusableRig.groundTurnRight.pitch>.25 && reusableRig.groundTurnRight.rise>.1,
      'grounded turn rears up on hind legs then returns to planted posture');
    assert.ok(reusableRig.groundTurnRight.yaw>.3 && reusableRig.groundTurnLeft.yaw<-.3 &&
      Math.abs(reusableRig.groundTurnRight.yaw+reusableRig.groundTurnLeft.yaw)<.001 &&
      reusableRig.groundTurnRight.headYaw>.2 && reusableRig.groundTurnLeft.headYaw<-.2,
      'grounded reversal pivots and looks toward either direction symmetrically');
    assert.ok(reusableRig.groundTurnRight.legs.filter((leg,i)=>i%2===1).length===2 &&
      reusableRig.groundTurnRight.legs[1].hip>.5 &&
      reusableRig.groundTurnRight.legs[3].hip>.5 &&
      reusableRig.groundTurnRight.legs[0].hip<-.2 &&
      reusableRig.groundTurnRight.legs[2].hip<-.2,
      'forelegs lift while both hind legs brace the ground turn');
    assert.ok(Math.abs(reusableRig.right.roll+reusableRig.left.roll)<.000001,
      'standalone rig mirrors longitudinal bank rotation');
    assert.ok(Math.abs(reusableRig.right.wings[0]+reusableRig.left.wings[1])<.000001,
      'standalone rig mirrors opposite shoulder angles');
    assert.ok(reusableRig.right.yaw>.12&&reusableRig.left.yaw<-.12 &&
      Math.abs(reusableRig.right.yaw+reusableRig.left.yaw)<1e-8,
      'eagle-inspired turn yaws into the selected bank direction');
    assert.ok(reusableRig.right.headYaw>.08&&reusableRig.left.headYaw<-.08 &&
      Math.abs(reusableRig.right.headYaw+reusableRig.left.headYaw)<1e-8,
      'head looks into each turn and mirrors across directions');
    assert.ok(reusableRig.right.pitch<-.05&&
      Math.abs(reusableRig.right.pitch-reusableRig.left.pitch)<1e-8,
      'both banking directions use a shallow nose-down steering pitch');
}
