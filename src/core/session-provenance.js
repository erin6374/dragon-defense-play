// Session provenance is additive. The package manifest declares the source SHA;
 // this is not a re-hash of every runtime payload. No extra GL context or upload.
const switches=['c02','c01','a04Family','archExp','perf01','showcase','park13','t01','t044','visualWorld','perf07Corridor','perf07Registry','perf01Batch','perf01Reset','meteorUpperLaunch','vehicleVisual','authoredA01','authoredA02','authoredA03','disasterRealism','waterVisuals','ruptureSpray','qa','motion','benchmark'];
export function launchProvenance(params){
 const result={};
 for(const name of switches){const values=params.getAll(name);if(values.length===1&&['0','1'].includes(values[0]))result[name]=values[0];}
 const fps=params.getAll('fps');if(fps.length===1&&/^\d{1,3}$/.test(fps[0])&&+fps[0]>=1&&+fps[0]<=240)result.fps=+fps[0];
 for(const [key,allowed] of [['loop',['rally']],['recovery',['choice']]]){const values=params.getAll(key);if(values.length===1&&allowed.includes(values[0]))result[key]=values[0];}
 return result;
}
export function clientProvenance(ua=''){
 const browser=/Edg(?:A|iOS)?\/(\d+)/.exec(ua)||/OPR\/(\d+)/.exec(ua)||/(?:Chrome|CriOS)\/(\d+)/.exec(ua)||/(?:Firefox|FxiOS)\/(\d+)/.exec(ua)||/Version\/(\d+).*Safari/.exec(ua);
 const family=!browser?'unknown':/Edg/.test(browser[0])?'Edge':/OPR/.test(browser[0])?'Opera':/Chrome|CriOS/.test(browser[0])?'Chrome':/Firefox|FxiOS/.test(browser[0])?'Firefox':'Safari';
 const os=/Android/.test(ua)?'Android':/iPhone|iPad|iPod/.test(ua)?'iOS':/Windows/.test(ua)?'Windows':/Mac OS X|Macintosh/.test(ua)?'macOS':/CrOS/.test(ua)?'ChromeOS':/Linux/.test(ua)?'Linux':'unknown';
 return {browser:family,majorVersion:browser?Number(browser[1]):null,os};
}
const unknown=status=>({status,sourceCommit:null,manifestSha256:null,manifestHashStatus:'unavailable'});
export function validatePackageManifest(data,{version,build}){
 if(!data||typeof data!=='object'||!(/^[a-f0-9]{40}$/.test(data.commit??''))||!data.files||!(/^[a-f0-9]{64}$/.test(data.files['src/game.js']?.sha256??'')))return unknown('malformed');
 if(data.version!==version||data.build!==build)return unknown('build-mismatch');
 return {...unknown('manifest-validated'),sourceCommit:data.commit,payloadCount:Object.keys(data.files).length};
}
export function createPackageProvenance({version,build,fetcher=globalThis.fetch?.bind(globalThis),digest=async bytes=>globalThis.crypto?.subtle?new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)):null,timeoutMs=15000}){
 let cached=unknown('not-loaded'),pending=null;
 function load(){
  if(pending)return pending;
  if(['manifest-validated','missing','malformed','build-mismatch'].includes(cached.status))return Promise.resolve({...cached});
  pending=(async()=>{const controller=new AbortController();let timer;
   try{
    const bytes=await Promise.race([(async()=>{
     if(!fetcher)return null;
     const response=await fetcher('./PACKAGE-MANIFEST.json',{cache:'no-store',signal:controller.signal});
     if(response.status===404)return null;
     if(!response.ok)throw Error('manifest request failed');
     return response.arrayBuffer();
    })(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('manifest timeout'));},timeoutMs);})]);
    if(!bytes)return cached=unknown('missing');
    if(bytes.byteLength>2*1024*1024)return cached=unknown('malformed');
    let data;try{data=JSON.parse(new TextDecoder().decode(bytes));}catch{return cached=unknown('malformed');}
    const result=validatePackageManifest(data,{version,build});
    if(result.sourceCommit){try{const hash=await digest(bytes);if(hash?.length===32){result.manifestSha256=Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');result.manifestHashStatus='computed';}}catch{}}
    return cached=result;
   }catch{return cached=unknown('unavailable');}
   finally{clearTimeout(timer);}
  })().finally(()=>{pending=null;});return pending;
 }
 return {load,snapshot:()=>({...cached})};
}
export function sessionTiming({start,exported,elapsed,frames,frameSeconds,samples,stalls}){
 return {startUTC:start>0?new Date(start).toISOString():null,exportUTC:new Date(exported).toISOString(),wallSeconds:start>0?Math.max(0,(exported-start)/1000):null,activeSimulationSeconds:elapsed,renderedFrameDeltaSeconds:frameSeconds,renderedFrames:frames,frameSampleCount:samples,frameSampleStride:4,frameSampleCap:1500,frameSampleClampMs:250,stallRecordsExported:Math.min(stalls,45),stallRetentionCap:100,stallExportCap:45,definitions:{activeSimulationSeconds:'elapsed fixed-step gameplay clock; excludes paused and defeat aftermath; includes sandbox and settlement when active',renderedFrameDeltaSeconds:'sum of render-loop deltas since session reset; may include paused/menu/result frames and differs from wall or simulation time',wallSeconds:'wall time from session reset to snapshot, including pauses and transitions',renderSubmissionCpuMs:'CPU submission, not GPU duration'}};
}
