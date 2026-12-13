import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {BROAD_LANES} from '../src/simulation/road-corridors.js';
import {ACTIONS} from '../src/input/actions.js';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
 const page=await browser.newPage({viewport:{width:960,height:540},hasTouch:true,serviceWorkers:'block'});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 const url=new URL(process.argv[2]||'http://127.0.0.1:3000/');
 url.searchParams.set('qa','1');
 url.searchParams.set('motion','1');
 await page.goto(url.href);
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:120000});
 const read=()=>page.evaluate(()=>window.__DD_QA.pavementEvidence());
 const step=n=>page.evaluate(n=>window.__DD_QA.advanceSimulation(n),n);
 async function capture(name){
  if(!process.env.GROUND_CAPTURE_DIR)return;
  await page.evaluate(()=>window.__DD_QA.stepFrame(1,0));
  await page.screenshot({path:process.env.GROUND_CAPTURE_DIR+'/'+name+'.png',timeout:120000});
 }
 async function stage(){
  await page.evaluate(()=>{
   const q=window.__DD_QA;
   const graphics=document.getElementById('graphics');
   graphics.value='mobile';graphics.dispatchEvent(new Event('change'));
   for(const r of [q.start(1),q.move(-27,8)])if(!r.ok)throw Error(r.error);
  });
 }
 await stage();
 await page.keyboard.down('KeyS');
 for(let i=0;i<90&&!(await read()).paved;i++)await step(1);
 await page.keyboard.up('KeyS');
 const landing=await read();
 assert.ok(landing.paved&&landing.landing>0,JSON.stringify(landing));
 await capture('01-land');
 await step(18);
 const stopped=await read();
 assert.equal(stopped.feet.filter(f=>f.planted).length,4);
 assert.ok(stopped.feet.every(f=>Math.abs(f.position[1])<.10),JSON.stringify(stopped.feet));
 await page.keyboard.down('KeyD');
 await step(18);
 const walk=await read();
 assert.ok(walk.x>landing.x&&walk.speed>3&&walk.speed<9);
 assert.equal(walk.y,landing.y);
 await capture('02-walk');
 await step(27);
 const fast=await read();
 assert.ok(fast.speed>=12.5);
 let maxSlide=0,minY=Infinity,maxY=0,plantedSamples=0,prev=fast;
 for(let i=0;i<14;i++){
  await step(1);
  const frame=await read();
  for(const [j,foot] of frame.feet.entries()){
   minY=Math.min(minY,foot.position[1]);maxY=Math.max(maxY,foot.position[1]);
   if(foot.planted&&prev.feet[j].planted){
    plantedSamples++;
    maxSlide=Math.max(maxSlide,Math.abs(foot.position[0]-prev.feet[j].position[0]));
   }
  }
  prev=frame;
 }
 assert.ok(plantedSamples>12&&maxSlide<.10&&minY>-.10&&maxY>.13,JSON.stringify({plantedSamples,maxSlide,minY,maxY}));
 console.log('PASS ordinary keyboard touchdown, four standing contacts and distance-synced gait',JSON.stringify({walk:walk.speed,fast:fast.speed,plantedSamples,maxSlide,minY,maxY}));
 const car=await page.evaluateHandle(()=>{
  const q=window.__DD_QA;
  const x=q.pavementEvidence().x+7;
  return q.spawnCar(x,13.5,1,'police');
 });
 const readCar=()=>car.evaluate(c=>({x:c.root.position.x,z:c.root.position.z,lane:c.laneZ,kick:c.pavementKick||0}));
 const before=await readCar();
 let contact;
 for(let i=0;i<70&&!contact;i++){
  await step(1);
  const current=await readCar();
  if(current.kick>0)contact=current;
 }
 assert.ok(contact,'no contact with the spawned police vehicle');
 await step(2);
 await capture('03-contact');
 // Same-lane avoidance can move a car slightly off its lane's centerline.
 const withinOriginalLane=({lane,z})=>lane===before.lane&&BROAD_LANES.every(center=>
  Math.abs(z-lane)<=Math.abs(z-center));
 const after=await readCar();
 assert.ok(withinOriginalLane(contact)&&withinOriginalLane(after),JSON.stringify({before,contact,after}));
 assert.equal((await read()).hp,landing.hp);
 assert.equal((await read()).score,landing.score);
 await car.dispose();
 console.log('PASS grounded vehicle displacement stays in its lane',JSON.stringify({before,contact,after}));
 await page.keyboard.up('KeyD');
 await page.keyboard.down('KeyA');
 for(let i=0;i<40&&!(await read()).turn;i++)await step(1);
 let turned=await read();
 assert.ok(turned.paved&&turned.turn>0&&turned.facing===-1);
 await step(7);
 turned=await read();
 assert.ok(turned.feet.filter(f=>f.planted).length>=1);
 await capture('04-turn');
 await page.keyboard.up('KeyA');
 await page.keyboard.down('KeyW');await step(8);await page.keyboard.up('KeyW');
 const lift=await read();
 assert.ok(!lift.paved&&lift.takeoff>0&&lift.y>landing.y+1);
 await capture('05-takeoff');
 console.log('PASS planted ground turn and ordinary keyboard takeoff',JSON.stringify({turn:turned.turn,planted:turned.feet.filter(f=>f.planted).length,takeoff:lift.y}));
 await stage();
 const cdp=await page.context().newCDPSession(page);
 async function touch(id,frames,cancel=false){
  const action={down:ACTIONS.DOWN,right:ACTIONS.RIGHT,up:ACTIONS.UP}[id];
  const observe=held=>page.waitForFunction(([name,active])=>window.__DD_QA.inputEvidence().actions.includes(name)===active,[action,held]);
  const rect=await page.locator('#mobile-'+id).boundingBox();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:rect.x+rect.width/2,y:rect.y+rect.height/2}]});
  await observe(true);
  await step(frames);
  await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
  await observe(false);
 }
 await touch('down',86);
 assert.ok((await read()).paved);
 const x=(await read()).x;
 await touch('right',20,true);
 assert.ok((await read()).x>x+1);
 await step(20);
 assert.equal((await read()).speed,0);
 await touch('up',8);
 assert.ok(!(await read()).paved&&(await read()).y>3);
 assert.deepEqual(errors,[]);
 console.log('PASS touch touchdown, walking, cancellation and takeoff');
}finally{
 await browser.close();
}
