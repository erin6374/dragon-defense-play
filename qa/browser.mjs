import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {groundWindWeight,groundWindStrength,hitVehicleWithWind,advanceVehicleWind} from '../src/simulation/ground-wind.js';
import {detectMilitaryCollateral,segmentSphereEntry,nearestSegmentSphereHit} from '../src/simulation/military-collateral.js';
import {slewSearchlightDirection} from '../src/simulation/military-searchlight.js';
import {disasterSkyIntensity} from '../src/rendering/cinematic-environment.js';
import {militaryWindImpulse} from '../src/simulation/military-wind.js';
import {PAULO_POSES,choosePauloPose,choosePauloBankDirection} from '../src/dragon/paulo-animation-intent.js';
import {createPauloPoseDriver} from '../src/dragon/paulo-pose-driver.js';
import {selectMeteorWarning} from '../src/simulation/meteor-warning.js';
import {fireballMeteorDamage,meteorSplitPlan,MAX_PLAYABLE_METEORS,openingMeteorWave,getWave1SpawnConfig} from '../src/simulation/fireball-balance.js';
import {Script} from 'node:vm';
import {impactProfile,openingMoltenHeat,structuralImpactProfile} from '../src/simulation/impact-profiles.js';

// Exact class rules for direct fireballs and peripheral player shockwaves.
for(const hp of [1,2,8,30])for(const size of [.55,.95,1.3,2.4])
 assert.ok(fireballMeteorDamage({size,hp})>=hp,'player fire defeats ordinary meteor on one contact');
assert.equal(fireballMeteorDamage({size:2,hp:8,indestructible:true}),0);
assert.equal(fireballMeteorDamage({size:8,hp:65,boss:true}),5);
assert.equal(fireballMeteorDamage({size:.6,hp:4},false,.7),.7);
assert.deepEqual(meteorSplitPlan({size:.7},0),{count:0,size:0,tier:'particles',harmless:true});
const mediumSplit=meteorSplitPlan({size:1.4},0),largeSplit=meteorSplitPlan({size:3.2},0);
assert.equal(mediumSplit.count,2,'medium produces two small fragments');
assert.ok(mediumSplit.size<1.1,'medium splits into small');
assert.equal(largeSplit.count,2,'large produces two medium fragments');
assert.ok(largeSplit.size>=1.8&&largeSplit.size<=2.2,'large splits into medium');
assert.equal(meteorSplitPlan({size:.95,generation:2},0).count,0,'small terminal particles never recurse');
assert.equal(meteorSplitPlan({size:3.2},MAX_PLAYABLE_METEORS).count,1,'only freed parent slot is reused at cap');
assert.equal(meteorSplitPlan({size:3.2},MAX_PLAYABLE_METEORS-1).count,2,'two slots available below cap');

assert.deepEqual([1,2,3,4,5,15].map(w=>openingMeteorWave(w)?.count??null),[6,8,12,16,null,null]);
for(const size of [.8,1.65,3.2]){
 const stone=impactProfile(size,'stone'),molten=impactProfile(size,'molten');
 assert.ok(molten.strength>stone.strength&&molten.radius>stone.radius&&molten.fire>stone.fire);
}
const openingMolten={size:.8,kind:'molten',opening:true};
const normalMolten={...openingMolten,opening:false};
assert.equal(openingMoltenHeat(openingMolten),1.35);
for(const meteor of [normalMolten,{size:.8,kind:'flaming',opening:true},{size:.8,kind:'stone',opening:true}])
 assert.equal(openingMoltenHeat(meteor),1,'non-opening-molten meteors retain ordinary structural force');
assert.ok(Math.abs(structuralImpactProfile(openingMolten).strength/
 structuralImpactProfile(normalMolten).strength-1.35)<1e-9);
const warningSchool={x:0,z:-8,w:26,d:18};
const warningNeighbor={x:20,z:-7,w:7,d:14};
const warningMeteor=(target,y,flags={})=>({target,mesh:{position:{y}},vel:{y:-10},...flags});
const schoolThreat=warningMeteor({x:0,y:12,z:0},42);
const blockThreat=warningMeteor({x:20,y:10,z:0},34);
const streetThreat=warningMeteor({x:0,y:1,z:24},19);
assert.equal(selectMeteorWarning([streetThreat,blockThreat,schoolThreat],warningSchool,[warningNeighbor]).meteor,schoolThreat);
assert.equal(selectMeteorWarning([blockThreat],warningSchool,[warningNeighbor]).label,'BLOCK');
assert.equal(selectMeteorWarning([streetThreat],warningSchool,[]).label,'STREET');
assert.equal(selectMeteorWarning([
  {...schoolThreat,grounded:true},{...schoolThreat,fragment:true},{...schoolThreat,dragonHunter:true},
  {...schoolThreat,vel:{y:1}},warningMeteor(schoolThreat.target,100)
],warningSchool,[]),null);

