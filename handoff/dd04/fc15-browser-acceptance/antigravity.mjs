import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';

// Use an isolated foreground page per tape. The Python overlay serves the same
// index.html and game.js as the release plus the QA observer and input tape.
export async function flightAcceptance(page, mode, out='dd04-runs'){
 if(!['keyboard','pad'].includes(mode))throw Error('unknown input mode');
 await mkdir(out,{recursive:true});
 await page.bringToFront();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.exposeFunction('dd04Capture',async phase=>{
  if(!/^[a-z]+$/.test(phase))throw Error('phase');
  await page.screenshot({path:join(out,mode+'-'+phase+'.png')});
 });
 await page.goto('http://127.0.0.1:8796/index.html?qa=1&motion=1&wave=17&centerCity=1&dd04='+mode+
  '&c02=1&a04Family=1&park13=1&archExp=1&perf01=1&showcase=1',{waitUntil:'domcontentloaded',timeout:150000});
 await page.waitForFunction(()=>!!window.__DD04Flight,null,{timeout:600000});
 const result=await page.evaluate(()=>window.__DD04Flight);
 await writeFile(join(out,mode+'.json'),JSON.stringify({result,errors},null,2));
 if(errors.length||result.status!=='PASS')throw Error([...errors,...result.errors].join(' | ')||mode+' failed');
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {chromium}=await import('playwright');
 const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl']});
 try{
  for(const mode of ['keyboard','pad']){
   const page=await browser.newPage({viewport:{width:1280,height:720}});
   try{console.log(mode,(await flightAcceptance(page,mode,process.argv[2])).metrics);}
   finally{await page.close();}
  }
 }finally{await browser.close();}
}
