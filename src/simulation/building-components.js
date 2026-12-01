// Portable logical building graph: no Three.js imports. Coordinates in world units.
export const COMPONENT_TYPES=Object.freeze(['foundation','column','beam','slab','loadBearingWall','facade','window','door','roof','trim']);
export function validateBuilding(building){
 const errors=[],parts=building?.components;
 if(!Array.isArray(parts))return ['Expected components array'];
 const byId=new Map();
 for(const c of parts){
  if(!c||typeof c.id!=='string'||!c.id.trim()||byId.has(c.id)){errors.push('Missing/duplicate component ID: '+c?.id);continue;}
  byId.set(c.id,c);
  if(!COMPONENT_TYPES.includes(c.type))errors.push('Unknown type '+c.type);
  if(c.health!==undefined&&(!Number.isFinite(c.health)||c.health<=0||c.health>100))errors.push('Invalid initial health: '+c.id);
 }
 const indegree=new Map(),dependents=new Map();
 for(const id of byId.keys()){indegree.set(id,0);dependents.set(id,[]);}
 for(const [id,c] of byId){
  const refs=new Set();
  for(const key of ['supportedBy','attachedTo']){
   const list=c[key];if(list===undefined)continue;
   if(!Array.isArray(list)){errors.push(id+' invalid '+key);continue;}
   for(const ref of list){
    if(!byId.has(ref))errors.push(id+' references missing '+ref);
    else if(ref===id)errors.push(id+' references itself');
    else refs.add(ref);
   }
  }
  for(const ref of refs){indegree.set(id,indegree.get(id)+1);dependents.get(ref).push(id);}
 }
 // Iterative topological traversal detects cycles across both edge types.
 const ready=[...byId.keys()].filter(id=>indegree.get(id)===0);
 for(let i=0;i<ready.length;i++)for(const id of dependents.get(ready[i])){
  indegree.set(id,indegree.get(id)-1);if(indegree.get(id)===0)ready.push(id);
 }
 if(ready.length!==byId.size)errors.push('Cyclic structural dependency');
 return errors;
}
export function createBuildingState(building){
 const errors=validateBuilding(building);if(errors.length)throw Error(errors.join('; '));
 const parts=building.components.map(c=>({...c,supportedBy:[...(c.supportedBy||[])],attachedTo:[...(c.attachedTo||[])]}));
 const state=new Map(parts.map(c=>[c.id,{health:c.health??100,alive:true,detached:false}]));
 return {state,impact(id,amount){
  const s=state.get(id);if(!s||!s.alive||!Number.isFinite(amount)||amount<=0)return [];
  s.health=Math.max(0,s.health-amount);if(s.health>0)return [];
  s.alive=false;const events=[{type:'componentDestroyed',id}];let changed=true;
  while(changed){changed=false;for(const c of parts){
   const t=state.get(c.id);if(!t.alive)continue;
   const lostSupport=c.supportedBy.length>0&&c.supportedBy.every(parent=>!state.get(parent).alive);
   const lostAttachment=c.attachedTo.some(parent=>!state.get(parent).alive);
   if(lostSupport||lostAttachment){t.alive=false;t.detached=true;events.push({type:'componentDetached',id:c.id,cause:lostSupport?'support':'attachment'});changed=true;}
  }}
  return events;
 }};
}
