import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {mkdir, stat, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {cpus, platform, release} from 'node:os';
import {extname, relative, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runRegressions} from './regressions.mjs';

const {chromium} = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)));
const [outputArg, ...roots] = process.argv.slice(2);
assert.ok(outputArg && roots.length, 'Usage: node qa/perf01/benchmark.mjs OUTPUT CHECKOUT [CHECKOUT...]');
const output = resolve(outputArg);
await mkdir(output, {recursive:true});
const repeats = Number(process.env.PERF01_REPEATS ?? 5);
const duration = Number(process.env.PERF01_MS ?? 8500);
const presets = (process.env.PERF01_PRESETS ?? 'balanced,cinematic').split(',');
const scenes = (process.env.PERF01_SCENES ?? 'idle,barrage,traffic,fire,transition').split(',');
const backend = process.env.PERF01_BACKEND ?? (platform() === 'win32' ? 'd3d11' : 'swiftshader');
const cases = process.env.PERF01_CASES?.split(',').map(value=>value.split('/')) ??
  presets.flatMap(preset=>scenes.filter(scene=>scene!=='transition'||preset==='cinematic').map(scene=>[preset,scene]));
const seed = 20261202;
assert.ok(Number.isInteger(repeats) && repeats > 0 && duration >= 1000);
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
const sources = [];
const manifest = {seed, repeats, duration, cases, backend, host:{platform:platform(),os:release(),cpu:cpus()[0]?.model}, runs:[], errors:[]};
const save = () => writeFile(resolve(output,'index.json'),JSON.stringify(manifest,null,2));

async function serve(root) {
  const server = createServer(async (req,res) => {
    try {
      const address = new URL(req.url,'http://localhost');
      const file = resolve(root,'.'+decodeURIComponent(address.pathname === '/' ? '/index.html' : address.pathname));
      const path = relative(root,file);
      if (path.startsWith('..') || /^[a-z]:/i.test(path)) return res.writeHead(403).end();
      const info = await stat(file);
      if (!info.isFile()) return res.writeHead(404).end();
      res.writeHead(200,{'Content-Type':mime[extname(file)] ?? 'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-store'});
      createReadStream(file).on('error',() => res.destroy()).pipe(res);
    } catch {res.writeHead(404).end();}
  });
  await new Promise((yes,no) => {server.once('error',no);server.listen(0,'127.0.0.1',yes);});
  return {server,url:'http://127.0.0.1:'+server.address().port+'/'};
}

