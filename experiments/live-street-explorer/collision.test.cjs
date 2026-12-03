// Run from repository root: node experiments/live-street-explorer/collision.test.cjs
// Execute the exact pure functions in the browser source, not a copied implementation.
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=readFileSync(join(__dirname,'index.html'),'utf8');
const start=html.indexOf('function inRing('),end=html.indexOf('const $=id=>',start);
assert(start>=0&&end>start,'pure function boundaries');
const {makeCollider,walkStep,movement}=vm.runInNewContext(html.slice(start,end)+';({makeCollider,walkStep,movement})');
const source=JSON.parse(readFileSync(join(__dirname,'../../broad-street/mapped-data.json'),'utf8'));
const blocked=makeCollider([[[[0,0],[10,0],[10,10],[0,10]],[[3,3],[7,3],[7,7],[3,7]]]]);
const actual=makeCollider(source.rows.flatMap(r=>r.polys||[]).map(p=>p.map(r=>r.map(([x,z])=>[x+255.88,z+22.06]))));
const bounds=[-100,100,-100,100],cross=walkStep({x:-2,z:5},15,0,blocked,bounds),slide=walkStep({x:-1,z:2},2,2,blocked,bounds),d=movement(0,1,1,4,1);
const checks=[['solid interior',blocked(1,1)],['hole interior free',!blocked(5,5)],['radius contact',blocked(-.2,5)],['outside free',!blocked(-.5,5)],['no tunneling',cross.x<0],['wall slide',slide.z>3.9&&slide.x<0],['bounds clamp',walkStep({x:99,z:0},10,0,()=>false,bounds).x===100],['normalized diagonal',Math.abs(Math.hypot(d.dx,d.dz)-4)<1e-9],['forward negative Z',movement(0,1,0,1,1).dz===-1],['mapped source spawn free',!actual(0,16.25)],['mapped school footprint blocks',actual(0,-15)]];
for(const [name,pass] of checks){assert(pass,name);console.log('PASS',name);}
console.log(checks.length+'/'+checks.length+' passed');
