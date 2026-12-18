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
      await page.evaluate(async()=>{
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const game=new GameModel(await loadCatalog(),2,'曹操',208);
        for(const c of game.ownedCities())if(game.expeditionTargets(c).some(t=>t.owner))c.food=30;
        checkpoint(game.state);
      });
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await tap('open-command','world'); await tap('open-command','realm');
      await tap('front-supply');
      const selected=page.locator('.supply-route[aria-pressed=true]');
      assert.ok(await selected.count()>0);
      await shot('supply');
      await tap('supply-all');
      assert.ok(await page.locator('[data-action=supply-send]').isDisabled());
      await tap('supply-toggle');
      assert.equal(await selected.count(),1);
      await back();
      assert.ok(await page.locator('.realm-row').first().isVisible());
      await tap('close-command');
      assert.ok(await page.locator('[data-command-group=world]').isVisible());
      await tap('close-command');
      assert.equal(await page.locator('[data-command-group]').count(),0);
      await tap('month');
      const month=page.locator('.month-end-dialog[open]');
      assert.doesNotMatch(await month.innerText(),/已派/);
      await tap('front-supply');
      await back();
      assert.ok(await month.isVisible());
      await tap('front-supply');
      await tap('supply-all');
      await tap('supply-toggle');
      await tap('supply-send');
      assert.match(await month.innerText(),/已派 1 路/);
      await shot('supply-month');
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await tap('month');
      assert.match(await month.innerText(),/已派 1 路/);
      assert.deepEqual(errors,[]);
      console.log(width+' 筹粮、取消、单路发运、月末复核和读档通过');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