// Distant disaster glow must build gradually without exceeding a bounded
// shader uniform; this test is deterministic and does not claim GPU FPS.
assert.equal(disasterSkyIntensity(1,0),0,'pristine opening sky has no disaster glow');
assert.ok(disasterSkyIntensity(10,.4)>disasterSkyIntensity(2,0));
assert.ok(disasterSkyIntensity(15,1)<=1);
assert.equal(disasterSkyIntensity(-100,-1),0);
assert.equal(disasterSkyIntensity(NaN,Infinity),0);

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:8765/');
const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const expected = JSON.parse(await readFile('build-info.json', 'utf8'));
const launchHtml = await readFile('index.html', 'utf8');
const launchCmd = await readFile('PLAY-PREVIEW.cmd', 'utf8');
const integrationCmd = await readFile('PLAY-INTEGRATION-PREVIEW.cmd','utf8');
const integrationLauncher = await readFile('tools/launch-integration-preview.py','utf8');
const gameSource = await readFile('src/game.js', 'utf8');
const skylineSource = await readFile('src/rendering/philadelphia-geometry-skyline.js', 'utf8');
const distantSource = await readFile('src/rendering/distant-neighborhood.js', 'utf8');
const healthOnlySource = distantSource.slice(distantSource.indexOf(' function setHealth('),distantSource.indexOf('\n return {',distantSource.indexOf(' function setHealth(')));
assert.ok(healthOnlySource.startsWith(' function setHealth('),'distant health setter exists');
assert.doesNotMatch(healthOnlySource,/positionFire\s*\(|damageMarkers\.push\s*\(/,
  'health setter cannot ignite buildings without a visible meteor impact');
assert.match(skylineSource,/createBuildingCombustion/,'skyline uses the shared GPU combustion pool');
assert.doesNotMatch(skylineSource,/new THREE.Sprite\(fireMaterial|secondaryFire=new/,'legacy skyline fire is removed');
// Fireball interception must select nearest swept contact rather than
// whichever meteor happens to occur last in the live meteor array.
// The inherited gameplay branch deliberately uses perspective-correct
// projected swept circles rather than the previous world-space sphere loop.
assert.match(gameSource,/projectDefensePoint\(shotPrevious,camera.position,defensePrevious\);\s*projectDefensePoint\(s.mesh.position,camera.position,defenseCurrent\);\s*let hitIndex=-1,hitT=Infinity/,
  'player fireballs track earliest swept projected meteor contact');
assert.match(gameSource,/projectedMeteorHit\(defensePrevious,defenseCurrent,defenseProjectionCache.get\(m\)\)/,
  'production selects exact swept-circle entry using cached current meteor projections');
assert.match(gameSource,/if\(t<hitT\)\{hitT=t;hitIndex=mi;\}/,
  'player fireball chooses nearest valid collision time');

assert.match(gameSource,/m\.hp-=fireballMeteorDamage\(m\)/,'direct hits use one-hit balance');
assert.match(gameSource,/fireballMeteorDamage\(m,b\.playerFire,/,'player shockwaves use one-hit balance');
assert.match(gameSource,/emitMeteorShrapnel\(m\.mesh\.position,/,'intercepts produce flaming shrapnel');
assert.match(gameSource,/if\(windActive\)syncWindMouth\(\)/,'live gust refreshes mouth source each frame');
assert.match(gameSource,/function releaseWind\(\)[\s\S]*?syncWindMouth\(\);gustTime=/,'gust starts at muzzle');
assert.match(gameSource,/const start=getBreathMouthWorld\(new THREE\.Vector3\(\)\)/,'fireball starts at muzzle');
assert.match(gameSource,/blasts\.push\(\{mesh,r:0,max,age:0,playerFire\}\)/,'shockwave origin is tagged');
// Paulo must not be teleported back to the roof at each ordinary wave.
// Fresh games and cutscenes perch; chapter cleanup must retain free flight.
const waveSource=gameSource.slice(gameSource.indexOf('function newWave(){'),gameSource.indexOf('function reset(){'));
assert.ok(waveSource.startsWith('function newWave(){'),'wave transition function found');
assert.match(waveSource,/if\(wave===1\)\{\s*perchDragon\(true\)/,'only the first wave perches Paulo for the rooftop prologue');
assert.equal((waveSource.match(/perchDragon\s*\(/g) ?? []).length,1,
 'later ordinary waves must preserve Paulo free-flight position');
assert.match(gameSource,/function reset\(\)[\s\S]*?perchDragon\(/,'initial game reset still perches Paulo');

// Touch drags already reach the universal pointermove listener. A second
// touch-specific listener used to raycast the same event twice.
assert.equal((gameSource.match(/renderer\.domElement\.addEventListener\('pointermove'/g) ?? []).length, 1,
  'only one pointermove listener should aim the dragon');
// Fast fail for malformed inline startup scripts, before expensive WebGL QA.
// A stray literal \\n between JavaScript statements previously reached the
// end of a multi-minute browser run before its SyntaxError was reported.
for(const [index, script] of Array.from(launchHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)).entries()){
 const attrs=script[1];
 if(/\bsrc\s*=|\btype\s*=\s*["'](?:importmap|application\/json)/i.test(attrs))continue;
 if(!script[2].trim())continue;
 try { new Script(script[2],{filename:'index.html:inline-script-'+index}); }
 catch(error){throw new Error('Inline startup script has invalid JavaScript: '+error.message,{cause:error});}
}
// Guard against the common Windows file:// launch failure and stale startup
// guidance. Browser QA still uses HTTP to exercise actual module loading.
assert.match(launchHtml, /"three":"\.\/vendor\/three\/build\/three\.module\.js"/);
assert.ok(!launchHtml.includes('Check the browser console (F12), internet access to cdn.jsdelivr.net'),
  'startup message must not point to an obsolete external CDN');
assert.ok(launchHtml.includes("location.protocol==='file:'"),
  'startup message must explain direct-file CORS failures');
assert.match(launchCmd,/call "%~dp0PLAY-INTEGRATION-PREVIEW\.cmd"/i,'preview entry delegates to isolated integration launcher');
assert.ok(integrationCmd.includes('python')&&integrationCmd.includes('launch-integration-preview.py'),'Windows launcher delegates to integration server');
assert.match(integrationLauncher,/windows-preview-server\.py/,'integration launcher uses telemetry-capable server');
assert.match(integrationLauncher,/module\.PreviewServer\(\("127\.0\.0\.1", port\)/,'integration server binds loopback');
assert.ok(!integrationCmd.includes(' -m http.server '),'plain Python HTTP server cannot provide telemetry');
assert.match(integrationCmd,/python -c "import sys; assert sys\.version_info(?:\.major|\[0\]) == 3"/,'Windows PATH fallback rejects Python 2');
// Deterministic ground-target wind checks. These exercise the same pure
// response functions used by the live vehicle/pedestrian wind loops.
const pushWeights={
 bike:groundWindWeight({bike:true}),
 sedan:groundWindWeight({}),
 van:groundWindWeight({van:true}),
 truck:groundWindWeight({truck:true}),
 bus:groundWindWeight({bus:true}),
 fireTruck:groundWindWeight({fireTruck:true})
};
assert.ok(pushWeights.bike>pushWeights.sedan&&pushWeights.sedan>pushWeights.van
 &&pushWeights.van>pushWeights.truck&&pushWeights.truck>pushWeights.bus,
 'wind pushes smaller ground vehicles further than heavier vehicles');
assert.ok(pushWeights.fireTruck<=pushWeights.bus,
 'emergency fire trucks resist wind like other large vehicles');
const force=(x,z)=>groundWindStrength(x,1,z,0,1,20,1,0,0);
assert.equal(force(-10,20),0,'ground objects behind the dragon are unaffected');
assert.equal(force(65,20),0,'wind has finite reach');
assert.equal(force(15,60),0,'ground objects far outside the cone are unaffected');
assert.ok(force(15,20)>force(15,35),'gust is strongest near its center');

const makeGustCar=(flags={})=>({root:{position:{x:12,z:20},rotation:{x:0,y:0}},laneZ:20,dir:1,speed:8,...flags});
const windBike=makeGustCar({bike:true}),windSedan=makeGustCar(),windBus=makeGustCar({bus:true});
const windMiss=makeGustCar();windMiss.root.position.z=60;
assert.equal(hitVehicleWithWind(windMiss,5,0,20,1,0),false,'gust misses targets outside cone');
for(const v of [windBike,windSedan,windBus])assert.equal(hitVehicleWithWind(v,5,0,20,1,0),true);
assert.equal(hitVehicleWithWind(windSedan,5,0,20,1,0),false,'one impulse per target per gust');
for(let i=0;i<40;i++)for(const v of [windBike,windSedan,windBus])advanceVehicleWind(v,.05);
const windTravel=v=>v.root.position.x-12;
assert.ok(windTravel(windBike)>windTravel(windSedan),'bike skids farther than sedan');
assert.ok(windTravel(windSedan)>windTravel(windBus),'sedan skids farther than bus');
assert.ok(windTravel(windBus)>10,'heavy vehicles slide a visible distance');
assert.ok(Math.abs(windSedan.root.position.z-20)>.4,'car visibly skids sideways');
assert.ok(Math.abs(windBus.root.position.z-20)<Math.abs(windSedan.root.position.z-20),'bus resists lateral wind');
for(let i=0;i<200;i++)advanceVehicleWind(windSedan,.05);
assert.ok(Math.abs(windSedan.root.rotation.x)<.001,'vehicle roll eventually settles');
assert.ok(Number.isFinite(windSedan.root.position.x)&&Number.isFinite(windSedan.root.position.z),'wind positions remain finite');
// A 24-unit/s rocket can cross a small dragon or projectile in one slow frame.
// End-point-only tests would miss these hits; preserve first-contact coordinates.
const missileStart={x:-10,y:2,z:5},missileEnd={x:10,y:2,z:5};
const missileTarget={x:0,y:2,z:5};
assert.deepEqual(segmentSphereEntry(missileStart,missileEnd,missileTarget,2),
 {t:.4,x:-2,y:2,z:5},'fast rocket contacts target at swept entry face');
assert.equal(segmentSphereEntry(missileStart,missileEnd,{x:0,y:5,z:5},2),null,
 'swept sphere rejects a parallel near miss');
assert.deepEqual(segmentSphereEntry(missileTarget,missileEnd,missileTarget,2),
 {t:0,x:0,y:2,z:5},'rocket already inside target contacts immediately');
assert.equal(segmentSphereEntry(missileStart,missileStart,missileTarget,2),null,
 'stationary rocket outside target does not hit');
assert.equal(segmentSphereEntry(missileStart,missileEnd,missileTarget,-1),null,
 'invalid collision radius cannot create a hit');

// Within the same priority class, nearest physical contact wins regardless of
// candidate array order; ineligible player projectiles cannot intercept rockets.
const nearRocketTarget={id:'near',position:{x:-3,y:2,z:5},radius:1,active:true};
const farRocketTarget={id:'far',position:{x:6,y:2,z:5},radius:1,active:true};
const disabledRocketTarget={id:'disabled',position:{x:-8,y:2,z:5},radius:1,active:false};
const pickRocketTarget=items=>nearestSegmentSphereHit(missileStart,missileEnd,items,
 item=>item.position,item=>item.radius,item=>item.active);
assert.equal(pickRocketTarget([farRocketTarget,nearRocketTarget])?.target.id,'near',
 'nearest rocket intercept wins even when candidate order is reversed');
assert.equal(pickRocketTarget([disabledRocketTarget,farRocketTarget,nearRocketTarget])?.target.id,'near',
 'ineligible projectile does not block nearest active contact');
assert.equal(pickRocketTarget([farRocketTarget,nearRocketTarget])?.contact.x,-4,
 'nearest rocket intercept retains swept entry coordinate');
assert.equal(pickRocketTarget([{id:'miss',position:{x:0,y:8,z:5},radius:1,active:true}]),null,
 'no hit when every target misses the rocket path');

// Missed government missiles now cause bounded physical collateral damage.
const schoolCollider={name:'tech-freire-school',x:0,z:-8.6,w:27,d:18,h:28,damage:0};
const homeCollider={name:'rowhouse',x:24,z:-7.4,w:7,d:14.5,h:12,damage:0};
assert.equal(detectMilitaryCollateral({x:2,y:9,z:-2},.2,[schoolCollider]),null,'missile must clear launch area');
assert.equal(detectMilitaryCollateral({x:2,y:9,z:-2},.6,[schoolCollider])?.name,'tech-freire-school','missed missile hits school footprint');
assert.equal(detectMilitaryCollateral({x:23,y:7,z:-5},.7,[homeCollider])?.name,'rowhouse','missed missile hits neighbor');
assert.equal(detectMilitaryCollateral({x:14,y:.7,z:26},.7,[schoolCollider])?.type,'road','missed missile craters street');
assert.equal(detectMilitaryCollateral({x:14,y:20,z:26},.7,[schoolCollider]),null,'noncolliding flight path unaffected');
assert.equal(detectMilitaryCollateral({x:100,y:.6,z:26},.7,[]),null,'offscreen floor does not cause damage');
assert.equal(detectMilitaryCollateral({x:2,y:9,z:-2},.7,[{...schoolCollider,damage:1}]),null,'destroyed building not struck again');

const sweptSchool=detectMilitaryCollateral({x:2,y:9,z:5},.8,[schoolCollider],{x:2,y:9,z:-25});
assert.equal(sweptSchool?.type,'structure','long frame must not tunnel through school');
assert.ok(Math.abs(sweptSchool.z-(-8.6-18*.5-.45))<.001,'swept building hit occurs at entry face');
const sweptHome=detectMilitaryCollateral({x:24,y:7,z:6},.8,[homeCollider],{x:24,y:7,z:-23});
assert.equal(sweptHome?.name,'rowhouse','fast rocket cannot tunnel through narrow rowhouse');
const sweptRoad=detectMilitaryCollateral({x:14,y:-3,z:26},.8,[],{x:14,y:4,z:26});
assert.equal(sweptRoad?.type,'road','fast downward rocket cannot skip road plane');
assert.equal(sweptRoad?.y,.9,'road impact is clamped to visible road height');
assert.equal(detectMilitaryCollateral({x:50,y:9,z:5},.8,[schoolCollider],{x:50,y:9,z:-25}),null,
 'parallel missile outside building footprint remains clear');
assert.equal(detectMilitaryCollateral({x:14,y:-3,z:26},.2,[],{x:14,y:4,z:26}),null,
 'swept collision respects missile launch arming delay');

// Searchlights must approach Paulo smoothly without instantly snapping their aim.
const up={x:0,y:1,z:0},targetLight={x:.8,y:.5,z:.6};
const still=slewSearchlightDirection(up,targetLight,0);
assert.deepEqual(still,up,'zero-time searchlight update is unchanged');
const firstTrack=slewSearchlightDirection(up,targetLight,1/60);
assert.ok(firstTrack.x>0&&firstTrack.x<.2,'first searchlight movement is bounded');
assert.ok(Math.abs(Math.hypot(firstTrack.x,firstTrack.y,firstTrack.z)-1)<1e-8,'searchlight aim unit normalized');
let tracked=up;
for(let t=0;t<100;t++)tracked=slewSearchlightDirection(tracked,targetLight,1/60);
const normalizedTarget=Math.hypot(targetLight.x,targetLight.y,targetLight.z);
assert.ok((tracked.x*targetLight.x+tracked.y*targetLight.y+tracked.z*targetLight.z)/normalizedTarget>.96,
 'searchlight eventually points near the intended target');
const frozenTrack=slewSearchlightDirection(up,targetLight,Infinity);
assert.ok(Object.values(frozenTrack).every(Number.isFinite),'invalid timestep cannot produce NaNs');

// Dragon wind must genuinely change military missiles, not only its visuals.
const windOrigin={x:-3,y:13,z:15},windAim={x:1,y:0,z:0};
const rocketWind=militaryWindImpulse({x:12,y:13,z:15},windOrigin,windAim,.05);
assert.ok(rocketWind&&rocketWind.x>.7&&rocketWind.y>0,'in-cone rocket gains significant lateral velocity and lift');
assert.ok(rocketWind.disrupt>.6,'wind interrupts homing long enough for a visible evasive turn');
assert.equal(militaryWindImpulse({x:-5,y:13,z:15},windOrigin,windAim,.05),null,'rocket behind dragon unaffected');
assert.equal(militaryWindImpulse({x:12,y:13,z:70},windOrigin,windAim,.05),null,'outside-cone rocket unaffected');
assert.equal(militaryWindImpulse({x:12,y:13,z:15},windOrigin,windAim,0),null,'paused game does not deflect missiles');
const bounded=militaryWindImpulse({x:12,y:13,z:15},windOrigin,windAim,4);
assert.ok(bounded.x<rocketWind.x*1.3,'a stalled frame cannot launch a rocket with unbounded energy');
const expectedPauloPoses=['idle','hover','flight','glide','bank','ground-turn','inhale','wind','fire','gas','hit','land','takeoff'];
assert.deepEqual(PAULO_POSES,expectedPauloPoses);
for(const [signals,state] of [
 [{stunned:true,windGust:true},'hit'],
 [{recovering:true,windGust:true},'takeoff'],
 [{windGust:true,gasAttack:true},'wind'],
 [{gasAttack:true,windCharging:true},'gas'],
 [{windCharging:true,fireAttack:true},'inhale'],
 [{fireAttack:true,turning:true},'fire'],
 [{landing:true,turning:true},'land'],
 [{turning:true,moving:true},'bank'],
 [{turning:true,perched:true},'ground-turn'],
 [{turning:true,active:false},'ground-turn'],
 [{gliding:true,moving:true},'glide'],
 [{perched:true},'idle'],
 [{active:false},'idle'],
 [{moving:true},'flight'],
 [{rising:true},'flight'],
 [{},'hover'],
]) assert.equal(choosePauloPose(signals),state);
assert.equal(choosePauloBankDirection({horizontal:-1,facing:1}),-1);
assert.equal(choosePauloBankDirection({horizontal:1,facing:-1}),1);
assert.equal(choosePauloBankDirection({facing:-1}),-1);
// The future game may choose attack poses, but must not transfer control of
// simulation, the frame clock or cooldowns into the rig renderer.
const poseCalls=[];
const poseDriver=createPauloPoseDriver({applyPose:(t,p,d,poseElapsed)=>poseCalls.push({t,p,d,poseElapsed})});
assert.deepEqual(poseDriver.snapshot(),
  {pose:'hover',poseTime:0,animationTime:0,bankDirection:1});
assert.equal(poseDriver.update(.016,{moving:true,horizontal:-1,facing:-1}),'flight');
const phaseBeforeAttack=poseDriver.snapshot().animationTime;
assert.equal(poseDriver.update(1,{windGust:true,horizontal:-1,facing:-1}),'wind');
const chargingFrame=poseDriver.snapshot();
assert.equal(chargingFrame.bankDirection,-1,'turning direction maps into rig orientation');
assert.equal(chargingFrame.poseTime,0,'new attack begins at pose time zero');
assert.ok(Math.abs(chargingFrame.animationTime-phaseBeforeAttack-.05)<1e-8,
  'long game frame advances the rig by no more than 50ms');
const callsBeforePause=poseCalls.length;
assert.equal(poseDriver.update(1,{paused:true,gasAttack:true}),'wind');
assert.equal(poseCalls.length,callsBeforePause,'pause does not touch rig transforms');
assert.deepEqual(poseDriver.snapshot(),chargingFrame,'pause freezes pose and continuous phase');
assert.equal(poseDriver.update(0,{stunned:true,facing:1}),'hit');
assert.equal(poseDriver.snapshot().animationTime,chargingFrame.animationTime,
  'zero-delta state transitions preserve continuous wingbeat phase');
assert.equal(poseCalls.at(-1).poseElapsed,0,'hit recoil gets a fresh local clock');
poseDriver.update(.05,{stunned:true,facing:1});
assert.ok(Math.abs(poseCalls.at(-1).poseElapsed-.05)<1e-8,
  'hit recoil damping advances by elapsed pose time');
assert.throws(()=>poseDriver.update(-1,{}),/delta/);
assert.throws(()=>poseDriver.update(Infinity,{}),/delta/);
assert.equal(poseDriver.reset('idle'),'idle');
assert.deepEqual(poseDriver.snapshot(),
  {pose:'idle',poseTime:0,animationTime:0,bankDirection:1});
assert.throws(()=>poseDriver.reset('unknown'),/state/);
const report = {url: base.href, expected, errors: [], warnings: []};
await mkdir('qa-output', {recursive: true});
let browser, page;
const shot = name => page.screenshot({path: 'qa-output/' + name + '.png'});
// Capture the geometry-based skyline unobstructed by playable foreground or HUD.
// These are actual renderer pixels, not synthetic screenshots.
const skylineShot = async (name, detail=false) => {
  const capture = await page.evaluate(close => window.__DD_QA.captureSkyline(close),detail);
  assert.ok(capture.ok, capture.error);
  const png = capture.result.png;
  assert.ok(png.startsWith('data:image/png;base64,'), 'Skyline capture is a rendered PNG');
  await writeFile('qa-output/' + name + '.png', Buffer.from(png.split(',')[1], 'base64'));
  // Preserve the fire-state and projected-framing diagnostics alongside the
  // camera position; the assertions below must inspect the actual capture.
  return {...capture.result.camera,
    fireVisible:capture.result.fireVisible,
    fireNdc:capture.result.fireNdc};
};
try {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (await fetch(new URL('build-info.json', base)).then(r => r.ok).catch(() => false)) break;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  browser = await chromium.launch({
    channel: process.env.QA_BROWSER_CHANNEL,
    executablePath: process.env.QA_BROWSER_EXECUTABLE,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  // The shipped game uses the optimized FBX-derived play mesh. The original
  // FBX comparison explicitly opts in to the heavyweight source path on a
  // separate page, before the gameplay renderer exists. Motion mode disables
  // automatic rendering; the comparison helper still renders every view itself.
  const sourcePage = await browser.newPage({viewport: {width: 1024, height: 576}, serviceWorkers: 'block'});
  sourcePage.setDefaultTimeout(180000);
  sourcePage.on('pageerror', error => report.errors.push('School source: ' + String(error)));
  sourcePage.on('console', message => {
    if (message.type() === 'error') report.errors.push('School source: ' + message.text());
    if (message.type() === 'warning') report.warnings.push('School source: ' + message.text());
  });
  sourcePage.on('response', response => {
    if (response.status() >= 400) report.errors.push('School source: ' + response.status() + ' ' + response.url());
  });
  let views;
  try {
    await sourcePage.goto(new URL('?qa=1&schoolSource=full&motion=1', base).href,
      {waitUntil: 'domcontentloaded', timeout: 180000});
    await sourcePage.waitForFunction(() => window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,
      undefined, {polling: 250, timeout: 180000});
    const geometry = await sourcePage.evaluate(() => window.__DD_QA.actualSchoolGeometry());
    assert.ok(geometry.ok, geometry.error);
    const calibration = geometry.result.sourceFacadeCalibration;
    const fit = calibration?.horizontalAlignment;
    assert.ok(fit && [fit.scale, fit.x, fit.z].every(Number.isFinite) &&
      fit.scale > 0 && fit.scale <= 1, 'valid explicit horizontal school placement');
    report.schoolSourceCalibration = calibration;
    // The full FBX is the control for the same five calibrated exterior rays.
    // Keep the independent optimized-play-mesh checks below unchanged.
    const sourceExterior = await sourcePage.evaluate(() => window.__DD_QA.schoolExterior());
    assert.ok(sourceExterior.ok, sourceExterior.error);
    report.sourceExterior = sourceExterior.result;
    assert.deepEqual(report.sourceExterior.slice(0,4), Array(4).fill('school-brick'),
      'original FBX masonry at four calibrated side-wall probes');
    assert.equal(report.sourceExterior[4], null, 'original FBX rear stair opening remains clear');
    views = await sourcePage.evaluate(() => window.__DD_QA.schoolComparison());
    assert.ok(views.ok, views.error);
  } catch (error) {
    report.schoolSourceFailure = {
      error: String(error), warnings: report.warnings.filter(w => w.startsWith('School source:')),
      errors: report.errors.filter(e => e.startsWith('School source:')),
      status: await sourcePage.locator('#model-status').textContent({timeout: 3000}).catch(() => null),
    };
    console.error('School source QA failed:', JSON.stringify(report.schoolSourceFailure));
    throw error;
  } finally {
    await sourcePage.close();
  }
  report.comparison = views.result.map(({name, metrics}) => ({name, metrics}));
  for (const {name, png} of views.result) {
    await writeFile('qa-output/school-' + name + '.png', Buffer.from(png.split(',')[1], 'base64'));
  }

  for (const view of ['front', 'corner', 'roof', 'left-side', 'right-side']) {
    const source = views.result.find(result => result.name === view + '-source-school').metrics;
    const game = views.result.find(result => result.name === view + '-game').metrics;
    assert.equal(game.triangles, source.triangles, view + ' source triangle count');
    assert.ok(game.drawCalls > 0 && game.drawCalls < source.drawCalls / 10, view + ' draw batching');
    for (const edge of ['min', 'max']) {
      for (let axis = 0; axis < 3; axis++) {
        // Raw source captures retain the original facade coordinate frame.
        // Compare the actual batched geometry against that independent source
        // transformed by the recorded placement, not against the unplaced FBX.
        const fit = report.schoolSourceCalibration.horizontalAlignment;
        const expected = axis === 1 ? source[edge][axis] :
          source[edge][axis] * fit.scale + (axis === 0 ? fit.x : fit.z);
        assert.ok(Math.abs(game[edge][axis] - expected) < .001,
          view + ' aligned source bounds ' + edge + '[' + axis + ']: ' +
          game[edge][axis] + ' versus ' + expected);
      }
    }
  }
  page = await browser.newPage({viewport: {width: 1024, height: 576}, serviceWorkers: 'block'});
  page.setDefaultTimeout(90000);
  page.on('pageerror', error => report.errors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error') report.errors.push(message.text());
    if (message.type() === 'warning') report.warnings.push(message.text());
  });
  page.on('response', response => {
    if (response.status() >= 400) report.errors.push(response.status() + ' ' + response.url());
  });
  const snap = () => page.evaluate(() => window.__DD_QA.snap());
  await page.goto(new URL('?qa=1', base).href);
  await page.waitForFunction(() => window.__DD_QA?.snap().frameTimes.frames >= 2 &&
    window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady);
  report.startup = await snap();
  // Preserve the integrated Antigravity presentation policy: procedural
  // Paulo is the default, and the legacy model is an internal QA fallback.
  report.startupDragonModel=await page.evaluate(()=>window.__DD_PAULO_PREVIEW.snapshot());
  assert.equal(report.startupDragonModel.enabled,true,'procedural Paulo is active on normal startup');
  assert.equal(report.startupDragonModel.rigMounted,true);
  assert.equal(report.startupDragonModel.legacyHidden,true);
  assert.equal(await page.locator('#paulo-toggle').isVisible(),false,'legacy comparison control is intentionally hidden');
  report.combustionPool=await page.evaluate(async()=>{
    const T=await import('three');
    const {createBuildingCombustion}=await import('./src/rendering/building-combustion.js');
    const parent=new T.Group(),pool=createBuildingCombustion(parent,2);
    const ids=pool.group.children.map(m=>[m.geometry.uuid,m.material.uuid]);
    const activeCounts=()=>pool.group.children.map(m=>{
      const a=m.geometry.attributes.settings;let n=0;for(let i=0;i<a.count;i++)if(a.getW(i)>0)n++;return n;
    });
    pool.set(0,3,5,7,1,2,13,1,0);const near=activeCounts();
    pool.set(0,3,5,7,1,2,13,1,5);const far=activeCounts();
    const anchor={...pool.sources[0]};pool.update(15);const after={...pool.sources[0]};
    let rejected=false;try{pool.set(2,0,0,0,1,1,0)}catch{rejected=true;}
    pool.clear(0);const cleared=activeCounts();
    for(let i=0;i<100;i++){pool.set(i%2,1,2,3,1,1,i);pool.clear(i%2);}
    pool.reset();
    const result={near,far,anchor,after,rejected,cleared,stats:pool.stats(),
      stable:JSON.stringify(ids)===JSON.stringify(pool.group.children.map(m=>[m.geometry.uuid,m.material.uuid]))};
    for(const m of pool.group.children){m.geometry.dispose();m.material.dispose();}
    return result;
  });
  assert.deepEqual(report.combustionPool.near,[3,6,5,1]);
  assert.deepEqual(report.combustionPool.far,[2,2,1,1]);
  assert.deepEqual(report.combustionPool.anchor,report.combustionPool.after,'advected particles do not move their opening');
  assert.deepEqual(report.combustionPool.cleared,[0,0,0,0]);
  assert.ok(report.combustionPool.rejected&&report.combustionPool.stable,'capacity and GPU resource identities survive reuse');
  assert.equal(report.combustionPool.stats.active,0);
  // The importer enables the licensed atlas only after both original ZIPs
  // have passed SHA/member/dimension validation and both WebP files exist.
  // Exercise the complete production skyline, not only the Comcast test target.
  // A per-tower increase must also resize the shared GPU buffer or later towers
  // silently reject their source indices in createBuildingCombustion.set().
  report.skylinePoolCoverage=await page.evaluate(async()=>{
    const T=await import('three');
    const {createPhiladelphiaSkyline}=await import('./src/rendering/philadelphia-geometry-skyline.js');
    const skyline=createPhiladelphiaSkyline(new T.Group());
    const pool=skyline.group.getObjectByName('skyline-combustion');
    const resources=()=>pool.children.map(m=>[m.geometry.uuid,m.material.uuid]);
    const before=resources();
    skyline.update(0,.5,0);
    for(const tower of skyline.towers)skyline.strikeNearest(tower.group.position.x);
    skyline.update(3,.5,0);
    const stats=skyline.getStats().combustion;
    const contacts=skyline.towers.map(t=>{
      const rows=t.def.style==='civic'?30:56;
      const fullWallTop={liberty:.765,cityhall:.62,comcastTech:.79,
        comcast:.92,setback:.74}[t.def.roof]??.97;
      return {id:t.def.id,indices:t.burnSites.map(s=>s.index),
        active:t.burnSites.filter(s=>s.active).length,
        damageContacts:t.facadeDamage.contacts.filter(c=>c.z>0).length,
        heatFinite:Array.from(t.facadeDamage.heat).every(v=>Number.isFinite(v)&&v>=0),
        heatedContacts:Array.from(t.facadeDamage.heat).filter(v=>v>0).length,
        wallTop:t.def.h*fullWallTop,impactY:t.impactLocal.y,
        maxY:Math.max(...t.burnSites.map(s=>s.origin.y)),
        distinctBays:new Set(t.burnSites.map(s=>s.origin.x.toFixed(3))).size,
        distinctFloors:new Set(t.burnSites.map(s=>s.origin.y.toFixed(3))).size,
        maxContactOffset:Math.max(...t.burnSites.map(s=>Math.abs(s.origin.y-t.impactLocal.y))),
        maxCardHeightRows:Math.max(...t.burnSites.map(s=>s.renderHeight/s.height)),
        maxCardWidthBays:Math.max(...t.burnSites.map(s=>s.renderWidth/s.width)),
        tierCounts:[
          t.burnSites.filter(s=>s.renderWidth/s.width<1.45).length,
          t.burnSites.filter(s=>s.renderWidth/s.width>=1.45&&s.renderWidth/s.width<1.85).length,
          t.burnSites.filter(s=>s.renderWidth/s.width>=1.85).length],
        windowPitch:t.def.h/rows};
    });
    const batches=pool.children.map(m=>{
      const settings=m.geometry.attributes.settings,source=m.geometry.attributes.source;
      let active=0;const origins=new Set();
      for(let i=0;i<settings.count;i++)if(settings.getW(i)>0){
        active++;origins.add([source.getX(i),source.getY(i),source.getZ(i)].join(','));
      }
      return {active,origins:origins.size};
    });
    for(const tower of skyline.towers)skyline.strikeNearest(tower.group.position.x);
    // Check mature combustion AFTER the intentional 20-second propagation.
    // The previous 3-second all-nine assertion incorrectly rejected the new
    // gradual spread while the first five sources were legitimately burning.
    skyline.update(26,.5,0);
    const repeated=skyline.getStats().combustion.active;
    const matureHeats=skyline.towers.map(t=>Array.from(t.facadeDamage.heat).filter(v=>v>0).length);
    const matureBatches=pool.children.map(m=>{
      const settings=m.geometry.attributes.settings,source=m.geometry.attributes.source;
      let active=0;const origins=new Set();
      for(let i=0;i<settings.count;i++)if(settings.getW(i)>0){
        active++;origins.add([source.getX(i),source.getY(i),source.getZ(i)].join(','));
      }
      return {active,origins:origins.size};
    });
    skyline.reset();
    const reset=skyline.getStats().combustion.active;
    const damageReset=skyline.towers.every(t=>t.facadeDamage.contacts.every(c=>c.z===0)&&t.facadeDamage.heat.every(v=>v===0));
    const stable=JSON.stringify(before)===JSON.stringify(resources());
    const geometries=new Set(),materials=new Set();
    skyline.group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);
      for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m)materials.add(m);});
    for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
    return {stats,contacts,batches,repeated,matureHeats,matureBatches,reset,stable,damageReset};
  });
  const coverage=report.skylinePoolCoverage;
  assert.equal(coverage.contacts.length,9);
  assert.ok(coverage.contacts.every(t=>t.damageContacts===9&&t.heatFinite&&t.heatedContacts===5),
    'nine damaged openings exist immediately while five nearby windows are burning by 3 seconds');
  assert.ok(coverage.damageReset,'restart clears soot and heat contacts');
  assert.ok(coverage.contacts.every(t=>t.active===9),'each landmark reserves nine burn contacts');
  assert.ok(coverage.contacts.every(t=>t.distinctBays>=4&&t.distinctFloors>=3),
    'licensed skyline fire occupies an irregular multi-bay multi-floor footprint');
  assert.ok(coverage.contacts.filter(t=>t.id!=='city-hall').every(t=>t.distinctFloors>=5),
    'glass skyscrapers spread fire across five distinct damaged window floors');
  assert.ok(coverage.contacts.every(t=>t.tierCounts.join(',')==='3,3,3'),
    'every tower retains exactly three small, three medium and three hero licensed flames');
  assert.equal(new Set(coverage.contacts.flatMap(t=>t.indices)).size,81,'all tower slots are distinct');
  assert.ok(coverage.contacts.every(t=>t.maxY<t.wallTop),
    'every nine-window cluster stays below the full-width roof setback');
  assert.ok(coverage.contacts.every(t=>Number.isFinite(t.maxCardHeightRows)&&Number.isFinite(t.maxCardWidthBays)&&
    t.maxCardHeightRows<2.64&&t.maxCardWidthBays<2.18),
    'all three licensed flame tiers remain finite and physically bounded, including the intentionally larger hero flames');
  assert.ok(coverage.contacts.every(t=>t.maxContactOffset<t.windowPitch*3.5),
    'burning windows remain close to the meteor/scorch contact');
  assert.ok(coverage.contacts.find(t=>t.id==='one-liberty-place').impactY/90>.62,
    'distant skyline strikes reach upper occupied floors rather than only lower tower bays');
  assert.equal(coverage.stats.capacity,81);
  assert.equal(coverage.stats.active,45,'five of nine sources per tower burn at 3 seconds; late sources remain pooled');
  assert.deepEqual(coverage.batches.map(b=>b.active),[135,225,180,45]);
  assert.ok(coverage.batches.every(b=>b.origins===45),'early GPU batches show five physical fire origins per tower');
  assert.equal(coverage.repeated,81,'all nine sources per tower ignite after 26 seconds, even after repeat strikes');
  assert.ok(coverage.matureHeats.every(count=>count===9),'all nine soot/heat contacts mature during sustained fire');
  assert.deepEqual(coverage.matureBatches.map(b=>b.active),[243,405,324,81]);
  assert.ok(coverage.matureBatches.every(b=>b.origins===81),'mature GPU batches retain 81 distinct physical fire origins');
  assert.equal(coverage.reset,0,'restart clears every tower source');
  assert.ok(coverage.stable,'multi-tower strikes reuse existing GPU resources');
  report.combustionPool.licensedAtlases=await page.evaluate(async()=>{
    const {PACKAGED_FLIPBOOKS}=await import('./src/rendering/flipbook-config.js');
    if(!PACKAGED_FLIPBOOKS)return false;
    await new Promise((resolve,reject)=>{
      const end=Date.now()+24000;
      const inspect=()=>{
        if(window.__DD_FIRE_VFX?.ready)resolve();
        else if(Date.now()>end)reject(Error('CC0 atlas load failed: '+window.__DD_FIRE_VFX?.error));
        else setTimeout(inspect,100);
      };inspect();
    });
    if(window.__DD_FIRE_VFX.mode!=='flipbook')throw Error('Licensed fire flipbook not active');
    window.__DD_FIRE_VFX.setMode('procedural');
    if(window.__DD_FIRE_VFX.mode!=='procedural')throw Error('A/B procedural fallback failed');
    window.__DD_FIRE_VFX.setMode('flipbook');
    if(window.__DD_FIRE_VFX.smokeMode!=='plume')throw Error('CC0 plume mode not active');
    window.__DD_FIRE_VFX.setSmokeMode('legacy');
    if(window.__DD_FIRE_VFX.smokeMode!=='legacy')throw Error('RC17 smoke A/B failed');
    window.__DD_FIRE_VFX.setSmokeMode('plume');
    if(window.__DD_FIRE_VFX.smokeMode!=='plume')throw Error('Plume A/B restoration failed');
    return window.__DD_FIRE_VFX.ready;
  });

  const defense=await page.evaluate(()=>window.__DD_QA.stageDefenseRegression());
  assert.ok(defense.ok,defense.error);
  assert.ok(defense.result.contacts.every(c=>c.intercepted),
    'real fireballs intercept meteors at front, school rear and immediate rear row');
  assert.ok(defense.result.contacts.every(c=>Math.abs(c.speed-64)<.001));
  assert.ok(defense.result.settlement.after[0]>defense.result.settlement.before[0]+7,
    'right input moves dragon during chapter settlement');
  assert.ok(defense.result.settlement.after[1]>defense.result.settlement.before[1]+7,
    'up input moves dragon during chapter settlement');
  report.defenseZone=defense.result;
  report.militaryGas=await page.evaluate(async()=>{
    const THREE=await import('three');
    const {createMilitaryOccupation}=await import('./src/simulation/military-occupation.js');
    const unit=createMilitaryOccupation({scene:new THREE.Scene(),dragon:new THREE.Object3D(),
      getWave:()=>11,onMessage:()=>{},onBlast:()=>{},onDragonHit:()=>{},onMeteorHit:()=>{}});
    unit.update(0,[],[]);
    const before=unit.gasStates();
    const high=unit.applyGas(new THREE.Vector3(-25,20,15));
    const hit=unit.applyGas(new THREE.Vector3(-25,1,3));
    unit.update(.1,[],[]);const disabled=unit.gasStates();
    const hidden=unit.searchlightStates().find(v=>Math.abs(v.x-(-25))<1.5).visible===false;
    for(let i=0;i<71;i++)unit.update(.1,[],[]);
    const recovered=unit.gasStates();unit.reset();
    return {before,high,hit,disabled,hidden,recovered};
  });
  assert.equal(report.militaryGas.high,0,'airborne gas must descend before disabling ground units');
  assert.equal(report.militaryGas.hit,1,'settled gas reaches launcher on another street lane');
  assert.ok(report.militaryGas.disabled.find(v=>Math.abs(v.x-(-25))<1.5).gasTime>6.8);
  assert.equal(report.militaryGas.hidden,true,'gassed searchlight is disabled');
  assert.ok(report.militaryGas.recovered.length>0&&report.militaryGas.recovered.every(v=>v.gasTime===0),
    'recovered military units resume zero gas time');

  const fluidFire=await page.evaluate(()=>window.__DD_QA.stageFluidFire());
  assert.ok(fluidFire.ok,fluidFire.error);
  assert.deepEqual(fluidFire.result.metrics.fireSize,[128,192],
    'realistic fire texture has full 128x192 flow detail');
  assert.deepEqual(fluidFire.result.metrics.smokeSize,[96,128],
    'smoke uses a separately advected 96x128 turbulence map');
  assert.equal(fluidFire.result.metrics.textures,2,'fire and smoke use exactly two reusable streaming atlases');
  assert.equal(fluidFire.result.checksumChanged,true,
    'flame structure actually changes with time rather than stretching a painted silhouette');
  assert.equal(fluidFire.result.sharedFlameTexture,true,
    'cinematic effects use the same animated fire atlas');
  assert.equal(fluidFire.result.proceduralSkylineFire,!report.combustionPool.licensedAtlases,
    'skyscraper fire renderer matches the packaged CC0 flipbook versus procedural fallback');
  assert.ok(fluidFire.result.metrics.fireFrame>=fluidFire.result.initial.fireFrame+2,
    'time-stepped fire texture updates without allocating a new GPU map');
  report.fluidFire=fluidFire.result;
  assert.equal(report.startup.version, expected.version);
  assert.equal(report.startup.build, expected.build);
  assert.ok(report.startup.scene.drawCalls > 0);
  await shot('01-startup');
  // Exercise actual touch-pointer dispatch, not just a source-code assertion.
  const touchAim = await page.evaluate(() => {
    const canvas=document.querySelector('canvas');
    const rect=canvas.getBoundingClientRect();
    const move=at => {
      canvas.dispatchEvent(new PointerEvent('pointermove', {
        bubbles:true,pointerType:'touch',buttons:1,
        clientX:rect.left+rect.width*at,clientY:rect.top+rect.height*.5
      }));
      return {...window.__DD_QA.snap().aim};
    };
    return {left:move(.15),right:move(.85)};
  });
  assert.ok(Number.isFinite(touchAim.left.x)&&Number.isFinite(touchAim.right.x),
    'touch pointer raycast must yield finite coordinates');
  assert.ok(touchAim.left.x<touchAim.right.x,'touch drag must move the aim point horizontally');
  assert.ok([touchAim.left,touchAim.right].every(p=>p.x>=-94&&p.x<=94&&p.y>=2&&p.y<=64&&p.z===0),
    'touch aim must remain in the gameplay clamp bounds');
  report.touchAim=touchAim;

  assert.equal(report.startup.sourceSchool.visible, true);
  const exterior = await page.evaluate(() => window.__DD_QA.schoolExterior());
  assert.ok(exterior.ok, exterior.error);
  report.exterior = exterior.result;
  assert.deepEqual(report.exterior.slice(0, 4), Array(4).fill('school-brick'), 'outer masonry at former side gaps');
  assert.equal(report.exterior[4], null, 'rear stair opening remains clear');
  const damageViews = async label => {
    const capture = await page.evaluate(() => window.__DD_QA.schoolDamageView());
    assert.ok(capture.ok, capture.error);
    report[label] = capture.result.map(({name, metrics}) => ({name, metrics}));
    for (const {name, png} of capture.result) {
      await writeFile('qa-output/school-' + label + '-' + name + '.png', Buffer.from(png.split(',')[1], 'base64'));
    }
    return capture.result;
  };
  await page.locator('#graphics').selectOption('mobile');
  await page.locator('#start').click();
  await page.waitForFunction(() => window.__DD_QA.snap().active);
  const skipBtn = page.locator('#cinematic-skip');
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
    await page.locator('#cinematic-player').waitFor({state:'hidden'});
  }
  await page.evaluate(() => window.__DD_QA.cinematicStage('quiet'));
  await shot('02-playing');
  // Cinematic HUD removes only low-priority overlays; the game remains playable
  // and the player can restore the complete interface immediately.
  const cinematicBefore=await page.evaluate(()=>window.__DD_CINEMA_HUD?.snapshot());
  assert.equal(cinematicBefore?.enabled,false,'QA defaults to full HUD for existing legibility tests');
  assert.equal(cinematicBefore?.toggleVisible,true,'film/full toggle is available');
  await page.locator('#cinema-hud-toggle').click();
  const cinema=await page.evaluate(()=>{
   const visible=id=>{const e=document.getElementById(id);
    const s=getComputedStyle(e),r=e.getBoundingClientRect();
    return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0;};
   return {state:window.__DD_CINEMA_HUD.snapshot(),
    title:visible('hud-version'),chapter:visible('campaign-chapter-label'),
    build:visible('game-build'),instructions:getComputedStyle(document.querySelector('#bottom>div:first-child')).display,
    callBlock:visible('call-block'),pause:visible('pause'),cinemaButton:visible('cinema-hud-toggle'),
    gameCanvas:getComputedStyle(document.querySelector('canvas')).display!=='none'};
  });
  assert.equal(cinema.state.enabled,true,'film HUD activates');
  assert.equal(cinema.title,false,'redundant build/title hidden during cinematic play');
  assert.equal(cinema.chapter,false,'redundant chapter plaque hidden during cinematic play');
  assert.equal(cinema.build,false,'developer version hidden during cinematic play');
  assert.equal(cinema.instructions,'none','permanent help panel hidden during cinematic play');
  assert.ok(cinema.callBlock&&cinema.pause&&cinema.cinemaButton,'critical controls remain reachable');
  const radarClearance=await page.evaluate(()=>{
   const radar=document.getElementById('incoming-radar').getBoundingClientRect();
   const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
   const buttons=Array.from(document.querySelectorAll('#bottom button')).filter(e=>{
    const s=getComputedStyle(e),r=e.getBoundingClientRect();
    return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0;
   }).map(e=>{const r=e.getBoundingClientRect();
    return {id:e.id||e.textContent?.slice(0,28),left:r.left,right:r.right,top:r.top,bottom:r.bottom,
      overlapsRadar:overlaps(r,radar)}});
   const meter=document.getElementById('wind-meter').getBoundingClientRect();
   return {radar:{left:radar.left,right:radar.right,top:radar.top,bottom:radar.bottom},
    meter:{left:meter.left,right:meter.right,top:meter.top,bottom:meter.bottom},
    buttons,windOverlaps:buttons.some(b=>overlaps(b,meter))};
  });
  assert.ok(radarClearance.buttons.length>=4,'cinematic interface retains essential buttons');
  assert.ok(radarClearance.buttons.every(b=>!b.overlapsRadar),
    'all cinematic HUD controls must clear the right-side incoming radar: '+JSON.stringify(radarClearance));
  assert.equal(radarClearance.windOverlaps,false,
    'cinematic controls must also clear the left-side breath charge meter');
  report.cinematicHud={...cinema,radarClearance};
  await shot('02c-cinematic-hud');
  await page.keyboard.press('h');
  assert.equal(await page.evaluate(()=>window.__DD_CINEMA_HUD.snapshot().enabled),false,
   'H shortcut restores full HUD without restarting game');
  await page.keyboard.press('h');
  assert.equal(await page.evaluate(()=>window.__DD_CINEMA_HUD.snapshot().enabled),true,
   'H shortcut can re-enter cinematic mode');
  await page.locator('#cinema-hud-toggle').click();
  assert.equal(await page.evaluate(()=>window.__DD_CINEMA_HUD.snapshot().enabled),false,
   'on-screen toggle restores full HUD');
  const fullRadarClearance=await page.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};};
    const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    const radar=rect(document.getElementById('incoming-radar'));
    const hud=rect(document.getElementById('hud'));
    const buttons=Array.from(document.querySelectorAll('#bottom button')).filter(e=>{
      const s=getComputedStyle(e),r=e.getBoundingClientRect();
      return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0;
    }).map(e=>({id:e.id,rect:rect(e)}));
    return {radar,hud,overlaps:buttons.filter(e=>overlap(e.rect,radar)).map(e=>e.id)};
  });
  assert.ok(fullRadarClearance.radar.top>=fullRadarClearance.hud.bottom+8,
    '1024x576 full radar must clear health HUD: '+JSON.stringify(fullRadarClearance));
  assert.deepEqual(fullRadarClearance.overlaps,[],
    '1024x576 full radar must clear buttons: '+JSON.stringify(fullRadarClearance));
  report.fullRadarClearance=fullRadarClearance;
  await shot('02d-full-hud-radar');
  // Real 1024x576 screenshot: status must clear HUD health/lives, then wave clears status.
  const desktopAlerts = await page.evaluate(() => {
    const bounds = id => { const r = document.getElementById(id).getBoundingClientRect();
      return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}; };
    return {hud:bounds('hud'),power:bounds('power-status'),wave:bounds('toast'),warning:bounds('hunter-warning')};
  });
  assert.ok(desktopAlerts.power.top >= desktopAlerts.hud.bottom+4,
    '1024x576 interception status must clear the health/lives HUD: '+JSON.stringify(desktopAlerts));
  assert.ok(desktopAlerts.wave.top >= desktopAlerts.power.bottom+8,
    '1024x576 wave announcement must clear interception status: '+JSON.stringify(desktopAlerts));
  assert.ok(desktopAlerts.warning.top >= desktopAlerts.wave.bottom+8,
    'desktop warning must clear wave announcement: '+JSON.stringify(desktopAlerts));
  report.desktopAlerts={viewport:'1024x576',...desktopAlerts};
  // Force the live status panel to wrap more lines; this is a synthetic layout
  // fixture, not a change to gameplay or to the production status text.
  const previousPowerWidth=await page.evaluate(()=>{
    const el=document.getElementById('power-status'),previous=el.style.width;
    el.style.width='220px';return previous;
  });
  try {
    await page.waitForFunction(previousHeight=>{
      const r=id=>document.getElementById(id).getBoundingClientRect();
      return r('power-status').height>previousHeight &&
        r('toast').top>=r('power-status').bottom+8 &&
        r('hunter-warning').top>=r('toast').bottom+8;
    },desktopAlerts.power.bottom-desktopAlerts.power.top,{timeout:10000});
    report.desktopWrappedAlerts=await page.evaluate(()=>{
      const r=id=>{const b=document.getElementById(id).getBoundingClientRect();return {top:b.top,bottom:b.bottom,height:b.height};};
      return {syntheticWidth:true,power:r('power-status'),wave:r('toast'),warning:r('hunter-warning')};
    });
  } finally {
    await page.evaluate(width=>{document.getElementById('power-status').style.width=width;},previousPowerWidth);
  }
  await page.waitForFunction(()=>{
    const r=id=>document.getElementById(id).getBoundingClientRect();
    return r('toast').top>=r('power-status').bottom+8 &&
      r('hunter-warning').top>=r('toast').bottom+8;
  },undefined,{timeout:10000});
  await page.locator('canvas').first().screenshot({path:'qa-output/02-playing-scene.png'});

  // Reproduce the observed compact landscape HUD overlap at 848x480.
  // The wave announcement is synthetic DOM text for layout verification only;
  // it does not assert that wave 15 gameplay was reached.
  await page.setViewportSize({width:848,height:480});
  const compactAlertPrevious = await page.evaluate(() => {
    const toast = document.getElementById('toast');
    const warning = document.getElementById('hunter-warning');
    const previous = {toast:toast.textContent, warning:warning.textContent,
      opacity:warning.style.opacity, transition:warning.style.transition};
    toast.textContent = 'WAVE 15 · METEOR STORM';
    warning.textContent = 'HOSTILE AIRCRAFT';
    warning.style.transition = 'none';
    warning.style.opacity = '1';
    return previous;
  });
  try {
    const compactHud = await page.evaluate(() => {
      const ids = ['hud','power-status','model-status','campaign-chapter-label','toast','hunter-warning'];
      const boxes = Object.fromEntries(ids.map(id => {
        const rect = document.getElementById(id).getBoundingClientRect();
        return [id, {left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom}];
      }));
      const cards = Array.from(document.querySelectorAll('#hud > div'), element => {
        const rect = element.getBoundingClientRect();
        return {left:rect.left,right:rect.right,width:rect.width};
      });
      const bottomButtons = Array.from(document.querySelectorAll('#bottom button'))
        .filter(element => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return style.display!=='none' && style.visibility!=='hidden' && rect.width>0 && rect.height>0;
        }).map(element => {
          const rect = element.getBoundingClientRect();
          return {left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom};
        });
      const rect=e=>{const r=e.getBoundingClientRect();
        return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};};
      const radar=rect(document.getElementById('incoming-radar'));
      const touchButtons=Array.from(document.querySelectorAll('#mobile-actions button'))
        .filter(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();
          return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0;}).map(rect);
      return {boxes,cards,bottomButtons,radar,touchButtons};
    });
    const separated = (a,b) => a.bottom <= b.top+1 || b.bottom <= a.top+1 ||
      a.right <= b.left+1 || b.right <= a.left+1;
    for(const [a,b] of [
      ['hud','power-status'],['power-status','model-status'],
      ['model-status','campaign-chapter-label'],
      ['campaign-chapter-label','toast'],['toast','hunter-warning']
    ]) {
      assert.ok(separated(compactHud.boxes[a],compactHud.boxes[b]),
        '848x480 HUD overlap: '+a+' / '+b+' '+JSON.stringify(compactHud.boxes));
    }
    assert.ok(compactHud.bottomButtons.every(button => separated(compactHud.boxes['hunter-warning'],button)),
      '848x480 hostile-aircraft warning must not overlap visible menu buttons: '+JSON.stringify(compactHud));
    assert.ok(compactHud.cards.every(card => card.width>15 && card.left>=0 && card.right<=848),
      '848x480 top HUD cards must remain on-screen');
    assert.ok(compactHud.radar.top>=compactHud.boxes.hud.bottom+8 && compactHud.radar.right<=848,
      '848x480 radar must clear health HUD and remain on screen: '+JSON.stringify(compactHud));
    assert.ok([...compactHud.bottomButtons,...compactHud.touchButtons].every(b=>separated(b,compactHud.radar)),
      '848x480 full radar must clear menu and FIRE/GAS buttons: '+JSON.stringify(compactHud));
    report.compactHud={viewport:'848x480',syntheticAlert:true,...compactHud};
    await shot('02b-compact-hud-synthetic-alerts');
    await page.locator('#cinema-hud-toggle').click();
    try {
      const compactCinema=await page.evaluate(()=>{
        const rect=e=>{const r=e.getBoundingClientRect();
          return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};};
        const radar=rect(document.getElementById('incoming-radar'));
        const controls=Array.from(document.querySelectorAll('#bottom button,#mobile-actions button'))
          .filter(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();
            return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0;})
          .map(e=>({id:e.id,rect:rect(e)}));
        return {enabled:window.__DD_CINEMA_HUD.snapshot().enabled,radar,controls};
      });
      assert.equal(compactCinema.enabled,true,'compact cinematic toggle activates');
      assert.ok(compactCinema.controls.every(e=>separated(e.rect,compactCinema.radar)),
        '848x480 cinematic radar must clear touch/menu controls: '+JSON.stringify(compactCinema));
      report.compactCinematicRadar={viewport:'848x480',syntheticAlert:true,...compactCinema};
      await shot('02e-compact-cinematic-synthetic-alerts');
    } finally {
      await page.locator('#cinema-hud-toggle').click();
    }
  } finally {
    await page.evaluate(previous => {
      const toast = document.getElementById('toast');
      const warning = document.getElementById('hunter-warning');
      toast.textContent = previous.toast;
      warning.textContent = previous.warning;
      warning.style.opacity = previous.opacity;
      warning.style.transition = previous.transition;
    },compactAlertPrevious);
    await page.setViewportSize({width:1024,height:576});
  }

  report.browser = browser.version();
  // End-to-end ordinary-wave regression: Paulo must retain his world-space
  // position rather than silently returning to the school roof.
  const campaignBoundaries=await page.evaluate(()=>window.__DD_QA.campaignBoundaries());
  assert.deepEqual(campaignBoundaries.map(c=>c.start),[1,3,6,11,15],'integrated campaign retains evacuation and subsequent chapter openings');
  assert.ok(campaignBoundaries.slice(1).every(c=>c.previousIsChapterEnd),'every chapter opening has a recognized preceding boundary');
  report.campaignBoundaries=campaignBoundaries;
  const wavePosition=await page.evaluate(()=>{
    const qa=window.__DD_QA,initial=qa.start(4);
    if(!initial.ok)return initial;
    const moved=qa.move(31,23);
    if(!moved.ok)return moved;
    return qa.advanceOrdinaryWave();
  });
  assert.ok(wavePosition.ok,wavePosition.error);
  assert.equal(wavePosition.result.before.wave,4);
  assert.equal(wavePosition.result.after.wave,5);
  for(const axis of ['x','y','z'])assert.ok(
    Math.abs(wavePosition.result.after.dragon[axis]-wavePosition.result.before.dragon[axis])<.00001,
    'ordinary wave preserves Paulo '+axis+' world coordinate');
  report.ordinaryWaveDragonPosition=wavePosition.result;
  const rally=await page.evaluate(()=>{
    const qa=window.__DD_QA;
    const started=qa.start(4);
    return started.ok?qa.stageRallyLoop():started;
  });
  assert.ok(rally.ok,rally.error);
  assert.deepEqual(rally.result.held,{wave:4,between:0,count:1},
    'Rally waits for airborne threats without adding unscheduled meteors');
  assert.equal(rally.result.earned,6,'a live interception earns neighborhood support');
  assert.equal(rally.result.afterExcluded,6,'fragments and grounded rocks earn no support');
  assert.equal(rally.result.capped,100,'support respects the existing meter cap');
  assert.match(rally.result.countdown,/NEXT WAVE IN 3s/);
  assert.equal(rally.result.beforeAdvance,4);
  assert.equal(rally.result.afterAdvance,5,'Rally gives the integrated 2.4-second break once the air is clear');
  report.rallyLoop=rally.result;
  const distantCadence=await page.evaluate(()=>{
    const qa=window.__DD_QA;
    return [false,true].map(damaged=>{
      const started=qa.start(1);
      return started.ok?qa.stageDistantMeteorCadence(damaged):started;
    });
  });
  for(const sample of distantCadence){
    assert.ok(sample.ok,sample.error);
    assert.deepEqual(sample.result.before,{streak:3,strike:3,background:2.5,count:0},
      'restart restores the distant disaster timers and clears existing streaks');
    assert.equal(sample.result.after.count,1,'the production update spawns a distant meteor streak');
  }
  const [intactCadence,damagedCadence]=distantCadence.map(sample=>sample.result.after);
  assert.ok(damagedCadence.streak<intactCadence.streak && damagedCadence.strike<intactCadence.strike,
    'at the same wave, foreground destruction accelerates distant meteors and skyline strikes');
  report.distantMeteorCadence={intact:intactCadence,damaged:damagedCadence};
  const openingWaves=await page.evaluate(()=>{
    const qa=window.__DD_QA;
    return [1,2,3,4].map(w=>{
      const started=qa.start(w);
      return started.ok?qa.stageOpeningWave():started;
    });
  });
  for(const [index,sample] of openingWaves.entries()){
    assert.ok(sample.ok,sample.error);
    const {incoming,initialBudget,initialRoots,ticks,remainingAfterSpawn,layers,heldDuringSplit,advancedTo,settlement,escortActive,skyLift,skyScreenHeight,intact,damaged}=sample.result;
    const wave=index+1,plan=openingMeteorWave(wave);
    assert.equal(initialBudget+initialRoots,plan.count,'initial root budget wave '+wave);
    assert.equal(remainingAfterSpawn,0,'all scheduled roots emitted wave '+wave);
    assert.equal(ticks,initialBudget,'one scheduled root per spawn tick');
    assert.equal(incoming.length,plan.count);
    assert.ok(incoming.every(m=>m.opening&&!m.pickup&&m.falling&&m.offscreen&&!m.boss&&m.entryY>=330+2*m.size),
      'opening roots are real falling orbital threats, above the street view');
    if(wave===1){
      assert.deepEqual(incoming.map(m=>({size:m.size,kind:m.kind,massive:m.massive,colossus:m.colossus})),
        [0,1,2,3,4,5].map(i=>{const cfg=getWave1SpawnConfig(i);return {size:cfg.size,kind:cfg.kind,massive:cfg.isMassive,colossus:cfg.colossus};}),
        'wave one preserves the scripted colossus, twins and barrage');
    }else{
      assert.ok(incoming.every(m=>['iron','molten','flaming','stone'].includes(m.kind)&&m.size>=1.1&&m.size<=12),
        'later opening waves use the integrated mixed size/material distribution');
    }
    for(const m of incoming){
      const expected=m.fastImpact?'fast':plan.kind==='flaming'||m.kind==='flaming'?'flaming':m.kind==='molten'||m.massive?'molten':'other';
      assert.equal(m.material,expected,'opening material matches actual integrated spawn path');
    }
    // Check every production split against the independently imported tier
    // policy, accounting for the shared live-rock budget and jitter range.
    assert.equal(layers.length,4);
    let total=incoming.length;
    for(const [generation,layer] of layers.entries()){
      assert.equal(layer.splits.length,total,'all prior-generation parents handled');
      for(const {parent,beforeCount,afterCount,children} of layer.splits){
        const expected=meteorSplitPlan({size:parent.size,isMassive:parent.massive,colossus:parent.colossus},beforeCount);
        assert.equal(children.length,Math.min(expected.count,MAX_PLAYABLE_METEORS-beforeCount));
        assert.equal(afterCount,beforeCount+children.length);
        assert.ok(afterCount<=MAX_PLAYABLE_METEORS);
        for(const child of children){
          assert.equal(child.generation,generation+1);
          assert.equal(child.kind,parent.kind==='stone'?'stone':'molten');
          assert.ok(child.falling&&child.size<parent.size&&child.size>=expected.size*.94-1e-8&&child.size<=expected.size*1.04+1e-8);
        }
      }
      total=layer.count;
      assert.ok(total<=MAX_PLAYABLE_METEORS);
    }
    assert.equal(total,0,'terminal fragments become particles, not more active rocks');
    assert.ok(heldDuringSplit);
    assert.ok(sample.result.hitRoof&&sample.result.hitGround);
    if(wave===2){
      assert.equal(advancedTo,2,'chapter boundary waits for settlement');
      assert.deepEqual(settlement,{active:true,nextWave:3});
    }else if(wave===3){
      assert.equal(escortActive,true,'evacuation escort remains active');
      assert.equal(advancedTo,3,'opening meteor clear must not skip the escort mission');
      assert.equal(settlement.active,false);
    }else{
      assert.equal(advancedTo,wave+1,'ordinary opening wave advances after rocks clear');
      assert.equal(settlement.active,false);
    }
    assert.ok(Math.abs(skyLift-skyScreenHeight)<.001);
    for(const key of ['fireChance','mushroomChance','scale'])assert.ok(damaged[key]>intact[key]);
  }
  const skyfallCapture=openingWaves[3].result.png;
  assert.match(skyfallCapture,/^data:image\/png;base64,/);
  await writeFile('qa-output/02f-skyfall-wave-4.png',Buffer.from(skyfallCapture.split(',')[1],'base64'));
  report.openingWaves=openingWaves.map(({result:{png,...result}})=>result);
  // These tests fire a real player projectile through update(), rather than
  // invoking fragmentMeteor() directly; the second small rock is outside the shot.
  const liveInterceptions=await page.evaluate(()=>{
    const qa=window.__DD_QA;
    return [[.7,true],[1.4,false],[2.4,false],[3.2,false]].map(([size,fringe])=>{
      const started=qa.start(size>2?3:1);
      return started.ok?qa.stagePlayerInterception(size,fringe):started;
    });
  });
  for(const sample of liveInterceptions)assert.ok(sample.ok,sample.error);
  const [smallHit,mediumHit,upperMediumHit,largeHit]=liveInterceptions.map(sample=>sample.result);
  report.playerInterceptions={small:smallHit,medium:mediumHit,upperMedium:upperMediumHit,large:largeHit};
  for(const hit of [smallHit,mediumHit,upperMediumHit,largeHit]){
    const context=JSON.stringify(hit);
    assert.equal(hit.playerShots,1,'one real dragon fireball fired: '+context);
    assert.ok(hit.directRemoved&&hit.rootHP<=0&&hit.intercepts>=1,'player must actually intercept the airborne target: '+context);
    assert.ok(hit.particlesEnabled&&hit.shrapnel>0,'real player hits produce flaming debris: '+context);
    const policy=meteorSplitPlan({size:hit.size},0);
    assert.equal(hit.fragments.length,policy.count,'binary split policy: '+context);
    assert.ok(hit.fragments.every(m=>m.opening&&m.size>=policy.size*.94-1e-8&&m.size<=policy.size*1.04+1e-8));
  }
  assert.equal(smallHit.fringeRemoved,true,
    'nearby small meteor dies from peripheral player shockwave without direct shot contact');
  assert.ok(smallHit.intercepts>=2,'both small rocks intercepted');
  assert.ok(largeHit.fragments.every(m=>m.kind==='molten'&&m.burning),
    'flaming opening root releases molten medium fragments');
  const moltenStructure=await page.evaluate(()=>{
    const qa=window.__DD_QA;
    const started=qa.start(3);
    return started.ok?qa.stageMoltenStructuralImpact():started;
  });
  assert.ok(moltenStructure.ok,moltenStructure.error);
  const structural=moltenStructure.result;
  report.moltenStructuralImpact=structural;
  assert.equal(structural.harmlessPressure,0,'terminal fragments do not damage buildings');
  assert.equal(structural.harmlessSchool,0,'terminal fragments do not damage school health');
  assert.ok(structural.ordinaryPressure>0,'ordinary damaging meteor produces structural pressure: '+JSON.stringify(structural));
  assert.ok(Math.abs(structural.moltenPressure/structural.ordinaryPressure-1.35)<.001,
    'opening molten contact increases structural pressure by 35%: '+JSON.stringify(structural));
  assert.equal(structural.expectedSchoolBudget,.05,'small damaging meteor has five-percent school budget');
  for(const value of [structural.ordinarySchool,structural.moltenSchool])
    assert.ok(Math.abs(value-structural.expectedSchoolBudget)<1e-9,'school health follows size budget independently of heat: '+JSON.stringify(structural));
  const shootability=await page.evaluate(()=>{
    const qa=window.__DD_QA;
    return [[.05,false,false],[.2,false,false],[.44,false,false],[.8,true,false],[.44,false,true]].map(([roll,edge,fast])=>{
      const started=qa.start(4);
      return started.ok?qa.stageMeteorShootability(roll,edge,false,fast):started;
    });
  });
  for(const sample of shootability)assert.ok(sample.ok,sample.error);
  const [splitter,molten,flaming,edgeStone,fastImpact]=shootability.map(sample=>sample.result);
  report.meteorShootability={splitter,molten,flaming,edgeStone,fastImpact};
  assert.deepEqual([splitter.kind,molten.kind,flaming.kind,edgeStone.kind],['iron','molten','flaming','stone']);
  for(const ordinary of [splitter,molten,flaming,edgeStone]){
    assert.equal(ordinary.fastImpact,false);
    assert.equal(ordinary.removed,true,'ordinary '+ordinary.kind+' meteor is destroyable by fire');
  }
  assert.ok(splitter.splitter&&splitter.firstHitHP<splitter.initialHP&&splitter.removed&&splitter.finalHP<=0&&splitter.intercepts>=1&&splitter.fragments===2,
    'large iron rock is intercepted and releases two medium fragments: '+JSON.stringify(splitter));
  assert.equal(fastImpact.fastImpact,true);
  assert.equal(fastImpact.fastMaterial,true);
  assert.equal(flaming.fastMaterial,false);
  assert.equal(fastImpact.kind,'flaming');
  assert.equal(fastImpact.size,flaming.size);
  assert.ok(fastImpact.speed>flaming.speed*1.5,'the fast impact class is faster than ordinary flaming meteors');
  assert.ok(fastImpact.removed&&fastImpact.firstHitHP<fastImpact.initialHP,
    'the fast flaming foreground meteor is also destroyable by fire');
  const unopposedFastImpact=await page.evaluate(()=>{
    const qa=window.__DD_QA;
    const started=qa.start(4);
    return started.ok?qa.stageMeteorShootability(.44,false,true,true):started;
  });
  assert.ok(unopposedFastImpact.ok,unopposedFastImpact.error);
  report.meteorShootability.unopposedFastImpact=unopposedFastImpact.result;
  const landed=unopposedFastImpact.result;
  assert.ok(landed.fastImpact&&landed.settledOnImpact&&landed.schoolOwner&&landed.schoolStrikes>0&&Math.abs(landed.crunchBudget-.05)<1e-8&&Math.abs(landed.crunchDamageDealt-.05)<1e-8,
    'fast damaging meteor contacts school, carves roof, spends exactly its five-percent budget and settles: '+JSON.stringify(landed));
  assert.ok(landed.schoolFireDamage>=0&&landed.schoolFireDamage<=.0075*landed.impactTicks/60+1e-8,'secondary fire damage obeys its independent time cap');
  assert.ok(Math.abs(landed.schoolHealthDamage-landed.crunchDamageDealt-landed.schoolFireDamage)<1e-8,'direct impact and secondary fire fully account for school health loss: '+JSON.stringify(landed));
  const restoredWave=await page.evaluate(()=>window.__DD_QA.start(1));
  assert.ok(restoredWave.ok,restoredWave.error);
  assert.equal(restoredWave.result.active,true,'QA reset must start active gameplay');
  assert.equal(restoredWave.result.paused,false,'QA reset must close the auto-opened chapter cinematic');
  const before = await snap();
  await page.waitForFunction(n=>window.__DD_QA.snap().frameTimes.frames>=n+2,before.frameTimes.frames,{timeout:45000});
  await page.keyboard.down('KeyD');
  try {
    await page.waitForFunction(x => window.__DD_QA.snap().dragon.x > x + 4, before.dragon.x);
  } finally {
    await page.keyboard.up('KeyD');
  }
  await page.waitForFunction(() => window.__DD_QA.snap().dragon.z > 12);
  await page.evaluate(() => window.__DD_QA.move(57, 12));
  await page.waitForFunction(() => window.__DD_QA.snap().camera.scroll > 15);
  const right = await snap();
  await shot('03-pan-right');
  await page.evaluate(() => window.__DD_QA.move(-57, 12));
  await page.waitForFunction(() => window.__DD_QA.snap().camera.scroll < -15);
  const left = await snap();
  await shot('04-pan-left');
  for (const {camera} of [right, left]) {
    assert.ok(Math.abs(camera.skylineOffset - camera.scroll * .62) < .01);
    assert.equal(camera.perspective, true);
    assert.ok(Math.abs(camera.foregroundOffset + camera.scroll * .035) < .01);
    assert.deepEqual(camera.streetOrigins, before.camera.streetOrigins, 'street and neighborhood stay anchored during pans');
  }
  report.movement = {before: before.dragon, right: right.camera, left: left.camera};
  await page.waitForFunction(n => window.__DD_QA.snap().frameTimes.frames >= n + 4, left.frameTimes.frames, {timeout: 60000});
  report.performance = await page.evaluate(() => ({
    live: window.__DD_GAME_METRICS, frameHealth: window.__DD_FRAME_HEALTH.summary(),
    scene: window.__DD_QA.snap().scene,
  }));
  assert.ok(report.performance.live?.fps > 0);

  await page.evaluate(() => window.__DD_QA.move(0, 12));
  await page.waitForFunction(() => Math.abs(window.__DD_QA.snap().camera.scroll) < .05);
  report.recenteredScroll=(await snap()).camera.scroll;
  const intact = await damageViews('intact');
  const staged = await page.evaluate(() => window.__DD_QA.stageSchoolMeteor());
  assert.ok(staged.ok, staged.error);
  report.schoolMeteorContact=staged.result;
  assert.equal(staged.result.owner,'school','real meteor must be routed to school owner: '+JSON.stringify({ticks:staged.result.ticks,target:staged.result.target,roofY:staged.result.roofY}));
  assert.ok(staged.result.settled&&staged.result.strikes>0,'real school meteor carves and settles: '+JSON.stringify({ticks:staged.result.ticks,strikes:staged.result.strikes,damage:staged.result.healthDamage}));
  assert.ok(Math.abs(staged.result.healthDamage-staged.result.budget)<1e-8&&Math.abs(staged.result.crunchDamageDealt-staged.result.budget)<1e-8,'one real meteor spends its bounded school budget exactly once');
  report.impact = await snap();
  assert.ok(report.impact.schoolDamage > 0);
  assert.ok(report.impact.schoolReconstruction.damaged > 0);
  assert.ok(report.impact.schoolReconstruction.detached > 0);
  assert.equal(report.impact.sourceSchool.visible, true);
  await shot('05-school-impact');
  const partial = await damageViews('partial');
  const visualChange = await page.evaluate(async ([before, after]) => {
    const canv = document.createElement('canvas');
    const ctx = canv.getContext('2d', {willReadFrequently: true});
    const decode = async png => {
      const img = new Image();
      img.src = png;
      await img.decode();
      canv.width = img.width;
      canv.height = img.height;
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height).data;
    };
    const a = await decode(before), b = await decode(after);
    let changed = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]) > 30) changed++;
    }
    return changed / (a.length / 4);
  }, [intact[0].png, partial[0].png]);
  report.partialChangedFraction = visualChange;
  assert.ok(visualChange > .0003 && visualChange < .15, 'impact changes a localized visible area');
  assert.ok(report.impact.schoolReconstruction.attached > report.impact.schoolReconstruction.detached);
  assert.ok(report.impact.schoolReconstruction.byMaterial.glass > 0);
  assert.ok(report.impact.schoolReconstruction.byMaterial.facade > 0);
  // Exercise street-façade support bindings in isolation: individual signs,
  // trim and windows must disappear when their structural wall detaches,
  // without requiring the whole building to reach a global damage threshold.
  report.streetFacadeBindings=await page.evaluate(async()=>{
    const THREE=await import('three');
    const {createBroadStreetReferenceFacades}=await import('./src/rendering/broad-street-reference.js');
    const scene=new THREE.Scene();
    const sections=Array.from({length:3},(_,floor)=>({
      original:{position:new THREE.Vector3(10,2+floor*4,2)},
      state:'attached'
    }));
    const building={name:'south-cream-rowhouse',x:10,w:8,h:12,front:2,
      stories:3,damage:0,sections};
    const reference=createBroadStreetReferenceFacades(scene,[building]);
    reference.update();
    const intact=reference.snapshots()[0];
    for(const part of sections)part.state='falling';
    reference.update();
    const unsupported=reference.snapshots()[0];
    for(const part of sections)part.state='attached';
    reference.update();
    const restored=reference.snapshots()[0];
    reference.setExternalFacade(building.name,true);
    const external=reference.snapshots()[0];
    scene.remove(reference.root);
    return {intact,unsupported,restored,external};
  });
  assert.ok(report.streetFacadeBindings.intact.decorations>=3,
    'sample street facade contains several support-bound decorations');
  assert.equal(report.streetFacadeBindings.intact.unsupportedVisible,0);
  assert.equal(report.streetFacadeBindings.unsupported.visible,true,
    'partial structural damage preserves the remaining facade group');
  assert.ok(report.streetFacadeBindings.unsupported.unsupported>0,
    'all unsupported sign, trim and facade segments are accounted for');
  assert.equal(report.streetFacadeBindings.unsupported.unsupportedVisible,0,
    'no unsupported decorative mesh floats after structural detachment');
  assert.equal(report.streetFacadeBindings.restored.unsupportedVisible,0,
    'restored structural support permits intact facade attachment');
  assert.equal(report.streetFacadeBindings.external.visible,false,
    'external-source facades remain authoritative when enabled');
  const collapse = await page.evaluate(() => window.__DD_QA.hitSchool(100));
  assert.ok(collapse.ok, collapse.error);
  report.collapse = collapse.result;
  assert.equal(report.collapse.sourceSchool.visible, false);
  assert.equal(report.collapse.schoolReconstruction.collapsing, true);
  assert.equal(report.collapse.schoolDamage, 1);
  assert.equal(report.collapse.active, false);
  assert.equal(report.collapse.schoolReconstruction.attached, 0);
  // Exercise the production update loop at fixed simulation steps. CI software
  // rendering can take several wall-clock seconds to produce a single frame.
  const settle = await page.evaluate(() => {
    const qa = window.__DD_QA;
    for (let i = 0; i < 20; i++) {
      const step = qa.motionStep(.25);
      if (!step.ok) return step;
    }
    return {ok: true, result: qa.snap()};
  });
  assert.ok(settle.ok, settle.error);
  report.collapseSettlement = settle.result;
  assert.equal(settle.result.active, false, 'collapse presentation must not reactivate gameplay');
  assert.equal(settle.result.schoolDamage, 1, 'collapse presentation preserves total damage');
  assert.equal(settle.result.score, report.collapse.score, 'collapse presentation cannot change score');
  assert.equal(settle.result.wave, report.collapse.wave, 'collapse presentation cannot advance campaign');
  assert.equal(settle.result.schoolReconstruction.falling, 0, 'collapse settles within five simulation seconds');
  report.settled = await snap();
  assert.equal(report.settled.schoolReconstruction.rubble, report.settled.schoolReconstruction.parts);
  assert.ok(Object.values(report.settled.schoolReconstruction.byMaterial).every(count => count > 0));
  const rubble = await damageViews('total-collapse');
  report.collapseViews=rubble.map(({name,metrics})=>({name,metrics}));
  for (const [index, {metrics}] of rubble.entries()) {
    assert.ok(intact[index].metrics.upperPixels > 100, 'intact silhouette visible');
    if (rubble[index].name !== 'corner-damage') {
      assert.equal(metrics.upperPixels, 0, 'no standing silhouette above mid-building');
    }
    // RC172 deliberately replaced flat rubble with a volumetric 2.4 m mound.
    // The strict settlement and standing-silhouette assertions remain independent.
    assert.ok(Number.isFinite(metrics.max[1]) && metrics.max[1] > 0 && metrics.max[1] <= 2.4,
      'visible volumetric rubble stays within 2.4 m: '+metrics.max[1]);
    assert.ok(metrics.min[1]<0, 'collapsed basement contains rubble');
    assert.ok(metrics.triangles > 0, 'rubble remains in the rendered scene');
  }
  await page.waitForFunction(frames => window.__DD_QA.snap().frameTimes.frames >= frames + 2,
    report.settled.frameTimes.frames);
  assert.equal((await snap()).schoolReconstruction.rubble, report.settled.schoolReconstruction.rubble);
  // Exercise the real result-screen UI, not just the QA reset bridge.
  const priorDifficulty=report.collapse.campaignSettings.difficulty;
  await page.locator('#settings-again').click();
  await page.locator('#dd-modal-difficulty').selectOption('easy');
  await page.locator('#dd-modal-start-wave').evaluate(el=>{
    el.value='2';el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await page.locator('#dd-settings-close-btn').click();
  await page.locator('#again').click();
  report.replay=await snap();
  assert.equal(report.replay.active,true);
  assert.equal(report.replay.wave,2);
  assert.deepEqual(report.replay.campaignSettings,{startWave:2,difficulty:'easy'});
  assert.equal(report.replay.hp,100);
  assert.equal(report.replay.sourceSchool.visible,true);
  assert.equal(report.replay.schoolReconstruction.damaged,0);
  await page.locator('#settings-btn').click();
  await page.locator('#dd-modal-difficulty').selectOption(priorDifficulty);
  await page.locator('#dd-settings-close-btn').click();
  const reset = await page.evaluate(() => window.__DD_QA.start(1));
  assert.ok(reset.ok, reset.error);
  assert.equal(reset.result.sourceSchool.visible,true);
  assert.equal(reset.result.sourceSchool.strikes,0);
  assert.equal(reset.result.sourceSchool.damageMask.strikes,0);
  assert.equal(reset.result.sourceSchool.damageMask.dirtyCells,0);
  assert.equal(reset.result.schoolReconstruction.damaged,0);
  assert.equal(reset.result.schoolReconstruction.falling,0);
  assert.equal(reset.result.schoolReconstruction.rubble,0);
  assert.equal(reset.result.wave,1);
  assert.equal(reset.result.campaignSettings.difficulty,priorDifficulty);
  const dusk = await page.evaluate(() => {
    const qa = window.__DD_QA;
    qa.start(4);
    qa.cinematicStage('quiet');
    qa.move(-29, 34);
    return qa.qaSettleAtmosphere();
  });
  assert.ok(dusk.ok, dusk.error);
  const duskFrames = (await snap()).frameTimes.frames;
  await page.waitForFunction(n => window.__DD_QA.snap().frameTimes.frames > n, duskFrames);
  report.dusk = dusk.result;
  await shot('06-north-broad-dusk');
  await page.locator('canvas').first().screenshot({path:'qa-output/06-dusk-scene.png'});
  report.skylineCamera=await skylineShot('06-skyline-intact');
  const intactEmission=await page.evaluate(()=>window.__DD_QA.sampleSkylineEmissive());
  assert.ok(intactEmission.ok,intactEmission.error);
  assert.equal(intactEmission.result.collapse,0,'intact skyline tower has no structural collapse');
  const intactValues=intactEmission.result.samples.map(s=>s.emissive);
  assert.ok(intactValues.every(Number.isFinite),'intact skyline emission is finite');
  assert.ok(intactValues[0]>0,'dusk skyline has nonzero emissive windows');
  assert.ok(Math.max(...intactValues)-Math.min(...intactValues)<1e-10,
   'intact tower emissive windows stay steady across animation times');
  report.intactSkylineEmission=intactEmission.result;
  const towerImpact = await page.evaluate(() => window.__DD_QA.stageSkylineStrike());
  assert.ok(towerImpact.ok, towerImpact.error);
  assert.equal(towerImpact.result.landmark, 'comcast-technology');
  assert.ok(towerImpact.result.afterDamage > towerImpact.result.beforeDamage, 'individual tower strike adds visual damage');
  assert.equal(towerImpact.result.flashVisible, true, 'landmark impact flash is displayed');
  assert.equal(towerImpact.result.flashParentStable,true,
   'impact flash is independent of shrinking tower');
  assert.ok(towerImpact.result.flashWorldPosition.every(Number.isFinite),
   'impact flash has a finite world-space contact position');
  assert.ok(Math.hypot(...towerImpact.result.flashWorldPosition.map((v,i)=>v-towerImpact.result.worldPosition[i]))<1e-4,
   'impact flash appears exactly at the reported meteor contact position');
  assert.ok(towerImpact.result.flashOpacity > 0, 'landmark impact flash has positive opacity');
  assert.equal(towerImpact.result.smokeVisibleImmediately,true,
   'landmark smoke is visible during the impact event, before the next animation update');
  assert.equal(towerImpact.result.smokeVisible,true,'landmark smoke remains visible after impact');
  assert.equal(towerImpact.result.fireVisible,true,'landmark burns visibly after impact');
  assert.equal(towerImpact.result.secondaryBurnSites.length,9,
    'nine pooled contacts form an uneven set of damaged facade openings');
  const ignitionTimes=towerImpact.result.secondaryBurnSites.map(site=>site.ignitedAt);
  assert.ok(ignitionTimes.every(Number.isFinite)&&
    ignitionTimes[4]===Math.min(...ignitionTimes)&&
    Math.max(...ignitionTimes)-Math.min(...ignitionTimes)>17,
    'licensed facade flames propagate from one immediate contact into nearby bays over 18+ seconds');
  const fireXs=towerImpact.result.secondaryBurnSites.map(site=>site.position[0]);
  assert.ok(Math.max(...fireXs)-Math.min(...fireXs)>5,
    'multi-window combustion spans distinct physical bays rather than one narrow torch');
  assert.ok(towerImpact.result.secondaryBurnSites.every(site=>site.active&&site.width>.5&&site.width<2&&site.position.every(Number.isFinite)),
    'sources are small finite window openings');
  const burnRatios=towerImpact.result.secondaryBurnSites.map(site=>site.renderWidth/site.width);
  const burnHeightRatios=towerImpact.result.secondaryBurnSites.map(site=>site.renderHeight/site.height);
  assert.ok(burnRatios.every(Number.isFinite)&&burnHeightRatios.every(Number.isFinite)&&
    burnRatios.every(r=>r>1.15&&r<2.2)&&burnHeightRatios.every(r=>r>1.17&&r<2.7),
    'licensed fire remains finite and window-scale, not an oversized ribbon: '+JSON.stringify({burnRatios,burnHeightRatios}));
  assert.equal(burnRatios.filter(r=>r>=1.85).length,3,'three hero fire sources');
  assert.equal(burnRatios.filter(r=>r>=1.45&&r<1.85).length,3,'three medium fire sources');
  assert.equal(burnRatios.filter(r=>r<1.45).length,3,'three small broken-window fires');
  assert.ok([4,6,8].every(i=>burnHeightRatios[i]>2.15)&&
    [0,2,7].every(i=>burnHeightRatios[i]<1.6),
    'irregular window contacts have distinct tall and small CC0 flame sheets');
  const budget=towerImpact.result.skylineBurnBudget.combustion;
  assert.equal(budget.capacity,81);
  assert.ok(budget.active>=1&&budget.active<=9,
    'multi-floor fire begins with an immediate ignition and reserves eight staggered later sources');
  assert.equal(budget.drawCalls,4);
  assert.equal(budget.textures,report.combustionPool.licensedAtlases?2:0,
    'landmark fire is rendered from two shared licensed atlases when bundled');
  assert.equal(budget.smokeCapacity,486);assert.equal(budget.flameCapacity,243);
  assert.ok(towerImpact.result.fireSize[0]<2,'no oversized central sprite remains');
  assert.equal(towerImpact.result.scorchVisible,true,'meteor impact leaves a visible facade mark');
  assert.ok(towerImpact.result.scorchOpacity>0,'facade damage mark has positive opacity');
  assert.ok(towerImpact.result.worldPosition?.every(Number.isFinite), 'landmark impact position is finite');
  report.landmarkImpact = towerImpact.result;
  await shot('06-landmark-strike');
  await skylineShot('06-skyline-strike');
  // A second, close skyline camera provides inspectable real pixels of the
  // tower's upper fire; the wide shot alone crops this region behind blocks.
  const closeFireCamera=await skylineShot('06-skyline-fire-close',true);
  assert.ok(closeFireCamera.z<report.skylineCamera.z-100,
    'focused skyline fire camera is substantially closer than the city-wide view');
  assert.equal(closeFireCamera.fireVisible,true,'focused skyline shot contains an active tower fire');
  assert.ok(closeFireCamera.fireNdc.every(Number.isFinite) &&
    Math.abs(closeFireCamera.fireNdc[0])<.7 &&
    Math.abs(closeFireCamera.fireNdc[1])<.7,
    'the close-up diagnostic camera must actually frame the burning skyscraper');
  report.skylineFireCloseCamera=closeFireCamera;
  // Skyline art rule: even a catastrophic strike NEVER collapses a landmark.
  // Repeated hits leave smoke, fire and scorch while the silhouette survives.
  const standingTower=await page.evaluate(()=>window.__DD_QA.stageSkylineCollapse());
  assert.ok(standingTower.ok,standingTower.error);
  assert.equal(standingTower.result.collapse,0,'skyline remains upright at full damage');
  assert.equal(standingTower.result.towerScaleY,1,'damaged skyscraper retains full height');
  assert.equal(standingTower.result.ruinVisible,false,'no distant skyscraper demolition rubble');
  assert.equal(standingTower.result.fallActive,false,'skyscraper falling animation never starts');
  assert.equal(standingTower.result.smokeVisible,true,'smoke survives severe distant hits');
  assert.equal(standingTower.result.fireVisible,true,'fire burns on a standing skyscraper');
  assert.equal(standingTower.result.smokeParentStable,true,'persistent smoke lives in world space');
  assert.equal(standingTower.result.flashParentStable,true,'impact flash has stable parent');
  for(let i=0;i<3;i++){
   assert.ok(Math.abs(standingTower.result.flashWorldAfter[i]-
     standingTower.result.flashWorldBefore[i])<1e-5,
     'meteor contact point does not move when health damage increases');
   assert.ok(Math.abs(standingTower.result.smokeWorldAfter[i]-
     standingTower.result.smokeWorldBefore[i])<1e-5,
     'tower smoke anchor remains fixed when health damage increases');
  }
  for(let i=0;i<3;i++)assert.ok(
   Math.abs(standingTower.result.smokeWorldScale[i]-towerImpact.result.smokeWorldScale[i])<.001,
   'smoke retains scale as skyline damage grows');
  const damagedEmission=await page.evaluate(()=>window.__DD_QA.sampleSkylineEmissive());
  assert.ok(damagedEmission.ok,damagedEmission.error);
  assert.equal(damagedEmission.result.collapse,0,'distant electrical damage never reduces tower height');
  const damagedValues=damagedEmission.result.samples.map(v=>v.emissive);
  assert.ok(damagedValues.every(Number.isFinite),'damaged standing tower emission finite');
  assert.ok(Math.max(...damagedValues)-Math.min(...damagedValues)>.002,
   'repeated meteor strikes cause bounded electrical flicker');
  report.damagedSkylineEmission=damagedEmission.result;
  report.skylineStanding=standingTower.result;
  await skylineShot('06-skyline-standing-fire');
  await skylineShot('06-skyline-standing-fire-close',true);
  const beforeIdle=await page.evaluate(()=>window.__DD_QA.skylineFallState());
  const aftermathStep=await page.evaluate(()=>window.__DD_QA.advanceSkylineFall(4));
  assert.ok(aftermathStep.ok,aftermathStep.error);
  assert.equal(aftermathStep.result.fallElapsed,0,'no skyscraper collapse timeline runs');
  const aftermath=await page.evaluate(()=>window.__DD_QA.skylineFallState());
  assert.ok(aftermath.ok,aftermath.error);
  assert.equal(aftermath.result.towerScaleY,1,'tower stays standing through the aftermath');
  assert.equal(aftermath.result.ruinVisible,false,'tower has no fallen facade panels');
  assert.equal(aftermath.result.impactVisible,false,'short impact flash expires');
  assert.equal(aftermath.result.fireVisible,true,'persistent skyscraper fires survive flash');
  assert.equal(aftermath.result.smokeVisible,true,'persistent smoke survives flash');
  assert.equal(aftermath.result.scorchVisible,true,'facade scorch survives flash');
  const smokeMotion=Math.hypot(...aftermath.result.smokeWorldPosition.map((v,i)=>
   v-beforeIdle.result.smokeWorldPosition[i]));
  assert.ok(smokeMotion<.001,'GPU plume source remains attached to its opening');
  assert.ok(aftermath.result.combustionClock>beforeIdle.result.combustionClock,'GPU advection clock advances while source stays fixed');
  report.skylineAftermath=aftermath.result;
  await skylineShot('06-skyline-smoke-aftermath');
  report.skylineDetailCamera=await skylineShot('06-skyline-close-aftermath',true);
  await shot('06-landmark-standing');
  await page.evaluate(()=>{window.__DD_QA.start(7);window.__DD_QA.cinematicStage('quiet');return window.__DD_QA.qaSettleAtmosphere();});
  const skylineReset=await page.evaluate(()=>window.__DD_QA.skylineFallState());
  assert.ok(skylineReset.ok,skylineReset.error);
  assert.equal(skylineReset.result.fallActive,false,'restart resets skyline falling state');
  assert.equal(skylineReset.result.ruinVisible,false,'restart hides skyline rubble');
  report.skylineReset=skylineReset.result;
  {
  const backgroundCollapse=await page.evaluate(()=>window.__DD_QA.stageDistantBuildingCollapse());
  assert.ok(backgroundCollapse.ok,backgroundCollapse.error);
  const {id,intact:backgroundIntact,falling:backgroundFalling,settled:backgroundSettled,
    flightBudget,settledBudget,idleBudget,before:beforeCollapse,flight:flightCollapse,after:afterCollapse}=backgroundCollapse.result;
  assert.equal(backgroundIntact.rubbleCount,0,'an intact distant building has no visible facade debris');
  assert.ok(backgroundIntact.damage>0&&backgroundIntact.damage<1&&backgroundIntact.smoking&&Math.abs(backgroundIntact.height-backgroundIntact.originalHeight)<.001,
    'the first distant hit creates smoke while the building stays standing');
  assert.equal(backgroundIntact.visibleFloors,0,
    'intact distant rowhouses do not render exposed interiors');
  assert.equal(backgroundIntact.visibleFracturePanels,0,
    'undamaged facades do not display broken wall fragments');
  assert.ok(backgroundFalling.visibleFloors>=2 &&
    backgroundFalling.floorElevations.every(Number.isFinite),
    'mid-distance building exposes multiple bounded interior floor slabs while collapsing');
  assert.ok(backgroundFalling.visibleFracturePanels>=1 &&
    backgroundFalling.fracturePanelHeights.every(h=>Number.isFinite(h)&&h>.1),
    'failing distant masonry opens into recognizable broken wall panels');
  assert.ok(backgroundSettled.visibleFloors>=1 &&
    backgroundSettled.floorElevations.every(y=>y>=0&&y<backgroundIntact.originalHeight*.25),
    'damaged floor layers compress into the grounded remaining shell');
  assert.ok(backgroundSettled.visibleFracturePanels>=1,
    'standing masonry shards remain visible among settled rubble');
  assert.ok(backgroundFalling.fall>0&&backgroundFalling.fall<1&&backgroundFalling.height<backgroundIntact.height,
    'repeated hits animate the actual instanced building down toward the ground');
  assert.ok(backgroundSettled.fall===1&&backgroundSettled.height<backgroundFalling.height&&backgroundSettled.height>0&&backgroundSettled.smoking,
    'the collapsed shell persists as low rubble with smoke');
  assert.ok(backgroundFalling.rubbleCount>=8,'mid-distance houses eject structural roof and masonry fragments');
  assert.ok(backgroundFalling.largeParticleCount>=10,
    'background impact emits larger GPU masonry flecks');
  assert.ok(backgroundFalling.smallParticleCount>=30,
    'background impact emits numerous small screen-facing particles');
  assert.equal(backgroundSettled.largeParticleCount,0,'large particles disappear after settlement');
  assert.equal(backgroundSettled.smallParticleCount,0,'small particles disappear after settlement');
  assert.equal(flightBudget.airborneParticleDrawCalls,2,
    'all active house debris uses only two shared GPU point-cloud draw calls');
  assert.equal(flightBudget.particleCapacity,656,
    'particle buffers remain fixed regardless of building count');
  assert.ok(flightBudget.activeParticleSlots>=1&&flightBudget.activeParticleSlots<=8,
    'particle effects remain inside the bounded active-house pool');
  assert.equal(settledBudget.activeParticleSlots,0,
    'finished debris releases its pooled particle slot');
  assert.equal(backgroundFalling.dustVisible,true,'collapse dust burst is visible during debris flight');
  assert.ok(backgroundFalling.dustOpacity>.05,'collapse dust has measurable opacity');
  assert.equal(backgroundSettled.dustVisible,false,'settled collapse dust dissipates instead of persisting indefinitely');
  assert.equal(backgroundSettled.dustOpacity,0,'dust pool resets its per-slot opacity after collapse');
  assert.equal(backgroundIntact.layeredDustPoints,0,'intact buildings have no active low dust cloud');
  assert.ok(backgroundFalling.layeredDustPoints>=7,
    'the breaking building emits a second, pooled layer of low drifting dust');
  assert.equal(backgroundSettled.layeredDustPoints,0,
    'secondary dust disperses by structural settlement');
  assert.equal(flightBudget.dustPointDrawCalls,1,
    'all layered demolition dust shares one GPU Points batch');
  assert.equal(flightBudget.dustCloudCapacity,96,
    'the new secondary dust buffer stays fixed at 96 points');
  assert.equal(flightBudget.proceduralMasonryTextureSize,128,
    'all fracture panels and rubble share one 128-pixel masonry atlas');
  assert.deepEqual(flightBudget.nearFacadeMasonry.repeat,[2,3],
    'nearest facades have bounded masonry UV repeats');
  assert.equal(flightBudget.nearFacadeMasonry.tier,0,
    'masonry texture is restricted to the closest tier');
  assert.equal(flightBudget.nearFacadeMasonry.textureShared,true,
    'nearest facades reuse the rubble masonry atlas');
  assert.equal(flightBudget.nearFacadeMasonry.drawCallsAdded,0,
    'facade masonry adds no draw batch');
  assert.ok(flightBudget.nearRoofParapets.count>100,
    'near rowhouses use existing cornice instances as parapets');
  assert.ok(flightBudget.nearRoofParapets.minHeight>=.42 &&
    flightBudget.nearRoofParapets.maxHeight<=.83 &&
    flightBudget.nearRoofParapets.maxHeight-flightBudget.nearRoofParapets.minHeight>=.35,
    'parapet silhouettes vary in height within the existing LOD');
  assert.ok(flightBudget.nearRoofParapets.rows>=4,
    'near-row parapet diversity must be checked across multiple populated rows');
  assert.ok(flightBudget.nearRoofParapets.minDistinctHeightsPerRow>=4,
    'each near row must contain at least four distinct parapet heights, not synchronized roof strips');
  assert.equal(flightBudget.nearRoofParapets.drawCallsAdded,0,
    'parapets add no draw batches');
  assert.ok(flightBudget.layeredDustActive>=7&&flightBudget.layeredDustActive<=96,
    'layered dust never exceeds its fixed pooled budget');
  assert.equal(settledBudget.layeredDustActive,0,
    'settled collapse releases low dust points without leaking objects');
  assert.ok(backgroundIntact.smokePosition&&backgroundFalling.smokePosition&&backgroundSettled.smokePosition,
    'distant impact smoke stays visible throughout collapse');
  const fireStates=[backgroundIntact,backgroundFalling,backgroundSettled];
  assert.ok(fireStates.every(f=>!f.primaryFlameVisible),'legacy central sprite is absent in all damage states');
  // Regression: one immediate upper-window flame, lower opposite-bay source
  // delayed and grown only after real simulation time; diagnostic objects must
  // be immutable copies of the live pooled sources.
  assert.equal(backgroundIntact.fireAge,0,'first-impact combustion clock starts at zero');
  assert.ok(backgroundIntact.combustionSites[0].power>.7&&
    backgroundIntact.combustionSites[1].power<.04&&
    backgroundIntact.combustionSites[0].power>backgroundIntact.combustionSites[1].power*12,
    'only the primary window has full fire power at impact');
  assert.ok(backgroundIntact.tonguePositions[1][1]<backgroundIntact.tonguePositions[0][1]-1.2,
    'secondary window must be a lower floor, not a matching upper torch');
  assert.ok(backgroundSettled.fireAge>=3.6&&
    backgroundSettled.combustionSites[1].power>backgroundIntact.combustionSites[1].power*8&&
    backgroundSettled.combustionSites[1].power>.7,
    'secondary combustion grows after the impact instead of being instantly duplicated');
  assert.ok(fireStates.every(f=>f.combustionSites.length>=2&&f.combustionSites.every(s=>[s.x,s.y,s.z,s.w,s.h].every(Number.isFinite))),
    'bounded real window/roof openings survive collapse');
  assert.ok(backgroundIntact.tonguePositions.slice(0,2).every(p=>p[1]<backgroundIntact.originalHeight),
    'window sources are below the roof');
  assert.ok(backgroundSettled.tonguePositions.every(p=>p[1]<1),'all sources settle onto rubble');
  assert.ok(backgroundIntact.tonguePositions[0][1]>backgroundSettled.tonguePositions[0][1]+2,
    'sources follow structural collapse to the ground');
  assert.ok(backgroundIntact.flameHeight !== null && backgroundIntact.flameHeight >= 0.85 && backgroundIntact.flameHeight <= 1.45,
    'calibrated rowhouse flame height is visible from gameplay distance and bounded against oversized torches');
  assert.ok(backgroundIntact.flameWidth !== null && backgroundIntact.flameWidth >= 0.60 && backgroundIntact.flameWidth <= 1.20,
    'calibrated rowhouse flame width stays bounded within window reveal');
  assert.ok(backgroundIntact.combustionSites[0].y + backgroundIntact.flameHeight < backgroundIntact.originalHeight,
    'flame card vertex tips stay strictly contained below the roofline');
  assert.ok(backgroundIntact.combustionSites[0].z < backgroundIntact.roof.z + backgroundIntact.roof.depth * .5 + .25,
    'flame base is anchored inside the window opening');
  assert.equal(flightBudget.combustion.capacity,168);
  assert.equal(idleBudget.combustion.sourceBufferWrites,settledBudget.combustion.sourceBufferWrites,
    'stationary fire must not rewrite instanced GPU combustion attributes');
  assert.ok(idleBudget.combustion.unchangedActiveSkips>=settledBudget.combustion.unchangedActiveSkips+10,
    'five zero-delta ticks avoid at least ten unchanged active flame uploads');
  assert.ok(idleBudget.combustion.unchangedSetSkips>=idleBudget.combustion.unchangedActiveSkips,
    'unchanged active source skips are counted among all skips');
  assert.equal(flightBudget.combustion.drawCalls,4);
  assert.equal(flightBudget.combustion.textures,
    report.combustionPool.licensedAtlases?2:0,
    'licensed flipbook uses exactly two shared atlases; fallback uses none');
  assert.ok(flightBudget.combustion.active>=2&&flightBudget.combustion.active<=168);
  assert.ok(backgroundSettled.rubbleCount>=4,'distant rubble LOD emits multiple roof and masonry fragments');
  assert.ok(backgroundFalling.airborneCount>0,'airborne fragments rise above the distant roofline');
  assert.ok(backgroundFalling.debrisMotionSeconds>1.35,'distant collapse has a deliberately slower motion clock');
  assert.ok(backgroundSettled.rubblePieces.every(piece=>piece.height>.1&&piece.y>=0&&piece.y<backgroundIntact.originalHeight*.3),
    'settled facade fragments are finite and near the ground');
  assert.ok(backgroundSettled.roof.width<backgroundIntact.roof.width*.49
    &&backgroundSettled.roof.depth<backgroundIntact.roof.depth*.60
    &&backgroundSettled.roof.tilt>.3
    &&backgroundSettled.roof.x>backgroundIntact.roof.x+.5,
    'settled roof folds, shifts and tilts instead of covering debris as a full-size slab');
  assert.ok(backgroundSettled.rubblePieces.filter(piece=>
    piece.height>.04&&piece.height<backgroundIntact.originalHeight*.20).length>=6,
    'small masonry fragments persist after settlement without oversized wall slabs');
  assert.ok(new Set(backgroundSettled.rubblePieces.map(piece=>piece.x.toFixed(2))).size>1,
    'collapsed facade pieces have different horizontal offsets');
  for(const [filename,png] of [['06c-distant-building-before',beforeCollapse],
    ['06c2-distant-building-debris-flight',flightCollapse],
    ['06d-distant-building-rubble',afterCollapse]]){
    assert.match(png,/^data:image\/png;base64,/);
    await writeFile('qa-output/'+filename+'.png',Buffer.from(png.split(',')[1],'base64'));
  }
  const restoredBackground=await page.evaluate(id=>{
    const qa=window.__DD_QA;
    const started=qa.start(7);
    if(!started.ok)throw Error(started.error);
    return qa.distantBuildingState(id);
  },id);
  assert.equal(restoredBackground.rubbleCount,0,'restart hides all facade rubble instances');
  assert.equal(restoredBackground.largeParticleCount,0,'restart clears large point debris');
  assert.equal(restoredBackground.smallParticleCount,0,'restart clears small point debris');
  assert.equal(restoredBackground.visibleFloors,0,'restart hides exposed interior slabs');
  assert.equal(restoredBackground.visibleFracturePanels,0,'restart closes broken facade geometry');
  assert.equal(restoredBackground.dustVisible,false,'restart clears any active dust burst');
  assert.equal(restoredBackground.layeredDustPoints,0,'restart hides secondary dust particles');
  assert.equal(restoredBackground.smokePosition,null,'restart clears distant impact smoke animation');
  assert.equal(restoredBackground.flamePosition,null,'restart clears distant fire sprites');
  assert.equal(restoredBackground.flameHeight,null,'restart clears distant fire animation state');
  assert.equal(restoredBackground.activeEmbers,0,'restart removes rooftop ember particles');
  assert.ok(Math.abs(restoredBackground.roof.width-backgroundIntact.roof.width)<.001
    &&Math.abs(restoredBackground.roof.depth-backgroundIntact.roof.depth)<.001
    &&Math.abs(restoredBackground.roof.tilt)<.001,
    'restart restores the original level, full-size roof');
  assert.ok(restoredBackground.damage===0&&!restoredBackground.smoking&&Math.abs(restoredBackground.height-backgroundIntact.height)<.001,
    'restart restores the far building instance and removes its impact smoke');
  report.distantBuildingCollapse={id,intact:backgroundIntact,falling:backgroundFalling,settled:backgroundSettled,restored:restoredBackground};
  const zeroBlock=await page.evaluate(()=>window.__DD_QA.stageZeroBlockMeteorDamage());
  assert.ok(zeroBlock.ok,zeroBlock.error);
  assert.equal(zeroBlock.result.health,0,'the simulated neighborhood gauge is empty');
  // The gauge may increase meteor barrage severity but must never light a
  // house on its own. Check the actual GPU source pool, not just impact counts.
  for(const key of ['ambientRooftopFires','smoke','fires']){
    assert.equal(zeroBlock.result.beforeImpact[key],0,
      'zero-health alone must not create pre-impact '+key);
  }
  assert.equal(zeroBlock.result.beforeImpact.combustion.active,0,
    'zero-health alone must not activate any distant GPU combustion sources');
  for(const phase of ['afterImpact','settled']){
    assert.equal(zeroBlock.result[phase].ambientRooftopFires,0,
      phase+' must not create health-only rooftop combustion');
    assert.equal(zeroBlock.result[phase].smoke,zeroBlock.result[phase].fires,
      phase+' smoke sources must all originate from visible meteor impacts');
    assert.ok(zeroBlock.result[phase].combustion.active>0,
      phase+' retains real impact-triggered GPU combustion');
  }
  assert.equal(zeroBlock.result.incoming,3,'an empty gauge launches a heavier background barrage');
  assert.equal(zeroBlock.result.nearDamage,1,'a meteor also finishes the heavily damaged nearer background building');
  assert.ok(zeroBlock.result.afterImpact.falling>=1&&zeroBlock.result.afterImpact.fires>=1&&zeroBlock.result.afterImpact.smoke>=1,
    'visible meteor landings cause major building damage, fire and smoke at zero block health');
  assert.equal(zeroBlock.result.settled.falling,0,'the distant rubble settles');
  const {png:zeroBlockPng,...zeroBlockReport}=zeroBlock.result;
  assert.match(zeroBlockPng,/^data:image\/png;base64,/);
  await writeFile('qa-output/06e-zero-block-background-fire.png',Buffer.from(zeroBlockPng.split(',')[1],'base64'));
  report.zeroBlockBackgroundDamage=zeroBlockReport;
  }
  // High-wave disaster glow capture: a real rendered frame, not a shader
  // intensity-only assertion. Restore wave 7 before collision QA resumes.
  const highWaveGlow=await page.evaluate(()=>{
    const qa=window.__DD_QA, started=qa.start(15);
    if(!started.ok)return started;
    // Wave 15 opens a chapter cinematic. Explicitly dismiss it so the
    // screenshot captures the actual game sky rather than a cutscene overlay.
    const closed=qa.closeCinematic();
    if(!closed.ok)return closed;
    const settled=qa.qaSettleAtmosphere();
    if(!settled.ok)return settled;
    return {ok:true,result:{...settled.result,
      cinematicHidden:document.getElementById('cinematic-player').hidden,
      paused:qa.snap().paused}};
  });
  assert.ok(highWaveGlow.ok,highWaveGlow.error);
  assert.equal(highWaveGlow.result.wave,15,'disaster-glow capture uses final wave');
  assert.equal(highWaveGlow.result.cinematicHidden,true,'high-wave screenshot must not show chapter cutscene');
  assert.equal(highWaveGlow.result.paused,false,'high-wave gameplay resumes after dismissing chapter cinematic');
  const highWaveFrames=(await snap()).frameTimes.frames;
  await page.waitForFunction(n=>window.__DD_QA.snap().frameTimes.frames>n,highWaveFrames);
  report.highWaveDisasterGlow=highWaveGlow.result;
  assert.equal(await page.locator('#cinematic-player').isHidden(),true,
    'high-wave screenshot captures gameplay, not an overlay');
  // qaSettleAtmosphere advances the visual state without necessarily advancing
  // the gameplay timer that expires the 1.8s chapter toast. Waiting on that
  // timer timed out in exact-head QA #308. Clear only the screenshot's DOM
  // announcement after recording its text; never modify game timer/state.
  report.highWaveDisasterGlow.toastBeforeWait=(await page.locator('#toast').textContent())?.trim()||'';
  await page.evaluate(()=>{document.getElementById('toast').textContent='';});
  assert.equal((await page.locator('#toast').textContent())?.trim(),'',
    'wave-15 disaster-glow screenshot must have no chapter announcement');
  report.highWaveDisasterGlow.toastCleared=true;
  await shot('06b-high-wave-disaster-glow');
  await page.locator('canvas').first().screenshot({path:'qa-output/06b-high-wave-disaster-glow-scene.png'});
  const restoreAfterGlow=await page.evaluate(()=>{
    const qa=window.__DD_QA,started=qa.start(7);
    if(!started.ok)return started;
    return qa.qaSettleAtmosphere();
  });
  assert.ok(restoreAfterGlow.ok,restoreAfterGlow.error);
  assert.equal(restoreAfterGlow.result.wave,7);
  // A series of background meteor hits must be able to damage the distant
  // city independently; foreground school/neighborhood health is unaffected.
  const impactCascade=await page.evaluate(()=>{
    const qa=window.__DD_QA, hpBefore=qa.snap().hp;
    let hit;
    const smokeSamples=[],impactSamples=[];
    for(let i=0;i<6;i++){
      hit=qa.stageSkylineStrike();
      if(!hit.ok)return hit;
      smokeSamples.push({opacity:hit.result.smokeOpacity,scale:hit.result.smokeWorldScale[0]});
      impactSamples.push({world:hit.result.worldPosition,
        flash:hit.result.flashWorldPosition,
        flashParentStable:hit.result.flashParentStable,
        flashVisible:hit.result.flashVisible,
        flashScaleImmediately:hit.result.flashScaleImmediately,
        expectedPre:hit.result.expectedPreDamageWorld,
        post:hit.result.postDamageImpactWorld});
    }
    const state=qa.skylineFallState();
    if(!state.ok)return state;
    return {ok:true,result:{hits:6,strikeDamage:hit.result.afterDamage,
      fallActive:state.result.fallActive,ruinVisible:state.result.ruinVisible,
      smokeSamples,impactSamples,hpBefore,hpAfter:qa.snap().hp}};
  });
  assert.ok(impactCascade.ok,impactCascade.error);
  assert.ok(impactCascade.result.strikeDamage>=.40,'repeated skyline hits accumulate independent tower damage');
  assert.equal(impactCascade.result.smokeSamples.length,6,'each distant strike captures smoke state');
  // An impact can itself trigger collapse. Its explosion must stay at the
  // pre-damage contact point, not follow the newly shrunken facade.
  const impacts=impactCascade.result.impactSamples;
  assert.equal(impacts.length,6,'all distant strikes capture world-space impact positions');
  // Check every strike, not only the first. Late hits can trigger a
  // facade shrink, so the visible sprite must still match the returned burst.
  const distance=(a,b)=>Math.hypot(...a.map((v,j)=>v-b[j]));
  for(let i=0;i<impacts.length;i++){
   const hit=impacts[i];
   assert.equal(hit.flashParentStable,true,'meteor flash remains outside tower transform on strike '+(i+1));
   assert.equal(hit.flashVisible,true,'meteor flash remains visible on strike '+(i+1));
   assert.ok(Math.abs(hit.flashScaleImmediately-5)<1e-6,
    'each new meteor flash resets to its initial radius before animation on strike '+(i+1));
   assert.ok(hit.flash&&hit.world&&hit.flash.every(Number.isFinite),
    'meteor flash and explosion coordinates are finite on strike '+(i+1));
   assert.ok(distance(hit.flash,hit.world)<1e-4,
    'visible meteor flash matches returned contact position on strike '+(i+1));
  }
  let movedFacade=false;
  for(let i=1;i<impacts.length;i++){
   const hit=impacts[i];
   assert.ok(hit.expectedPre&&hit.world&&hit.post,'subsequent strikes expose contact positions');
   assert.ok(distance(hit.world,hit.expectedPre)<1e-4,
    'cinematic explosion remains anchored to pre-collapse contact point on strike '+(i+1));
   if(distance(hit.post,hit.expectedPre)>.1)movedFacade=true;
  }
  assert.equal(movedFacade,false,'repeated impacts never deform or displace skyscraper facades');
  assert.ok(impactCascade.result.smokeSamples.every(s=>s.scale>0),'source space remains valid after repeated strikes');
  assert.equal(impactCascade.result.fallActive,false,'repeated strikes never trigger skyscraper collapse');
  assert.equal(impactCascade.result.ruinVisible,false,'skyscraper rubble stays disabled despite severe damage');
  assert.equal(impactCascade.result.hpAfter,impactCascade.result.hpBefore,'background strikes do not harm player block');
  report.skylineImpactCascade=impactCascade.result;
  await skylineShot('06-skyline-impact-cascade');
  // Restart after the independent six-hit collapse: no old fire/smoke, impact
  // flash, scorch or rubble may leak into a new level. This is deliberately
  // after the prior fall assertions so the staged scenarios cannot interfere.
  const afterCascadeRestart=await page.evaluate(()=>{
    const qa=window.__DD_QA, restarted=qa.start(7);
    if(!restarted.ok)return restarted;
    qa.cinematicStage('quiet');
    return qa.skylineFallState();
  });
  assert.ok(afterCascadeRestart.ok,afterCascadeRestart.error);
  assert.equal(afterCascadeRestart.result.strikeDamage,0,'restart clears accumulated distant strikes');
  assert.equal(afterCascadeRestart.result.collapse,0,'restart restores skyline structural state');
  assert.equal(afterCascadeRestart.result.towerScaleY,1,'restart restores intact tower height');
  assert.equal(afterCascadeRestart.result.fallActive,false,'restart stops tower fall animation');
  assert.equal(afterCascadeRestart.result.ruinVisible,false,'restart removes tower rubble');
  assert.equal(afterCascadeRestart.result.impactVisible,false,'restart clears meteor flash');
  assert.equal(afterCascadeRestart.result.smokeVisible,false,'restart clears persistent impact smoke');
  assert.equal(afterCascadeRestart.result.fireVisible,false,'restart extinguishes distant skyscraper fires');
  assert.equal(afterCascadeRestart.result.scorchVisible,false,'restart clears facade scorch');
  report.skylineAfterCascadeRestart=afterCascadeRestart.result;
  await skylineShot('06-skyline-after-restart');
  // Long sessions previously let the westbound skyline helicopter leave its
  // patrol because JavaScript's % returns negative remainders after ~5 min.
  const heliPatrol=await page.evaluate(()=>window.__DD_QA.sampleDistantHelicopters());
  assert.ok(heliPatrol.ok,heliPatrol.error);
  assert.deepEqual(heliPatrol.result.map(s=>s.seconds),[0,300,600,1200]);
  for(const sample of heliPatrol.result){
   assert.equal(sample.helicopters.length,3,'all distant helicopters remain present');
   for(const h of sample.helicopters){
    const baseX=-82+h.index*55;
    assert.ok(Number.isFinite(h.x)&&Number.isFinite(h.y),'helicopter position stays finite');
    assert.ok(h.x>=baseX-82-1e-6&&h.x<=baseX+88+1e-6,
     'distant helicopter '+h.index+' remains within its 170-unit patrol at '+sample.seconds+' seconds');
   }
  }
  report.distantHelicopterPatrol=heliPatrol.result;
  const militaryCredit=await page.evaluate(()=>window.__DD_QA.labStageMilitaryInterception());
  assert.ok(militaryCredit.ok,militaryCredit.error);
  assert.equal(militaryCredit.result.handled,true,'real military meteor callback removes its target');
  assert.equal(militaryCredit.result.removed,true,'military-destroyed meteor is removed');
  assert.equal(militaryCredit.result.after.military,militaryCredit.result.before.military+1,
    'military kills have a separate telemetry counter');
  for(const field of ['score','playerIntercepts','streak','powerups','rapidFireUntil','schoolShieldUntil']){
   assert.equal(militaryCredit.result.after[field],militaryCredit.result.before[field],
    'military intercept cannot grant Paulo player reward '+field);
  }
  assert.equal(militaryCredit.result.after.meteors,militaryCredit.result.before.meteors,
    'only the newly staged meteor is destroyed without harming unrelated meteors');
  report.militaryInterceptionCredit=militaryCredit.result;
  const windMissileStage=await page.evaluate(()=>window.__DD_QA.labStageMilitaryWind());
  assert.ok(windMissileStage.ok,windMissileStage.error);
  assert.equal(windMissileStage.result.before.length,1,'stage creates one real enemy homing rocket');
  assert.equal(windMissileStage.result.after.length,1,'rocket survives as deflected threat');
  assert.ok(windMissileStage.result.after[0].velocity[0]>windMissileStage.result.before[0].velocity[0]+.7,
    'Paulo gust visibly alters the live enemy rocket trajectory');
  assert.ok(windMissileStage.result.after[0].velocity[1]>.1,
    'Paulo gust lifts the rocket vertically');
  assert.ok(windMissileStage.result.after[0].disruptTime>.5,
    'homing reacquisition is delayed after wind impact');
  report.militaryWindDeflection=windMissileStage.result;
  const batteryStage=await page.evaluate(()=>window.__DD_QA.labStageMilitarySearchlights());
  assert.ok(batteryStage.ok,batteryStage.error);
  assert.ok(batteryStage.result.states.length>=2&&batteryStage.result.states.length<=3,
   'Chapter 3 uses at most three shared military searchlight beams');
  assert.equal(batteryStage.result.counts.searchlights,batteryStage.result.states.length,
   'every active military battery visibly tracks Paulo');
  for(const beam of batteryStage.result.states){
   assert.equal(beam.visible,true,'active searchlight cone visible');
   assert.ok(beam.length>10&&beam.length<70,'searchlight scales to rooftop height');
   assert.ok(beam.targetDot>.94,'searchlight direction converges toward Paulo');
   assert.ok(beam.direction.every(Number.isFinite),'tracking does not create invalid transforms');
  }
  report.militarySearchlights=batteryStage.result.states;
  assert.equal(batteryStage.result.footprints.length,3,'audit includes the wave-13 homing battery');
  for(const footprint of batteryStage.result.footprints){
   assert.ok(!footprint.buildingOverlap&&!footprint.crossStreetOverlap,
    'battery hull clears the building and cross-street footprints');
   assert.ok(footprint.minZ>21.5&&footprint.maxZ<25.5,
    'battery hull sits on the street center line between the inner traffic lanes');
  }
  report.militaryPlacement=batteryStage.result.footprints;
  const stageNight=await page.evaluate(()=>window.__DD_QA.qaSettleAtmosphere());
  assert.ok(stageNight.ok,stageNight.error);
  await page.screenshot({path:'qa-output/07-military-searchlights.png'});
  assert.match(batteryStage.result.png,/^data:image\/png;base64,/);
  await writeFile('qa-output/07a-military-placement-scene.png',Buffer.from(batteryStage.result.png.split(',')[1],'base64'));
  const restoreStage=await page.evaluate(()=>window.__DD_QA.start(7));
  assert.ok(restoreStage.ok,restoreStage.error);
  await page.evaluate(()=>window.__DD_QA.cinematicStage('quiet'));
  const groundWind=await page.evaluate(()=>window.__DD_QA.stageGroundWind());
  assert.ok(groundWind.ok,groundWind.error);
  assert.ok(groundWind.result.busX>19&&groundWind.result.truckX>20,
    'oncoming heavy vehicles slide backward by multiple world units');
  assert.ok(groundWind.result.carTilt>1,'sedan rocks onto its side');
  assert.ok(groundWind.result.personX>20&&groundWind.result.personTilt>1.2,
    'pedestrian falls and skids across the pavement');
  assert.ok(groundWind.result.streetFoliageBend>0,'existing school-front scrub responds to street gust');
  assert.equal(groundWind.result.plant.name,'main crown');
  assert.ok(groundWind.result.foliageBend>.25,'mapped tree canopy bends into the gust');
  assert.equal(groundWind.result.foliageRecovered,true,'mapped foliage returns to its original orientation');
  assert.ok(groundWind.result.carRecovered&&groundWind.result.personRecovered,
    'wind reactions return to upright');
  assert.ok(groundWind.result.statePreserved,'wind knockdown preserves score, health and wave');
  assert.ok(groundWind.result.dustInstances>0&&groundWind.result.dustInstances<=44,
   'visible bounded dust batch responds to the dragon gust');
  assert.ok(groundWind.result.litterInstances>0&&groundWind.result.litterInstances<=16,
   'small ground debris particles move with the gust');
  assert.ok(groundWind.result.smokeWindStrength>0,
   'building smoke receives gust-driven lean and fade');
  assert.ok(groundWind.result.puffX>12,
   'street-level smoke puffs visibly shift downwind');
  assert.ok(groundWind.result.puffOpacity>0&&groundWind.result.puffOpacity<.58,
   'wind disperses and slightly reduces smoke density');
  report.groundWind=groundWind.result;
  const breath=await page.evaluate(()=>window.__DD_QA.stageBreathAnchor());
  assert.ok(breath.ok,breath.error);
  assert.deepEqual(breath.result.samples.map(s=>s.label),
    ['legacy-hover','legacy-turn','paulo-hover','paulo-flight','paulo-turn']);
  const breathDistance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  for(const sample of breath.result.samples){
    assert.ok(breathDistance(sample.mouth,sample.origin)<1e-5,
      sample.label+' wind physics stays at animated muzzle');
    assert.ok(breathDistance(sample.mouth,sample.visual)<1e-5,
      sample.label+' visible cone stays connected to muzzle');
    assert.ok(breathDistance(sample.direction,sample.visualForward)<1e-5,
      sample.label+' full 3D cone follows gameplay direction');
    assert.ok(breathDistance(sample.mouth,sample.dragon)>1,
      sample.label+' muzzle is not ground/body origin');
  }
  assert.ok(breathDistance(breath.result.samples[0].mouth,breath.result.samples[1].mouth)>25,
    'legacy muzzle follows flight displacement and turning');
  assert.ok(breathDistance(breath.result.samples[2].mouth,breath.result.samples[3].mouth)>20,
    'Paulo muzzle follows hover-to-flight displacement');
  assert.ok(breathDistance(breath.result.samples[3].mouth,breath.result.samples[4].mouth)>1,
    'Paulo muzzle follows head during banking turn');
  report.breathOrigin=breath.result;
  const traffic=await page.evaluate(()=>window.__DD_QA.stageTrafficLighting());
  assert.ok(traffic.ok,traffic.error);
  assert.equal(traffic.result.dayVisible,false,'headlight road pool stays off during day');
  assert.equal(traffic.result.nightVisible,true,'headlight road pool lights at night');
  assert.ok(traffic.result.strength>0&&traffic.result.strength<=.24);
  report.vehicleLighting=traffic.result;
  const nightFrame=(await snap()).frameTimes.frames;
  await page.waitForFunction(n=>window.__DD_QA.snap().frameTimes.frames>n,nightFrame);
  await shot('07-vehicle-lighting');
  await page.locator('canvas').first().screenshot({path:'qa-output/07-night-scene.png'});
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, [], 'preview must not produce WebGL/material console warnings');
  // Explicitly stage the internal fallback through the existing QA bridge.
  // Do not expose an obsolete debug comparison in the player HUD.
  const integratedModel=await page.evaluate(()=>window.__DD_PAULO_PREVIEW.snapshot());
  assert.equal(integratedModel.enabled,true);
  assert.equal(await page.locator('#paulo-toggle').isVisible(),false);
  assert.equal(await page.evaluate(()=>window.__DD_PAULO_PREVIEW.setEnabled(false)),false);
  // Visual-only model preview must mount Paulo without moving the
  // authoritative dragon entity or altering score, health, wave or cooldowns.
  const pauloPreviewStart=await page.evaluate(()=>{
    const visual=window.__DD_PAULO_PREVIEW;
    if(!visual)throw new Error('Paulo QA preview controller not initialized');
    return visual.snapshot();
  });
  assert.equal(pauloPreviewStart.enabled,false,'QA fallback activates original dragon');
  assert.equal(pauloPreviewStart.legacyVisible,true,'original dragon visibility is restored for QA');
  assert.ok(pauloPreviewStart.visualCount>5,'legacy dragon is fully captured as visual objects');
  const pauloGameplayOn=await page.evaluate(()=>{
    const visual=window.__DD_PAULO_PREVIEW,qa=window.__DD_QA;
    const before=qa.snap();
    const enabled=visual.setEnabled(true);
    return {enabled,now:visual.snapshot(),before,after:qa.snap()};
  });
  assert.equal(pauloGameplayOn.enabled,true,'development preview switches to Paulo');
  assert.equal(pauloGameplayOn.now.rigMounted,true,'Paulo mounts beneath the legacy gameplay root');
  assert.equal(pauloGameplayOn.now.visualScale,.68,
    'Paulo visual rig has readable in-game scale without changing gameplay root');
  assert.equal(pauloGameplayOn.now.legacyHidden,true,'only old dragon artwork is hidden');
  assert.ok(pauloGameplayOn.now.pose?.pose,'new model has an active animation driver');
  assert.deepEqual(pauloGameplayOn.now.position,pauloPreviewStart.position,
    'switching artwork does not reposition gameplay dragon');
  assert.deepEqual(pauloGameplayOn.now.scale,pauloPreviewStart.scale,
    'switching artwork does not rescale the collision/movement root');
  for(const key of ['score','hp','wave','dragon']){
    assert.deepEqual(pauloGameplayOn.after[key],pauloGameplayOn.before[key],
      'preview toggle preserves current game '+key);
  }
  await page.screenshot({path:'qa-output/07b-paulo-gameplay-preview.png'});
  // The regular street camera renders the rooftop dragon at a few pixels.
  // Capture the actual game scene again through a dedicated inspection lens,
  // without introducing a second renderer or changing any game camera.
  const pauloClose=await page.evaluate(()=>{
    const move=window.__DD_QA.move(0,27);
    if(!move.ok)return move;
    return window.__DD_QA.captureDragonDetail();
  });
  assert.ok(pauloClose.ok,pauloClose.error);
  assert.equal(pauloClose.result.model,'paulo','close-up shows the new in-game rig');
  assert.ok(pauloClose.result.png.startsWith('data:image/png;base64,'),
    'Paulo close-up contains actual renderer output');
  await writeFile('qa-output/07d-paulo-gameplay-closeup.png',
    Buffer.from(pauloClose.result.png.split(',')[1],'base64'));
  const pauloGameplayOff=await page.evaluate(()=>{
    const visual=window.__DD_PAULO_PREVIEW,qa=window.__DD_QA;
    const before=qa.snap();
    const enabled=visual.setEnabled(false);
    return {enabled,now:visual.snapshot(),before,after:qa.snap()};
  });
  assert.equal(pauloGameplayOff.enabled,false,'preview switches back to original');
  assert.equal(pauloGameplayOff.now.legacyVisible,true,'original dragon visibility is restored');
  assert.equal(pauloGameplayOff.now.rigMounted,false,'Paulo visual root is detached');
  assert.equal(pauloGameplayOff.now.visualScale,null,'fallback releases the scaled visual-only rig');
  assert.equal(pauloGameplayOff.now.pose,null,'fallback releases Paulo animation controller');
  for(const key of ['score','hp','wave','dragon']){
    assert.deepEqual(pauloGameplayOff.after[key],pauloGameplayOff.before[key],
      'legacy fallback preserves current game '+key);
  }
  await page.screenshot({path:'qa-output/07c-legacy-fallback.png'});
  const legacyClose=await page.evaluate(()=>{
    // Reuse the exact same staging coordinates even if the live simulation
    // advanced while switching the visual asset back to the original.
    const move=window.__DD_QA.move(0,27);
    return move.ok?window.__DD_QA.captureDragonDetail():move;
  });
  assert.ok(legacyClose.ok,legacyClose.error);
  assert.equal(legacyClose.result.model,'legacy','fallback close-up uses the original dragon');
  assert.deepEqual(legacyClose.result.dragon,pauloClose.result.dragon,
    'both close-up reference views use the same unchanged gameplay position');
  await writeFile('qa-output/07e-legacy-gameplay-closeup.png',
    Buffer.from(legacyClose.result.png.split(',')[1],'base64'));
  // Restore the actual integrated default after the fallback captures.
  assert.equal(await page.evaluate(()=>window.__DD_PAULO_PREVIEW.setEnabled(true)),true);
  assert.equal(await page.evaluate(()=>window.__DD_PAULO_PREVIEW.snapshot().legacyHidden),true);
  report.pauloGameplayPreview={
    legacyObjects:pauloPreviewStart.visualCount,
    activePose:pauloGameplayOn.now.pose?.pose,
    roundTrip:true,previewOnly:true
  };
  assert.deepEqual(report.errors,[],'Paulo preview introduced no gameplay errors');
  assert.deepEqual(report.warnings,[],'Paulo preview introduced no WebGL warnings');
  // The main game runs a perpetual WebGL animation loop. Release its software
  // renderer before starting Paulo Lab to keep the two QA scenes independent.
  await page.close();
  // Separate design lab: do not alter the playable dragon or simulation.
  const lab=await browser.newPage({viewport:{width:1280,height:800}});
  const labErrors=[];
  lab.on('pageerror',e=>labErrors.push(String(e)));
  try{
    const labUrl=new URL('dragon-lab/',base).href;
    // Software WebGL can saturate the CI runner: navigation must not depend on
    // DOMContentLoaded while the module initializes its procedural rig.
    const response=await lab.goto(labUrl,{waitUntil:'commit',timeout:30000});
    assert.equal(response.status(),200,'standalone dragon design lab responds');
    await lab.waitForFunction(()=>!!window.__PAULO_LAB_QA?.snapshot,
      null,{timeout:90000,polling:500});
    const initial=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
    assert.ok(initial.visible,'lab renderer is visible');
    assert.ok(initial.wingAngles.length===2,'dragon has two articulated wing assemblies');
    const membrane=await lab.evaluate(()=>({panels:window.__PAULO_LAB_QA.membranePanels,
      vertices:window.__PAULO_LAB_QA.membraneVertices}));
    assert.equal(membrane.panels,12,'two wings each have proximal, middle and four outer membrane panels');
    assert.deepEqual(await lab.evaluate(()=>window.__PAULO_LAB_QA.membraneRegions),
      {proximal:2,outer:8,middle:2},
      'each wing has a proximal patagium attached to the shoulder pivot');
    // Exercise the same rig independently of the standalone lab scene/camera.
    // This is the integration contract: gameplay can mount the new dragon as
    // a visual-only child without adopting lab UI or its renderer.
    const reusableRig=await lab.evaluate(async()=>{
      const [{createPauloRig},THREE]=await Promise.all([
        import('../src/dragon/paulo-rig.js'),import('three')
      ]);
      const rig=createPauloRig(THREE);
      const states=window.__PAULO_LAB_QA.states;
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
    });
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
    assert.equal(reusableRig.visits.length,13,'independent factory supports all animation states');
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
    report.pauloReusableRig={panels:reusableRig.panels,joints:reusableRig.joints,
      tail:reusableRig.tail,poses:reusableRig.visits.length};
    assert.equal(await lab.evaluate(()=>window.__PAULO_LAB_QA.armorPlateCount),66,
      'dragon dorsal scales share one preallocated instanced armor batch');
    assert.deepEqual(await lab.evaluate(()=>window.__PAULO_LAB_QA.fangCounts),[12,12],
      'upper and articulated lower jaws each use one preallocated 12-fang batch');
    const tailProfile=await lab.evaluate(()=>window.__PAULO_LAB_QA.tailProfile);
    assert.equal(tailProfile.length,7,'tail retains all seven articulated links');
    assert.ok(tailProfile.every(link=>link.length>.61&&link.tipRadius>0),
      'tail frustums overlap the next pivot without thin gaps');
    assert.ok(tailProfile.every((link,i)=>i===0||link.baseRadius<tailProfile[i-1].baseRadius),
      'tail smoothly tapers toward the tip');
    assert.ok(membrane.vertices>=1092,
      'all twelve curved membrane panels retain their tessellated geometry');
    await lab.evaluate(()=>window.__PAULO_LAB_QA.setState('hover'));
    await lab.waitForTimeout(150);
    const deform=await lab.evaluate(()=>window.__PAULO_LAB_QA.membraneDeformation());
    assert.ok(Number.isFinite(deform.current)&&Math.abs(deform.current-deform.rest)>.005,
      'animated wing membranes deform an interior vertex while retaining the rest buffer');
    const poses=await lab.evaluate(()=>window.__PAULO_LAB_QA.states);
    assert.deepEqual(poses,PAULO_POSES,'lab and game adapter use identical state names');
    const fire=await lab.evaluate(()=>{window.__PAULO_LAB_QA.setState('fire');return window.__PAULO_LAB_QA.snapshot();});
    assert.ok(fire.jawAngle<-.2,'fire animation opens the jaw');
    assert.deepEqual(fire.breath,{active:'fire',poolSize:24,drawnInstances:24,visibleEmitters:1},
      'fire pose displays one pooled breath emitter');
    const wind=await lab.evaluate(()=>{window.__PAULO_LAB_QA.setState('wind');return window.__PAULO_LAB_QA.snapshot();});
    assert.ok(wind.jawAngle<-.2,'wind breath opens the jaw');
    assert.deepEqual(wind.breath,{active:'wind',poolSize:24,drawnInstances:9,visibleEmitters:1},
      'wind pose displays a distinct pooled emitter');
    const gas=await lab.evaluate(()=>{window.__PAULO_LAB_QA.setState('gas');return window.__PAULO_LAB_QA.snapshot();});
    assert.deepEqual(gas.breath,{active:'gas',poolSize:24,drawnInstances:24,visibleEmitters:1},
      'gas pose displays its own pooled emitter');
    const inhale=await lab.evaluate(()=>{window.__PAULO_LAB_QA.setState('inhale');return window.__PAULO_LAB_QA.snapshot();});
    assert.ok(inhale.chestHeight>initial.chestHeight+.1,
      'wind inhale visibly expands the dragon chest');
    assert.notDeepEqual(wind.wingFold,fire.wingFold,
      'wind bracing and fire wing-fold animations are distinct');
    const bank=await lab.evaluate(()=>{window.__PAULO_LAB_QA.setState('bank');return window.__PAULO_LAB_QA.snapshot();});
    assert.ok(Math.abs(bank.wingAngles[0])!==Math.abs(bank.wingAngles[1]),
      'bank pose is asymmetric across the two wings');
    assert.equal(bank.breath.visibleEmitters,0,'flight banking hides attack emitters');
    assert.ok(Number.isFinite(bank.drawCalls)&&bank.drawCalls>0,
      'dragon lab reports actual renderer draw calls');
    // Pausing must freeze pose time even when the browser pumps animation frames.
    const frozen=await lab.evaluate(()=>{
      document.querySelector('#play-toggle').click();
      return window.__PAULO_LAB_QA.snapshot();
    });
    assert.equal(frozen.paused,true,'pause button freezes dragon timeline');
    await lab.waitForTimeout(140);
    const still=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
    assert.equal(still.time,frozen.time,'paused timeline does not advance');
    const stepped=await lab.evaluate(()=>{
      document.querySelector('#step-frame').click();
      return window.__PAULO_LAB_QA.snapshot();
    });
    assert.ok(Math.abs(stepped.time-frozen.time-1/60)<.0001,
      'frame stepping advances exactly one 60Hz animation frame');
    const scrubbed=await lab.evaluate(()=>{
      const slider=document.querySelector('#timeline');
      slider.value='1.25';slider.dispatchEvent(new Event('input',{bubbles:true}));
      return window.__PAULO_LAB_QA.snapshot();
    });
    assert.equal(scrubbed.paused,true,'scrubbing keeps preview paused');
    assert.ok(Math.abs(scrubbed.time-1.25)<.0001,
      'scrubber sets deterministic pose time');
    // Match both bank directions at exactly the same timeline position.
    const rightBank=await lab.evaluate(()=>{
      window.__PAULO_LAB_QA.setState('bank');
      const timeline=document.querySelector('#timeline');
      timeline.value='0.75';timeline.dispatchEvent(new Event('input',{bubbles:true}));
      const direction=document.querySelector('#bank-direction');
      direction.value='right';direction.dispatchEvent(new Event('change',{bubbles:true}));
      return window.__PAULO_LAB_QA.snapshot();
    });
    const leftBank=await lab.evaluate(()=>{
      const direction=document.querySelector('#bank-direction');
      direction.value='left';direction.dispatchEvent(new Event('change',{bubbles:true}));
      return window.__PAULO_LAB_QA.snapshot();
    });
    assert.equal(rightBank.bankDirection,1,'right bank is the default orientation');
    assert.equal(leftBank.bankDirection,-1,'left bank reverses the direction');
    assert.equal(rightBank.time,leftBank.time,'bank comparison uses the identical animation time');
    assert.ok(Math.abs(rightBank.rootRoll)>.05,'bank pose produces visible body roll');
    assert.ok(Math.abs(rightBank.rootRoll+leftBank.rootRoll)<.00001,
      'body roll reverses symmetrically for left/right bank');
    assert.ok(rightBank.rootPitch<-.05&&leftBank.rootPitch<-.05&&
      Math.abs(rightBank.rootPitch-leftBank.rootPitch)<.00001,
      'bank keeps a symmetric shallow nose-down pitch; longitudinal X remains the roll axis');
    assert.ok(Math.abs(rightBank.wingAngles[0]+leftBank.wingAngles[1])<.00001&&
      Math.abs(rightBank.wingAngles[1]+leftBank.wingAngles[0])<.00001,
      'left and right wing shoulder poses mirror across banking directions');
    await lab.evaluate(()=>window.__PAULO_LAB_QA.setState('wind'));
    await lab.screenshot({path:'qa-output/08-paulo-dragon-lab.png'});
    // Repeatable orthographic inspection frames expose wing and leg silhouette
    // problems that can hide in a single three-quarter camera.
    await lab.evaluate(()=>{
      document.querySelector('#view').value='front';
      document.querySelector('#view').dispatchEvent(new Event('change'));
      window.__PAULO_LAB_QA.setState('hover');
    });
    const frontFrame=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
    // Capture diagnostics even if a future pose exceeds the camera envelope.
    report.pauloReferenceFrontBeforeAssert=frontFrame.referenceFrame;
    assert.equal(frontFrame.cameraType,'orthographic','front reference uses true orthographic projection');
    assert.ok(frontFrame.referenceFrame?.maxX<.90&&frontFrame.referenceFrame?.maxY<.90,
      'full front-view dragon anatomy including wing tips fits the frame');
    await lab.screenshot({path:'qa-output/09-paulo-front-reference.png'});
    await lab.evaluate(()=>{
      document.querySelector('#view').value='side';
      document.querySelector('#view').dispatchEvent(new Event('change'));
    });
    const sideFrame=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
    assert.equal(sideFrame.cameraType,'orthographic','side reference uses true orthographic projection');
    assert.ok(sideFrame.referenceFrame?.maxX<.90&&sideFrame.referenceFrame?.maxY<.90,
      'full side-view dragon anatomy fits the frame');
    report.pauloReferenceViews={front:frontFrame.referenceFrame,side:sideFrame.referenceFrame};
    await lab.screenshot({path:'qa-output/10-paulo-side-reference.png'});
    for(const [name,file] of [
      ['top','11-paulo-top-reference.png'],
      ['rear','12-paulo-rear-reference.png']
    ]){
      await lab.evaluate(viewName=>{
        const selector=document.querySelector('#view');
        selector.value=viewName;
        selector.dispatchEvent(new Event('change'));
      },name);
      const reference=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
      assert.equal(reference.cameraType,'orthographic',name+' view uses true orthographic projection');
      assert.ok(reference.referenceFrame?.maxX<.90&&reference.referenceFrame?.maxY<.90,
        name+' view fits complete dragon geometry');
      report.pauloReferenceViews[name]=reference.referenceFrame;
      await lab.screenshot({path:'qa-output/'+file});
    }
    // A matched top-down pair makes the newly filled upper wing easy to
    // inspect in both bank directions without perspective distortion.
    report.pauloBankReference={};
    for(const direction of ['right','left']){
      await lab.evaluate(dir=>{
        window.__PAULO_LAB_QA.setState('bank');
        const timeline=document.querySelector('#timeline');
        timeline.value='0.75';
        timeline.dispatchEvent(new Event('input',{bubbles:true}));
        const bankSelector=document.querySelector('#bank-direction');
        bankSelector.value=dir;
        bankSelector.dispatchEvent(new Event('change',{bubbles:true}));
        const viewSelector=document.querySelector('#view');
        viewSelector.value='top';
        viewSelector.dispatchEvent(new Event('change',{bubbles:true}));
      },direction);
      const bankFrame=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
      assert.equal(bankFrame.cameraType,'orthographic','bank anatomy uses top orthographic camera');
      assert.ok(Math.abs(bankFrame.time-.75)<.0001,'bank reference uses fixed 0.75-second pose time');
      assert.ok(bankFrame.referenceFrame?.maxX<.90&&bankFrame.referenceFrame?.maxY<.90,
        direction+' bank wings fit the reference camera');
      report.pauloBankReference[direction]={roll:bankFrame.rootRoll,frame:bankFrame.referenceFrame};
      await lab.screenshot({path:'qa-output/13-paulo-bank-'+direction+'.png'});
      // Top-down references show membrane coverage, but body roll projects
      // poorly from above. Matched front frames expose actual banking
      // silhouette/wing asymmetry for human visual review.
      await lab.evaluate(()=>{
        const selector=document.querySelector('#view');
        selector.value='front';
        selector.dispatchEvent(new Event('change',{bubbles:true}));
      });
      const bankFront=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
      assert.equal(bankFront.cameraType,'orthographic','front bank uses orthographic camera');
      assert.equal(bankFront.bankDirection,direction==='right'?1:-1,
        direction+' front bank retains selected turn direction');
      assert.ok(Math.abs(bankFront.time-.75)<.0001,
        direction+' front bank uses the matched pose time');
      assert.ok(bankFront.referenceFrame?.maxX<.90&&bankFront.referenceFrame?.maxY<.90,
        direction+' front bank silhouette fits the camera');
      report.pauloBankReference[direction].frontFrame=bankFront.referenceFrame;
      await lab.screenshot({path:'qa-output/14-paulo-bank-front-'+direction+'.png'});
    }
    // Preserve comparable front-view silhouette evidence in both directions.
    // Matched screenshots should not accidentally zoom or clip one bank more
    // than the other when the orthographic camera fitting code changes.
    const bankRightFrame=report.pauloBankReference.right.frontFrame;
    const bankLeftFrame=report.pauloBankReference.left.frontFrame;
    assert.ok(Math.abs(bankRightFrame.maxX-bankLeftFrame.maxX)<.025 &&
      Math.abs(bankRightFrame.maxY-bankLeftFrame.maxY)<.04,
      'matched front-bank reference framing must remain comparable');
    // A deterministic side-view frame lets reviewers judge the tucked feet,
    // not merely pass joint-angle assertions.
    await lab.evaluate(()=>{
      window.__PAULO_LAB_QA.setState('flight');
      const timeline=document.querySelector('#timeline');
      timeline.value='0.75';timeline.dispatchEvent(new Event('input',{bubbles:true}));
      const view=document.querySelector('#view');
      view.value='side';view.dispatchEvent(new Event('change',{bubbles:true}));
    });
    const tuckedFrame=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
    assert.equal(tuckedFrame.cameraType,'orthographic','flight tuck reference uses side orthographic view');
    assert.ok(tuckedFrame.referenceFrame?.maxX<.90&&tuckedFrame.referenceFrame?.maxY<.90,
      'flight tuck silhouette fits the side reference frame');
    await lab.screenshot({path:'qa-output/15-paulo-flight-tucked-side.png'});
    report.pauloFlightTuckReference=tuckedFrame.referenceFrame;
    await lab.evaluate(()=>window.__PAULO_LAB_QA.setState('glide'));
    await lab.screenshot({path:'qa-output/18-paulo-glide-tucked-side.png'});
    // Matched deterministic landing pose captures the temporary wing flare.
    await lab.evaluate(()=>{
      window.__PAULO_LAB_QA.setState('land');
      const timeline=document.querySelector('#timeline');
      timeline.value='0.12';timeline.dispatchEvent(new Event('input',{bubbles:true}));
    });
    const landingFrame=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
    assert.equal(landingFrame.state,'land','landing airbrake screenshot uses landing pose');
    assert.equal(landingFrame.cameraType,'orthographic','landing reference uses side orthographic view');
    await lab.screenshot({path:'qa-output/16-paulo-landing-airbrake-side.png'});
    report.pauloLandingAirbrakeReference=landingFrame.referenceFrame;
    // Deterministic mid-pivot silhouette, independent of gameplay facing flips.
    await lab.evaluate(()=>{
      window.__PAULO_LAB_QA.setState('ground-turn');
      const timeline=document.querySelector('#timeline');
      timeline.value='0.4';timeline.dispatchEvent(new Event('input',{bubbles:true}));
      const view=document.querySelector('#view');
      view.value='side';view.dispatchEvent(new Event('change',{bubbles:true}));
    });
    const groundTurnFrame=await lab.evaluate(()=>window.__PAULO_LAB_QA.snapshot());
    assert.equal(groundTurnFrame.state,'ground-turn','grounded pivot reference uses the rear-up pose');
    assert.ok(groundTurnFrame.rootPitch>.25,'grounded pivot reference visibly rears up');
    assert.ok(groundTurnFrame.referenceFrame?.maxX<.95&&groundTurnFrame.referenceFrame?.maxY<.95,
      'grounded pivot silhouette fits the side reference frame');
    await lab.screenshot({path:'qa-output/17-paulo-ground-turn-side.png'});
    report.pauloGroundTurnReference=groundTurnFrame.referenceFrame;
    assert.deepEqual(labErrors,[],'dragon lab has no JavaScript exceptions');
    report.pauloLab={jointCount:await lab.evaluate(()=>window.__PAULO_LAB_QA.jointCount),
      poses,initial,fire,wind,gas,errors:labErrors};
  }finally{await lab.close();}

  const rallyPreview=await browser.newPage({viewport:{width:1024,height:576},serviceWorkers:'block'});
  rallyPreview.setDefaultTimeout(90000);
  try{
   await rallyPreview.goto(new URL('?qa=1&loop=rally&recovery=choice',base).href);
   await rallyPreview.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady);
   const impact=await rallyPreview.evaluate(()=>{
    const qa=window.__DD_QA;
    qa.start(2);
    return qa.stageRallyImpactWarning();
   });
   assert.ok(impact.ok,impact.error);
   assert.equal(impact.result.startingScore,0,'selecting a later wave in Rally does not pay a clear bonus');
   assert.equal(impact.result.marked.visible,true);
   assert.deepEqual(impact.result.marked.position.slice(0,2),impact.result.target.slice(0,2));
   assert.ok(Math.abs(impact.result.marked.eta-2.8)<.001);
   await rallyPreview.screenshot({path:'qa-output/19-rally-impact-warning.png'});
   const recovery=await rallyPreview.evaluate(()=>{
    const qa=window.__DD_QA;
    return [false,true].map(buy=>{qa.start(4);return qa.stageRallyRecovery(buy);});
   });
   for(const sample of recovery){
    assert.ok(sample.ok,sample.error);
    assert.equal(sample.result.offer.enabled,true);
    assert.match(sample.result.offer.text,/BUY SHIELD 25%/);
    assert.equal(sample.result.earlyShield,false);
    assert.equal(sample.result.beforeAdvance,4);
    assert.equal(sample.result.afterAdvance,5);
    assert.equal(sample.result.queueCleared,true);
    assert.ok(sample.result.score>0,'clearing a Rally wave still pays for saved foreground buildings');
   }
   const [saved,spent]=recovery.map(sample=>sample.result);
   assert.equal(saved.charge,40);
   assert.equal(saved.shieldSeconds,0);
   assert.equal(spent.charge,15);
   assert.equal(spent.queued,true);
   assert.equal(spent.shieldSeconds,9);
   report.rallyImpactWarning=impact.result;
   report.rallyRecovery={saved,spent};
   const recap=await rallyPreview.evaluate(()=>{
    const qa=window.__DD_QA;
    qa.start(2);
    return qa.stageRallyRecap();
   });
   assert.ok(recap.ok,recap.error);
   assert.ok(recap.result.expectedBlockLoss>0);
   assert.deepEqual(recap.result.recap,{wave:2,intercepts:2,schoolLost:7,blockLost:recap.result.expectedBlockLoss});
   assert.equal(recap.result.unchanged,true,'the wave result stays fixed after the clear');
   await rallyPreview.screenshot({path:'qa-output/20-rally-wave-recap.png'});
   const restarted=await rallyPreview.evaluate(()=>window.__DD_QA.start(2));
   assert.ok(restarted.ok,restarted.error);
   report.rallyRecap=recap.result.recap;
  }finally{await rallyPreview.close();}

} catch (error) {
  report.failure = String(error.stack ?? error);
  await page?.screenshot({path: 'qa-output/failure.png', timeout: 10000}).catch(() => {});
  throw error;
} finally {
  await writeFile('qa-output/report.json', JSON.stringify(report, null, 2));
  await browser?.close();
}
