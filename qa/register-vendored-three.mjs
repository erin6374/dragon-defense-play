// Node-only QA import mapping; browser gameplay uses index.html's import map.
// Resolve the same checked-in r160 module, not an independently installed npm version.
import {registerHooks} from 'node:module';
const threeURL=new URL('../vendor/three/build/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){
 if(specifier==='three')return {url:threeURL,shortCircuit:true};
 return nextResolve(specifier,context);
}});
