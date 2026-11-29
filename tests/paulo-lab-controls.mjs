// Fast, non-WebGL rehearsal of actual lab source and remaining browser
// assertions. Run: node tests/paulo-lab-controls.mjs
// This cannot certify rendering, screenshots, browser timing or CSS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three/build/three.module.js';
import {createPauloRig} from '../src/dragon/paulo-rig.js';
import {PAULO_POSES} from '../src/dragon/paulo-animation-intent.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
// Use exact production emitter source with vendored Three rather than
// requiring the browser's import map inside Node.
const emitter=read('dragon-lab/breath-effects.js').replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'');
const createBreathPreview=new Function('THREE',emitter+'\nreturn createBreathPreview;')(THREE);
class LabElement{
 constructor(){this.children=[];this.listeners={};this.attributes={};this.clientWidth=900;this.clientHeight=800;this.value='';this.width=0;this.height=0;}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
 dispatchEvent(e){e.target=this;for(const fn of this.listeners[e.type]??[])fn(e);}
 setAttribute(n,v){this.attributes[n]=String(v);}
 append(o){this.children.push(o);}
 prepend(o){this.children.unshift(o);}
 click(){this.dispatchEvent({type:'click'});}
}
function createLabHarness(width=900,height=800){
 const elements=new Map(),frames=[],window={},document={querySelector(id){if(!elements.has(id))elements.set(id,new LabElement());return elements.get(id);},createElement(){return new LabElement();}};
 const host=document.querySelector('#viewport');host.clientWidth=width;host.clientHeight=height;
 class Renderer{
  constructor(){this.domElement=new LabElement();this.info={render:{calls:0,triangles:0}};}
  setPixelRatio(){}
  setSize(w,h){this.domElement.width=w;this.domElement.height=h;}
  render(scene,camera){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);this.info.render.calls=1;}
 }
 class Clock{getDelta(){return 1/60;}}
 class ResizeObserver{observe(){}}
 const T={...THREE,WebGLRenderer:Renderer,Clock};
 const source=read('dragon-lab/paulo-lab.js').replace(/^import .*;\s*$/gm,'');
 new Function('THREE','createPauloRig','createBreathPreview','document','window','devicePixelRatio','ResizeObserver','requestAnimationFrame',source)(T,createPauloRig,createBreathPreview,document,window,1,ResizeObserver,fn=>frames.push(fn));
 const tick=(n=1)=>{for(let i=0;i<n;i++){const cb=frames.shift();if(!cb)throw Error('Missing frame');cb();}};
 const evaluate=async(fn,arg)=>new Function('window','document','Event','arg','return ('+fn.toString()+')(arg);')(window,document,class {constructor(type,opts){this.type=type;Object.assign(this,opts);}},arg);
 return {window,document,tick,evaluate,async waitForTimeout(ms){tick(Math.ceil(ms/1000*60));},async screenshot(){}};
}
// Extract the actual remaining lab control assertions from the full browser
// suite; fail closed if markers change. The mock renderer call and browser
// exception checks are not independently meaningful and are explicitly
// excluded from this rehearsal (the full browser test still requires them).
const qa=read('qa/browser.mjs');
const start=qa.indexOf("    const poses=await lab.evaluate(()=>window.__PAULO_LAB_QA.states);");
const end=qa.indexOf("  }finally{await lab.close();}",start);
assert.ok(start>=0&&end>start,'browser lab assertion markers');
let body=qa.slice(start,end);
for(const expression of [
 "assert.ok(Number.isFinite(bank.drawCalls)&&bank.drawCalls>0,\n      'dragon lab reports actual renderer draw calls');",
 "assert.deepEqual(labErrors,[],'dragon lab has no JavaScript exceptions');"
]){
 assert.ok(body.includes(expression),'mock exclusion marker');
 body=body.replace(expression,'');
}
const run=new Function('lab','assert','PAULO_POSES','initial','report','labErrors','return (async()=>{'+body+'})()');
for(const [width,height] of [[900,800],[480,800],[1280,720]]){
 const lab=createLabHarness(width,height),initial=lab.window.__PAULO_LAB_QA.snapshot(),report={};
 let count=0;
 const counted={ok:(...a)=>{assert.ok(...a);count++;},equal:(...a)=>{assert.equal(...a);count++;},deepEqual:(...a)=>{assert.deepEqual(...a);count++;},notDeepEqual:(...a)=>{assert.notDeepEqual(...a);count++;}};
 await run(lab,counted,PAULO_POSES,initial,report,[]);
 assert.equal(count,52,'expected logical checks per viewport');
 console.log('PASS lab controls '+JSON.stringify({width,height,assertions:count,referenceViews:report.pauloReferenceViews,bank:report.pauloBankReference}));
}
