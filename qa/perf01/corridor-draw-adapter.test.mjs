import {createCorridorDrawAdapter} from '../../src/rendering/perf01/corridor-draw-adapter.js';
function runFixture(create){
let checks=0,disposed=0;const check=(v,msg)=>{if(!v)throw Error(msg);checks++};
class Matrix4{constructor(){this.a=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}copy(m){this.a=m.a.slice();return this}invert(){return this}multiplyMatrices(a,b){return this.copy(b)}fromArray(a){this.a=a.slice();return this}toArray(){return this.a.slice()}determinant(){return this.a[0]}}
class Object3D{constructor(){this.children=[];this.visible=true;this.renderOrder=0;this.layers={mask:1};this.matrixWorld=new Matrix4();this.parent=null}add(o){o.parent=this;this.children.push(o)}remove(o){this.children=this.children.filter(x=>x!==o);o.parent=null}updateWorldMatrix(){}traverseVisible(fn){if(!this.visible)return;fn(this);for(const c of this.children)c.traverseVisible(fn)}onBeforeRender(){}onAfterRender(){}}
class Group extends Object3D{}
class Material{onBeforeCompile(){}constructor(){Object.assign(this,{isMeshStandardMaterial:true,visible:true,depthWrite:true,opacity:1})}}
class Mesh extends Object3D{constructor(g,m){super();Object.assign(this,{isMesh:true,geometry:g,material:m,frustumCulled:true})}}
class InstancedMesh extends Mesh{constructor(g,m,c){super(g,m);this.isInstancedMesh=true;this.count=c;this.instanceMatrix={};this.writes=0}setMatrixAt(){this.writes++}dispose(){disposed++}}
class Frustum{setFromProjectionMatrix(){}intersectsObject(m){return !m.outside}}
const T={Matrix4,Object3D,Group,Material,InstancedMesh,Frustum},scene=new Group(),car1=new Group(),car2=new Group(),arch=new Group();
scene.add(car1);scene.add(car2);scene.add(arch);
const geo={},mat=new Material(),m1=new Mesh(geo,mat),m2=new Mesh(geo,mat),glass=new Mesh(geo,Object.assign(new Material(),{transparent:true})),unique=new Mesh({},mat),hidden=new Mesh(geo,mat),outside=new Mesh(geo,mat),mirrored=new Mesh(geo,mat),custom=new Mesh(geo,new Material());
hidden.visible=false;outside.outside=true;mirrored.matrixWorld.a[0]=-1;custom.material.onBeforeCompile=()=>{};
car1.add(m1);car2.add(m2);car2.add(glass);arch.add(unique);arch.add(hidden);arch.add(outside);arch.add(mirrored);arch.add(custom);
const camera={updateWorldMatrix(){},projectionMatrix:new Matrix4(),matrixWorldInverse:new Matrix4()};
const adapter=create(T,scene,{capacity:4,maxGroups:3});
const roots=[car1,car2,arch],batchRoot=scene.children.at(-1);
adapter.render(roots,()=>{check(!m1.visible&&!m2.visible,'substituted');check(glass.visible&&unique.visible&&outside.visible&&mirrored.visible&&custom.visible&&!hidden.visible,'fallback parity');check(batchRoot.children[0].count===2,'batch count');},{camera});
check(m1.visible&&m2.visible&&batchRoot.children[0].count===0,'restore');
check(adapter.stats().savedDraws===1,'draw savings estimate');
const batch=batchRoot.children[0],writes=batch.writes;
adapter.render(roots,()=>{}, {camera});check(batch.writes===writes,'unchanged matrices not rewritten');
m2.matrixWorld.a[12]=7;adapter.render(roots,()=>{}, {camera});check(batch.writes===writes+1,'moving transform updated');
let thrown=false;try{adapter.render(roots,()=>{throw Error('draw failure')},{camera})}catch{thrown=true}check(thrown&&m1.visible&&m2.visible&&batch.count===0,'throw restoration');
car2.visible=false;adapter.render(roots,()=>{check(m1.visible&&!car2.visible,'hidden actor fallback')},{camera});check(batchRoot.children.length===0&&disposed===1,'stale batch disposed');
car2.visible=true;adapter.render(roots,()=>{}, {camera});adapter.render(roots,()=>{check(m1.visible&&m2.visible,'disabled original')},{camera,enabled:false});check(batchRoot.children.length===0,'disabled disposal');
adapter.dispose();adapter.dispose();check(!scene.children.includes(batchRoot),'idempotent teardown');
return checks;
}
console.log('PERF07 adapter checks passed:',runFixture(createCorridorDrawAdapter));
