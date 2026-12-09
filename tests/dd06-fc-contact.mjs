import test from 'node:test';
import assert from 'node:assert/strict';
import {traceMeteorCollision} from '../src/simulation/meteor-collision.js';
const school={min:{x:100,y:0,z:100},max:{x:110,y:20,z:110}};
const a={id:'A',x:0,z:0,w:4,d:4,h:10,damage:0,viewerParcel:true};
const hit=(start,end,buildings=[a],expansion=[])=>traceMeteorCollision(start,end,buildings,school,true,expansion);
test('roof and facade retain canonical owner',()=>{
 const roof=hit({x:0,y:20,z:0},{x:0,y:0,z:0});
 assert.equal(roof.surface,'roof');assert.equal(roof.building,a);assert.equal(roof.point.y,10);
 const side=hit({x:-5,y:9,z:0},{x:0,y:4,z:0});
 assert.equal(side.surface,'facade');assert.equal(side.building,a);
});
test('collapsed owner yields ground, repaired owner yields roof',()=>{
 assert.equal(hit({x:0,y:20,z:0},{x:0,y:0,z:0},[{...a,damage:1}]).surface,'ground');
 assert.equal(hit({x:0,y:20,z:0},{x:0,y:0,z:0}).surface,'roof');
});
test('school and expansion preserve ownership semantics',()=>{
 const s=hit({x:105,y:30,z:105},{x:105,y:0,z:105});
 assert.equal(s.kind,'school');assert.equal(s.surface,'roof');assert.equal(s.building,null);
 const e={...a,id:'E',traceBreach:()=>.4};
 const h=hit({x:0,y:20,z:0},{x:0,y:0,z:0},[],[e]);
 assert.equal(h.surface,'breach');assert.equal(h.building,e);
});