async function sample(page, label, state) {
  if (state.scene==='reset' || state.scene==='camera') {
    await page.evaluate(({label,state,seed})=>{
      const b=window.__DD_BENCHMARK;
      b.reseed(seed);b.setCap(0);
      const preset=document.getElementById('graphics');
      preset.value=state.preset;preset.dispatchEvent(new Event('change'));
      document.getElementById('start-wave').value='6';
      if (state.scene==='reset') {
        const button=document.getElementById(label==='cold'?'start':'restart');
        button.addEventListener('pointerdown',()=>b.start(label),{once:true,capture:true});
        let clickStarted;
        button.addEventListener('click',()=>{clickStarted=performance.now();},{once:true,capture:true});
        function measureClick(event) {
          if (!button.contains(event.target)) return;
          document.removeEventListener('click',measureClick);
          window.__perf01ScenarioSteps={control:performance.now()-clickStarted};
        }
        document.addEventListener('click',measureClick);
      }
    },{label,state,seed});
    if (state.scene==='reset') {
      await page.locator(label==='cold'?'#start':'#restart').click();
      assert.ok(await page.evaluate(()=>window.__DD_QA.snap().active),'Start/Restart entry point did not activate');
    } else {
      if (label==='cold') await page.locator('#start').click();
      await page.waitForTimeout(750);
      await page.evaluate(label=>{
        const b=window.__DD_BENCHMARK;
        b.start(label);
        const start=performance.now();
        if (!window.__DD_QA.setSubwayCam(true)) throw Error('Wave 6 subway camera was unavailable');
        window.__perf01ScenarioSteps={control:performance.now()-start};
        setTimeout(()=>window.__DD_QA.setSubwayCam(false),1000);
      },label);
    }
  } else {
  await page.evaluate(({label,state,seed}) => {
    const q = window.__DD_QA;
    const b = window.__DD_BENCHMARK;
    b.reseed(seed); b.setCap(0);
    const steps=window.__perf01ScenarioSteps={};
    function timed(key,work) {
      const start=performance.now();
      work();
      steps[key]=performance.now()-start;
    }
    function setPreset(value) {
      const control = document.getElementById('graphics');
      control.value = value; control.dispatchEvent(new Event('change'));
    }
    if (!['night','ignition','impact'].includes(state.scene)) b.start(label);
    timed('preset',()=>setPreset(state.scene === 'transition' ? 'balanced' : state.preset));
    timed('startAndSnapshot',()=>q.start({idle:1,barrage:4,traffic:5,fire:7,transition:6,night:1,ignition:1,impact:4}[state.scene]));
    timed('closeAndSnapshot',()=>q.closeCinematic());
    timed('repairAndSnapshot',()=>q.repairAllBuildings());
    timed('clearAndSnapshot',()=>q.clearMeteors());
    timed('modeAndSnapshot',()=>q.toggleFreeFlight(!['barrage','impact'].includes(state.scene)));
    q.setMusicMuted(true); q.setSfxMuted(true);
    switch (state.scene) {
      case 'idle': q.move(0,22); break;
      case 'barrage':
        window.__DD_SANDBOX.spawnMeteorBarrage();
        window.__DD_SANDBOX.spawnMeteorBarrage();
        break;
      case 'traffic':
        q.move(-18,.8);
        for (let i=0;i<6;i++) q.spawnCar(-35+i*14,i%2?13.5:19.5,i%2?1:-1,i===0?'fire':'sedan');
        break;
      case 'impact':
        break;
      case 'night':
      case 'ignition':
        q.move(0,22);
        break;
      case 'fire':
        window.__DD_SANDBOX.setLevelAtmosphere(5);
        document.getElementById('dd-tb-ignite-block')?.click();
        window.__DD_SANDBOX.dispatchFirefighters();
        break;
      case 'transition':
        setPreset('cinematic');
        q.setSubwayCam(true);
        setTimeout(() => q.setSubwayCam(false),1000);
        break;
      default: throw Error('Unknown benchmark scene ' + state.scene);
    }
  },{label,state,seed});
  if (['night','ignition','impact'].includes(state.scene)) {
    // Isolate the trigger from the reset and QA snapshot overhead. The preset,
    // camera and active session have already rendered before collection.
    await page.waitForTimeout(750);
    await page.evaluate(({label,scene}) => {
      window.__DD_BENCHMARK.start(label);
      if(scene==='impact') {
        window.__DD_SANDBOX.spawnMeteorBarrage();
        window.__DD_SANDBOX.spawnMeteorBarrage();
        return;
      }
      window.__DD_SANDBOX.setLevelAtmosphere(5);
      if(scene==='ignition') {
        document.getElementById('dd-tb-ignite-block')?.click();
        window.__DD_SANDBOX.dispatchFirefighters();
      }
    },{label,scene:state.scene});
  }
  }
  await page.waitForTimeout(duration);
  const result = await page.evaluate(() => {
    const run = window.__DD_BENCHMARK.stop();
    const r = window.__DD_RENDERER;
    const memory = {...r.info.memory, programs:r.info.programs?.length};
    const longTasks = window.__perf01BenchmarkLongTasks.filter(t => t.utc >= run.startUTC && t.utc <= run.endUTC);
    const programs=window.__perf01ProgramEvents?.filter(e=>e.utc>=run.startUTC&&e.utc<=run.endUTC);
    return {...run,memory,longTasks,programs,scenarioSteps:window.__perf01ScenarioSteps,perf01:window.__DD_PERF01?.snapshot()};
  });
  assert.ok(result.frames > 2, 'Insufficient rendered frames');
  assert.equal(result.droppedSamples,0);
  assert.ok(result.samples.every(f => !f.contextLost),'WebGL context lost');
  return result;
}

function gpuSampler() {
  if (backend === 'swiftshader' || platform() !== 'win32') return {rows:[],close:async()=>{}};
  const rows = [], errors = [];
  const proc = spawn('nvidia-smi',['--query-gpu=timestamp,utilization.gpu,utilization.memory,memory.used,memory.total,power.draw,clocks.sm','--format=csv,noheader,nounits','-lms','500'],{windowsHide:true});
  let pending = '';
  proc.stdout.setEncoding('utf8').on('data',chunk => {
    pending += chunk;
    const lines = pending.split(/\r?\n/);
    pending = lines.pop();
    for (const line of lines) {
      const [driverTimestamp,gpu,memoryController,vramMiB,totalMiB,watts,smMHz] = line.split(',').map(s=>s.trim());
      if (totalMiB) rows.push({utc:Date.now(),driverTimestamp,gpu,memoryController,vramMiB,totalMiB,watts,smMHz});
    }
  });
  proc.on('error',e=>errors.push(String(e)));
  proc.stderr.setEncoding('utf8').on('data',e=>errors.push(e.trim()));
  const exited = new Promise(yes=>proc.once('close',yes));
  return {rows,errors,async close(){proc.kill();await exited;}};
}

