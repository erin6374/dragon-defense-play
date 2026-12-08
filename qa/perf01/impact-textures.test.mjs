import assert from 'node:assert/strict';
import {IMPACT_BYTES,IMPACT_BYTES_WITH_ALLOWANCE,selectImpactTextures,textureBytes}
  from '../../src/rendering/perf01/impact-textures.js';

const texture=(extra={})=>({isTexture:true,image:{width:512,height:512},
  version:1,generateMipmaps:true,...extra});
const primary=Array.from({length:7},()=>texture());
const root={name:'structural-front',visible:true,children:[]};
const hidden={visible:false,parent:root};
const foreign={name:'street',visible:false};
const make=(parent,map,options={})=>({isInstancedMesh:true,count:1,visible:true,
  parent,material:{map},...options});
root.children=[
  ...primary.map(map=>make(hidden,map)),
  make(root,primary[0],{count:0}),make(root,texture()),
  make(hidden,texture({isData3DTexture:true})),make(hidden,texture({version:0})),
  make(hidden,texture({image:{width:512,height:512,complete:false}}))
];
root.traverse=fn=>root.children.forEach(fn);
foreign.traverse=fn=>fn(make(foreign,texture()));
const scene={children:[root,foreign]};
const state=root.children.map(({visible,count,material})=>[visible,count,material]);
const reference=selectImpactTextures(scene);
const candidate=selectImpactTextures(scene,{byteLimit:IMPACT_BYTES_WITH_ALLOWANCE});

assert.equal(textureBytes(primary[0]),1398102);
assert.equal(IMPACT_BYTES_WITH_ALLOWANCE-IMPACT_BYTES,4096);
assert.equal(reference.eligible,7);
assert.deepEqual([...reference.selected],primary.slice(0,5));
assert.equal(reference.bytes,6990510);
assert.deepEqual([...candidate.selected],primary.slice(0,6));
assert.equal(candidate.bytes,8388612);
assert.ok(!candidate.selected.has(primary[6]));
assert.deepEqual(root.children.map(({visible,count,material})=>[visible,count,material]),state);
console.log('PASS sixth-texture cap, exact borrowed identities, exclusions and original presentation state');
