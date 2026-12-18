// DD04 host adapter. Damage and child plans are supplied by canonical gameplay
// policies; this module owns only admission, retained contacts and scene commit.
const point = p => p && [p.x,p.y,p.z].every(Number.isFinite);
const keyOf = (run,id) => JSON.stringify([run,id]);
export function createMeteorContactTransactions({runId,capacity,maxPending=128,maxRetained=512,
  meteors,scene,plan,createChild,onCommit=()=>{}}) {
  if(!runId || !Number.isSafeInteger(capacity)||capacity<1 ||
     !Number.isSafeInteger(maxPending)||maxPending<1 ||
     !Number.isSafeInteger(maxRetained)||maxRetained<maxPending)throw new RangeError('invalid limits');
  let run=runId, nextSequence=0, lastAttemptSequence=0;
  const queue=new Map(), committed=new Set();
  const identity=c=>keyOf(run,c.id);
  function submit(input) {
    const contacts=Array.isArray(input)?input:[input];
    if(!contacts.length || new Set(contacts.map(c=>c.parent)).size!==contacts.length)throw new RangeError('invalid contact group');
    for(const c of contacts)if(!c || c.runId!==run || c.id==null || !c.parent ||
      !Number.isFinite(c.damage)||c.damage<=0 || !point(c.position))return {status:'invalid'};
    const keys=contacts.map(identity);
    if(keys.every(k=>committed.has(k)||[...queue.values()].some(g=>g.keys.includes(k))))return {status:'duplicate',accepted:true};
    if(keys.some(k=>committed.has(k)||[...queue.values()].some(g=>g.keys.includes(k))))return {status:'partial-duplicate'};
    if(contacts.some(c=>!meteors.includes(c.parent)||c.parent.grounded))return {status:'stale'};
    if(queue.size>=maxRetained)return {status:'backpressure',accepted:false};
    // Pose and velocity are sampled now, never replaced with a separated pair's
    // later pose. Keep the real parent reference for staleness and numeric IDs.
    const sampled=contacts.map(c=>Object.freeze({...c,position:Object.freeze({...c.position}),
      velocity:Object.freeze({...c.velocity}),source:c.source??'physical'}));
    queue.set(keys[0],{contacts:sampled,keys,sequence:++nextSequence,status:null});
    return {status:queue.size>maxPending?'retained-overflow':'queued',accepted:true};
  }
  function attempt(group) {
    const live=group.contacts.filter(c=>meteors.includes(c.parent));
    if(!live.length)return {status:'stale'};
    const proposals=live.map(c=>{
      const hp=Math.max(0,c.parent.hp-c.damage);
      const p=plan(c.parent,c,hp);
      if(!p || !Array.isArray(p.children)||!Number.isFinite(p.hp)||p.hp<0)throw new Error('invalid canonical plan');
      return {...p,contact:c,parent:c.parent,terminal:p.hp===0};
    });
    const required=proposals.reduce((n,p)=>n+p.children.length-(p.terminal?1:0),0);
    if(meteors.length+required>capacity)return {status:'capacity'};
    const prior=meteors.slice(), priorScene=scene.children.slice(), old=new Set(priorScene);
    const snapshots=proposals.map(p=>({parent:p.parent,hp:p.parent.hp,phase:p.parent.fracturePhase}));
    const staged=[];
    const rollback=()=>{
      for(const obj of [...scene.children])if(!old.has(obj))scene.remove(obj);
      for(const obj of priorScene)if(obj.parent!==scene)scene.add(obj);
      scene.children.splice(0,scene.children.length,...priorScene);
      meteors.splice(0,meteors.length,...prior);
      for(const s of snapshots){s.parent.hp=s.hp;s.parent.fracturePhase=s.phase;}
    };
    try {
      for(const p of proposals)for(const spec of p.children){
        const child=createChild(spec,p.parent,p.contact);
        if(!child?.mesh||child.mesh.parent||child.plume?.parent)throw new Error('factory must return detached children');
        staged.push(child);
      }
      if(prior.some((m,i)=>meteors[i]!==m)||meteors.length!==prior.length||
         scene.children.length!==priorScene.length||priorScene.some((o,i)=>scene.children[i]!==o))throw new Error('factory mutated host');
      if(new Set(staged.map(m=>m.id)).size!==staged.length || staged.some(c=>prior.some(m=>m.id===c.id)))throw new Error('identity conflict');
      const objects=staged.flatMap(m=>m.plume?[m.mesh,m.plume]:[m.mesh]);
      if(new Set(objects).size!==objects.length)throw new Error('shared child scene object');
      for(const c of staged){scene.add(c.mesh);if(c.plume)scene.add(c.plume);meteors.push(c);}
      for(const p of proposals)if(p.terminal){
        scene.remove(p.parent.mesh);if(p.parent.plume)scene.remove(p.parent.plume);
        if(p.parent.mesh.parent===scene||scene.children.includes(p.parent.mesh)||
          (p.parent.plume&&(p.parent.plume.parent===scene||scene.children.includes(p.parent.plume))))throw new Error('retirement rejected');
        meteors.splice(meteors.indexOf(p.parent),1);
      }
      if(meteors.length>capacity||staged.some(c=>c.mesh.parent!==scene || !scene.children.includes(c.mesh) ||
        (c.plume&&(c.plume.parent!==scene||!scene.children.includes(c.plume)))))throw new Error('admission rejected');
      for(const p of proposals){p.parent.hp=p.hp;p.parent.fracturePhase=p.phase??p.parent.fracturePhase;}
    }catch(error){rollback();return {status:'scene-admission-failed',error:String(error)};}
    // Commit identity before calling effects/rewards. Exceptions in presentation
    // cannot cause a second retirement or damage application on the next tick.
    group.keys.forEach(k=>committed.add(k));
    const errors=[];
    for(const p of proposals){
      const children=staged.filter(c=>c.parentId===p.parent.id);
      try{onCommit({...p,children});}catch(error){errors.push(String(error));}
    }
    return {status:'committed',proposals,errors};
  }
  return {submit,
    pump({maxAttempts=8}={}) {
      if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw new RangeError('invalid attempts');
      const results=[];let attempts=0;
      // Round-robin across independent groups, retaining strict FIFO per parent.
      // Otherwise a prefix of eight capacity-blocked split requests can starve
      // every later zero-net/negative-net retirement that would free capacity.
      const ordered=[...queue.entries()];
      const pivot=ordered.findIndex(([,g])=>g.sequence>lastAttemptSequence);
      const visit=pivot>0?[...ordered.slice(pivot),...ordered.slice(0,pivot)]:ordered;
      for(const [key,g] of visit){
        if(attempts>=maxAttempts)break;
        const parents=new Set(g.contacts.map(c=>c.parent));
        let older=false;
        for(const prior of queue.values()){
          if(prior.sequence>=g.sequence)break;
          if(prior.contacts.some(c=>parents.has(c.parent))){older=true;break;}
        }
        if(older)continue;
        attempts++;lastAttemptSequence=g.sequence;
        const result=attempt(g);g.status=result.status;results.push({key,...result});
        if(result.status==='committed'||result.status==='stale')queue.delete(key);
      }
      return {attempts,results,pending:queue.size,pendingCapacity:[...queue.values()].some(g=>g.status==='capacity')};
    },
    hasPending(parent){return [...queue.values()].some(g=>g.contacts.some(c=>c.parent===parent));},
    get size(){return queue.size;}, get runId(){return run;},
    reset(nextRun){if(!nextRun||nextRun===run)throw new RangeError('new run required');const dropped=queue.size;queue.clear();committed.clear();run=nextRun;nextSequence=lastAttemptSequence=0;return dropped;}
  };
}
