import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const [address, out = 'qa-output/dd03-sides'] = process.argv.slice(2);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : { channel: 'chrome' }),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const results = {};
const devices = [['desktop',1280,720,false],['wide',1773,420,false],
  ['touch',390,844,true],['touch-landscape',844,390,true]];
const requested = process.env.DD03_LAYOUT_CASES?.split(',') ?? devices.map(([name])=>name);
assert.ok(requested.length>0&&requested.every(name=>devices.some(([id])=>id===name)), 'Unknown HUD layout test');
try {
  for (const [label, width, height, touch] of devices.filter(([name])=>requested.includes(name))) {
    const page = await browser.newPage({ viewport: {width,height}, hasTouch:touch, isMobile:touch, serviceWorkers:'block' });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message=>{if(message.text().includes('Shader Error'))errors.push(message.text());});
    try {
      const url = new URL(address);
      url.searchParams.set('hud', 'full');
      url.searchParams.set('qa', '1');
      url.searchParams.set('motion', '1');
      await page.goto(url.href, { waitUntil:'domcontentloaded' });
      await page.waitForFunction(() => window.__DD_COMBINED_READY === true && window.__DD_QA, null, { timeout:120000 });
      await page.locator('#start').click();
      await page.waitForFunction(() => document.querySelector('#overlay').style.display === 'none');
      const layout = await page.evaluate(() => {
        const bounds = selector => {
          const el = document.querySelector(selector);
          const {left,top,right,bottom,width,height} = el.getBoundingClientRect();
          return {left,top,right,bottom,width,height,visible:!!el.getClientRects().length};
        };
        const rects = Object.fromEntries(['hud','hud-controls','incoming-radar','wind-meter','settings-btn','pause','restart',
          'dd04-dragon-hp','dd04-school-shield','mobile-pad','mobile-actions'].map(id=>[id,bounds('#'+id)]));
        const target = document.elementFromPoint(innerWidth / 2,innerHeight / 2);
        return {...rects, aimClear:target?.tagName==='CANVAS'&&target?.id!=='incoming-radar'};
      });
      assert.ok(layout.hud.right < width*.34 && layout['hud-controls'].left > width*.66, JSON.stringify(layout));
      const radar = layout['incoming-radar'];
      assert.ok(radar.top >= height*.75 && radar.bottom <= height && radar.width >= width*.8, JSON.stringify(radar));
      assert.ok(layout['wind-meter'].left >= layout['hud-controls'].left && layout['wind-meter'].right <= width);
      for (const id of ['wind-meter','settings-btn','pause','restart','dd04-dragon-hp','dd04-school-shield',
        ...(touch ? ['mobile-pad','mobile-actions'] : [])]) {
        const r = layout[id];
        assert.ok(r.visible && r.left >= 0 && r.right <= width && r.top >= 0 && r.bottom < radar.top, id+' '+JSON.stringify(r));
      }
      assert.ok(layout.aimClear, 'Central aim must reach the playfield');
      await page.locator('#pause').click();
      assert.ok(await page.evaluate(() => window.__DD_QA.snap().paused));
      await page.locator('#pause').click();
      await page.locator('#settings-btn').click();
      await page.locator('#dd-settings-dialog').waitFor();
      await page.locator('#dd-settings-close-btn').click();
      if (touch) {
        const before = await page.evaluate(() => window.__DD_QA.inputEvidence().shots);
        await page.locator('#mobile-fire').tap();
        assert.ok(await page.evaluate(before => window.__DD_QA.inputEvidence().shots > before, before));
      } else {
        await page.keyboard.press('KeyH');
        assert.equal(await page.evaluate(() => window.__DD_CINEMA_HUD.snapshot().enabled),true);
        await page.keyboard.press('KeyH');
      }
      await page.evaluate(()=>{
        window.__DD_QA.advanceSimulation(108);
        window.__DD_QA.renderFrame(null,.05);
        if(!window.__DD_RENDERER.info.render.calls)throw Error('Production scene did not draw');
      });
      await page.screenshot({ path:join(out,label+'.png'), timeout:120000 });
      if (label==='desktop') {
        const storm = await page.evaluate(() => {
          const q=window.__DD_QA;
          const cases=['adaptive','rooftop','close','architectural'].map((mode,index)=>{
            const started=q.start(2);
            if(!started.ok)throw Error(started.error);
            q.setAdaptiveCameraMode(mode,{immediate:true});
            q.move(-70+index*45,22+index*28);
            const announced=q.stormState().forecast;
            q.advanceSimulation(120);
            q.advanceSimulation(120);
            const state=q.stormState();
            return {announced,roots:state.roots,weather:state.weather,wetness:state.wetness};
          });
          const data=q.compareStormRadar();
          q.advanceSimulation(120);
          const crossings=q.stormState().weather;
          return {cases,data,crossings};
        });
        assert.ok(storm.cases.every(({announced,roots,wetness})=>announced.regions.length===2&&roots.length>=2&&
          roots.every(root=>root.originY===375)&&wetness>0),JSON.stringify(storm.cases));
        assert.deepEqual(storm.cases[0].roots.map(root=>root.target),storm.cases[3].roots.map(root=>root.target));
        assert.ok(storm.crossings.crossings>=3,JSON.stringify(storm.crossings));
        for(const {baseline,optimized} of storm.data.windows){
          assert.deepEqual(optimized.forecasts,baseline.forecasts);
          assert.ok(optimized.probes<baseline.probes);
        }
        results.storm=storm;
      }
      assert.deepEqual(errors,[]);
      results[label] = { width,height,touch,radar,aimClear:layout.aimClear };
      console.log('PASS',label);
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  await writeFile(join(out,'layout.json'),JSON.stringify(results,null,2)+'\n');
}
