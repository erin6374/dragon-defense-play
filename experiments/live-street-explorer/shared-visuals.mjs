// Explorer-only visual adapters. Reuses existing procedural game assets.
import {createGameDragon} from '../../src/rendering/dev-lab-dragon.js';
import {buildRoadVehicle} from '../../src/rendering/realistic-vehicles.js';
export function createSharedVisuals(T,scene){
 const root=new T.Group();root.name='LSE shared demonstration';scene.add(root);root.visible=false;
 const dragon=createGameDragon(T);dragon.root.visible=false;root.add(dragon.root);
 const emergency=new Map(),meshes=new Map();
 const rock=new T.DodecahedronGeometry(.42,0),dark=new T.MeshStandardMaterial({color:0x514236,roughness:1});
 const meteorGeo=new T.IcosahedronGeometry(.8,1),meteorMat=new T.MeshStandardMaterial({color:0x713824,emissive:0xff6517,emissiveIntensity:1.8});
 const ringGeo=new T.RingGeometry(.7,1,32),ringMat=new T.MeshBasicMaterial({color:0x6b3020,side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false});
 const smokeGeo=new T.SphereGeometry(1,8,6),smokeMat=new T.MeshBasicMaterial({color:0x3b3b42,transparent:true,opacity:.38,depthWrite:false});
 const flameGeo=new T.ConeGeometry(.6,1.9,6),flameMat=new T.MeshBasicMaterial({color:0xff7516,transparent:true,opacity:.92});
 const scorchGeo=new T.CircleGeometry(1,20),scorchMat=new T.MeshBasicMaterial({color:0x201c1b,side:T.DoubleSide});
 const beaconGeo=new T.SphereGeometry(.17,8,6);
 const trailGeo=new T.SphereGeometry(1,8,6),trailMat=new T.MeshBasicMaterial({color:0xff963d,transparent:true,opacity:.38,depthWrite:false}),pulseMat=new T.MeshBasicMaterial({color:0xffc179,side:T.DoubleSide,transparent:true,opacity:.7,depthWrite:false});
 const warningMat=new T.MeshBasicMaterial({color:0xffb138,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false}),dustMat=new T.MeshBasicMaterial({color:0xc5a184,transparent:true,opacity:.38,depthWrite:false});
 function object(key,make){if(!meshes.has(key)){const g=make();meshes.set(key,g);root.add(g);}return meshes.get(key);}
 function impact(e){return object('impact:'+e.id,()=>{const g=new T.Group(),ring=new T.Mesh(ringGeo,ringMat);ring.rotation.x=-Math.PI/2;ring.position.y=.06;g.add(ring);const pulse=new T.Mesh(ringGeo,pulseMat);pulse.name='impact-pulse';pulse.rotation.x=-Math.PI/2;pulse.position.y=.09;g.add(pulse);const dust=new T.Group();dust.name='impact-dust';for(let i=0;i<6;i++){const p=new T.Mesh(smokeGeo,dustMat),a=i*Math.PI/3;p.position.set(Math.cos(a),.4,Math.sin(a));dust.add(p);}g.add(dust);for(let i=0;i<7;i++){const m=new T.Mesh(rock,dark),a=i*Math.PI*2/7;m.position.set(Math.cos(a)*.68,.28,Math.sin(a)*.68);m.rotation.set(i*.7,i*.3,i*.5);g.add(m);}return g;});}
 function damage(e){return object('damage:'+e.id,()=>{const g=new T.Group(),patch=new T.Mesh(scorchGeo,scorchMat);patch.rotation.x=-Math.PI/2;patch.position.y=.08;g.add(patch);
  for(let i=0;i<3;i++){const flame=new T.Mesh(flameGeo,flameMat);flame.name='flame';flame.position.set((i-1)*.65,.8,.2);g.add(flame);}
  for(let i=0;i<7;i++){const smoke=new T.Mesh(smokeGeo,smokeMat);smoke.name='smoke';g.add(smoke);}return g;});}
 function responder(e){if(!emergency.has(e.kind)){const g=new T.Group();buildRoadVehicle(T,g,{length:4.4,bodyHex:0xe1e5eb,style:'sedan',emergency:true,police:e.kind==='police',ambulance:e.kind==='ambulance'});const lamp=new T.Mesh(beaconGeo,new T.MeshBasicMaterial({color:e.kind==='police'?0x2277ff:0xff3524}));lamp.position.set(0,e.kind==='police'?1.8:2.6,0);g.add(lamp);g.userData.lamp=lamp;emergency.set(e.kind,g);root.add(g);}return emergency.get(e.kind);}
 // Pool objects by bounded event IDs; discard old groups at reset, retaining shared materials.
 function reset(){root.visible=false;for(const g of meshes.values())root.remove(g);meshes.clear();dragon.root.visible=false;for(const g of emergency.values())g.visible=false;}
 function render(state,anchors,floor,validRoad){
  root.visible=!!state;if(!state)return;
  for(const g of meshes.values())g.visible=false;for(const g of emergency.values())g.visible=false;
  dragon.root.visible=state.dragons.length>0;
  if(dragon.root.visible){const d=state.dragons[0];dragon.root.position.set(d.x,d.y,d.z);dragon.root.rotation.y=d.yaw;dragon.root.rotation.z=.04*Math.sin(d.age*1.7);dragon.root.position.y+=.45*Math.sin(d.age*2.6);for(const w of dragon.wings)w.pivot.rotation.x=w.sign*Math.sin(d.age*5.8)*.52;}
  for(const e of state.meteors){const m=object('meteor:'+e.id,()=>{const g=new T.Group(),head=new T.Mesh(meteorGeo,meteorMat);g.add(head);for(let i=1;i<=5;i++){const puff=new T.Mesh(trailGeo,trailMat);puff.position.set(-i*.32,i*1.1,0);puff.scale.setScalar(Math.max(.18,.68-i*.085));g.add(puff);}return g;});m.visible=true;m.position.set(e.x,floor(e.x,e.z)+e.y,e.z);m.children[0].rotation.set(e.remaining*3,e.remaining*2,e.remaining*4);const warning=object('warning:'+e.id,()=>{const q=new T.Mesh(ringGeo,warningMat);q.rotation.x=-Math.PI/2;return q;});const targetX=e.x+e.remaining*5;warning.visible=validRoad(targetX,e.z);warning.position.set(targetX,floor(targetX,e.z)+.07,e.z);warning.scale.setScalar(e.radius*(1.1+.15*Math.sin(e.remaining*16)));}
  for(const e of state.hazards){const g=impact(e);g.visible=true;g.position.set(e.x,floor(e.x,e.z),e.z);g.scale.setScalar(e.radius);const pulse=g.getObjectByName('impact-pulse');pulse.visible=e.age<.8;if(pulse.visible)pulse.scale.setScalar(1+e.age*2.4);const dust=g.getObjectByName('impact-dust');dust.visible=e.age<2.2;if(dust.visible){dust.position.y=e.age*.8;dust.scale.setScalar(.6+e.age*.75);}}
  for(const e of state.damage){const a=anchors.get(e.buildingId);if(!a)continue;const g=damage(e);g.visible=true;g.position.set(a.x,a.y,a.z);g.children[0].scale.setScalar(1+e.severity*1.5);
   let n=0;for(const m of g.children){if(m.name==='flame'){m.scale.setScalar(.7+e.severity*.8+Math.sin(e.age*10+n)*.14);n++;}else if(m.name==='smoke'){const t=(e.age*.27+n/7)%1;m.position.set(t*2.2+Math.sin(n*2.1)*.6,1.4+t*9,Math.cos(n*2.3)*.7);m.scale.setScalar(.65+t*2.1);n++;}}}
  for(const e of state.emergency){if(!validRoad(e.x,e.z))continue;const g=responder(e);g.visible=true;g.position.set(e.x,floor(e.x,e.z),e.z);g.rotation.y=e.yaw;g.userData.lamp.visible=Math.floor(e.age*10)%2===0;g.userData.lamp.material.color.setHex(e.kind==='police'?(Math.floor(e.age*5)%2?0xff3020:0x2277ff):0xff3524);}
 }
 return {render,reset};
}
