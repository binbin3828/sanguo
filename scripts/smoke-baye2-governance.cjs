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
        const overflow=await page.locator('.realm, .realm button, .month-delegation, .company, .company button').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if(process.env.SCREEN) await page.screenshot({path:'test-results/'+label+width+'.jpg'});
      };
      const back=async()=>assert.ok(await page.evaluate(()=>window.bayeBack()));
      await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      await tap('new'); await tap('scenario','2'); await tap('rulers');
      await page.locator('[data-ruler="曹操"]').first().tap();
      await tap('start'); await tap('open-command','intel'); await tap('open-command','realm');
      const cities=page.locator('.realm-row');
      assert.ok(await cities.count()>2);
      const id=await cities.first().getAttribute('data-id');
      await tap('realm-edit','front');
      await tap('realm-option','frontier');await tap('realm-save');
      await tap('realm-edit','new');await tap('realm-option','talent');await tap('realm-save');
      await tap('realm-edit',id);await tap('realm-option','military');
      await page.locator('[data-realm-governor]').selectOption('4');
      const appointed=await page.locator('[data-realm-governor] option:checked').innerText();
      const governor=appointed.split('　')[0];
      await page.locator('[data-key="recruit"]').tap();
      await tap('realm-option','focus');
      await shot('offices');
      await tap('realm-save');
      assert.match(await cities.first().innerText(),/军事重镇/);
      await shot('realm');
      await tap('realm-edit',id);
      await page.locator('[data-key="paused"]').tap();
      await back();
      assert.match(await cities.first().innerText(),/军事重镇/);
      await page.reload();
      await page.locator('[data-action="load-slot"][data-slot="0"]').tap();
      await tap('open-command','intel'); await tap('open-command','realm');
      assert.match(await cities.first().innerText(),/募兵 · 补兵/);
      assert.ok((await cities.first().innerText()).includes(governor));
      assert.match(await page.locator('.realm-default').innerText(),/寻访人才/);
      await back();await back();await tap('month');
      const summary=page.locator('.month-delegation-city summary').filter({hasText:'军事重镇'});
      await summary.tap();
      await shot('month');
      assert.match(await page.locator('.month-delegation-city details[open]').innerText(),/预计留/);
      await tap('cancel-month');
      const march=async()=>{
        await tap('open-command','military');await tap('start-map-order','battle');
        await page.locator('.map-city:not(:disabled)').first().tap();
      };
      await march();
      await page.locator('[data-action="choose-general"]:not(:disabled)').first().tap();
      await page.locator('[data-action="choose-general"]:not(:disabled)').nth(1).tap();
      await tap('company-toggle');await tap('company-slot','ride');
      await tap('company-tactic','charge');await tap('company-save');
      await shot('company');
      await page.reload();
      await page.locator('[data-action="load-slot"][data-slot="0"]').tap();
      await march();await tap('company-toggle');await tap('company-slot','ride');await tap('company-use');
      assert.match(await page.locator('.company-toggle').innerText(),/强袭/);
      assert.equal(await page.locator('[data-action="choose-commander"]').count(),2);
      await tap('cancel-order');
      await tap('cancel-map-order');
      await back();
      await tap('open-command','domestic');
      await tap('open-economy','transport');
      await tap('economy-map-target');
      await page.locator('.map-city:not(:disabled)').first().tap();
      await page.locator('[data-economy-input="food"]').evaluate(e=>{e.value=20;e.dispatchEvent(new Event('input',{bubbles:true}))});
      await tap('economy-choose-general');
      await page.locator('.order-person-list button:not(:disabled)').first().tap();
      const brief=await page.locator('.strategy-order-dock .convoy-brief').innerText();
      assert.match(brief,/遇劫风险|腹地安全/);
      await shot('convoy');
      await tap('submit-order');
      await page.waitForFunction(()=>Object.keys(localStorage).filter(k=>k.startsWith('sanguo-baye2-auto-')).some(k=>localStorage[k].includes('convoy')));
      assert.deepEqual(errors,[]);
      console.log(width+' 触控、批量、取消、重载、月末预览通过');
      await page.close();
    }
  } finally {await browser.close()}
})()