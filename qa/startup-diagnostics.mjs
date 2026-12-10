export async function installStartupDiagnostics(page,report){
 const trace=report.startupTrace??=[];const requests=report.startupRequests??=[];
 page.on('console',m=>{const s=m.text();if(s.startsWith('DD_STARTUP ')||s.startsWith('DD_INPUT ')){if(trace.length<512)trace.push(s);console.log(s);}});
 page.on('requestfailed',r=>{const row={url:r.url(),error:r.failure()?.errorText};if(requests.length<80)requests.push(row);console.log('DD_REQUEST_FAILED '+JSON.stringify(row));});
 page.on('response',r=>{if(r.status()>=400){const row={url:r.url(),status:r.status()};if(requests.length<80)requests.push(row);console.log('DD_RESPONSE_ERROR '+JSON.stringify(row));}});
 page.on('pageerror',e=>console.log('DD_PAGE_ERROR '+String(e)));
 page.on('crash',()=>console.log('DD_PAGE_CRASH'));
 await page.addInitScript(()=>{window.__DD_STARTUP_TRACE_ENABLED=true;
 for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>{const target=e.target?.closest?.('#start-sandbox-direct,#start,#dd-t01-focus,#dd-t01-small,#dd-t01-large,#dd-t01-repair,#dd-t01-street,#dd-tb-exit');if(target)console.info('DD_INPUT '+JSON.stringify({type,id:target.id,trusted:e.isTrusted,ms:performance.now(),ready:window.__DD_COMBINED_READY,boot:window.__DD_BOOT_OK}));},true);
 });
}
