// Offline/QA export only; never call per gameplay tick.
export function collectPauloAnchors(rig){
 const items=[],add=(id,parent,node)=>{if(!node||!node.position||!node.quaternion||!node.scale)throw new TypeError('missing anchor '+id);items.push({id,parent,node});};
 add('root',null,rig.root);add('torso','root',rig.torso);add('chest','torso',rig.chest);add('neck','chest',rig.neck);add('head','neck',rig.head);add('jaw','head',rig.jaw);add('mouth','head',rig.mouthAnchor);
 for(const w of rig.wings){const k='wing.'+(w.side>0?'positiveZ':'negativeZ');add(k+'.shoulder','chest',w.shoulder);add(k+'.elbow',k+'.shoulder',w.elbow);add(k+'.wrist',k+'.elbow',w.wrist);}
 for(const l of rig.legs){const k='leg.'+(l.fore?'fore':'hind')+'.'+(l.side>0?'positiveZ':'negativeZ');add(k+'.hip','torso',l.hip);add(k+'.knee',k+'.hip',l.knee);add(k+'.foot',k+'.knee',l.foot);}
 rig.tail.forEach((node,i)=>add('tail.'+i,i?'tail.'+(i-1):'torso',node));
 const ids=new Set();for(const a of items){if(ids.has(a.id))throw Error('duplicate anchor '+a.id);if(a.parent&&!ids.has(a.parent))throw Error('parent order '+a.id);ids.add(a.id);}
 return items;
}
export function capturePauloTransforms(anchors){
 const clean=v=>{if(!Number.isFinite(v))throw RangeError('nonfinite transform');return Math.round(v*1e7)/1e7;};
 return anchors.map(({id,parent,node})=>({id,parent,translation:node.position.toArray().map(clean),rotation:node.quaternion.toArray().map(clean),scale:node.scale.toArray().map(clean)}));
}
export function mirrorZTransform(t){
 // Reflection S*M*S, S=diag(1,1,-1), preserving scale and proper rotation.
 return {...t,translation:[t.translation[0],t.translation[1],-t.translation[2]],rotation:[-t.rotation[0],-t.rotation[1],t.rotation[2],t.rotation[3]],scale:[...t.scale]};
}
export function samplePauloClip(rig,{name='hover',duration=1,fps=30,signals={},driverFactory,initialPose='hover',afterPose=null}={}){
 if(!Number.isFinite(duration)||duration<=0||duration>10||!Number.isInteger(fps)||fps<20||fps>120)throw RangeError('invalid clip sampling');
 if(typeof driverFactory!=='function')throw TypeError('driverFactory required');
 const anchors=collectPauloAnchors(rig),driver=driverFactory(rig,{initialState:initialPose});driver.reset(initialPose);
 if(afterPose)afterPose(rig,0,0);
 const samples=[{time:0,transforms:capturePauloTransforms(anchors)}],count=Math.ceil(duration*fps);
 for(let i=1;i<=count;i++){const time=Math.min(i/fps,duration),dt=time-samples[samples.length-1].time;driver.update(dt,typeof signals==='function'?signals(time):signals);if(afterPose)afterPose(rig,time,dt);samples.push({time,transforms:capturePauloTransforms(anchors)});}
 return {name,duration,fps,space:'local',units:'rig-local',quaternionOrder:'xyzw',samples};
}

// Restore validated local transforms to the same procedural hierarchy. No gameplay state is restored.
export function restorePauloTransforms(anchors,transforms){
 if(!Array.isArray(transforms)||anchors.length!==transforms.length)throw RangeError('anchor count mismatch');
 for(let i=0;i<anchors.length;i++){const a=anchors[i],t=transforms[i];if(t.id!==a.id||t.parent!==a.parent||t.translation?.length!==3||t.rotation?.length!==4||t.scale?.length!==3||![...t.translation,...t.rotation,...t.scale].every(Number.isFinite)||Math.abs(Math.hypot(...t.rotation)-1)>1e-5)throw RangeError('invalid transform '+a.id);}
 for(let i=0;i<anchors.length;i++){const n=anchors[i].node,t=transforms[i];n.position.fromArray(t.translation);n.quaternion.fromArray(t.rotation);n.scale.fromArray(t.scale);}
}
