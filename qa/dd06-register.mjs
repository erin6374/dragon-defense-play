import './register-vendored-three.mjs';
import {registerHooks} from 'node:module';
registerHooks({resolve(name,ctx,next){
 if(name.startsWith('three/addons/'))return {shortCircuit:true,url:new URL('../vendor/three/examples/jsm/'+name.slice(13),import.meta.url).href};
 return next(name,ctx);
}});
