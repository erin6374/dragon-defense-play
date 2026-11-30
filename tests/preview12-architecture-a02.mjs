// A02 focused source-callback geometry audit; not a browser/physics test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderPark13Record} from '../broad-street/park13-integration/park13-background.mjs';
import {intersectionArea} from '../broad-street/park13-integration/park13-polygon-overlap.mjs';
const rows=["park13-GIS-precise-20261127.json","park13-southern-20261127.json"].flatMap(name=>JSON.parse(readFileSync(new URL('../broad-street/park13-integration/'+name,import.meta.url),'utf8')).records);
function audit(rows,render,area){
 function rect(q){const [x,y,z,w,h,d,c,t]=q,C=Math.cos(t),S=Math.sin(t);return [[[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2],[-w/2,-d/2]].map(([u,v])=>[x+C*u+S*v,z-S*u+C*v])]]}
 const vertical=(q,v)=>Math.min(q[1]+q[4]/2,v[1]+v[4]/2)-Math.max(q[1]-q[4]/2,v[1]-v[4]/2)>1e-5;
 const result={count:0,volumes:0,below:[],conflicts:[],unattached:[],records:[],neighborChecks:0};
 for(const rec of rows){
 const boxes=[],blocks=[];const summary=render(rec,{block(...q){blocks.push(q)},box(...q){boxes.push(q)}});
 if(boxes.some(q=>q.length!==8||!q.every(Number.isFinite)||Math.min(q[3],q[4],q[5])<=0))throw Error("Invalid detail "+rec.id);
 result.count+=boxes.length;result.volumes+=blocks.length;
 result.records.push({id:rec.id,boxes,blocks,summary});
 const polys=boxes.map(rect),attached=boxes.map((q,i)=>q[1]+q[4]/2>0&&q[1]-q[4]/2<rec.height+.09&&area(polys[i],rec.polys)>1e-5);
 let changed=true;while(changed){changed=false;for(let i=0;i<boxes.length;i++)if(!attached[i])for(let j=0;j<boxes.length;j++)if(attached[j]&&vertical(boxes[i],boxes[j])&&area(polys[i],polys[j])>1e-5){attached[i]=true;changed=true;break}}
 for(let i=0;i<boxes.length;i++){const q=boxes[i],bottom=q[1]-q[4]/2,top=q[1]+q[4]/2;
 if(bottom< -1e-5)result.below.push({id:rec.id,i,bottom});
 if(!attached[i])result.unattached.push({id:rec.id,i});
 for(const other of rows)if(other!==rec&&bottom<other.height&&top>0){result.neighborChecks++;const overlap=area(polys[i],other.polys);if(overlap>1e-5)result.conflicts.push({id:rec.id,i,other:other.id,overlap})}
 }
 }
 return result;
}
const result=audit(rows,renderPark13Record,intersectionArea);
assert.equal(rows.length,165);assert.equal(result.count,2921);assert.equal(result.volumes,330);assert.deepEqual(result.below,[]);assert.deepEqual(result.conflicts,[]);assert.deepEqual(result.unattached,[]);
console.log(JSON.stringify({scope:'source callback geometry',buildings:rows.length,details:result.count,volumes:result.volumes,neighborChecks:result.neighborChecks,belowGrade:0,neighborConflicts:0,unattached:0},null,2));
