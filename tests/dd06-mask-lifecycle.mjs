import test from 'node:test';
import assert from 'node:assert/strict';
import {createParcelDamageMask} from '../src/rendering/parcel-damage-mask.js';
class Vector3{constructor(x,y,z){Object.assign(this,{x,y,z});}}
class Data3DTexture{dispose(){this.disposed=true;}}
const T={Vector3,Data3DTexture};
const model={traverse(){}};
const bounds={minX:0,maxX:8,minY:0,maxY:12,minZ:0,maxZ:8};
test('independent owner masks, repeated stamp and repair lifecycle',()=>{
 const p={x:4,y:8,z:4};
 for(let cycle=0;cycle<10;cycle++){
 const a=createParcelDamageMask(T,model,bounds),b=createParcelDamageMask(T,model,bounds);
 assert.equal(a.sample(p),0);assert.equal(a.stamp(p,5,1),true);
 assert.ok(a.sample(p)>.48);assert.equal(b.sample(p),0);
 assert.equal(a.stamp(p,5,1),false);assert.equal(a.strikes(),1);
 assert.equal(a.sample({x:100,y:8,z:4}),0);
 a.dispose();a.dispose();assert.equal(a.sample(p),0);assert.equal(a.stamp(p,5,1),false);
 b.dispose();
 }
});
