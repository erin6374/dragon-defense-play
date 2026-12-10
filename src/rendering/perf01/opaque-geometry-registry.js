// Canonical parked geometry interning: exact buffer equality, not vehicle type.
// Borrowed geometry is never disposed by this cache; caller retains original assets.
export function createOpaqueGeometryRegistry({maxEntries=256,maxBytes=32*1024*1024}={}){
 if(!Number.isInteger(maxEntries)||maxEntries<1||!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('bad registry bounds');
 const buckets=new Map();let known=new WeakMap();let count=0,bytes=0,hits=0,misses=0;
 function signature(g){
  if(!g||g.morphAttributes&&Object.values(g.morphAttributes).some(a=>a.length)||g.groups?.length||g.drawRange?.start!==0||g.drawRange?.count!==Infinity)return null;
  const names=Object.keys(g.attributes??{}).sort(),parts=[];
  if(!names.includes('position'))return null;
  for(const name of names){const a=g.attributes[name];if(a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||!ArrayBuffer.isView(a.array)||!Number.isInteger(a.itemSize))return null;parts.push([name,a]);}
  if(g.index){if(!ArrayBuffer.isView(g.index.array))return null;parts.push(['@index',g.index]);}
  let hash=2166136261,cost=0;const descriptors=[];
  for(const [name,a] of parts){const data=new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength);cost+=data.length;descriptors.push([name,a.array.constructor.name,a.itemSize,!!a.normalized,a.count,data.length]);for(const v of data)hash=Math.imul(hash^v,16777619);}
  return {parts,key:JSON.stringify(descriptors)+':'+(hash>>>0),cost};
 }
 function equal(a,b){return a.parts.every(([name,x],i)=>{const y=b.parts[i][1],u=new Uint8Array(x.array.buffer,x.array.byteOffset,x.array.byteLength),v=new Uint8Array(y.array.buffer,y.array.byteOffset,y.array.byteLength);return u.length===v.length&&u.every((n,j)=>n===v[j]);});}
 return {intern(g){if(known.has(g))return known.get(g);const s=signature(g);if(!s)return g;for(const e of buckets.get(s.key)??[]){if(equal(s,e.signature)){hits++;known.set(g,e.geometry);return e.geometry;}}misses++;if(count<maxEntries&&bytes+s.cost<=maxBytes){if(!buckets.has(s.key))buckets.set(s.key,[]);buckets.get(s.key).push({geometry:g,signature:s});count++;bytes+=s.cost;known.set(g,g);}return g;},stats(){return {count,bytes,hits,misses};},clear(){buckets.clear();count=bytes=hits=misses=0;known=new WeakMap();}};
}
