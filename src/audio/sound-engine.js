// High-Fidelity Cinematic Sound Engine for Dragon Defense
// Powered by authentic open-source CC0 acoustic recordings (Kenney, Public Domain, Warfork)
// Delivers multi-layered physical impacts, continuous thruster combustion,
// celestial sub-bass drones, and organic foley with zero arcade beeps or bops.

import { createTaikoEngine } from './taiko-engine.js';
import { createDragonRoarEngine } from './dragon-roar.js';

const AUDIO_MANIFEST = {
  // Authentic Japanese War Drums (Digital Acoustic Samples)
  taiko_odaiko_deep: '/assets/audio/taiko_odaiko_deep.wav',
  taiko_chudaiko_punch: '/assets/audio/taiko_chudaiko_punch.wav',

  // Cinematic Draconic Vocalizations (Sampled Physical Modeling)
  dragon_roar_furious: '/assets/audio/dragon_roar_furious.wav',
  dragon_roar_mournful: '/assets/audio/dragon_roar_mournful.wav',
  dragon_roar_challenge: '/assets/audio/dragon_roar_challenge.wav',

  // Deep Impacts & Explosions
  impact_sub_deep: '/assets/audio/impact_sub_deep.ogg',
  impact_sub_deep_2: '/assets/audio/impact_sub_deep_2.ogg',
  explosion_crunch_0: '/assets/audio/explosion_crunch_0.ogg',
  explosion_crunch_1: '/assets/audio/explosion_crunch_1.ogg',
  explosion_crunch_2: '/assets/audio/explosion_crunch_2.ogg',
  warfork_rocket_boom: '/assets/audio/warfork_rocket_boom.ogg',
  warfork_grenade_boom: '/assets/audio/warfork_grenade_boom.ogg',
  warfork_plasma_boom: '/assets/audio/warfork_plasma_boom.ogg',

  // Rock Fracturing & Inter-Meteor Collisions
  rock_fracture_0: '/assets/audio/rock_fracture_0.ogg',
  rock_fracture_1: '/assets/audio/rock_fracture_1.ogg',
  rock_fracture_2: '/assets/audio/rock_fracture_2.ogg',

  // Structural Crumble & Glass Shatter
  building_crush_0: '/assets/audio/building_crush_0.ogg',
  building_crush_1: '/assets/audio/building_crush_1.ogg',
  glass_shatter_0: '/assets/audio/glass_shatter_0.ogg',
  glass_shatter_1: '/assets/audio/glass_shatter_1.ogg',

  // Vehicle Collisions & Metal Foley
  car_crunch_0: '/assets/audio/car_crunch_0.ogg',
  car_crunch_1: '/assets/audio/car_crunch_1.ogg',
  car_crunch_2: '/assets/audio/car_crunch_2.ogg',

  // Concrete Claw Footsteps
  footstep_concrete_0: '/assets/audio/footstep_concrete_0.ogg',
  footstep_concrete_1: '/assets/audio/footstep_concrete_1.ogg',
  footstep_concrete_2: '/assets/audio/footstep_concrete_2.ogg',
  footstep_concrete_3: '/assets/audio/footstep_concrete_3.ogg',

  // Orbital Satellite Cannons & Defense
  laser_heavy_0: '/assets/audio/laser_heavy_0.ogg',
  laser_heavy_1: '/assets/audio/laser_heavy_1.ogg',
  laser_heavy_2: '/assets/audio/laser_heavy_2.ogg',
  force_field_0: '/assets/audio/force_field_0.ogg',
  force_field_1: '/assets/audio/force_field_1.ogg',
  force_field_2: '/assets/audio/force_field_2.ogg',
  warfork_electro_shock: '/assets/audio/warfork_electro_shock.ogg',
  warfork_electro_hum: '/assets/audio/warfork_electro_hum.ogg',

  // Dragon Combustion & Flight Motion
  fire_thruster_0: '/assets/audio/fire_thruster_0.ogg',
  fire_thruster_1: '/assets/audio/fire_thruster_1.ogg',
  fireball_blast: '/assets/audio/fireball_blast.ogg',
  whoosh_launch: '/assets/audio/whoosh_launch.ogg',
  wing_whoosh: '/assets/audio/wing_whoosh.wav',

  // Celestial Space Engine & Loops
  titan_drone_sub: '/assets/audio/titan_drone_sub.ogg',
  titan_drone_deep: '/assets/audio/titan_drone_deep.ogg',
  helicopter_loop: '/assets/audio/helicopter_loop.ogg',
  siren_loop: '/assets/audio/siren_loop.ogg',
  alarm_warning: '/assets/audio/alarm_warning.ogg',

  // Cinematic Victories & Shimmers
  victory_fanfare_steel: '/assets/audio/victory_fanfare_steel.ogg',
  victory_fanfare_0: '/assets/audio/victory_fanfare_0.ogg',
  victory_fanfare_1: '/assets/audio/victory_fanfare_1.ogg'
};