async function run({head,url}, state) {
  const label = [head.slice(0,12),state.rep,state.preset,state.scene].join('-');
  const record = {head,label,state,errors:[],phases:[]};
  const gpu = gpuSampler();
  let browser;
  try {
    browser = await chromium.launch({
      ...(process.env.DD_QA_CHROMIUM ? {executablePath:process.env.DD_QA_CHROMIUM} : {channel:'chrome'}),
      args:['--use-gl=angle','--use-angle='+backend,'--ignore-gpu-blocklist','--disable-gpu-vsync',
        '--disable-gpu-shader-disk-cache',...(backend === 'swiftshader' ? ['--enable-unsafe-swiftshader'] : [])]
    });
    record.browser = browser.version();
    const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
    page.on('pageerror',e=>{record.errors.push(String(e));console.error(label,e);});
    page.on('console',m=>{
      if (/shader error|shader compilation|program not valid|GL_INVALID_OPERATION|WebGL context lost/i.test(m.text())) record.errors.push(m.text());
    });
    await page.addInitScript(({seed,trace}) => {
      let s=seed;
      Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
      window.__perf01BenchmarkLongTasks=[];
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) window.__perf01BenchmarkLongTasks.push({utc:performance.timeOrigin+e.startTime,duration:e.duration});
      }).observe({type:'longtask',buffered:true});
      if (trace) {
        const proto=WebGL2RenderingContext.prototype;
        const shaderInfo=new WeakMap(), attached=new WeakMap();
        const log=window.__perf01ProgramEvents=[];
        const source=proto.shaderSource,attach=proto.attachShader,link=proto.linkProgram,info=proto.getProgramInfoLog;
        proto.shaderSource=function(shader,code){
          const relevant=['vParcelDamageWorld','uCraterHoles','useFlipbook','vFxAlpha','instSmoke','USE_SHADOWMAP','USE_INSTANCING','USE_COLOR','DEPTH_PACKING','GLSL3','ALPHATEST','MAX_POWER','volumeNoise'];
          let hash=2166136261;
          for (let i=0;i<code.length;i++) hash=Math.imul(hash^code.charCodeAt(i),16777619);
          shaderInfo.set(shader,{name:/#define SHADER_NAME ([^\r\n]+)/.exec(code)?.[1].trim(),
            type:/#define SHADER_TYPE ([^\r\n]+)/.exec(code)?.[1].trim(),hash:(hash>>>0).toString(16),
            features:relevant.filter(key=>key.startsWith('USE_')?code.includes('#define '+key+'\n'):code.includes(key))});
          return source.call(this,shader,code);
        };
        proto.attachShader=function(program,shader){
          const array=attached.get(program)??[];
          array.push(shaderInfo.get(shader));attached.set(program,array);
          return attach.call(this,program,shader);
        };
        proto.linkProgram=function(program){
          const start=performance.now();
          const result=link.call(this,program);
          if(log.length<1500) log.push({utc:performance.timeOrigin+start,ms:performance.now()-start,
            shaders:attached.get(program),draw:window.__perf01CurrentDraw});
          return result;
        };
        proto.getProgramInfoLog=function(program){
          const start=performance.now();
          const result=info.call(this,program);
          const ms=performance.now()-start;
          if(ms>1&&log.length<1500) log.push({utc:performance.timeOrigin+start,ms,
            event:'reflection',shaders:attached.get(program),draw:window.__perf01CurrentDraw});
          return result;
        };
      }
    },{seed,trace:process.env.PERF01_TRACE==='1'});
    const candidateUrl = new URL(url);
    candidateUrl.search = 'c02=1&park13=1&qa=1&benchmark=1';
    if (process.env.PERF01_QUERY) for (const [key,value] of new URLSearchParams(process.env.PERF01_QUERY)) candidateUrl.searchParams.set(key,value);
    const navigationStarted = performance.now();
    await page.goto(candidateUrl.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.__DD_BENCHMARK && window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:120000,polling:250});
    record.schoolReadyMs = performance.now() - navigationStarted;
    record.prepareResult = await page.evaluate(() => window.__DD_PERF01?.ready.then(()=>window.__DD_PERF01.snapshot()));
    record.readyMs = performance.now() - navigationStarted;
    if (process.env.PERF01_TRACE==='1') await page.evaluate(()=>{
      const renderer=window.__DD_RENDERER,render=renderer.renderBufferDirect;
      renderer.renderBufferDirect=function(camera,scene,geometry,material,object,group){
        window.__perf01CurrentDraw={object:object.name,parent:object.parent?.name,grandparent:object.parent?.parent?.name,
          type:object.type,material:material.name,materialType:material.type,fog:material.fog,transparent:material.transparent,
          color:material.color?.getHex(),side:material.side,receiveShadow:object.receiveShadow,geometry:geometry.type};
        try {return render.call(this,camera,scene,geometry,material,object,group);}
        finally {window.__perf01CurrentDraw=undefined;}
      };
    });
    record.identity = await page.evaluate(() => {
      const r = window.__DD_RENDERER;
      const gl = r.getContext();
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      return {renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):null,vendor:e?gl.getParameter(e.UNMASKED_VENDOR_WEBGL):null,
        parallelShaderCompile:!!gl.getExtension('KHR_parallel_shader_compile'),viewport:[innerWidth,innerHeight],
        drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],warmup:window.__DD_PERF01?.snapshot(),
        startupTasks:window.__perf01BenchmarkLongTasks.slice()};
    });
    if (backend === 'd3d11') assert.match(record.identity.renderer ?? '',/NVIDIA GeForce RTX 3060.*D3D11/i);
    if (record.identity.warmup) assert.equal(record.identity.warmup.warmup.state,'ready',JSON.stringify(record.identity.warmup));
    const profiler = process.env.PERF01_CPU_PROFILE==='1' ? await page.context().newCDPSession(page) : null;
    if (profiler) {
      await profiler.send('Profiler.enable');
      await profiler.send('Profiler.setSamplingInterval',{interval:200});
    }
    for (const phase of ['cold','warm']) {
      if (profiler) await profiler.send('Profiler.start');
      const result = await sample(page,phase,state);
      if (profiler) {
        const {profile}=await profiler.send('Profiler.stop');
        await writeFile(resolve(output,label+'-'+phase+'.cpuprofile'),JSON.stringify(profile));
      }
      const {samples, scene, perf01, ...summary} = result;
      record.phases.push({phase,summary,samples,final:{counts:scene.counts,renderVisibility:scene.renderVisibility,perf01}});
      console.log(label,phase,JSON.stringify({frames:result.frames,p95:result.p95FrameMs,p99:result.p99FrameMs,max:result.maxFrameMs,submitMax:result.maxRendererSubmitMs,draws:result.maxDrawCalls}));
    }
    assert.deepEqual(record.errors,[]);
    record.pass = true;
  } catch(e) {
    record.errors.push(String(e));
    record.pass = false;
    manifest.errors.push({label,error:String(e)});
    console.error(label,e);
  } finally {
    await browser?.close();
    await gpu.close();
    record.gpu = {samples:gpu.rows,errors:gpu.errors};
    await writeFile(resolve(output,label+'.json'),JSON.stringify(record));
    manifest.runs.push({label,pass:record.pass,identity:record.identity?.renderer, phases:record.phases.map(({phase,summary})=>({
      phase,frames:summary.frames,p95:summary.p95FrameMs,p99:summary.p99FrameMs,max:summary.maxFrameMs,submitMax:summary.maxRendererSubmitMs,draws:summary.maxDrawCalls,stalls100:summary.stalls100
    }))});
    await save();
  }
}

