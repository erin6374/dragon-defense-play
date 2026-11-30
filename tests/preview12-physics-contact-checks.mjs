// Source-function harness: exact collision/math and strike routing, renderer side effects spied.
export function runP02(s){
 const cut=(v,a,b)=>{const i=v.indexOf(a),j=v.indexOf(b,i);if(i<0||j<0)throw Error('Missing extraction marker '+a);return v.slice(i,j);};
 const load=(v,n,bindings={})=>new Function(...Object.keys(bindings),v.replace(/^import .*;$/gm,'').replace(/\bexport\s+(?=(?:const|function)\b)/g,'')+'\nreturn {'+n.join(',')+'};')(...Object.values(bindings));
 const {buildings}=load(s[7],['buildings']);
 const v=load(cut(s[0],'export const VIEWER_TO_GAME_X','export async function loadViewerGrid')+s[0].slice(s[0].indexOf('// The 2207 Broad')),['viewerParcels','containsParcel','ownsSchoolFootprint','schoolGameEnvelope','VIEWER_TO_GAME_X','VIEWER_TO_GAME_Z'],{buildings});
 const {traceMeteorCollision:trace}=load(s[1],['traceMeteorCollision'],v);
 const {schoolMeteorBudget:budget,penetrationDamageStep:step}=load(cut(s[3],'function schoolMeteorBudget','let schoolComponentIndex'),['schoolMeteorBudget','penetrationDamageStep']);
 const {createPark13BreachTracer:breach}=load(s[8],['createPark13BreachTracer']);
 const rows=JSON.parse(s[4]).rows,primary=v.viewerParcels(rows),school=v.schoolGameEnvelope(rows);
 const bounds={min:{x:school.minX,y:0,z:school.minZ},max:{x:school.maxX,y:school.h,z:school.maxZ}};
 const dx=v.VIEWER_TO_GAME_X,dz=v.VIEWER_TO_GAME_Z;
 const records=[...JSON.parse(s[5]).records,...JSON.parse(s[6]).records];
 const expansion=records.map(r=>{const polys=r.polys.map(p=>p.map(q=>q.map(([x,z])=>[x+dx,z+dz]))),pts=polys.flat(2),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs);return {id:r.id,polys,x:(a+b)/2,z:(c+d)/2,w:b-a,d:d-c,h:r.height,damage:0};});
 const results=[],check=(name,f)=>{if(!f())throw Error(name);results.push(name);},near=(a,b)=>Math.abs(a-b)<1e-7;
 const drop=(x,z)=>trace({x,y:100,z},{x,y:0,z},primary,bounds,true,expansion);
 const owners=new Map(expansion.map((b,i)=>[b.id,{id:b.id,record:records[i],collision:b,damage:0,impacts:[],volumes:[]}]));
 const spawned=[];
 // Spy the renderer mutation boundary; real strikeTarget budget and site conversion.
 const setDamage=(id,d)=>{const o=owners.get(id);o.damage=d;o.collision.damage=d;o.collision.h=o.record.height*(d===1?.025:1-.75*d);return true;};
 const {strikeTarget:strike}=load(cut(s[2],' function strikeTarget',' root.updateMatrixWorld(true)'),['strikeTarget'],{owners,setDamage,fragments:{spawn:(...args)=>spawned.push(args)},VIEWER_TO_GAME_X:dx,VIEWER_TO_GAME_Z:dz});
 check('122 foreground campaign targets',()=>primary.length===122);
 check('165 unique expansion owners',()=>expansion.length===165&&owners.size===165);
 const all=[...primary,...expansion];
 const exclusive=p=>{for(let i=1;i<20;i++)for(let j=1;j<20;j++){const x=p.x-p.w/2+p.w*i/20,z=p.z-p.d/2+p.d*j/20;if(v.containsParcel(p,x,z)&&all.every(q=>q===p||!v.containsParcel(q,x,z)))return {x,z};}throw Error('No exclusive point '+p.id);};
 for(const id of ['park13-1012856','park13-1003184']){
  const p=expansion.find(q=>q.id===id),pt=exclusive(p),o=owners.get(id);
  const hit=drop(pt.x,pt.z);
  check(id+' actual swept roof ownership',()=>hit.kind==='expansion'&&hit.building===p&&near(hit.point.y,p.h));
  const others=[...owners.values()].filter(q=>q!==o).map(q=>[q,q.damage,q.impacts.length]);
  for(const size of [1.35,3.6,3.6]){
   const before=o.damage,h=drop(pt.x,pt.z),n=spawned.length;
   check(id+' budget '+size+' at '+before,()=>h.building===p&&strike(h.building.id,budget(size)/.15,h.point)&&near(o.damage,before+budget(size))&&spawned.length===n+1);
  }
  check(id+' no other owner mutation',()=>others.every(([q,d,n])=>q.damage===d&&q.impacts.length===n));
  check(id+' exact-once impact frame',()=>o.impacts.every(i=>near(i.x+dx,pt.x)&&near(i.z+dz,pt.z)));
  check(id+' lower roof after strikes',()=>near(drop(pt.x,pt.z).point.y,o.record.height*(1-.75*.35)));
  check(id+' invalid strike inert',()=>!strike(id,-1,hit.point)&&!strike(id,NaN,hit.point)&&near(o.damage,.35));
  // Repair boundary is a spy, not the actual renderer restoration.
  setDamage(id,0);o.impacts.length=0;
  check(id+' restored proxy contact',()=>near(drop(pt.x,pt.z).point.y,o.record.height));
 }
 const schoolPt={x:school.x,z:school.z},sh=drop(schoolPt.x,schoolPt.z);
 check('school actual roof ownership',()=>sh.kind==='school'&&near(sh.point.y,school.h));
 for(const size of [1.35,3.6]){
  const b=budget(size),stop=-.8,start=sh.point.y;let remain=b,prev=start,partial=false;
  for(let i=1;i<=20;i++){const curr=start+(stop-start)*i/20,d=step(b,remain,start,stop,prev,curr);remain-=d;prev=curr;if(remain>1e-7&&remain<b)partial=true;}
  check('school progressive budget '+size,()=>partial&&near(remain,0)&&near(b,size===1.35?.05:.15));
 }
 const neighbor=primary.find(p=>p.id==='1007132'),np=exclusive(neighbor);
 check('school neighbor retains ownership',()=>drop(np.x,np.z).building===neighbor);
 const rect=(id,z)=>({id,x:0,z,w:4,d:4,h:10,damage:0});
 const a=rect('near',5),b=rect('far',15),start={x:0,y:9,z:0},end={x:0,y:2,z:20};
 check('depth aligned first contact independent of order',()=>trace(start,end,[b,a],bounds,false).building===a&&trace(start,end,[a,b],bounds,false).building===a);
 a.damage=1;
 check('collapsed first proxy skipped',()=>trace(start,end,[a,b],bounds,false).building===b);
 const triangle=[-2,4,-2,2,4,-2,0,4,2];
 const proxy={...rect('breached',0),traceBreach:breach(triangle)};
 check('breach tracer hits lower exposed surface',()=>near(trace({x:0,y:20,z:0},{x:0,y:0,z:0},[],bounds,false,[proxy]).point.y,4));
 check('breach tracer misses hole and reaches ground',()=>trace({x:1.9,y:20,z:1.9},{x:1.9,y:0,z:1.9},[],bounds,false,[proxy]).kind==='ground');
 check('ascending segment ignored',()=>trace({x:0,y:2,z:0},{x:0,y:20,z:0},[],bounds,false,[proxy])===null);
 return results;
}
