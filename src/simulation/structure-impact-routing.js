export function createStructureImpactRouting({city,viewer,expansion}){
 const adapters=new WeakMap();

 function register(owner,impact){
  if(!city.buildings.includes(owner)||owner.school||typeof impact!=='function'||adapters.has(owner)){
   throw Error('A structural impact adapter needs one registered city owner');
  }
  adapters.set(owner,impact);
 }

 function strike(owner,point,{radius,strength,budget,swept=false,allowCityFallback=false}){
  if(!owner||owner.damage>=1||(budget!=null&&(!Number.isFinite(budget)||budget<0)))return false;
  if(owner.expansion)return expansion.strikeTarget(owner.id,strength,point,budget);
  const adapter=adapters.get(owner);
  if(adapter)return adapter({owner,point,radius,strength,budget,swept});
  if(viewer.impactBuilding(owner.id,point,radius,strength,swept,budget))return true;
  if(!allowCityFallback)return false;

  const before=owner.damage;
  const detached=city.impact(owner,point,radius,strength,{budget});
  return Boolean(detached)||owner.damage>before;
 }

 return {register,strike};
}