export function createSoundEngine() {
  let ctx = null;
  let muted = false;
  let musicMuted = false;
  let sfxMuted = false;
  let masterGain = null;
  let masterOutput = null;
  let sfxBus = null;
  let ambientBus = null;
  let percussionBus = null;
  let taikoEngine = null;
  let roarEngine = null;
  const recordingMeters = new Set();

  // Buffer cache: Map<string, AudioBuffer>
  const buffers = new Map();
  let bufferLoads;
  let userGestureUnlocked = false;
  let listenerX = 0;
  function setListenerX(x) { if (Number.isFinite(x)) listenerX = x; }
  const MAX_ACTIVE_VOICES = 36;
  let activeVoiceCount = 0;
  const categoryCounts = { electric: 0, satellite: 0, helicopter: 0 };
  const MAX_CATEGORY_VOICES = { electric: 3, satellite: 3, helicopter: 2 };
  const mixStats = { throttledByCooldown: 0, throttledByPolyphony: 0, limiterEnabled: false };
  const SOUND_COOLDOWN_MS = {
    impact: 70,
    crash: 70,
    meteorCollision: 60,
    meteorHit: 45,
    intercept: 55,
    shoot: 50,
    fire: 80,
    megaFire: 115,
    steam: 120,
    gale: 90,
    extinguish: 120,
    electric: 180,
    electricSpark: 150,
    spark: 150,
    shock: 160,
    satLaser: 150,
    satShield: 160,
    clang: 160,
    helicopter: 480,
    radarAlert: 1500,
    helicopterApproach: 1500
  };
  const lastSoundAtMs = new Map();

  if (typeof window !== 'undefined') {
    const handleUnlock = () => {
      userGestureUnlocked = true;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    };
    ['pointerdown', 'keydown', 'touchstart', 'mousedown', 'click'].forEach(evt => {
      window.addEventListener(evt, handleUnlock, { capture: true, once: true, passive: true });
    });
  }

  // Continuous looping sources
  let flameLoopSource = null;
  let flameLoopGain = null;
  let flameLoopFilter = null;

  let titanDroneSubSource = null;
  let titanDroneDeepSource = null;
  let titanRumbleGain = null;
  let titanRumbleFilter = null;

  function initContext() {
    if (ctx) return ctx;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : 0.88, ctx.currentTime);

      // Hollywood Cinema Mix Compressor + Safety Brickwall Peak Limiter (anti-clipping)
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-15, ctx.currentTime);
      compressor.knee.setValueAtTime(8, ctx.currentTime);
      compressor.ratio.setValueAtTime(4.5, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.20, ctx.currentTime);

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-3.5, ctx.currentTime);
      limiter.knee.setValueAtTime(1.5, ctx.currentTime);
      limiter.ratio.setValueAtTime(18, ctx.currentTime);
      limiter.attack.setValueAtTime(0.001, ctx.currentTime);
      limiter.release.setValueAtTime(0.10, ctx.currentTime);
      masterOutput = limiter;
      mixStats.limiterEnabled = true;

      masterGain.connect(compressor);
      compressor.connect(limiter);
      limiter.connect(ctx.destination);

      sfxBus = ctx.createGain();
      sfxBus.gain.setValueAtTime(muted || sfxMuted ? 0 : 0.78, ctx.currentTime);
      sfxBus.connect(masterGain);

      ambientBus = ctx.createGain();
      ambientBus.gain.setValueAtTime(muted || sfxMuted ? 0 : 0.65, ctx.currentTime);
      ambientBus.connect(masterGain);

      percussionBus = ctx.createGain();
      percussionBus.gain.setValueAtTime(muted || musicMuted ? 0 : 0.88, ctx.currentTime);
      percussionBus.connect(masterGain);

      taikoEngine = createTaikoEngine(ctx, percussionBus, playSample);
      taikoEngine.setMuted(muted || musicMuted);

      roarEngine = createDragonRoarEngine(ctx, sfxBus, playSample);
      roarEngine.setMuted(muted || sfxMuted);

      loadAllAudioBuffers();


    } catch (e) {
      console.warn('SoundEngine AudioContext init failed', e);
    }
    return ctx;
  }

  function loadAllAudioBuffers() {
    bufferLoads = new Map(Object.entries(AUDIO_MANIFEST).map(([key, url]) => [
      key, fetch(url)
        .then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
          return res.arrayBuffer();
        })
        .then(arr => ctx.decodeAudioData(arr))
        .then(audioBuf => {
          buffers.set(key, audioBuf);
        })
        .catch(err => {
          // Keep silent fallback if individual sound fails
        })
    ]));
  }

  function playSample(key, { volume = 1.0, playbackRate = 1.0, detune = 0, delay = 0, pan = 0, bus = null, category = null } = {}) {
    if (!ctx || muted) return null;
    if (activeVoiceCount >= MAX_ACTIVE_VOICES) { mixStats.throttledByPolyphony++; return null; }
    if (category && categoryCounts[category] >= (MAX_CATEGORY_VOICES[category] ?? 4)) {
      mixStats.throttledByPolyphony++;
      return null;
    }
    const buf = buffers.get(key);
    if (!buf) return null;

    try {
      const now = ctx.currentTime + Math.max(0, delay);
      const source = ctx.createBufferSource();
      source.buffer = buf;

      // Realistic pitch variation (subtle randomized detuning for organic feel)
      const randomPitch = 1.0 + (Math.random() - 0.5) * 0.08;
      source.playbackRate.setValueAtTime(playbackRate * randomPitch, now);
      if (detune !== 0 && source.detune) {
        source.detune.setValueAtTime(detune, now);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
      source.connect(gain);

      // Cinematic Stereo Panning based on horizontal world coordinate
      let panner = null;
      if (ctx.createStereoPanner && typeof pan === 'number' && pan !== 0) {
        panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, pan)), now);
        gain.connect(panner);
        panner.connect(bus || sfxBus || masterGain);
      } else {
        gain.connect(bus || sfxBus || masterGain);
      }

      source.onended = () => {
        activeVoiceCount = Math.max(0, activeVoiceCount - 1);
        if (category && categoryCounts[category] > 0) categoryCounts[category]--;
        source.disconnect();gain.disconnect();panner?.disconnect();
      };
      source.start(now);
      activeVoiceCount++;
      if (category && category in categoryCounts) categoryCounts[category]++;
      return source;
    } catch (e) {
      return null;
    }
  }

  function disconnect(node) { try { node?.disconnect(); } catch {} }
  function stopLoop(source) { try { source?.stop(); } catch {} disconnect(source); }
  function stopTitanCelestialRumble() {
    stopLoop(titanDroneDeepSource);stopLoop(titanDroneSubSource);
    disconnect(titanRumbleFilter);disconnect(titanRumbleGain);
    titanDroneDeepSource=titanDroneSubSource=titanRumbleGain=titanRumbleFilter=null;
  }
  function startTitanCelestialRumble() {
    if (!ctx || ctx.state !== 'running' || titanRumbleGain) return;
    const deepBuf=buffers.get('titan_drone_deep'),subBuf=buffers.get('titan_drone_sub');
    if(!deepBuf&&!subBuf)return; // no recursive timer on missing or undecodable assets
    try {
      titanRumbleGain=ctx.createGain();titanRumbleGain.gain.setValueAtTime(.0001,ctx.currentTime);
      titanRumbleFilter=ctx.createBiquadFilter();titanRumbleFilter.type='lowpass';
      titanRumbleFilter.frequency.setValueAtTime(120,ctx.currentTime);
      titanRumbleFilter.Q.setValueAtTime(1.8,ctx.currentTime);
      titanRumbleFilter.connect(titanRumbleGain);titanRumbleGain.connect(ambientBus||masterGain);
      const start=(buffer,rate)=>{
        if(!buffer)return null;
        const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;
        source.playbackRate.setValueAtTime(rate,ctx.currentTime);
        source.connect(titanRumbleFilter);source.start();return source;
      };
      titanDroneDeepSource=start(deepBuf,.85);titanDroneSubSource=start(subBuf,.92);
    } catch(e) {stopTitanCelestialRumble();}
  }
  function stopFlameStreamAudio(immediate=false) {
    const source=flameLoopSource,gain=flameLoopGain,filter=flameLoopFilter;
    flameLoopSource=flameLoopGain=flameLoopFilter=null;
    if(!source){disconnect(gain);disconnect(filter);return;}
    if(immediate){stopLoop(source);disconnect(gain);disconnect(filter);return;}
    // One scheduled release per source. A new press cannot stop a new loop.
    source.onended=()=>{disconnect(source);disconnect(gain);disconnect(filter);};
    try{
      const now=ctx.currentTime;
      gain.gain.setTargetAtTime(.0001,now,.025);
      source.stop(now+.085);
    }catch{source.onended();}
  }
  function setFlameStreamAudio(active,isMega=false) {
    if(!active||muted||sfxMuted){stopFlameStreamAudio();return;}
    if(!ctx||ctx.state!=='running')return;
    const now=ctx.currentTime;
    try{
      if(!flameLoopSource){
        const buf=buffers.get(isMega?'fire_thruster_1':'fire_thruster_0');if(!buf)return;
        flameLoopSource=ctx.createBufferSource();flameLoopSource.buffer=buf;flameLoopSource.loop=true;
        flameLoopSource.playbackRate.setValueAtTime(isMega?.92:1.05,now);
        flameLoopFilter=ctx.createBiquadFilter();flameLoopFilter.type='lowpass';
        flameLoopFilter.frequency.setValueAtTime(isMega?1800:2600,now);flameLoopFilter.Q.setValueAtTime(1.2,now);
        flameLoopGain=ctx.createGain();flameLoopGain.gain.setValueAtTime(.0001,now);
        flameLoopGain.gain.exponentialRampToValueAtTime(isMega?.48:.38,now+.08);
        flameLoopSource.connect(flameLoopFilter);flameLoopFilter.connect(flameLoopGain);
        flameLoopGain.connect(sfxBus||masterGain);flameLoopSource.start();
      }else{
        flameLoopFilter.frequency.setTargetAtTime(isMega?1800:2600,now,.05);
        flameLoopGain.gain.setTargetAtTime(isMega?.48:.38,now,.05);
      }
    }catch{stopFlameStreamAudio(true);}
  }
  function releaseCampaignAudio(){
    stopFlameStreamAudio(true);stopTitanCelestialRumble();taikoEngine?.stop();
  }

  // Master Sound Dispatch: 100% Real Acoustic Samples & Multi-Layered Foley
  function sound(kind, opt = {}) {
    if (muted) return;
    const isMusic = kind === 'fanfare' || kind === 'combo' || kind === 'victory';
    if (isMusic && musicMuted) return;
    if (!isMusic && sfxMuted) return;
    initContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      if (userGestureUnlocked) {
        ctx.resume().catch(() => {});
      }
      return;
    }

    const cooldownMs = SOUND_COOLDOWN_MS[kind] || 0;
    if (cooldownMs > 0 && !opt.ignoreCooldown) {
      const nowMs = typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
      const prevMs = lastSoundAtMs.get(kind);
      if (prevMs !== undefined && (nowMs - prevMs) < cooldownMs) {
        mixStats.throttledByCooldown++;
        return;
      }
      lastSoundAtMs.set(kind, nowMs);
    }

    // Stereophonic spatial panning & horizontal distance attenuation relative to active listener
    const dx = typeof opt.x === 'number' ? opt.x - listenerX : null;
    const pan = dx !== null
      ? Math.max(-0.95, Math.min(0.95, dx / 72.0))
      : (typeof opt.pan === 'number' ? Math.max(-0.95, Math.min(0.95, opt.pan)) : 0);
    const distScale = Number.isFinite(opt.volumeScale)
      ? Math.max(0.10, Math.min(1.0, opt.volumeScale))
      : (dx !== null && opt.spatialAttenuation !== false ? Math.max(0.10, 1.0 / (1.0 + (dx / 72.0) * (dx / 72.0))) : 1.0);

    switch (kind) {
      // 1. Heavy Meteor Impact / Ground Explosion
      case 'impact':
      case 'crash': {
        // Multi-track physical layering: Sub-bass shock + rocky crunch + deep explosion
        playSample('impact_sub_deep', { volume: 0.48 * distScale, pan });
        playSample(Math.random() < 0.5 ? 'explosion_crunch_0' : 'explosion_crunch_1', { volume: 0.42 * distScale, pan });
        playSample('warfork_rocket_boom', { volume: 0.30 * distScale, delay: 0.02, pan });
        break;
      }

      // 2. School Structural Damage & Building Collapse
      case 'buildingCollapse': {
        playSample('building_crush_0', { volume: 0.58, pan });
        playSample('building_crush_1', { volume: 0.50, delay: 0.06, pan });
        playSample(Math.random() < 0.5 ? 'glass_shatter_0' : 'glass_shatter_1', { volume: 0.42, delay: 0.08, pan });
        playSample('impact_sub_deep_2', { volume: 0.52, delay: 0.04, pan });
        break;
      }

      // 3. Inter-Meteor Mid-Air Collisions & Fracturing
      case 'meteorCollision': {
        const rockSfx = ['rock_fracture_0', 'rock_fracture_1', 'rock_fracture_2'][Math.floor(Math.random() * 3)];
        playSample(rockSfx, { volume: 0.52, pan });
        playSample('warfork_plasma_boom', { volume: 0.38, playbackRate: 1.15, pan });
        playSample('explosion_crunch_2', { volume: 0.32, delay: 0.03, pan });
        // Secondary cascading rock crumb fracture foley
        playSample('rock_fracture_1', { volume: 0.38, playbackRate: 1.35, delay: 0.05, pan: pan * 0.9 });
        playSample('rock_fracture_2', { volume: 0.34, playbackRate: 1.55, delay: 0.08, pan: pan * 1.1 });
        break;
      }

      // 4. Dragon Fireball Launch / Flame Breath
      case 'shoot': {
        playSample('fireball_blast', { volume: 0.45, playbackRate: 1.05, pan });
        playSample('whoosh_launch', { volume: 0.32, playbackRate: 1.15, delay: 0.01, pan });
        break;
      }

      // 5. Fireball Meteor Hit (Damage without destruction)
      case 'meteorHit': {
        const rockSfx = ['rock_fracture_0', 'rock_fracture_1', 'rock_fracture_2'][Math.floor(Math.random() * 3)];
        playSample(rockSfx, { volume: 0.44, playbackRate: 1.18, pan });
        playSample('warfork_rocket_boom', { volume: 0.28, playbackRate: 1.35, pan });
        playSample('rock_fracture_2', { volume: 0.32, playbackRate: 1.45, delay: 0.04, pan });
        break;
      }

      // 6. Fireball Precision Intercept / Destruction
      case 'intercept': {
        const rockSfx = Math.random() < 0.5 ? 'rock_fracture_0' : 'rock_fracture_1';
        playSample(rockSfx, { volume: 0.46, playbackRate: 1.1, pan });
        playSample('warfork_plasma_boom', { volume: 0.38, pan });
        break;
      }

      // 6. Powerup Pickup / Plasma Shimmer (Warm harmonic resonance, NO arcade beeps)
      case 'bonus': {
        playSample('force_field_2', { volume: 0.42, playbackRate: 1.25, pan });
        playSample('warfork_electro_hum', { volume: 0.28, playbackRate: 1.4, delay: 0.03, pan });
        break;
      }

      // 7. Elon Musk Orbital Satellite Laser Cannon
      case 'satLaser': {
        const laser = ['laser_heavy_0', 'laser_heavy_1', 'laser_heavy_2'][Math.floor(Math.random() * 3)];
        playSample(laser, { volume: 0.42 * distScale, pan, category: 'satellite' });
        playSample('warfork_electro_shock', { volume: 0.24 * distScale, playbackRate: 1.4, delay: 0.01, pan, category: 'satellite' });
        break;
      }

      // 8. Satellite Forcefield Deflection / Impact Shield
      case 'clang':
      case 'satShield': {
        playSample('force_field_0', { volume: 0.38 * distScale, pan, category: 'satellite' });
        playSample('warfork_electro_shock', { volume: 0.26 * distScale, delay: 0.02, pan, category: 'satellite' });
        break;
      }

      // 9. Electric Arc / Satellite Shock Stun
      case 'electric':
      case 'shock': {
        playSample('warfork_electro_shock', { volume: 0.32 * distScale, pan, category: 'electric' });
        playSample('warfork_electro_hum', { volume: 0.26 * distScale, pan, category: 'electric' });
        break;
      }

      // 10. Dragon Broad Street Pavement Footstep (Quadruped Trot Gait)
      case 'dragonStep': {
        const stepSfx = ['footstep_concrete_0', 'footstep_concrete_1', 'footstep_concrete_2', 'footstep_concrete_3'][Math.floor(Math.random() * 4)];
        playSample(stepSfx, { volume: 0.36, playbackRate: 0.88, pan });
        break;
      }

      // 11. Dragon Heavy Aerodynamic Wing Flap
      case 'dragonFlap': {
        playSample('wing_whoosh', { volume: 0.45, playbackRate: 0.95, pan });
        break;
      }

      // 11b. Cinematic Draconic Roars (Furious, Mournful, Challenge, Intense)
      case 'dragonRoar': {
        const variant = (opt && opt.variant) || 'furious';
        if (roarEngine) roarEngine.triggerRoar(variant, opt);
        break;
      }

      case 'dragonMourn': {
        if (roarEngine) roarEngine.triggerRoar('mournful', opt);
        break;
      }

      // 12. Dragon Shoving Car / Metal Crunch Foley
      case 'carCrunch': {
        const carSfx = ['car_crunch_0', 'car_crunch_1', 'car_crunch_2'][Math.floor(Math.random() * 3)];
        playSample(carSfx, { volume: 0.52, pan });
        playSample('building_crush_1', { volume: 0.34, delay: 0.03, pan });
        break;
      }

      // 13. Purple "Meteor-Buster" Ramming Detonation
      case 'purpleRamHit': {
        playSample('warfork_plasma_boom', { volume: 0.56, playbackRate: 0.9, pan });
        playSample('force_field_1', { volume: 0.48, pan });
        playSample('explosion_crunch_2', { volume: 0.45, delay: 0.02, pan });
        playSample('impact_sub_deep', { volume: 0.42, delay: 0.01, pan });
        break;
      }

      // 14. Wave Victory Fanfare (Authentic Cinematic Music Fanfare)
      case 'waveWin': {
        playSample('victory_fanfare_steel', { volume: 0.55 });
        break;
      }

      // 15. Emergency Sirens with Dynamic Doppler Pitch & Panning
      case 'radioDispatch': {
        playSample('alarm_warning', { volume: 0.18, playbackRate: 2.85, pan });
        playSample('whoosh_launch', { volume: 0.22, playbackRate: 0.45, delay: 0.08, pan, bus: ambientBus });
        break;
      }

      case 'siren': {
        const rate = (opt && (opt.playbackRate || opt.doppler)) || 1.0;
        playSample('siren_loop', { volume: 0.35, bus: ambientBus, pan, playbackRate: rate });
        break;
      }

      case 'helicopter': {
        playSample('helicopter_loop', { volume: 0.34 * distScale, bus: ambientBus, pan, category: 'helicopter' });
        break;
      }

      case 'warning': {
        playSample('alarm_warning', { volume: 0.40, pan });
        break;
      }

      case 'crowdPanic': {
        playSample('whoosh_launch', { volume: 0.30, playbackRate: 0.65, pan, bus: ambientBus });
        playSample('alarm_warning', { volume: 0.22, playbackRate: 1.15, delay: 0.05, pan, bus: ambientBus });
        break;
      }

      case 'glass': {
        playSample(Math.random() < 0.5 ? 'glass_shatter_0' : 'glass_shatter_1', { volume: 0.42, pan });
        break;
      }

      case 'fire': {
        playSample('fire_thruster_1', { volume: 0.32, playbackRate: 1.3, pan });
        break;
      }

      // Mega Fire Breath: Roaring furnace thruster + rocket detonation + deep wind whoosh
      case 'megaFire': {
        playSample('fire_thruster_1', { volume: 0.55, playbackRate: 0.88, pan });
        playSample('warfork_rocket_boom', { volume: 0.38, playbackRate: 1.25, pan });
        playSample('whoosh_launch', { volume: 0.42, playbackRate: 0.9, pan });
        break;
      }

      // Steam fire breath & fire truck water suppression hiss
      case 'steam': {
        playSample('whoosh_launch', { volume: 0.38, playbackRate: 1.75, pan });
        playSample('glass_shatter_1', { volume: 0.12, playbackRate: 0.45, pan });
        break;
      }

      // High-speed dive aerodynamic whoosh & supersonic dive boom
      case 'sonicBoom': {
        playSample('warfork_rocket_boom', { volume: 0.62, playbackRate: 0.85, pan });
        playSample('impact_sub_deep_2', { volume: 0.58, delay: 0.02, pan });
        playSample('whoosh_launch', { volume: 0.48, playbackRate: 1.15, pan });
        break;
      }

      case 'diveWhoosh': {
        playSample('whoosh_launch', { volume: 0.40, playbackRate: 1.5, pan });
        break;
      }

      case 'gas': {
        playSample('whoosh_launch', { volume: 0.34, playbackRate: 0.8, pan });
        break;
      }

      case 'combo':
      case 'fanfare': {
        playSample('victory_fanfare_0', { volume: 0.44, bus: percussionBus });
        break;
      }

      case 'nearmiss': {
        playSample('whoosh_launch', { volume: 0.38, playbackRate: 1.4, pan });
        break;
      }

      case 'evacuationCrowd': {
        playSample('whoosh_launch', { volume: 0.22, playbackRate: 0.55, pan, bus: ambientBus });
        playSample('alarm_warning', { volume: 0.16, playbackRate: 0.95, delay: 0.08, pan, bus: ambientBus });
        break;
      }

      case 'evacuationAlert': {
        playSample('alarm_warning', { volume: 0.45 * distScale, playbackRate: 0.82, pan });
        playSample('siren_loop', { volume: 0.28 * distScale, playbackRate: 0.9, pan, bus: ambientBus });
        break;
      }

      case 'helicopterApproach': {
        playSample('helicopter_loop', { volume: 0.26 * distScale, playbackRate: 0.88, pan, bus: ambientBus });
        playSample('wing_whoosh', { volume: 0.22 * distScale, playbackRate: 0.85, pan, bus: ambientBus });
        break;
      }

      case 'helicopterTouchdown': {
        playSample('impact_sub_deep', { volume: 0.34 * distScale, playbackRate: 0.65, pan });
        playSample('car_crunch_2', { volume: 0.22 * distScale, playbackRate: 0.72, delay: 0.04, pan });
        playSample('force_field_2', { volume: 0.26 * distScale, playbackRate: 1.38, delay: 0.08, pan });
        break;
      }

      case 'helicopterBoardingReady': {
        playSample('car_crunch_2', { volume: 0.16 * distScale, playbackRate: 1.15, pan });
        playSample('force_field_2', { volume: 0.20 * distScale, playbackRate: 1.75, delay: 0.06, pan });
        playSample('alarm_warning', { volume: 0.14 * distScale, playbackRate: 1.32, delay: 0.12, pan });
        break;
      }

      case 'helicopterLiftoff': {
        playSample('helicopter_loop', { volume: 0.40 * distScale, playbackRate: 1.18, pan, bus: ambientBus });
        playSample('wing_whoosh', { volume: 0.34 * distScale, playbackRate: 1.24, pan });
        playSample('whoosh_launch', { volume: 0.24 * distScale, playbackRate: 0.95, delay: 0.04, pan });
        break;
      }

      case 'radarAlert': {
        const vol = (opt && Number.isFinite(opt.volume)) ? Math.min(0.45, Math.max(0.05, opt.volume)) : 0.16;
        playSample('force_field_2', { volume: vol, playbackRate: 1.55, pan });
        playSample('alarm_warning', { volume: vol * 0.72, playbackRate: 1.48, delay: 0.06, pan });
        break;
      }

      // Missing dispatch aliases recovered for AUD-02 parity (existing licensed samples)
      case 'collapse': {
        playSample('building_crush_0', { volume: 0.56, pan });
        playSample('building_crush_1', { volume: 0.48, delay: 0.05, pan });
        playSample(Math.random() < 0.5 ? 'glass_shatter_0' : 'glass_shatter_1', { volume: 0.38, delay: 0.08, pan });
        playSample('impact_sub_deep_2', { volume: 0.50, delay: 0.03, pan });
        break;
      }

      case 'car': {
        const carSfx = ['car_crunch_0', 'car_crunch_1', 'car_crunch_2'][Math.floor(Math.random() * 3)];
        playSample('explosion_crunch_1', { volume: 0.44, pan });
        playSample(carSfx, { volume: 0.46, delay: 0.02, pan });
        playSample('impact_sub_deep', { volume: 0.38, delay: 0.01, pan });
        break;
      }

      case 'electricSpark':
      case 'spark': {
        const vol = (opt && Number.isFinite(opt.volume)) ? Math.min(0.65, Math.max(0.05, opt.volume)) : 0.30;
        playSample('warfork_electro_shock', { volume: vol * distScale, playbackRate: 1.35, pan, category: 'electric' });
        playSample('glass_shatter_1', { volume: vol * 0.28 * distScale, playbackRate: 1.8, delay: 0.01, pan, category: 'electric' });
        break;
      }

      case 'skid': {
        const vol = (opt && Number.isFinite(opt.volume)) ? Math.min(1.0, Math.max(0.05, opt.volume)) : 0.28;
        const pitch = (opt && Number.isFinite(opt.pitch)) ? Math.max(0.5, Math.min(2.0, opt.pitch)) : 1.0;
        playSample('car_crunch_2', { volume: vol, playbackRate: 2.15 * pitch, pan });
        playSample('whoosh_launch', { volume: vol * 0.55, playbackRate: 2.35 * pitch, pan });
        break;
      }

      case 'thud': {
        const vol = (opt && Number.isFinite(opt.volume)) ? Math.min(1.0, Math.max(0.05, opt.volume)) : 0.42;
        playSample('impact_sub_deep', { volume: vol, playbackRate: 0.9, pan });
        playSample('rock_fracture_0', { volume: vol * 0.55, playbackRate: 0.72, pan });
        break;
      }

      case 'water': {
        playSample('whoosh_launch', { volume: 0.32, playbackRate: 1.65, pan });
        playSample('glass_shatter_1', { volume: 0.10, playbackRate: 0.45, pan });
        break;
      }

      case 'whoosh_launch': {
        playSample('whoosh_launch', { volume: 0.36, playbackRate: 1.1, pan });
        break;
      }

      case 'babyCry': {
        // Permanently disabled per user request (unpleasant turbo effect removed)
        break;
      }

      default: {
        playSample('rock_fracture_0', { volume: 0.35, pan });
        break;
      }
    }
  }

  // Update dynamic atmospheric audio parameters (Sub-Bass Titan celestial rumble & Taiko war drums)
  function update(dt, cameraAltitude, titanAltitude, titanOnScreen, battleTelemetry) {
    // Sample only while an opt-in recording is open, including its paused or
    // quiet periods. This measures the actual post-limiter mix, not cue gains.
    for (const sample of recordingMeters) sample();
    if (taikoEngine && battleTelemetry) {
      taikoEngine.update(dt, battleTelemetry);
    }
    if(!battleTelemetry?.active){releaseCampaignAudio();return;}
    if(!ctx||muted||sfxMuted||battleTelemetry.wave!==17){stopTitanCelestialRumble();return;}
    startTitanCelestialRumble();
    if(!titanRumbleGain)return;
    try {
      const now = ctx.currentTime;
      // Rumble intensifies as altitude approaches orbit (y > 70) and Titan is on screen
      const altNorm = Math.min(1.0, Math.max(0.0, (cameraAltitude - 20) / 300));
      const targetVolume = (titanOnScreen ? 0.34 : 0.08) * (0.15 + altNorm * 0.85);
      titanRumbleGain.gain.setTargetAtTime(targetVolume, now, 0.25);

      if (titanRumbleFilter) {
        // High altitude opens filter for deep planetary bass roar
        const targetFreq = 90 + altNorm * 180 + (titanOnScreen ? 70 : 0);
        titanRumbleFilter.frequency.setTargetAtTime(targetFreq, now, 0.2);
      }
    } catch (e) {}
  }

  function setMuted(val) {
    muted = !!val;
    if(muted){stopFlameStreamAudio(true);stopTitanCelestialRumble();}
    if (masterGain && ctx) {
      masterGain.gain.setValueAtTime(muted ? 0 : 0.88, ctx.currentTime);
    }
    if (flameLoopGain && ctx) {
      flameLoopGain.gain.setValueAtTime(muted || sfxMuted ? 0 : 0.38, ctx.currentTime);
    }
    if (titanRumbleGain && ctx) {
      titanRumbleGain.gain.setValueAtTime(muted || sfxMuted ? 0 : 0.25, ctx.currentTime);
    }
    if (percussionBus && ctx) {
      percussionBus.gain.setValueAtTime(muted || musicMuted ? 0 : 0.88, ctx.currentTime);
    }
    if (sfxBus && ctx) {
      sfxBus.gain.setValueAtTime(muted || sfxMuted ? 0 : 0.78, ctx.currentTime);
    }
    if (ambientBus && ctx) {
      ambientBus.gain.setValueAtTime(muted || sfxMuted ? 0 : 0.65, ctx.currentTime);
    }
    if (taikoEngine) {
      taikoEngine.setMuted(muted || musicMuted);
    }
    if (roarEngine) {
      roarEngine.setMuted(muted || sfxMuted);
    }
  }

  function isMuted() {
    return muted;
  }

  function setMusicMuted(val) {
    musicMuted = !!val;
    if (percussionBus && ctx) {
      percussionBus.gain.setValueAtTime(musicMuted || muted ? 0 : 0.88, ctx.currentTime);
    }
    if (taikoEngine) {
      taikoEngine.setMuted(musicMuted || muted);
    }
  }

  function isMusicMuted() {
    return musicMuted;
  }

  function setSfxMuted(val) {
    sfxMuted = !!val;
    if(sfxMuted){stopFlameStreamAudio(true);stopTitanCelestialRumble();}
    if (sfxBus && ctx) {
      sfxBus.gain.setValueAtTime(sfxMuted || muted ? 0 : 0.78, ctx.currentTime);
    }
    if (ambientBus && ctx) {
      ambientBus.gain.setValueAtTime(sfxMuted || muted ? 0 : 0.65, ctx.currentTime);
    }
    if (flameLoopGain && ctx) {
      flameLoopGain.gain.setValueAtTime(sfxMuted || muted ? 0 : 0.38, ctx.currentTime);
    }
    if (titanRumbleGain && ctx) {
      titanRumbleGain.gain.setValueAtTime(sfxMuted || muted ? 0 : 0.25, ctx.currentTime);
    }
    if (roarEngine) {
      roarEngine.setMuted(sfxMuted || muted);
    }
  }

  function isSfxMuted() {
    return sfxMuted;
  }

  function getTaikoStats() {
    return taikoEngine ? taikoEngine.getStats() : null;
  }

  function getRoarStats() {
    return roarEngine ? roarEngine.getStats() : null;
  }

  function recordOutput() {
    if (!initContext() || !masterOutput || !ctx.createMediaStreamDestination) return null;
    const destination = ctx.createMediaStreamDestination();
    const meter = ctx.createAnalyser();
    meter.fftSize = 4096;
    const samples = new Float32Array(meter.fftSize);
    try {
      masterOutput.connect(destination);
      masterOutput.connect(meter);
    } catch (error) {
      try { masterOutput.disconnect(destination); } catch {}
      try { masterOutput.disconnect(meter); } catch {}
      for (const track of destination.stream.getTracks()) track.stop();
      throw error;
    }
    let stopped = false, peak = 0, sampledWindows = 0, clippedWindows = 0, lastSampleAt = -Infinity;
    function sample(force = false) {
      if (stopped || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (now === lastSampleAt || (!force && now - lastSampleAt < 1 / 30)) return;
      lastSampleAt = now;
      try {
        meter.getFloatTimeDomainData(samples);
        let windowPeak = 0;
        for (const value of samples) windowPeak = Math.max(windowPeak, Math.abs(value));
        sampledWindows++;
        if (windowPeak >= 1) clippedWindows++;
        peak = Math.max(peak, windowPeak);
      } catch {}
    }
    function meterStats() {
      sample(true);
      return { peak, sampledWindows, clippedWindows, windowSamples: samples.length,
        scope: 'sampled post-limiter mix; overlapping windows; not true-peak or full waveform certification' };
    }
    recordingMeters.add(sample);
    const referenceCues = ['fireball_blast', 'whoosh_launch', 'victory_fanfare_0'];
    return {
      track: destination.stream.getAudioTracks()[0],
      state: () => ctx.state,
      async resume() {
        if (ctx.state !== 'suspended' || !userGestureUnlocked) return ctx.state === 'running';
        let timer;
        try {
          await Promise.race([ctx.resume(), new Promise(resolve => { timer=setTimeout(resolve,2500); })]);
        } finally { clearTimeout(timer); }
        return ctx.state === 'running';
      },
      async prepareCues() {
        await Promise.all(referenceCues.map(key => bufferLoads?.get(key)));
        const missing = referenceCues.filter(key => !buffers.has(key));
        if (missing.length) throw Error('Gameplay audio cues unavailable: ' + missing.join(', '));
      },
      peak: () => meterStats().peak,
      meterStats,
      stop() {
        if (stopped) return false;
        sample(true);
        stopped = true;
        recordingMeters.delete(sample);
        try { masterOutput.disconnect(destination); } catch {}
        try { masterOutput.disconnect(meter); } catch {}
        for (const track of destination.stream.getTracks()) { try { track.stop(); } catch {} }
        return true;
      }
    };
  }

  return {
    init: initContext,
    unlockAudio: () => {
      userGestureUnlocked = true;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },
    sound,
    setListenerX,
    setFlameStreamAudio,
    releaseCampaignAudio,
    update,
    setMuted,
    isMuted,
    setMusicMuted,
    isMusicMuted,
    setSfxMuted,
    isSfxMuted,
    getTaikoStats,
    getRoarStats,
    getMixStats: () => ({
      activeVoices: activeVoiceCount,
      flameLoopActive: !!flameLoopSource,
      titanLoopsActive: Number(!!titanDroneDeepSource)+Number(!!titanDroneSubSource),
      maxActiveVoices: MAX_ACTIVE_VOICES,
      categoryCounts: { ...categoryCounts },
      cooldowns: { ...SOUND_COOLDOWN_MS },
      limiterEnabled: mixStats.limiterEnabled,
      recordingMeters: recordingMeters.size,
      throttledByCooldown: mixStats.throttledByCooldown,
      throttledByPolyphony: mixStats.throttledByPolyphony
    }),
    recordOutput,
    dragonRoar: (variant, opts) => (roarEngine ? roarEngine.triggerRoar(variant, opts) : false)
  };
}
