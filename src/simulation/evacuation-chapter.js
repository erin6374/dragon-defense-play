import * as THREE from 'three';
import { stepEscortFlight, reachedSafeSky } from './escort-flight.js';
import {aircraftImpact,sweptAircraftContact} from './rescue-fleet.js';
import { buildChinookHelicopter, buildHelicopter, buildPerson, animatePerson, createRescueStreetWash, createRadialBeaconSprite, captureVehicleResources, releaseVehicleResources } from '../rendering/realistic-vehicles.js';

// Evacuation Chapter: Operation Skyfall
// 1. Far background: fleet of Chinook helicopters lifting off into the distance and escaping off-screen.
// 2. Foreground: heavy-lift Chinook landing, crowds streaming in with baby crying & crowd murmurs.
// 3. School shield engaged with banner notification.
// 4. Takeoff & escort off-screen with meteors targeting the ascending chopper.
// 5. Spectacular non-fatal crash: fuselage stays intact, passengers stream out on foot safely, score penalty.
// 6. Fire suppression between choppers: dragon directed to put out blazes while next chopper is loaded.

export function createEvacuationChapter({
  scene,
  playerCamera,
  beginCrash,
  flyCrash,
  landCrash,
  message,
  sound,
  ignite,
  flashAt,
  emitImpact,
  onComplete,
  onChopperEscaped,
  onChopperCrashed,
  onChopperAborted,
  spawnEscortThreat,
  fleetSpec = null,
  fleetRelocate = null,
  landingClear = null,
  supportFire = null,
  darkness = () => 0,
  safeZone = { minX: -275, maxX: 275, altitude: 95 }
}) {
  // Dedicated Tactical Alert Notice Box
  let evacNotice = (typeof document !== 'undefined') ? document.getElementById('dd-evac-notice') : null;
  if (!evacNotice && typeof document !== 'undefined' && document.body) {
    evacNotice = document.createElement('div');
    evacNotice.id = 'dd-evac-notice';
    evacNotice.style.cssText = 'position:fixed;top:76px;left:50%;transform:translateX(-50%);z-index:95;display:none;background:linear-gradient(180deg,rgba(16,28,48,0.96),rgba(8,16,28,0.96));border:2px solid #38bdf8;border-radius:8px;padding:7px 20px;text-align:center;color:#f0f9ff;font-size:14px;font-weight:800;letter-spacing:0.5px;box-shadow:0 4px 20px rgba(0,0,0,0.6),0 0 14px rgba(56,189,248,0.35);pointer-events:none;font-family:system-ui,-apple-system,sans-serif;';
    document.body.appendChild(evacNotice);
  }
  let evacNoticeTimer = 0;
  function showEvacNotice(html, duration = 4.0) {
    // Fleet rescues use #incoming-radar as the primary rescue alert so center view remains unobstructed.
    if (fleetSpec || !evacNotice) {
      if (evacNotice) evacNotice.style.display = 'none';
      return;
    }
    evacNotice.innerHTML = html;
    evacNotice.style.display = 'block';
    evacNoticeTimer = duration;
  }
  let active = false;
  let isSecondary = false;
  let currentRun = 1; // 1 to 6
  const TOTAL_RUNS = fleetSpec ? 1 : 6;
  const support = fleetSpec?.role === 'support';
  let damage = 0, lastImpact = null, pickupCompleted=false, boardedCount=0;
  let blockedApproach=0, takeoffAt=null, convoyState=null;
  let touchdownFlash=0, liftoffFlash=0;
  let contacts = new WeakSet();
  let phase = 'idle'; // idle, loading, escort, crashing, crashed, fires, complete
  let phaseTimer = 0;
  let totalEscaped = 0;
  let totalCrashed = 0;
  let escortThreatTimer = 1.0;

  // Foreground Chinook
  const foregroundRoot = new THREE.Group();
  foregroundRoot.visible = false;
  foregroundRoot.name = 'helicopter-escort-chinook';
  scene.add(foregroundRoot);
  const firefighter = support ? buildHelicopter(THREE,foregroundRoot,2) : null;
  const dummy = () => new THREE.Group();
  const supportBeaconFlare = support ? createRadialBeaconSprite(THREE, { color: 0xff2418, opacity: 0.72, scale: 1.12 }) : null;
  // Mount dorsal flare cleanly at the single-rotor tailfin crown (clear of main rotor hub)
  if (supportBeaconFlare) { supportBeaconFlare.position.set(-5.65,1.63,0); foregroundRoot.add(supportBeaconFlare); }
  const foregroundChinook = support ? {rotorFront:firefighter.rotor,rotorAft:dummy(),rampGroup:dummy(),rampDoor:dummy(),cockpitGlow:firefighter.cockpitGlow,beaconFront:firefighter.beacon,beaconFlare:supportBeaconFlare,beaconAft:firefighter.strobe,bellyStrobe:firefighter.bellyStrobe,landingLight:firefighter.landingLight,navAftWhite:firefighter.navAftWhite} : buildChinookHelicopter(THREE, foregroundRoot);
  // Capture private baked geometry and lighting materials, not shared kit assets.
  captureVehicleResources(THREE,foregroundRoot);
  const streetWash = createRescueStreetWash(THREE);
  scene.add(streetWash.mesh);
  const crashRotors = support ? [[firefighter.rotor,'y',1],[firefighter.tail,'z',1]] : [[foregroundChinook.rotorFront, 'y', 1], [foregroundChinook.rotorAft, 'y', -1]];
  if(support)foregroundRoot.name='helicopter-firefighting-support';
  const rearExit = [
    {inside: [-4.65, .48, -.20], outside: [-6.8, 0, -.30]},
    {inside: [-4.78, .48, .24], outside: [-6.9, 0, .43]},
    {inside: [-4.65, .48, -.20], outside: [-6.7, 0, -1.28]},
    {inside: [-4.78, .48, .24], outside: [-6.8, 0, 1.36]}
  ];

  // Civilians boarding group
  const civilianGroup = new THREE.Group();
  civilianGroup.visible = false;
  scene.add(civilianGroup);
  const civilians = [];
  for (let i = 0; i < (support?0:14); i++) {
    const person = buildPerson(THREE, i);
    civilianGroup.add(person);
    civilians.push({
      mesh: person,
      startX: (i % 2 === 0 ? -1 : 1) * (18 + Math.random() * 12),
      startZ: 20 + Math.random() * 8,
      speed: 3.5 + Math.random() * 2.0,
      progress: 0,
      boarded: false
    });
  }

  // Background Chinook Fleet (in skyline / far distance)
  const bgFleetGroup = new THREE.Group();
  bgFleetGroup.position.set(0, 0, -65);
  scene.add(bgFleetGroup);
  const bgChinooks = [];

  for (let i = 0; i < (fleetSpec?0:4); i++) {
    const bgRoot = new THREE.Group();
    bgFleetGroup.add(bgRoot);
    const bgData = buildChinookHelicopter(THREE, bgRoot);
    captureVehicleResources(THREE,bgRoot);
    bgRoot.scale.setScalar(0.28); // Far distance silhouette scale
    bgRoot.visible = false;
    bgChinooks.push({
      root: bgRoot,
      data: bgData,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      active: false,
      spool: 0
    });
  }

  // State tracking for the active foreground chopper
  let chopperPos = new THREE.Vector3(0, 1.0, 18.0);
  let chopperVel = new THREE.Vector3(0, 0, 0);
  let rotorSpeed = 0;
  let dir = 1; // 1 = flying right, -1 = flying left
  let crash = null;
  let contactedAt = 0;
  let gust = { x: 0, y: 0, z: 0 };
  const approachOrigin = new THREE.Vector3();
  const landingPoint = new THREE.Vector3();
  let approachSeconds = 5, landingRetry = 0;
  const viewProjection = new THREE.Matrix4();
  const viewFrustum = new THREE.Frustum();
  const airframe = new THREE.Sphere(new THREE.Vector3(), 10);
  let departureTime = null;
  let retirementReason = null;
  let aircraftId = 0;
  let inPlayerView = false;
  let queuedSecondary = null;
  function applyGust(impulse) {
    if (!active || phase !== 'escort') return false;
    for (const axis of ['x','y','z']) if (Number.isFinite(impulse?.[axis])) gust[axis] = Math.max(-8, Math.min(8, gust[axis] + impulse[axis]));
    return true;
  }

  function start() {
    active = true;
    currentRun = 1;
    totalEscaped = 0;
    totalCrashed = 0;
    startLoadingRun(1,Boolean(fleetSpec&&!fleetSpec.id?.startsWith?.('w3-')));
    if(!fleetSpec)spawnBackgroundFleet();
  }

  function spawnBackgroundFleet() {
    bgChinooks.forEach((bg, idx) => {
      bg.active = true;
      bg.root.visible = true;
      const startX = (idx - 1.5) * 55;
      bg.pos.set(startX, 24 + Math.random() * 14, -40 - idx * 18);
      bg.vel.set(
        (Math.random() - 0.5) * 4.0,
        4.5 + Math.random() * 2.5,
        -2.0 - Math.random() * 2.0
      );
      bg.root.position.copy(bg.pos);
      bg.root.rotation.set(0, bg.vel.x >= 0 ? 0 : Math.PI, 0);
      bg.spool = 14 + Math.random() * 6;
    });
  }

  function startLoadingRun(runNum, isSec = false) {
    currentRun = runNum;
    isSecondary = isSec;
    phase = 'approach';
    phaseTimer = 0;
    escortThreatTimer = fleetSpec&&!fleetSpec.id.startsWith('w3-')?2.8:1.2;
    crash = null;
    departureTime = null;
    retirementReason = null;
    aircraftId++;
    gust = { x: 0, y: 0, z: 0 };
    dir = fleetSpec?.direction ?? (runNum % 2 === 1 ? 1 : -1);
    damage=0;lastImpact=null;contacts=new WeakSet();landingRetry=0;pickupCompleted=false;boardedCount=0;blockedApproach=0;takeoffAt=null;convoyState=null;touchdownFlash=0;liftoffFlash=0;
    const center=fleetSpec?.landingX??0, lz=fleetSpec?.landingZ??18;
    landingPoint.set(center-dir*12, support?1.5:1, lz);
    approachOrigin.set(center-dir*65, 27, lz);
    const camera = playerCamera?.();
    if (camera) {
      updateViewFrustum(camera);
      while (intersectsView(approachOrigin)) approachOrigin.x -= dir * 24;
    }
    inPlayerView = false;
    approachSeconds = Math.max(5, 1.5 * approachOrigin.distanceTo(landingPoint) / 23);
    chopperPos.copy(approachOrigin);
    chopperVel.set(0, 0, 0);
    foregroundRoot.position.copy(chopperPos);
    foregroundRoot.rotation.set(0, dir > 0 ? 0 : Math.PI, 0);
    foregroundRoot.visible = true;
    foregroundChinook.rampGroup.rotation.z = 0;
    foregroundChinook.rotorFront.rotation.x = 0;
    foregroundChinook.rotorAft.rotation.z = 0;
    foregroundChinook.rampDoor.rotation.z = 0;
    rotorSpeed = 24;

    // Initialize civilians streaming to board
    civilianGroup.visible = false;
    civilians.forEach((c, i) => {
      c.progress = 0;
      c.boarded = false;
      c.startX = (fleetSpec?.landingX??0)+(dir > 0 ? -1 : 1) * (14 + i * 2.2);
      c.startZ = 22 + (i % 3) * 3;
      c.mesh.position.set(c.startX, 0.2, c.startZ);
      c.mesh.visible = true;
    });

    sound('evacuationAlert', { x: chopperPos.x, spatialAttenuation: true });
    sound('helicopterApproach', { x: chopperPos.x, spatialAttenuation: true });
    message(support?'FIREFIGHTING HELICOPTER APPROACHING NORTH BROAD':'CIVILIAN TRANSPORT APPROACHING NORTH BROAD');
  }

  function touchdown() {
    phase = 'loading';
    phaseTimer = 0;
    touchdownFlash = 1.0;
    chopperVel.set(0, 0, 0);
    foregroundChinook.rampDoor.rotation.z = -.35;
    rotorSpeed = 8;
    civilianGroup.visible = !support;
    flashAt?.(landingPoint.x, 1.2, landingPoint.z, 1.6);
    emitImpact?.(landingPoint.x, 0.35, landingPoint.z, 22, 0.55);
    if(fleetSpec)civilians.forEach((c,i)=>{
      c.startX=landingPoint.x-dir*(9+i*2.2);
      c.startZ=landingPoint.z+4+(i%3)*3;
      c.mesh.position.set(c.startX,.2,c.startZ);
    });
    if(support){sound('helicopterTouchdown',{x:landingPoint.x,spatialAttenuation:true});message("RED FIREFIGHTING SUPPORT REFILLING");return;}
    sound('helicopterTouchdown',{x:landingPoint.x,spatialAttenuation:true});
    sound('evacuationCrowd',{x:landingPoint.x,spatialAttenuation:true});
    if (isSecondary) {
      message(`⚠️ CIVILIAN TRANSPORT LOADING ON NORTH BROAD — ESCORT TO SAFETY! (SCHOOL SHIELD OFFLINE)`);
    } else {
      message(`🛡️ TECH FREIRE SHIELD ENGAGED! CHOPPER [${currentRun}/${TOTAL_RUNS}] LOADING — SECURE THE LZ!`);
    }
  }

  function advanceApproach(dt) {
    // Recheck the actual road/traffic/crater footprint before committing the
    // descent. A new obstacle causes a continuous alternate approach, not a cut.
    landingRetry=Math.max(0,landingRetry-dt);
    if(fleetSpec&&phaseTimer+dt>=approachSeconds*.68&&landingClear&&!landingClear(landingPoint.x,landingPoint.z)){
      const next=landingRetry===0?fleetRelocate?.():null;
      if(landingRetry===0)landingRetry=.5;
      if(next){
        approachOrigin.copy(chopperPos);
        landingPoint.set(next.landingX-dir*12,support?1.5:1,next.landingZ??18);
        approachSeconds=Math.max(3,1.5*approachOrigin.distanceTo(landingPoint)/23);
        phaseTimer=0;
      }else{
        chopperVel.set(0,0,0);
        blockedApproach+=dt;
        if(blockedApproach>=14){
          phase='aborted';active=false;departureTime=0;
          onChopperAborted?.();message('LANDING ZONE BLOCKED — AIRCRAFT DIVERTING');
        }
        return;
      }
    }
    phaseTimer += dt;
    const t = Math.min(1, phaseTimer / approachSeconds);
    const eased = t * t * (3 - 2 * t);
    chopperPos.lerpVectors(approachOrigin, landingPoint, eased);
    chopperVel.subVectors(landingPoint, approachOrigin).multiplyScalar(6 * t * (1 - t) / approachSeconds);
    foregroundRoot.position.copy(chopperPos);
    // Landing flare: level nose slightly up near touchdown so arrival vs touchdown reads clearly.
    const flare = t > 0.55 ? Math.sin(((t - 0.55) / 0.45) * Math.PI) * 0.09 : -0.05;
    foregroundRoot.rotation.order = 'YXZ';
    foregroundRoot.rotation.set(0, dir > 0 ? 0 : Math.PI, dir * flare);
    if (t === 1) touchdown();
  }

  function presentApproach(dt) {
    if (phase !== 'approach' && phase !== 'loading') return;
    foregroundChinook.rotorFront.rotation.y += rotorSpeed * dt;
    foregroundChinook.rotorAft.rotation.y -= rotorSpeed * dt;
    if(phase === 'approach') advanceApproach(dt);
  }

  function startSecondaryEscort(runNum = 1) {
    if (active) return;
    if (departureTime !== null) {
      queuedSecondary ??= runNum;
      return;
    }
    active = true;
    isSecondary = true;
    currentRun = runNum;
    sound('warning');
    sound('evacuationAlert');
    message('⚠️ EVACUATION CHOPPER INBOUND ON NORTH BROAD — SECURE ASCENT CORRIDOR!');
    showEvacNotice('🚁 <b style="color:#fde047">NOTICE:</b> EVACUATION HELICOPTER PREPARING FOR TAKEOFF ON BROAD ST!', 4.5);
    startLoadingRun(runNum, true);
  }

  function startTakeoff(elapsed=null, convoy=null) {
    if(fleetSpec&&!support&&!civilians.every(c=>c.boarded))return false;
    boardedCount=civilians.filter(c=>c.boarded).length;
    pickupCompleted=!support&&boardedCount===civilians.length;
    convoyState=convoy?{...convoy}:null;
    liftoffFlash=1.0;
    touchdownFlash=0;
    phase = 'escort';
    takeoffAt=elapsed;
    phaseTimer = 0;
    foregroundChinook.rampDoor.rotation.z = 0; // close ramp
    rotorSpeed = 24.0; // full power rotors
    // Slower forward pace with steady climbing vector upward into the sky
    chopperVel.set(dir * 7.2, 2.4, 0);
    civilianGroup.visible = false; // boarded inside
    flashAt?.(chopperPos.x, 1.5, chopperPos.z, 2.1);
    emitImpact?.(chopperPos.x, 0.45, chopperPos.z, 28, 0.68);

    sound('helicopterLiftoff',{x:chopperPos.x,spatialAttenuation:true});
    sound('helicopter',{x:chopperPos.x,spatialAttenuation:true});
    if(support){message('RED FIREFIGHTING SUPPORT AIRBORNE');return true;}
    sound('bonus');
    message(`🚁 ESCORT CHOPPER [${currentRun}/${TOTAL_RUNS}]! INTERCEPT INCOMING METEORS IN ITS CLIMB PATH!`);
    showEvacNotice(`🚁 <b style="color:#38bdf8">TAKEOFF:</b> EVACUATION HELICOPTER AIRBORNE! ESCORT INTO THE SKY!`, 4.5);
    return true;
  }

  function crashChopper(impact=null) {
    if (!active || phase !== 'escort' && !(fleetSpec&&impact&&['approach','loading','ready'].includes(phase))) return false;
    phase = 'crashing';
    phaseTimer = 0;
    civilianGroup.visible=false;
    totalCrashed++;
    crash = beginCrash(foregroundRoot, chopperVel,impact,support);
    sound('crash');
    sound('evacuationCrowd');
    return true;
  }

  function contactGround() {
    phase = 'crashed';
    contactedAt = phaseTimer;
    chopperVel.set(0, 0, 0);
    foregroundChinook.rampGroup.rotation.z = .38;
    foregroundChinook.rampDoor.rotation.z = 0;
    foregroundChinook.rotorFront.rotation.x = .24;
    foregroundChinook.rotorAft.rotation.z = -.37;
    const wreck = foregroundRoot.clone();
    foregroundRoot.visible = false;
    landCrash(crash, wreck, rearExit,support);

    onChopperCrashed?.(currentRun, isSecondary);
    if(support){message("OPTIONAL FIREFIGHTING AIRCRAFT DOWN");return;}
    message(isSecondary ? 'SECONDARY TRANSPORT DOWNED — CREW EVACUATING (-300 PTS)' :
      'CHINOOK HARD LANDING — PASSENGERS EVACUATING (-300 PTS)');
    showEvacNotice('<b style="color:#f87171">TRANSPORT DOWN:</b> EMERGENCY EVACUATION (-300 PTS)', 4.0);
  }

  function safeEscape(allowLoading = false) {
    if (!active || phase !== 'escort' && !(allowLoading && (phase === 'loading' || phase === 'approach'))) return false;
    if(fleetSpec&&!support&&!pickupCompleted)return false;
    // Keep the existing aircraft moving past the gameplay safety gate.
    // A forced loading fixture has no flight to continue.
    departureTime = phase === 'escort' ? 0 : null;
    if (departureTime === null) retirementReason = 'forced-escape-fixture';
    phase = 'safe_escaped';
    phaseTimer = 0;
    totalEscaped++;
    foregroundRoot.visible = departureTime !== null;
    civilianGroup.visible = false;
    sound('bonus');
    sound('fanfare');

    if (onChopperEscaped) onChopperEscaped(currentRun, isSecondary, {id:fleetSpec?.id,passengers:boardedCount});
    if(support){active=false;message("FIREFIGHTING SUPPORT DEPARTED SAFELY");return true;}

    if (isSecondary) {
      active = false;
      message(`✅ SECONDARY TRANSPORT ESCAPED SAFELY! ${boardedCount} PASSENGERS RESCUED (+500 PTS)`);
      showEvacNotice(`✅ <b style="color:#4ade80">SAFE ESCAPE:</b> SECONDARY TRANSPORT REACHED SAFE SKY (+500 PTS)`, 3.5);
    } else {
      message(`✅ CHOPPER [${currentRun}/${TOTAL_RUNS}] ESCAPED SAFELY! ${boardedCount} PASSENGERS RESCUED (+500 PTS)`);
      showEvacNotice(`✅ <b style="color:#4ade80">SAFE ESCAPE:</b> CHOPPER REACHED SAFE SKY (+500 PTS)`, 3.5);
      if (currentRun < TOTAL_RUNS) {
        startFiresPhase();
      } else {
        completeChapter();
      }
    }
    return true;
  }

  function startFiresPhase() {
    phase = 'fires';
    phaseTimer = 0;

    // Ignite 2-3 secondary fires near the landing zone
    ignite(chopperPos.x + (Math.random() - 0.5) * 14, 3.2, 10);
    ignite(chopperPos.x + (Math.random() - 0.5) * 22, 1.2, 18);
    sound('fire');
    sound('siren');
    message(`🔥 PUT OUT FIRES TO SECURE THE LANDING ZONE FOR NEXT CHOPPER!`);
  }

  function completeChapter() {
    phase = 'complete';
    active = false;
    foregroundRoot.visible = departureTime !== null;
    civilianGroup.visible = false;
    if(fleetSpec)return;
    sound('waveWin');
    sound('dragonRoar', { variant: 'challenge' });
    message(`🏆 MASS EVACUATION COMPLETE! NORTH BROAD NEIGHBORHOOD SECURED!`);
    if (onComplete) onComplete();
  }

  function update(dt, elapsed, meteors) {
    if (evacNoticeTimer > 0) {
      evacNoticeTimer -= dt;
      if (evacNoticeTimer <= 0 && evacNotice) evacNotice.style.display = 'none';
    }
    if (departureTime !== null) {
      departureTime += dt;
      const flight = stepEscortFlight(chopperPos, dir, gust, dt, fleetSpec?.departureZ, convoyState);
      if (flight.convoy) convoyState = flight.convoy;
      chopperPos.set(flight.position.x, flight.position.y, flight.position.z);
      // Increase forward speed smoothly after the gameplay gate so a chasing
      // player can watch the transport leave without a camera cut.
      chopperPos.x += dir * Math.min(39, departureTime * 6) * dt;
      chopperPos.y += Math.min(9, departureTime * 1.4) * dt;
      gust = flight.gust;
      foregroundRoot.position.copy(chopperPos);
      foregroundChinook.rotorFront.rotation.y += rotorSpeed * dt;
      foregroundChinook.rotorAft.rotation.y -= rotorSpeed * dt;
    }
    touchdownFlash = Math.max(0, touchdownFlash - dt * 0.72);
    liftoffFlash = Math.max(0, liftoffFlash - dt * 0.55);
    if (streetWash?.mesh) {
      const groundDist = Math.max(0, chopperPos.y);
      const washActive = active && ['approach', 'loading', 'ready', 'escort'].includes(phase) && groundDist < 36;
      streetWash.mesh.visible = washActive;
      if (washActive) {
        const isHold = phase === 'loading' || phase === 'ready';
        const isApproach = phase === 'approach';
        const washX = isHold ? landingPoint.x : isApproach ? landingPoint.x : chopperPos.x;
        const washZ = isHold || isApproach ? Math.max(12, Math.min(22, landingPoint.z)) : Math.max(12, Math.min(22, chopperPos.z));
        const heightFade = Math.max(0, 1 - groundDist / 36);
        const phasePulse = isApproach ? 0.58 + 0.34 * Math.sin(elapsed * 9.0) : isHold ? 0.84 + 0.16 * Math.sin(elapsed * 12.0) : 0.78 + 0.22 * liftoffFlash;
        streetWash.mesh.position.set(washX, 0.07, washZ);
        streetWash.uniforms.uTime.value = elapsed;
        streetWash.uniforms.uNight.value = THREE.MathUtils.clamp(Number(darkness?.() ?? 0), 0, 1);
        streetWash.uniforms.uPhaseCode.value = isApproach ? 0 : isHold ? 1 : 2;
        streetWash.uniforms.uFlash.value = isHold ? touchdownFlash : liftoffFlash;
        streetWash.uniforms.uSweepAngle.value = elapsed * (isApproach ? 7.5 : isHold ? 5.2 : 9.0);
        streetWash.uniforms.uStrength.value = THREE.MathUtils.clamp(heightFade * phasePulse, 0, 1);
      }
    }
    const departingVisible = departureTime !== null && foregroundRoot.visible;
    if (!active && !departingVisible) return;

    // 1. Animate Foreground Chinook Tandem Rotors & Aviation Lights
    if (['loading','ready','escort','approach'].includes(phase)) {
      const spinSpeed = rotorSpeed * dt;
      foregroundChinook.rotorFront.rotation.y += spinSpeed;
      foregroundChinook.rotorAft.rotation.y -= spinSpeed;
    }

    // Prominent rotating & alternating anti-collision beacons, nav lights, landing light + LZ surface glow
    if (foregroundChinook.beaconRotor) {
      foregroundChinook.beaconRotor.rotation.y += dt * 11.5;
    }
    if (foregroundChinook.beaconFront) {
      const freq = phase === 'approach' ? 6.5 : phase === 'escort' ? 7.5 : 4.2;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * freq * Math.PI);
      const strobe = phase === 'loading' || phase === 'ready' ? (Math.sin(elapsed * 12) > -0.25 ? 1.0 : 0.25) : (pulse > 0.45 ? 1.0 : 0.18);
      const counterStrobe = strobe > 0.6 ? 0.24 : 1.0;
      if (foregroundChinook.beaconFront.material) foregroundChinook.beaconFront.material.opacity = strobe;
      if (foregroundChinook.beaconAft?.material) foregroundChinook.beaconAft.material.opacity = counterStrobe;
      if (foregroundChinook.beaconFlare) {
        const baseScale = support ? 0.96 : (phase === 'escort' || departingVisible ? 1.24 : 1.04);
        const sc = baseScale * (0.82 + strobe * 0.42);
        foregroundChinook.beaconFlare.scale.setScalar(sc);
        foregroundChinook.beaconFlare.material.opacity = (phase === 'escort' || departingVisible ? 0.72 : 0.62) * strobe;
      }
      if (foregroundChinook.rampFlood) {
        const boarding = phase === 'loading' || phase === 'ready';
        foregroundChinook.rampFlood.material.opacity = boarding ? 0.94 : 0.22;
        foregroundChinook.rampFlood.scale.setScalar(boarding ? 1.38 : 1.0);
      }
      if (foregroundChinook.bellyLight?.material) {
        foregroundChinook.bellyLight.material.opacity = 0.28 + 0.68 * counterStrobe;
      }
      if (foregroundChinook.bellyStrobe) {
        const bellyBase = foregroundChinook.bellyStrobe.isSprite ? 0.95 : 1.0;
        foregroundChinook.bellyStrobe.scale.setScalar(bellyBase * (0.84 + 0.48 * counterStrobe));
        if (foregroundChinook.bellyStrobe.material) foregroundChinook.bellyStrobe.material.opacity = (phase === 'loading' ? 0.78 : 0.60) * counterStrobe;
      }
      if (foregroundChinook.landingLight?.material) {
        const landingActive = phase === 'approach' || phase === 'loading' || phase === 'ready' || (phase === 'escort' && chopperPos.y < 32);
        foregroundChinook.landingLight.material.opacity = landingActive ? (phase === 'approach' ? 0.96 : 0.84) : 0.18;
      }
      if (foregroundChinook.navAftWhite?.material) {
        foregroundChinook.navAftWhite.material.opacity = 0.75 + 0.22 * strobe;
      }
      if (foregroundChinook.lzPool) {
        const groundDist = Math.max(0, chopperPos.y);
        const lzVisible = ['approach', 'loading', 'ready', 'escort'].includes(phase) && groundDist < 34;
        foregroundChinook.lzPool.visible = lzVisible;
        if (lzVisible) {
          foregroundChinook.lzPool.position.y = -groundDist + 0.08;
          const heightFade = Math.max(0, 1 - groundDist / 34);
          foregroundChinook.lzPool.material.opacity = heightFade * (0.34 + 0.36 * strobe);
          foregroundChinook.lzPool.scale.setScalar(0.95 + 0.34 * (1 - heightFade));
        }
      }
    }
    if (foregroundChinook.cockpitGlow) {
      foregroundChinook.cockpitGlow.material.opacity = 0.72 + Math.sin(elapsed * 3.5) * 0.15;
    }

    // 2. Animate Background Fleet
    bgChinooks.forEach(bg => {
      if (!bg.active) return;
      bg.data.rotorFront.rotation.y += bg.spool * dt;
      bg.data.rotorAft.rotation.y -= bg.spool * dt;
      bg.pos.addScaledVector(bg.vel, dt);
      bg.root.position.copy(bg.pos);
      // Each visual evacuation flight departs once; no teleport/recycle.
      if (bg.pos.y > safeZone.altitude || bg.pos.x < safeZone.minX || bg.pos.x > safeZone.maxX) {
        bg.active = false;
        bg.root.visible = false;
      }
    });

    // 3. Evacuation Phase Machine
    const previous=fleetSpec&&['approach','loading','ready','escort'].includes(phase)?chopperPos.clone():null;
    if (phase !== 'approach') phaseTimer += dt;

    // --- LOADING PHASE ---
    if (phase === 'approach') {
      advanceApproach(dt);
    }
    else if (phase === 'loading') {
      // Animate civilians walking to the ramp
      civilians.forEach((c, i) => {
        if (!c.boarded) {
          c.progress += (c.speed * dt) / 12.0;
          c.mesh.position.x = THREE.MathUtils.lerp(c.startX, chopperPos.x + (dir > 0 ? -4.8 : 4.8), Math.min(1, c.progress));
          c.mesh.position.z = THREE.MathUtils.lerp(c.startZ, chopperPos.z, Math.min(1, c.progress));
          animatePerson(c.mesh, elapsed * 12.0 + i, true, false);
          if (c.progress >= 1.0) {
            c.boarded = true;
            c.mesh.visible = false;
          }
        }
      });

      if (phaseTimer >= (support ? 3.2 : 4.6)) {
        if(!fleetSpec)startTakeoff(elapsed);
        else if(support){
          if(phase!=='ready'){phase='ready';message('RED FIREFIGHTING ESCORT READY — OVERWATCHING CONVOY');}
        }
        else if(civilians.every(c=>c.boarded)){
          if(phase!=='ready'){
            boardedCount=civilians.length;pickupCompleted=true;phase='ready';
            sound('helicopterBoardingReady',{x:landingPoint.x,spatialAttenuation:true});
            message('TRANSPORT READY — WAITING FOR THE EVACUATION FLEET');
          }
        }
      }
    }
    // --- ESCORT FLIGHT PHASE ---
    else if (phase === 'escort') {
      const flight = stepEscortFlight(chopperPos, dir, gust, dt, fleetSpec?.departureZ, convoyState);
      if (flight.convoy) convoyState = flight.convoy;
      chopperPos.set(flight.position.x, flight.position.y, flight.position.z);
      chopperVel.set(flight.velocity.x, flight.velocity.y, flight.velocity.z);
      if(lastImpact){chopperPos.y-=flight.velocity.y*(1-lastImpact.lift)*dt;chopperVel.y*=lastImpact.lift;}
      gust = flight.gust;
      if(support){
        const escortSteer=supportFire?.(chopperPos,dt,meteors,{dir,elapsed,fleetSpec})??null;
        if(escortSteer&&Number.isFinite(escortSteer.x)){
          const dx=escortSteer.x-chopperPos.x,dy=(escortSteer.y??chopperPos.y)-chopperPos.y,dz=(escortSteer.z??chopperPos.z)-chopperPos.z;
          const dist=Math.hypot(dx,dy,dz);
          if(dist>1.5){
            const speed=Math.min(20,dist*0.95);
            const sx=(dx/dist)*speed,sy=(dy/dist)*Math.min(10,speed*0.5),sz=(dz/dist)*speed;
            chopperPos.x+=sx*dt;chopperPos.y=Math.max(8,chopperPos.y+sy*dt);chopperPos.z+=sz*dt;
            chopperVel.set(sx,sy,sz);
            if(Math.abs(dx)>4)dir=dx>=0?1:-1;
          }
        }
      }
      foregroundRoot.position.copy(chopperPos);

      // Bank forward into flight direction (pitch nose down more strongly at liftoff, then steady cruise)
      foregroundRoot.rotation.order = 'YXZ';
      const liftPitch = -dir * (0.05 + 0.11 * liftoffFlash);
      foregroundRoot.rotation.set(0, dir > 0 ? 0 : Math.PI, liftPitch+(lastImpact?.bank??0));

      if(!support){
        // Active threat spawning on intercept course in flight path
        escortThreatTimer -= dt;
        if (escortThreatTimer <= 0 && spawnEscortThreat) {
          escortThreatTimer = fleetSpec?.threatInterval ?? (1.6 + Math.random() * 0.9);
          spawnEscortThreat(chopperPos, dir, gust, fleetSpec?.id??null, fleetSpec?.departureZ, convoyState);
        }
      }

      // Check Meteor Collisions vs Escort Chinook
      if (!fleetSpec&&meteors) {
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          if (m.grounded || m.background || m.visualOnly || !m.mesh) continue;
          if(m.mesh.position.distanceTo(chopperPos)<5.2){emitImpact(chopperPos.x,chopperPos.y,chopperPos.z,85,1.2);flashAt(chopperPos.x,chopperPos.y,chopperPos.z,4);crashChopper();break;}
        }
      }

      // Check safe escape past board edge or into upper stratosphere.
      const exitZone=fleetSpec?{...safeZone,minX:safeZone.minX+fleetSpec.landingX,maxX:safeZone.maxX+fleetSpec.landingX}:safeZone;
      if (!fleetSpec&&phase === 'escort' && reachedSafeSky(chopperPos, dir, exitZone)) {
        safeEscape();
      }
    }
    else if (phase === 'crashing') {
      const touched = flyCrash(crash, foregroundRoot, dt, crashRotors);
      chopperPos.copy(foregroundRoot.position);
      if (touched) contactGround();
    }
    else if (phase === 'crashed') {
      // Keep the same inter-run gate, and give a high-altitude crash time
      // to reach the surface before the next mission phase can begin.
      if (phaseTimer >= Math.max(5.5, contactedAt + 2.7)) {
        if (isSecondary) {
          active = false;
          foregroundRoot.visible = false;
          civilianGroup.visible = false;
        } else if (currentRun < TOTAL_RUNS) {
          startFiresPhase();
        } else {
          completeChapter();
        }
      }
    }
    // --- FIRES SUPPRESSION PHASE BETWEEN CHOPPERS ---
    else if (phase === 'fires') {
      if (phaseTimer >= 6.0 && departureTime === null) {
        startLoadingRun(currentRun + 1);
      }
    }
    if(previous&&active){
      for(const m of meteors??[]){
        if(m.grounded||m.background||m.visualOnly||!m.mesh||!m.vel||m.isPowerup||contacts.has(m))continue;
        const rock=m.mesh.position,next=rock.clone().addScaledVector(m.vel,dt);
        const hit=sweptAircraftContact(rock.toArray(),next.toArray(),previous.toArray(),chopperPos.toArray(),support?3.4:5.2);
        if(hit===null)continue;
        contacts.add(m);
        const point=rock.clone().lerp(next,hit);
        foregroundRoot.updateMatrixWorld(true);
        lastImpact=aircraftImpact({local:foregroundRoot.worldToLocal(point.clone()).toArray(),meteorVelocity:m.vel.toArray(),aircraftVelocity:chopperVel.toArray(),size:m.size??2,damage,role:fleetSpec.role});
        damage=lastImpact.total;lastImpact.world=point.toArray();
        chopperVel.add(new THREE.Vector3(...lastImpact.impulse));
        ['x','y','z'].forEach((axis,i)=>{gust[axis]=THREE.MathUtils.clamp(gust[axis]+lastImpact.impulse[i],-8,8);});
        emitImpact(point.x,point.y,point.z,85,1.2);flashAt(point.x,point.y,point.z,4);
        if(lastImpact.fatal){crashChopper(lastImpact);break;}
      }
      const zoneAnchorX=convoyState?.anchorX??fleetSpec.landingX;
      const exitZone={...safeZone,minX:safeZone.minX+zoneAnchorX,maxX:safeZone.maxX+zoneAnchorX};
      if(phase==='escort'&&reachedSafeSky(chopperPos,dir,exitZone))safeEscape();
    }
  }

  function reset() {
    if (evacNotice) evacNotice.style.display = 'none';
    evacNoticeTimer = 0;
    active = false;
    isSecondary = false;
    phase = 'idle';
    phaseTimer = 0;
    currentRun = 1;
    totalEscaped = 0;
    totalCrashed = 0;
    crash = null;
    contactedAt = 0;
    departureTime = null;
    retirementReason = null;
    queuedSecondary = null;
    gust = { x: 0, y: 0, z: 0 };
    escortThreatTimer = 1.0;
    foregroundRoot.visible = false;
    civilianGroup.visible = false;
    if (streetWash?.mesh) { streetWash.mesh.visible = false; streetWash.uniforms.uStrength.value = 0; }
    convoyState = null; touchdownFlash = 0; liftoffFlash = 0;
    bgChinooks.forEach(bg => {
      bg.active = false;
      bg.root.visible = false;
    });
  }

  function getStats() {
    return {
      active,
      isSecondary,
      phase,
      currentRun,
      TOTAL_RUNS,
      totalEscaped,
      totalCrashed,
      chopperPos: chopperPos.toArray(),
      landingPoint: landingPoint.toArray(),
      secondsToTouchdown: phase === 'approach' ? approachSeconds - phaseTimer : null,
      departure: { active: departureTime !== null, visible: foregroundRoot.visible },
      aircraftId: fleetSpec?.id??aircraftId, retirementReason,
      role:fleetSpec?.role??'evacuation',damage,lastImpact,inPlayerView,
      pickupCompleted,boardedCount,boardingCapacity:civilians.length,takeoffAt,direction:dir,departureZ:fleetSpec?.departureZ??null,
      attitude: foregroundRoot.rotation.toArray().slice(0, 3),
      yaw: foregroundRoot.rotation.y,
      lightingMounts: foregroundRoot.userData?.lightingMounts ?? null,
      crashId: crash?.id ?? null,
      convoy: convoyState ? { ...convoyState } : null,
      lighting: {
        washVisible: Boolean(streetWash?.mesh?.visible),
        washStrength: streetWash ? +streetWash.uniforms.uStrength.value.toFixed(3) : 0,
        washNight: streetWash ? +streetWash.uniforms.uNight.value.toFixed(3) : 0,
        touchdownFlash: +touchdownFlash.toFixed(3),
        liftoffFlash: +liftoffFlash.toFixed(3),
        washPos: streetWash?.mesh ? streetWash.mesh.position.toArray() : null
      },
      isShieldActive: active && !isSecondary && ['loading','ready','escort'].includes(phase)
    };
  }

  function updateViewFrustum(camera) {
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    viewFrustum.setFromProjectionMatrix(viewProjection);
  }

  function intersectsView(position) {
    airframe.center.copy(position);
    return viewFrustum.intersectsSphere(airframe);
  }

  function observePlayerView(camera) {
    if (retirementReason !== null && departureTime === null) {
      inPlayerView = false;
      return false;
    }
    updateViewFrustum(camera);
    inPlayerView = intersectsView(chopperPos);
    if (departureTime !== null && departureTime >= 2 && !inPlayerView) {
      departureTime = null;
      retirementReason = 'outside-player-view';
      foregroundRoot.visible = false;
      if (queuedSecondary !== null) {
        const next = queuedSecondary;
        queuedSecondary = null;
        startSecondaryEscort(next);
      }
    }
    return inPlayerView;
  }

  let disposed=false;
  return {
    start,
    startSecondaryEscort,
    update,
    releaseTakeoff:(elapsed,convoy=null)=>phase==='ready'&&startTakeoff(elapsed,convoy),
    crashChopper,
    applyGust,
    presentApproach,
    safeEscape,
    reset,
    isActive: () => active || queuedSecondary !== null,
    isSecondaryActive: () => active && isSecondary,
    getStats,
    observePlayerView,
    inPlayerView: () => inPlayerView,
    foregroundRoot,
    bgFleetGroup,
    dispose:()=>{
      if(disposed)return;
      disposed=true;
      foregroundRoot.removeFromParent();civilianGroup.removeFromParent();bgFleetGroup.removeFromParent();
      streetWash?.dispose?.();
      // Fleet retirement itself retains visible wreck geometry until reset;
      // the host clears the crash-rescue wrecks before disposing fleet actors.
      releaseVehicleResources(foregroundRoot);
      for(const bg of bgChinooks)releaseVehicleResources(bg.root);
    }
  };
}
