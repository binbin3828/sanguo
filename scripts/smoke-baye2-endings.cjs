// Only the automated player is supplied by the harness. All production modules,
// data, UI, images, fonts and audio are read from the signed candidate archive.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {archive,mount,root}=require('./apk-mount.cjs');
// Keep the archived RC1 expectations with RC1. Supply a matching Node replay
// archive as the second argument when checking a different rules revision.
const file=process.argv[3]||join(__dirname,'../docs/发布验收/九剧本包内通关.json.gz');
const fixtures=JSON.parse(gunzipSync(readFileSync(file)));
assert.deepEqual(fixtures.map(row=>row.scenario),[0,1,2,3,4,5,6,7,8]);
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const zip=archive(process.argv[2]||'dist/sanguo-2-rc1.apk');
  const errors=[],assets=new Set();
  try{
    for(const expected of fixtures){
      const {scenario,ruler,seed,play,limit}=expected;
      const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',isMobile:true,hasTouch:true});
      page.on('pageerror',e=>errors.push(e.message));
      await mount(page,zip,errors,assets);
      await page.route(root+'scripts/balance/campaign-player.mjs',route=>route.fulfill({
        path:join(__dirname,'balance/campaign-player.mjs'),contentType:'text/javascript'
      }));
      await page.goto(root+'index.html');
      const row=await page.evaluate(async job=>{
        const {play}=await import('./scripts/balance/campaign-player.mjs');
        const {loadCatalog}=await import('./src/game/GameData.js');
        const {writeSlot,readSlot}=await import('./src/game/SaveStore.js');
        const ok=(value,label)=>{if(!value)throw Error(label||'战局数据异常');};
        const equal=(a,b)=>ok(a===b,'恢复前后不一致');
        const deepEqual=(a,b)=>equal(JSON.stringify(a),JSON.stringify(b));
        return play(await loadCatalog(),job,{ok,equal,deepEqual},state=>{
          writeSlot(1,state);
          const saved=readSlot(1).state;
          equal(saved.winner,'victory');
          deepEqual(saved.chronicle,state.chronicle);
        });
      },{scenario,ruler,seed,play,limit,difficulty:'standard'});
      assert.equal(row.result,'victory');
      assert.equal(row.months,expected.months);
      assert.equal(row.checkpoints[row.months].held,38);
      assert.deepEqual(row.checkpoints,expected.checkpoints);
      assert.equal(row.battles,expected.battles);
      const tap=a=>page.locator('[data-action="'+a+'"]').first().tap({timeout:10000});
      const check=async()=>assert.match(await page.locator('.chronicle-headline-stats').innerText({timeout:8000}),/38\s*\/\s*38/);
      await page.reload();
      await page.locator('[data-action="load-slot"][data-slot="1"]').tap({timeout:8000});
      await check();
      await tap('save-chronicle');
      assert.match(await page.locator('.chronicle-save-status').innerText(),/已保存/);
      await tap('menu');
      await page.reload();
      await tap('open-chronicle-archive');await tap('view-chronicle');
      await check();
      // The saga leader may have left before victory. The final roster
      // explicitly separates those veterans from current officers.
      const roster=page.locator('section[aria-labelledby="chronicle-officers"]');
      if(scenario===8){
        await roster.locator('details summary').tap();
        await roster.locator('details [data-action="officer-career"]').filter({hasText:'文聘'}).tap();
        const history=await page.locator('.career-scroll[open]').innerText();
        assert.match(history,/离队/);
        assert.doesNotMatch(history,/随军一统天下/);
        await page.locator('.career-scroll[open] form button').tap();
      }
      await roster.locator(':scope > ul [data-action="officer-career"]').first().tap();
      assert.match(await page.locator('.career-scroll[open]').innerText(),/随军一统天下/);
      assert.deepEqual(errors,[]);
      console.log(JSON.stringify(row));
      await page.close();
    }
    console.log('九剧本 38 城统一、手动档恢复、重启回看纪事与个人生涯通过。包内资源',assets.size);
  }finally{await browser.close();zip.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
