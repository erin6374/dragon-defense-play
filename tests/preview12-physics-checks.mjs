export function runChecks({validateBuilding,createBuildingState,containsParcel,park13DamageHeight,fixtures,records}){
 const results=[];
 const check=(name,fn)=>{if(!fn())throw Error(name);results.push(name);};
 const C=(id,type,extra={})=>({id,type,...extra});
 const graph=()=>({components:[C('a','column'),C('b','column'),C('roof','roof',{supportedBy:['a','b']}),C('trim','trim',{attachedTo:['roof']}),C('wall','facade')]});
 const invalid=components=>validateBuilding({components}).length>0;
 check('valid graph',()=>validateBuilding(graph()).length===0);
 check('duplicate id',()=>invalid([C('a','roof'),C('a','roof')]));
 check('missing ref',()=>invalid([C('a','roof',{supportedBy:['b']})]));
 check('self ref',()=>invalid([C('a','roof',{attachedTo:['a']})]));
 check('support cycle',()=>invalid([C('a','roof',{supportedBy:['b']}),C('b','beam',{supportedBy:['a']})]));
 check('mixed dependency cycle',()=>invalid([C('a','roof',{supportedBy:['b']}),C('b','beam',{attachedTo:['a']})]));
 check('malformed dependency',()=>invalid([C('a','roof',{supportedBy:'b'})]));
 check('invalid initial health',()=>[NaN,Infinity,-1,0,101].every(health=>invalid([C('a','roof',{health})])));
 const state=createBuildingState(graph());
 check('invalid impacts inert',()=>[-1,NaN,Infinity,0,'10'].every(x=>state.impact('a',x).length===0)&&state.state.get('a').health===100);
 check('unknown target inert',()=>state.impact('missing',20).length===0);
 check('partial damage',()=>state.impact('a',40).length===0&&state.state.get('a').health===60);
 check('remaining support',()=>state.impact('a',60).length===1&&state.state.get('roof').alive);
 check('cascade exactly once',()=>JSON.stringify(state.impact('b',100))===JSON.stringify([{type:'componentDestroyed',id:'b'},{type:'componentDetached',id:'roof',cause:'support'},{type:'componentDetached',id:'trim',cause:'attachment'}])&&state.impact('b',100).length===0&&state.state.get('wall').alive);
 const original=graph(),snapshot=createBuildingState(original);original.components[2].supportedBy.length=0;
 check('topology snapshot stable',()=>{snapshot.impact('a',100);snapshot.impact('b',100);return snapshot.state.get('roof').detached;});
 check('fresh state restored',()=>[...createBuildingState(graph()).state.values()].every(s=>s.alive&&!s.detached&&s.health===100));
 const [dx,,dz]=fixtures.transform.viewerToGameTranslation;
 const parcels=records.map(r=>{
  const polys=r.polys.map(poly=>poly.map(ring=>ring.map(([x,z])=>[x+dx,z+dz])));
  const pts=polys.flat(2),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
  return {id:r.id,polys,bounds,x:(bounds[0]+bounds[1])/2,z:(bounds[2]+bounds[3])/2,w:bounds[1]-bounds[0],d:bounds[3]-bounds[2],h:r.height};
 });
 for(const f of fixtures.fixtures){
  const p=parcels.find(r=>r.id===f.id);
  check(f.id+' exact source bounds within 1e-8m',()=>p&&p.bounds.every((v,i)=>Math.abs(v-f.worldBoundsXZ[i])<1e-8)&&Math.abs(p.h-f.height)<1e-8&&p.w>0&&p.d>0&&p.h>0);
  let hit;
  for(let i=1;i<20&&!hit;i++)for(let j=1;j<20&&!hit;j++){
   const x=p.bounds[0]+p.w*i/20,z=p.bounds[2]+p.d*j/20;
   if(containsParcel(p,x,z)&&parcels.every(q=>q===p||!containsParcel(q,x,z)))hit={x,z};
  }
  check(f.id+' exclusive source polygon contact',()=>!!hit);
  const y=p.h,site={x:hit.x-dx,y,z:hit.z-dz,radius:2.5,budget:.15};
  const h0=park13DamageHeight(y,site.x,site.z,y,0,[]);
  const h1=park13DamageHeight(y,site.x,site.z,y,.15,[site]);
  const h2=park13DamageHeight(y,site.x,site.z,y,.30,[site,site]);
  check(f.id+' progressive local deformation',()=>h0>h1&&h1>h2&&h2>0);
  check(f.id+' local dent vs remote same damage',()=>h1<park13DamageHeight(y,site.x+10,site.z,y,.15,[site]));
  check(f.id+' terminal deformation and repair',()=>Math.abs(park13DamageHeight(y,site.x,site.z,y,1,[site])-y*.025)<1e-9&&park13DamageHeight(y,site.x,site.z,y,0,[])===y);
 }
 return results;
}
