// Parse static imports with Node's JavaScript parser. The player needs only Python.
import {readFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {SourceTextModule} from 'node:vm';

const root=process.argv[2];
const origin='https://archive.invalid';
const {files,pages}=JSON.parse(readFileSync(0,'utf8'));
const inventory=new Set(files);
const requests=new Map();

function urlLike(value) {
  return /^(?:[a-z][a-z\d+.-]*:|\/|\.\.?\/)/i.test(value);
}

function mappedAddress(specifier,parent,base,importMap) {
  const normalized=urlLike(specifier)?new URL(specifier,parent).href:specifier;
  const scoped=Object.entries(importMap.scopes??{})
    .map(([key,value])=>[new URL(key,base).href,value])
    .filter(([key])=>key===parent.href||(key.endsWith('/')&&parent.href.startsWith(key)))
    .sort(([first],[second])=>second.length-first.length);
  for(const mapping of [...scoped.map(([,value])=>value),importMap.imports??{}]) {
    const entries=Object.entries(mapping)
      .map(([key,value])=>[urlLike(key)?new URL(key,base).href:key,value])
      .sort(([first],[second])=>second.length-first.length);
    for(const [key,target] of entries) {
      if(key!==normalized&&!(key.endsWith('/')&&normalized.startsWith(key))) continue;
      if(typeof target!=='string'||!urlLike(target)) throw Error(`Invalid import-map target for ${key}`);
      const mapped=new URL(target,base);
      if(key===normalized) return mapped;
      if(!mapped.href.endsWith('/')) throw Error(`Invalid import-map prefix for ${key}`);
      const resolved=new URL(normalized.slice(key.length),mapped);
      if(!resolved.href.startsWith(mapped.href)) throw Error(`Import escaped its mapped prefix: ${specifier}`);
      return resolved;
    }
  }
  if(urlLike(specifier)) return new URL(specifier,parent);
  throw Error(`Unmapped module ${specifier}`);
}

function parse(source,identifier) {
  const module=new SourceTextModule(source,{identifier});
  return module.moduleRequests?.map(request=>request.specifier)??module.dependencySpecifiers;
}

const graph={};
for(const {page,scripts,importMap,additional} of pages) {
  const base=new URL(page,origin+'/');
  const paths=new Set();
  const visited=new Set();
  async function visit(address,from) {
    if(visited.has(address.href)) return;
    visited.add(address.href);
    const file=decodeURIComponent(address.pathname.slice(1));
    if(address.origin!==origin||!inventory.has(file)) throw Error(`${from} requires missing packaged module ${file}`);
    paths.add(file);
    if(!requests.has(file)) requests.set(file,parse(await readFile(join(root,file),'utf8'),file));
    for(const specifier of requests.get(file)) {
      await visit(mappedAddress(specifier,address,base,importMap),file);
    }
  }
  for(const {src,source} of scripts) {
    if(src) await visit(new URL(src,base),page);
    else for(const specifier of parse(source,page)) {
      await visit(mappedAddress(specifier,base,base,importMap),page);
    }
  }
  for(const file of additional) await visit(new URL(file,origin+'/'),page);
  graph[page]=[...paths].sort();
}
console.log(JSON.stringify(graph));
