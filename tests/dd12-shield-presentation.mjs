import assert from 'node:assert/strict';
import {shieldPresentation as cue,applyShieldPresentation} from '../src/rendering/dd12-shield-presentation.js';
assert.equal(cue(25,0,true).strength,1);
assert.equal(cue(25,20,true).warning,true);
assert.equal(cue(25,25,true).visible,false);
assert.equal(cue(25,0,false).visible,false);
assert.equal(cue(NaN,0,true).visible,false);
assert.equal(cue(50,0,true).strength,1);
assert.ok(cue(25,10,true).opacity>cue(25,23,true).opacity);
const mesh={material:{color:{setHex(x){this.value=x}}}};
applyShieldPresentation(mesh,25,24,true);
assert.ok(mesh.visible&&mesh.material.color.value===0xffa34d);
applyShieldPresentation(mesh,25,25,true);
assert.ok(!mesh.visible&&mesh.material.opacity===0);

import {shieldEnergyPresentation as energyCue} from '../src/rendering/dd12-shield-presentation.js';
for(const [e,c,a,v] of [[50,100,true,.5],[100,100,true,1],[200,100,true,1],[-1,100,true,0],[1,0,true,0],[50,100,false,0]]) assert.ok(Math.abs(energyCue(e,c,a).strength-v)<1e-9);
