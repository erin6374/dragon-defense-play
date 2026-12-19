import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]||'.');
const source=fs.readFileSync(path.join(root,'src/game.js'),'utf8');
const {createMeteorContactTransactions}=await import(pathToFileURL(path.join(root,'src/simulation/dd04/meteor-contact-transaction.js')));
const grab=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)};
function setup(){
 const scene={children:[],add(o){this.children.push(o);o.parent=this},remove(o){this.children.splice(this.children.indexOf(o),1);o.parent=null}};
 const meteors=Array.from({length:4},(_,id)=>({id,hp:5,mesh:{},position:{x:id,y:60,z:0}}));
 meteors.forEach(m=>scene.add(m.mesh));
 const commits=[];
 const tx=createMeteorContactTransactions({runId:'r',capacity:4,maxPending:1,maxRetained:1,meteors,scene,plan:(m,c,hp)=>({hp,children:[]}),createChild:()=>{throw Error('unexpected child')},onCommit:p=>commits.push({id:p.contact.id,position:p.contact.position})});
 const h=new Function('dd04Contacts',grab('const dd04DeferredInputs=new Set();','function dd04PairEpisode(')+';return {dd04Offer,dd04RetryInputs,dd04HasPending};')(tx);
 const mk=(id,parent)=>({runId:'r',id,parent,source:'physical',damage:1,position:{...parent.position},velocity:{x:0,y:-15,z:0}});
 return {tx,h,meteors,commits,mk};
}
test('caller overflow preserves global per-parent contact FIFO across reusable carriers',()=>{
 const {tx,h,meteors:m,commits,mk}=setup();
 const a={},b={};
 tx.submit(mk('fill',m[0]));
 h.dd04Offer(mk('a1',m[1]),a);
 h.dd04Offer(mk('b1',m[2]),b);
 h.dd04Offer(mk('a2',m[2]),a);
 for(let i=0;i<5;i++){tx.pump();h.dd04RetryInputs();}
 assert.deepEqual(commits.map(x=>x.id),['fill','a1','b1','a2']);
 assert.equal(m[2].hp,3);
 assert.equal(h.dd04HasPending(m[2]),false);
});
test('retained physical pair survives separation, samples pose, and resolves once as a group',()=>{
 const {tx,h,meteors:m,commits,mk}=setup();
 tx.submit(mk('fill',m[0]));
 const a={},pair=[mk('left',m[1]),mk('right',m[2])];
 assert.equal(h.dd04Offer(pair,a).status,'caller-retained');
 assert.equal(h.dd04Offer(pair,a).status,'duplicate');
 m[1].position.x=600;m[2].position.x=-600;
 tx.pump();h.dd04RetryInputs();tx.pump();
 assert.deepEqual(commits.map(x=>x.id),['fill','left','right']);
 assert.equal(commits[1].position.x,1);assert.equal(commits[2].position.x,2);
 assert.equal(h.dd04Offer(pair,a).status,'duplicate');tx.pump();
 assert.equal(commits.length,3);
});
class V{
 constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}
 copy(v){Object.assign(this,v);return this}
 sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 normalize(){const mag=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/mag,this.y/mag,this.z/mag)}
 dot(v){return this.x*v.x+this.y*v.y+this.z*v.z}
 addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this}
}
const impulseCode=grab('     const dist=Math.sqrt(distSq);','     sound(\'meteorCollision\'');
const impulse=new Function('m','m2','distSq','meteorColNormal','meteorColRelVel',impulseCode);
function hit(a,b,r1=1,r2=1,dist=1){
 const m={size:r1,mesh:{position:new V(dist,0,0)},vel:new V(a)},m2={size:r2,mesh:{position:new V()},vel:new V(b)};
 impulse(m,m2,dist*dist,new V(),new V());return [m.vel.x,m2.vel.x];
}
test('pair collision resolves strong closing motion rather than applying a fixed weak impulse',()=>{
 const [a,b]=hit(-20,20);assert.ok(a-b>0,'should separate after impact');
 assert.ok(Math.abs(a+b)<1e-9,'equal mass momentum conserved');
});
test('already separating pair is not accelerated or energized',()=>{assert.deepEqual(hit(12,-8),[12,-8])});
test('unequal mass impulse conserves momentum and changes smaller rock more',()=>{
 const [a,b]=hit(-10,15,3,1);assert.ok(Math.abs(a*27+b-(-10*27+15))<1e-8);
 assert.ok(Math.abs(b-15)>Math.abs(a+10));assert.ok(a-b>0);
});
