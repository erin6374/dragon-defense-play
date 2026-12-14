import * as THREE from 'three';
import {buildPerson, releaseVehicleResources} from '../rendering/realistic-vehicles.js';
import {createCrowdRenderer} from '../rendering/crowd-renderer.js';
import {safeApproachSpeed} from './traffic-dynamics.js';

const {clamp, lerp} = THREE.MathUtils;
const TAU = Math.PI * 2;
const MAX_SURVIVORS = 20;
const MAX_WRECKS = 5;
const MAX_SMOKE = 36;
const TURN_OPTIONS = [0, .46, -.46, .94, -.94, 1.55, -1.55, 2.45, -2.45, Math.PI];

function flightPoint(plan, t, out) {
  const {start, end, momentum, duration, clearance, escort} = plan;
  // Preserve the initial horizontal drift, then carry the hull toward the site.
  const carry = t * (1 - t) ** 2 * duration;
  const approach = t * t * (3 - 2 * t);
  const fall = t ** (escort ? 1.48 : 1.7);
  return out.set(
    lerp(start.x, end.x, approach) + momentum.x * carry,
    lerp(start.y, end.y, fall) + Math.sin(Math.PI * t) * clearance,
    lerp(start.z, end.z, approach) + momentum.z * carry
  );
}

export function createHelicopterRescue({scene, smokeMap, roofAt, groundBlocked, trafficBlocked, particlesEnabled}) {
  const wrecks = [], survivors = [], idlePeople = [], smoke = [], idleSmoke = [];
  const crowdRenderer = createCrowdRenderer(THREE, scene);
  const point = new THREE.Vector3(), probe = new THREE.Vector3(), exhaust = new THREE.Vector3();
  const drift = new THREE.Vector3();
  let nextCrashId = 0;

  function begin(root, velocity, {escort = false, gas = false, role = 'news', variant = 0, damage = null} = {}) {
    const start = root.position.clone();
    const momentum = velocity.clone();
    momentum.y = 0;
    momentum.clampLength(0, 12);
    root.rotation.reorder('YXZ');
    const rotation = root.rotation.clone();
    const yaw = rotation.y;
    const side = momentum.x < -.2 ? -1 : momentum.x > .2 ? 1 : Math.cos(yaw) < 0 ? -1 : 1;
    const yawTravel=damage?damage.yawRate*1.6:side*(escort?1.15:4.7);
    const finalYaw = yaw + yawTravel;
    const contactPose = new THREE.Euler(side * .23, finalYaw, -.045, 'YXZ');
    const gear = escort ? [[-3.2, 2.8], 0, 1.35] : variant === 0 ?
      [[-1.7, 1.8], -1.06, .95] : [[-1.25, 1.15], -1.28, .86];
    let lowest = 0;
    for (const x of gear[0]) for (const z of [-gear[2], gear[2]]) {
      lowest = Math.min(lowest, probe.set(x, gear[1], z).multiply(root.scale).applyEuler(contactPose).y);
    }
    const height = .035 - lowest;
    const drop = Math.max(0, start.y - height);
    const duration = clamp((escort ? 1.1 : .92) + Math.sqrt(drop) * .33, 1.05, 4.25);
    const plan = {
      id: ++nextCrashId, start, end: start.clone(), momentum, duration, clearance: 0,
      escort, gas, role, variant, damage, yawTravel, rotation, side, height, age: 0, contact: false, smokeTimer: 0, checkSite: 0, reroutes: 0
    };
    const desiredX = start.x + (Math.abs(momentum.x) > 1 ? momentum.x : side * 3) * duration * .6;
    const desiredZ = start.z + momentum.z * duration * .55;
    const radius = escort ? 2.7 : 1.8;
    const sin = Math.sin(finalYaw), cos = Math.cos(finalYaw);
    let best = null;

    function consider(x, z) {
      if (groundBlocked(x, z, radius)) return;
      if (escort && (groundBlocked(x - 5 * cos, z + 5 * sin, 1.2) ||
          groundBlocked(x - 7 * cos, z + 7 * sin, .55))) return;
      const distance = Math.hypot(x - start.x, z - start.z);
      plan.end.set(x, height, z);
      plan.duration = Math.max(duration, distance / 16);
      const steps = Math.max(12, Math.ceil((distance + momentum.length() * .6) / 1.35));
      let clearance = 0;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        flightPoint(plan, t, probe);
        const roof = roofAt(probe.x, probe.z);
        if (roof) clearance = Math.max(clearance, (roof + 1.45 - probe.y) / Math.sin(Math.PI * t));
      }
      // Penalize climb/hold and choose an open road corridor when a roof lies
      // under the original flight path. The selected curve remains continuous.
      const cost = Math.hypot(x - desiredX, z - desiredZ) + distance * .22 +
        clearance * 5 + (trafficBlocked(x, z, .3) ? 8 : 0);
      if (!best || cost < best.cost) best = {x, z, clearance, cost, duration: plan.duration};
    }

    consider(desiredX, desiredZ);
    if (!best || best.clearance > .01 || trafficBlocked(desiredX, desiredZ, .3)) {
      consider(start.x, start.z);
      for (const offset of [0, 10, -10, 22, -22, 44, -44]) {
        for (const z of [16, 6, 26, desiredZ + 8, desiredZ - 8]) consider(desiredX + offset, z);
      }
    }
    if (best) {
      plan.end.set(best.x, height, best.z);
      plan.duration = best.duration;
      plan.clearance = best.clearance;
    } else {
      // A roof is a real contact surface when there is no nearby open site.
      plan.end.set(start.x, roofAt(start.x, start.z) + height, start.z);
      plan.momentum.set(0, 0, 0);
    }
    plan.hasGroundExit = !!best || plan.end.y === height && !groundBlocked(plan.end.x, plan.end.z, radius);
    return plan;
  }

  function puff(position, scale, ttl, dust = false) {
    if (!particlesEnabled() || smoke.length >= MAX_SMOKE) return;
    const sprite = idleSmoke.pop() ?? new THREE.Sprite(new THREE.SpriteMaterial({
      map: smokeMap, transparent: true, depthWrite: false
    }));
    sprite.position.copy(position);
    sprite.scale.set(scale, scale * 1.16, 1);
    sprite.material.color.setHex(dust ? 0xc2a184 : 0x33343b);
    sprite.material.rotation = Math.random() * TAU;
    sprite.material.opacity = dust ? .48 : .77;
    scene.add(sprite);
    smoke.push({sprite, ttl, life: ttl, scale, dust, drift: (Math.random() - .5) * 1.5});
  }

  function fly(plan, root, dt, rotors) {
    if (plan.contact) return true;
    plan.checkSite -= dt;
    if (plan.checkSite <= 0) {
      plan.checkSite = .15;
      // A meteor can open a crater after the pilot first commits to a site.
      if (plan.hasGroundExit && plan.reroutes < 3 &&
          groundBlocked(plan.end.x, plan.end.z, plan.escort ? 2.7 : 1.8)) {
        flightPoint(plan, Math.min(1, (plan.age + dt) / plan.duration), probe);
        drift.copy(probe).sub(root.position).divideScalar(dt);
        const reroute = begin(root, drift, plan);
        Object.assign(plan, reroute, {id: plan.id, reroutes: plan.reroutes + 1, checkSite: .15});
      }
    }
    plan.age += dt;
    const t = clamp(plan.age / plan.duration, 0, 1);
    flightPoint(plan, t, root.position);
    const upset = Math.sin(Math.PI * t);
    const {rotation: pose, side, escort} = plan;
    const yaw = (plan.yawTravel??side*(escort?1.15:4.7))*t*(2-t);
    root.rotation.set(
      lerp(pose.x, side * .23, t) + upset * Math.sin(t * 12) * (escort ? .31 : .52),
      pose.y + yaw,
      lerp(pose.z, -.045, t) - upset * (plan.damage?.bank??(escort ? .27 : .57)),
      'YXZ'
    );
    const spin = lerp(escort ? 24 : 28, 3, t)*(plan.damage?.lift??1);
    for (const [part, axis, direction] of rotors) part.rotation[axis] += dt * spin * direction;
    plan.smokeTimer -= dt;
    if (plan.smokeTimer <= 0) {
      plan.smokeTimer = .105;
      root.localToWorld(exhaust.set(escort ? -2.8 : -.85, escort ? 2.7 : 1.1, 0));
      puff(exhaust, 1.25 + t * .8, 1.32);
    }
    plan.contact = t === 1;
    return plan.contact;
  }

  function discardWreck(wreck) {
    wreck.root.removeFromParent();
    wreck.release?.();
  }

  function land(plan, root, {exits, people, release}) {
    if (wrecks.length === MAX_WRECKS) discardWreck(wrecks.shift());
    root.name = 'helicopter-wreck-' + plan.role;
    root.visible = true;
    scene.add(root);
    wrecks.push({root, id: plan.id, role: plan.role, surfaceY: root.position.y - plan.height, life: 45, smokeTimer: .4, release});
    for (let i = 0; i < 5; i++) {
      point.copy(root.position);
      point.x += (i - 2) * 1.15;
      point.z += (Math.random() - .5) * 2.2;
      point.y -= plan.height - .36;
      puff(point, 2.5 + Math.random() * 1.3, .95 + Math.random() * .55, true);
    }
    if (!plan.hasGroundExit) return;
    const safeExits = exits.map(exit => {
      const inside = root.localToWorld(new THREE.Vector3(...exit.inside));
      const outside = root.localToWorld(new THREE.Vector3(...exit.outside));
      outside.y = .025;
      return {inside, outside};
    }).filter(({outside}) => !groundBlocked(outside.x, outside.z, .28));
    if (!safeExits.length) return;
    // Space same-door passengers so a stopped runner can clear the ramp.
    const interval = plan.escort ? .30 : .25;
    if (plan.escort) {
      // Give the foreground transport room while older crew finish dispersing.
      while (survivors.length + people > MAX_SURVIVORS) releasePerson(survivors.shift());
    }
    for (let i = 0; i < people && survivors.length < MAX_SURVIVORS; i++) {
      const exit = safeExits[i % safeExits.length];
      const {inside, outside} = exit;
      const g = idlePeople.pop() ?? makePerson(i);
      const heading = Math.atan2(outside.x - inside.x, outside.z - inside.z);
      const fan = [0, -.85, .85, -1.30, 1.30, -.42, .42, -1.66, 1.66][i];
      g.visible = false;
      g.position.copy(inside);
      scene.add(g);
      survivors.push({
        g, id: plan.id * MAX_SURVIVORS + i, crewId: plan.id, exit, exits: safeExits, heading, desired: heading + fan, fan,
        speed: 3.9 + (i % 4) * .63, stride: i * .76, delay: .36 + i * interval,
        age: 0, life: 13 + (i % 4), distance: 0, stage: 'waiting'
      });
    }
  }

  function makePerson(index) {
    const person = buildPerson(THREE, index);
    person.name = 'helicopter-survivor';
    person.scale.setScalar(1.18);
    // Preserve recognizable clothing/head/limbs at the normal gameplay zoom.
    person.children[0].material = new THREE.MeshStandardMaterial({
      color: [0xd89842, 0x8badae, 0xc56f55, 0xb8b2a1][index % 4], roughness: .75
    });
    crowdRenderer.register(person);
    return person;
  }

  function hullBlocks(wreck, x, z) {
    const {position, rotation} = wreck.root;
    const dx = x - position.x, dz = z - position.z;
    const escort = wreck.role === 'escort-chinook';
    const sin = Math.sin(rotation.y), cos = Math.cos(rotation.y);
    return Math.abs(dx * cos - dz * sin) < (escort ? 5.7 : 2.35) &&
      Math.abs(dx * sin + dz * cos) < (escort ? 1.48 : 1.22);
  }

  function survivorStepOpen(x, z, dx, dz, lookahead=.72) {
    return !wrecks.some(w => hullBlocks(w, x, z)) && !groundBlocked(x, z, .28) &&
      !groundBlocked(x + dx * lookahead, z + dz * lookahead, .28) && !trafficBlocked(x, z, .25);
  }

  function canUseExit({inside, outside}, person, dt) {
    if (trafficBlocked(outside.x, outside.z, .3)) return false;
    const heading = Math.atan2(outside.x - inside.x, outside.z - inside.z) + person.fan;
    const step = person.speed * dt;
    return TURN_OPTIONS.some(offset => {
      const dx = Math.sin(heading + offset), dz = Math.cos(heading + offset);
      return survivorStepOpen(outside.x + dx * step, outside.z + dz * step, dx, dz);
    });
  }

  function runSurvivor(p, dt) {
    const {g} = p;
    const step = p.speed * dt;
    const baseAngle = p.desired;
    let best = Infinity, direction = null;
    for (const offset of TURN_OPTIONS) {
      const angle = baseAngle + offset;
      const dx = Math.sin(angle), dz = Math.cos(angle);
      const x = g.position.x + dx * step, z = g.position.z + dz * step;
      // Look a little ahead so runners start a turn before reaching obstacles.
      if (!survivorStepOpen(x, z, dx, dz)) continue;
      let score = Math.abs(offset) * 1.4 + .35 * Math.abs(Math.atan2(Math.sin(angle - p.heading), Math.cos(angle - p.heading)));
      for (const other of survivors) {
        if (other === p || !other.g.visible) continue;
        const sameCrew=other.crewId===p.crewId&&other.stage==='running';
        const horizon=sameCrew?1.8:.65;
        const gap=Math.hypot(x+dx*horizon-other.g.position.x,z+dz*horizon-other.g.position.z);
        const spacing=sameCrew?3.8:1.2;
        if(gap<spacing)score+=(spacing-gap)*(sameCrew?3:4);
      }
      if (score < best) {
        best = score;
        direction = {angle, x, z};
        if (score < .025) break;
      }
    }
    if (!direction) {
      // The long lookahead can reject every heading beside a wreck or curb
      // even when an immediate safe step would move the person out of a corner.
      // Search shorter horizons without relaxing hull, ground or traffic contact.
      for(const lookahead of [.24,0]){
        for(const offset of TURN_OPTIONS){
          const angle=p.heading+offset,dx=Math.sin(angle),dz=Math.cos(angle);
          const x=g.position.x+dx*step,z=g.position.z+dz*step;
          if(survivorStepOpen(x,z,dx,dz,lookahead)){
            direction={angle,x,z};p.desired=angle;break;
          }
        }
        if(direction)break;
      }
    }
    if (!direction){p.blockedTime=(p.blockedTime??0)+dt;return 0;}
    p.blockedTime=0;
    g.position.x = direction.x;
    g.position.z = direction.z;
    const turn = Math.atan2(Math.sin(direction.angle - p.heading), Math.cos(direction.angle - p.heading));
    p.heading += clamp(turn, -dt * 10, dt * 10);
    return step;
  }

  function poseSurvivor(p, moved, exiting, progress) {
    const {g} = p;
    const [leftLeg, leftArm, rightLeg, rightArm] = g.userData.limbs;
    p.stride += moved * 6.4;
    const stride = moved ? Math.sin(p.stride) : 0;
    leftLeg.rotation.x = stride * .82;
    rightLeg.rotation.x = -stride * .82;
    leftArm.rotation.set(-stride * .66 - .38, 0, -.12);
    rightArm.rotation.set(stride * .66 - .38, 0, .12);
    g.rotation.y = p.heading;
    g.rotation.x = exiting ? .36 * (1 - progress) : moved ? .14 : 0;
    if (!exiting) g.position.y = .025 + (moved ? Math.abs(stride) * .12 : 0);
  }

  function update(dt) {
    for (let i = wrecks.length - 1; i >= 0; i--) {
      const wreck = wrecks[i];
      wreck.life -= dt;
      wreck.smokeTimer -= dt;
      if (wreck.life > 34 && wreck.smokeTimer <= 0) {
        wreck.smokeTimer = .44;
        point.copy(wreck.root.position);
        point.y += .8;
        puff(point, 1.95, 1.9);
      }
      if (wreck.life <= 0) discardWreck(wrecks.splice(i, 1)[0]);
    }
    for (let i = survivors.length - 1; i >= 0; i--) {
      const p = survivors[i];
      p.age += dt;
      const t = p.age - p.delay;
      if (t < 0) continue;
      if (t >= p.life) {
        releasePerson(survivors.splice(i, 1)[0]);
        continue;
      }
      const exiting = t < .68;
      if (p.stage === 'waiting' && !canUseExit(p.exit, p, dt)) {
        const alternate = p.exits.find(exit => canUseExit(exit, p, dt));
        if (!alternate) {
          p.delay += dt;
          p.waited = (p.waited || 0) + dt;
          if (p.waited > 6) releasePerson(survivors.splice(i, 1)[0]);
          continue;
        }
        p.exit = alternate;
        const {inside, outside} = alternate;
        p.heading = Math.atan2(outside.x - inside.x, outside.z - inside.z);
        p.desired = p.heading + p.fan;
      }
      p.g.visible = true;
      const progress = Math.min(1, t / .68);
      if (exiting || p.stage === 'exiting') p.g.position.lerpVectors(p.exit.inside, p.exit.outside, progress);
      p.stage = exiting ? 'exiting' : 'running';
      const moved = exiting ? dt * 2.7 : runSurvivor(p, dt);
      p.distance += moved;
      poseSurvivor(p, moved, exiting, progress);
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.life -= dt;
      if (p.life <= 0) {
        releaseSmoke(smoke.splice(i, 1)[0]);
        continue;
      }
      p.sprite.position.x += p.drift * dt;
      p.sprite.position.y += (p.dust ? .8 : 1.9) * dt;
      const t = p.life / p.ttl;
      const scale = p.scale * (1.7 - t * .7);
      p.sprite.scale.set(scale, scale * 1.16, 1);
      p.sprite.material.opacity = (p.dust ? .48 : .77) * Math.min(1, t * 1.8);
      p.sprite.visible = particlesEnabled();
    }
  }

  function releasePerson({g}) {
    g.removeFromParent();
    idlePeople.push(g);
  }

  function releaseSmoke({sprite}) {
    sprite.removeFromParent();
    sprite.visible = true;
    idleSmoke.push(sprite);
  }

  function trafficSpeed(car) {
    if (!wrecks.length && !survivors.length) return Infinity;
    const {x, z} = car.root.position;
    const angle = car.root.rotation.y;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    let limit = Infinity;
    for (const wreck of wrecks) {
      if (wreck.surfaceY > 1) continue;
      const yaw = wreck.root.rotation.y;
      const escort = wreck.role === 'escort-chinook';
      const rearClearance = escort ? 1.25 : 0;
      const dx = wreck.root.position.x - x - rearClearance * Math.cos(yaw);
      const dz = wreck.root.position.z - z + rearClearance * Math.sin(yaw);
      const relativeYaw = yaw - angle;
      const halfHull = escort ? 7.3 : 2.6;
      const cross = Math.abs(dx * sin + dz * cos);
      if (cross > halfHull * Math.abs(Math.sin(relativeYaw)) + 1.5 * Math.abs(Math.cos(relativeYaw)) + 1.1) continue;
      const ahead = dx * cos - dz * sin;
      const reach = halfHull * Math.abs(Math.cos(relativeYaw)) + 1.5 * Math.abs(Math.sin(relativeYaw));
      // Vehicles already across the leading hull edge must clear the site.
      if (ahead < reach + .25 || ahead > 26) continue;
      limit = Math.min(limit, safeApproachSpeed(ahead - reach - car.length * .5, 6.9, 1.5));
    }
    for (const {g} of survivors) {
      if (!g.visible) continue;
      const dx = g.position.x - x, dz = g.position.z - z;
      const ahead = dx * cos - dz * sin;
      if (ahead < 0 || ahead > 12 || Math.abs(dx * sin + dz * cos) > 1.35) continue;
      limit = Math.min(limit, safeApproachSpeed(ahead - car.length * .5, 6.9, 1.1));
    }
    return limit;
  }

  return {
    begin, fly, land, update, trafficSpeed,
    render: (camera, visible) => crowdRenderer.update(survivors, camera, visible),
    clear() {
      for (const w of wrecks) discardWreck(w);
      for (const p of survivors) releasePerson(p);
      for (const s of smoke) releaseSmoke(s);
      wrecks.length = survivors.length = smoke.length = 0;
    },
    stats: () => ({
      limits: {wrecks: MAX_WRECKS, survivors: MAX_SURVIVORS, smoke: MAX_SMOKE},
      allocated: {survivors: idlePeople.length + survivors.length, smoke: idleSmoke.length + smoke.length},
      smoke: smoke.length,
      batches: crowdRenderer.stats(),
      wrecks: wrecks.map(w => ({id: w.id, role: w.role, surfaceY: w.surfaceY, position: w.root.position.toArray()})),
      survivors: survivors.map(p => ({
        id: p.id, stage: p.stage, position: p.g.position.toArray(), visible: p.g.visible,
        heading: p.heading, distance: p.distance, stride: p.stride, blockedTime:p.blockedTime??0
      }))
    })
  };
}

export function releaseHelicopterWreck(root, extraResources = []) {
  for (const resource of new Set(extraResources)) resource.dispose();
  releaseVehicleResources(root);
}
