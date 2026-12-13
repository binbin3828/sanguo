const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for(const width of [360,320,430]){
      const page=await browser.newPage({viewport:{width,height:width===320?640:800},deviceScaleFactor:1,isMobile:true,hasTouch:true});
      page.setDefaultTimeout(3500);
      const errors=[];
      page.on('pageerror',e=>{errors.push(e.message); console.error(e.message)});
      const tap=(action,id)=>page.locator('[data-action="'+action+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).first().tap();
      const shot=async label=>{
        const overflow=await page.locator('.march-briefing, .march-briefing>div, .expedition-sheet, .expedition-dock, .march-risk').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if(process.env.SCREEN) await page.screenshot({path:'test-results/'+label+width+'.jpg'});
      };
      await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      await tap('new'); await tap('scenario','0'); await tap('rulers');
      await page.locator('[data-ruler="曹操"]').first().tap();
      await tap('start');
      const open=async()=>{
        await tap('open-command','military');
        await tap('start-map-order','battle');
        await page.locator('.map-city:not(:disabled)').first().tap();
      };
      await open();
      const briefing=page.locator('.march-briefing');
      assert.match(await briefing.innerText(),/敌情未明/);
      await tap('march-scout');
      assert.match(await briefing.innerText(),/20 金/);
      await tap('march-cancel-scout');
      assert.match(await briefing.innerText(),/敌情未明/);
      await tap('battle-cargo-preset','money');
      await tap('march-scout');await tap('march-scout');
      const money=page.locator('#expedition-money');
      assert.equal(await money.inputValue(),await money.getAttribute('max'));
      await money.evaluate(el=>{el.value=0;el.dispatchEvent(new Event('input',{bubbles:true}))});
      assert.match(await briefing.innerText(),/本月侦报/);
      await tap('march-adopt');
      const count=await page.locator('[data-action="choose-commander"]').count();
      assert.ok(count>0);
      const preview=page.locator('[data-battle-cargo-preview]');
      assert.match(await preview.innerText(),/留守/);
      await tap('march-distribute');
      assert.match(await page.locator('[data-action=command-back]').innerText(),/返回出征/);
      await tap('command-back');
      assert.equal(await page.locator('[data-action="choose-commander"]').count(),count);
      await shot('march');
      const food=page.locator('#expedition-food');
      const recommended=Number(await food.inputValue());
      const first=await page.locator('[data-action="choose-commander"]').first().getAttribute('data-id');
      await tap('choose-general',first);
      assert.ok(Number(await food.inputValue())<recommended);
      await tap('march-adopt');
      await tap('battle-cargo-preset','food');
      assert.match(await page.locator('.march-risk').innerText(),/恐断粮/);
      assert.ok(await page.locator('[data-action=submit-order]').isEnabled());
      await page.locator('#expedition-food').evaluate(el=>{el.value=1;el.dispatchEvent(new Event('input',{bubbles:true}))});
      assert.match(await page.locator('.march-risk').innerText(),/军粮偏少/);
      await tap('choose-general',first);
      assert.equal(await food.inputValue(),'1');
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await open();
      assert.match(await briefing.innerText(),/本月侦报/);
      await tap('march-adopt');
      await tap('march-distribute');
      await tap('distribute-all');
      await tap('close-command');
      assert.ok(await page.locator('[data-action="choose-commander"]').count()<count);
      await tap('march-adopt');
      await tap('submit-order');
      assert.equal(await briefing.count(),0);
      assert.deepEqual(errors,[]);
      console.log(width+' 侦察、编成、手动调粮、重载与出征通过');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
