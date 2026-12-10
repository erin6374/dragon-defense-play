// Exact combined-host extracted gameplay contracts; browser coverage separate.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
const line=name=>{const s=game.split('\n').find(l=>l.startsWith('function '+name+'('));assert.ok(s,name);return s};
const regen=game.match(/dragonRegenDelay=Math\.max\(0,dragonRegenDelay-dt\);if\(dragonRegenDelay===0&&dragonLives>0\)dragonHealth=Math\.min\(100,dragonHealth\+dt\*5\);/)?.[0];
assert.ok(regen,'canonical regeneration step');
const api=new Function(`
let active=true,dragonHealth=100,dragonLives=3,dragonRegenDelay=0,dragonStun=0,invulnerable=0,blockShield=0,elapsed=0,purpleRamUntil=0,purpleShieldImpact=0,schoolShieldUntil=0,training=false,fatal=0;
const trainingMissions={isActive:()=>training},dragon={position:{x:0,y:0,z:0}},sound=()=>{},flashAt=()=>{},emitImpact=()=>{},message=()=>{},gameOver=()=>{active=false;fatal++};
`+line('hurtDragon')+'\n'+line('spendSchoolShield')+`
return {hurt(cost){hurtDragon('fixture',cost);},unblock(){invulnerable=0},step(dt){`+regen+`},state:()=>({active,dragonHealth,dragonLives,dragonRegenDelay,fatal,schoolShieldUntil}),shield(e){schoolShieldUntil=elapsed+e;},spend(size){return spendSchoolShield(size)},training(on){training=on},block(on){blockShield=on?1:0}};
`)();
api.hurt(40);assert.equal(api.state().dragonHealth,60);api.hurt(40);assert.equal(api.state().dragonHealth,60);
api.step(3);assert.equal(api.state().dragonHealth,60);api.step(1);assert.equal(api.state().dragonHealth,65);
api.unblock();api.training(true);api.hurt(100);assert.equal(api.state().dragonHealth,65);api.training(false);
api.block(true);api.hurt(100);assert.equal(api.state().dragonHealth,65);api.block(false);
api.hurt(100);assert.equal(api.state().dragonLives,2);assert.equal(api.state().dragonHealth,100);
api.unblock();api.hurt(100);api.unblock();api.hurt(100);assert.equal(api.state().active,false);assert.equal(api.state().dragonHealth,0);assert.equal(api.state().fatal,1);api.unblock();api.hurt(100);assert.equal(api.state().fatal,1);
api.shield(25);assert.equal(api.spend(4),true);assert.equal(api.state().schoolShieldUntil,19);assert.equal(api.spend(100),true);assert.equal(api.state().schoolShieldUntil,7);assert.equal(api.spend(100),false);assert.equal(api.state().schoolShieldUntil,0);
console.log('PASS DD03 canonical health, life loss, regeneration, shield energy and fatal guard');
