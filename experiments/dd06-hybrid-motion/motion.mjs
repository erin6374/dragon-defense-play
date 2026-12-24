// Presentation-only rigid-body playground. Never imported by the campaign.
const finiteVector = (v) => v && ['x','y','z'].every(k => Number.isFinite(v[k]));
const vec = v => ({x:v.x,y:v.y,z:v.z});
const STEP = 1/60;

export async function createMotionBackend({enabled=false, legacyFactory, load=()=>import('@dimforge/rapier3d-compat'), capacity=128}={}) {
  if(typeof legacyFactory !== 'function') throw new TypeError('legacyFactory is required');
  if(!enabled) return {mode:'legacy', reason:'disabled', backend:await legacyFactory()};
  try {
    const mod=await load();
    const rapier=mod.default ?? mod;
    await rapier.init();
    return {mode:'rapier', reason:null, backend:new MotionWorld(rapier,capacity)};
  } catch(error) {
    return {mode:'legacy', reason:String(error?.message ?? error), backend:await legacyFactory()};
  }
}

export class MotionWorld {
  #r; #world; #items=new Map(); #acc=0; #closed=false;
  constructor(rapier, capacity=128) {
    if(!Number.isSafeInteger(capacity)||capacity<1||capacity>2048) throw new RangeError('invalid capacity');
    this.capacity=capacity;
    this.#r=rapier;
    this.#world=new rapier.World({x:0,y:-9.81,z:0});
    try {
      this.#world.timestep=STEP;
      this.#world.createCollider(rapier.ColliderDesc.cuboid(100,.5,100).setTranslation(0,-.5,0));
    } catch(error) { this.#world.free(); this.#closed=true; throw error; }
  }
  get size(){return this.#items.size;}
  #live(){if(this.#closed)throw new Error('motion world disposed');}
  add({id,position,halfExtents,velocity={x:0,y:0,z:0}}={}){
    this.#live();
    if(typeof id!=='string'||!id||this.#items.has(id)) throw new TypeError('invalid or duplicate id');
    if(!finiteVector(position)||!finiteVector(velocity)||!finiteVector(halfExtents)||Object.values(halfExtents).some(v=>v<=0)) throw new TypeError('invalid body');
    if(this.size>=this.capacity) return false;
    const r=this.#r,w=this.#world;
    const body=w.createRigidBody(r.RigidBodyDesc.dynamic().setTranslation(position.x,position.y,position.z).setLinvel(velocity.x,velocity.y,velocity.z));
    try {
      w.createCollider(r.ColliderDesc.cuboid(halfExtents.x,halfExtents.y,halfExtents.z).setFriction(.7).setRestitution(.15),body);
      this.#items.set(id,body);
    } catch(error) { w.removeRigidBody(body); throw error; }
    return true;
  }
  advance(seconds){
    this.#live();
    if(!Number.isFinite(seconds)||seconds<0) throw new RangeError('invalid elapsed time');
    this.#acc=Math.min(this.#acc+seconds,STEP*5);
    let steps=0;
    while(this.#acc+1e-10>=STEP&&steps<5){this.#world.step();this.#acc=Math.max(0,this.#acc-STEP);steps++;}
    return steps;
  }
  snapshot(id){
    this.#live();
    const body=this.#items.get(id);
    if(!body)return null;
    const q=body.rotation();
    return {id,position:vec(body.translation()),rotation:{x:q.x,y:q.y,z:q.z,w:q.w},sleeping:body.isSleeping()};
  }
  remove(id){
    this.#live();
    const body=this.#items.get(id);
    if(!body)return false;
    this.#world.removeRigidBody(body);this.#items.delete(id);return true;
  }
  dispose(){
    if(this.#closed)return;
    this.#closed=true;this.#items.clear();this.#world.free();this.#world=null;
  }
}
