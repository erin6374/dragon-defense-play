import './register-vendored-three.mjs';
import {registerHooks} from 'node:module';
registerHooks({resolve(name,ctx,next){
 if(name.startsWith('three/addons/'))return {shortCircuit:true,url:new URL('../vendor/three/examples/jsm/'+name.slice(13),import.meta.url).href};
 return next(name,ctx);
}});
// Test-only access to the host's real route classifier. No runtime edits.
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(!url.endsWith('/src/rendering/expanded-architecture.js'))return result;
 return {...result,source:Buffer.from(result.source).toString()+'\nexport {buildProtectedRoutes,classifyGeography};'};
}});
