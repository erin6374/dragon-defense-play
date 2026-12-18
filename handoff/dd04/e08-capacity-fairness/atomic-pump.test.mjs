import assert from 'node:assert/strict';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
const {createMeteorContactTransactions}=await import(pathToFileURL(process.argv[2]||new URL('./meteor-contact-transaction.js',import.meta.url).pathname));
function host(count=12,capacity=count){
 const scene={children:[],add(o){this.children.push(o);o.parent=this},remove(o){this.children.splice(this.children.indexOf(o),1);o.parent=null}};
 const meteors=Array.from({length:count},(_,id)=>({id,hp:1,mesh:{}}));meteors.forEach(m=>scene.add(m.mesh));
 const commits=[];
 const tx=createMeteorContactTransactions({runId:'run',capacity,meteors,scene,
  plan:(m,c,hp)=>({hp,children:Array.from({length:c.split||0},(_,i)=>({id:m.id+'/'+i,parentId:m.id}))}),
  createChild:s=>({...s,hp:1,mesh:{}}),onCommit:p=>commits.push(p)});
 let sequence=0;
 const offer=(m,split=0,id=String(++sequence))=>tx.submit({id,runId:tx.runId,parent:m,damage:1,source:'military',split,position:{x:0,y:60,z:0},velocity:{x:0,y:-5,z:0}});
 return {tx,meteors,scene,commits,offer};
}
test('capacity exhaustion: ninth independent retirement frees slots; no blocked child or parent is deleted',()=>{
 const h=host(), roots=h.meteors.slice();
 for(let i=0;i<8;i++)h.offer(roots[i],2);
 h.offer(roots[8]);h.offer(roots[9]);h.offer(roots[10]);h.offer(roots[11]);
 h.tx.pump();assert.equal(h.commits.length,0);assert.equal(h.meteors.length,12);
 for(let i=0;i<6;i++)h.tx.pump();
 assert.equal(h.commits.filter(p=>p.children.length===0).length,4);
 assert.equal(h.commits.filter(p=>p.children.length===2).length,4);
 assert.equal(h.meteors.length,12);assert.equal(h.tx.size,4);
 assert.equal(new Set(h.meteors.map(m=>m.id)).size,12);
 assert.equal(h.scene.children.length,h.meteors.length);
});
test('same-parent contacts never overtake; independent later contact can progress',()=>{
 const h=host(3);const [a,b,c]=h.meteors;
 h.offer(a,2,'a1');h.offer(a,0,'a2');h.offer(b,0,'b1');
 h.tx.pump({maxAttempts:1});h.tx.pump({maxAttempts:1});
 assert.equal(h.commits[0]?.parent,b);
 h.tx.pump({maxAttempts:1});assert.equal(h.commits[1]?.parent,a);assert.equal(h.commits[1].children.length,2);
 h.tx.pump({maxAttempts:1});assert.equal(h.tx.size,0);assert.equal(h.commits.length,2);
 assert.ok(h.meteors.includes(c));
});
test('reset clears rotation and preserves exact once identity',()=>{
 const h=host(2);const [a,b]=h.meteors;
 h.offer(a,2,'a');h.offer(b,0,'b');h.tx.pump({maxAttempts:1});
 assert.equal(h.tx.reset('next'),2);
 assert.equal(h.offer(b,0,'b').accepted,true);
 assert.equal(h.offer(b,0,'b').status,'duplicate');
 h.tx.pump({maxAttempts:1});assert.equal(h.commits.length,1);assert.equal(h.commits[0].parent,b);
});
