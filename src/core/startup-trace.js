export function rendererIdentity(gl){
 let masked=null;
 try{masked=String(gl.getParameter(gl.RENDERER)||'')||null;}catch{}
 try{const ext=gl.getExtension('WEBGL_debug_renderer_info');if(ext){
 const renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||'')||null;
 const vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)||'')||null;
 if(renderer)return {renderer,vendor,status:'unmasked',software:/SwiftShader|llvmpipe|Software|WARP|Basic Render Driver/i.test(renderer)};
 }}catch{}
 return {renderer:masked,vendor:null,status:masked?'masked':'unavailable',software:masked?/SwiftShader|llvmpipe|Software|WARP|Basic Render Driver/i.test(masked):null};
}
export function createStartupTrace({now=()=>performance.now(),emit=()=>{},limit=256}={}){
 const events=[];
 return {mark(phase,edge,detail={}){const event={phase,edge,ms:Math.round(now()*10)/10,...detail};if(events.length>=limit)events.shift();events.push(event);try{emit(event);}catch{}return event;},snapshot:()=>events.map(e=>({...e}))};
}