try {
  for (const dir of roots) {
    const root = resolve(dir);
    const git = (...args) => execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
    const head = git('rev-parse','HEAD');
    assert.equal(git('status','--porcelain','--untracked-files=no'),'','Checkout has tracked changes');
    for (const [file,size] of [['tech-freire-original.fbx',36233776],['tech-freire-play-mesh-v1.bin',1316092]]) {
      assert.equal((await stat(resolve(root,'assets',file))).size,size,'Unexpected '+file+' size');
    }
    sources.push({head,...await serve(root)});
  }
  if (backend === 'd3d11') manifest.driver = execFileSync('nvidia-smi',['--query-gpu=name,driver_version,memory.total','--format=csv,noheader'],{encoding:'utf8'}).trim();
  if (process.env.PERF01_REGRESSION_ONLY !== '1') for (let rep=1;rep<=repeats;rep++) for (const [preset,scene] of cases) {
    const ordered = (rep%2===1 ? sources : sources.slice().reverse());
    for (const source of ordered) await run(source,{rep,preset,scene});
  }
  if (process.env.PERF01_REGRESSION === '1' || process.env.PERF01_REGRESSION_ONLY === '1') {
    const candidate = sources.at(-1);
    const result = await runRegressions({chromium,...candidate,output,backend});
    if (!result.pass) manifest.errors.push({head:candidate.head,errors:result.errors});
  }
} finally {
  for (const {server} of sources) server.close();
  await save();
}
if (manifest.errors.length) process.exitCode = 1;
