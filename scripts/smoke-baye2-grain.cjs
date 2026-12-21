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
        const overflow=await page.locator('.realm, .realm button, .month-grain, .guard-stock, .world-map-dialog, .world-panel-primary, .supply-route').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if(process.env.SCREEN) await page.screenshot({path:'test-results/'+label+width+'.jpg'});
      };
      const back=async()=>assert.ok(await page.evaluate(()=>window.bayeBack()));
      await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      const load=async profile=>{
        await page.reload();
        const result=await page.evaluate(async profile=>{
          const {loadCatalog}=await import('/src/game/GameData.js');
          const {GameModel}=await import('/src/game/GameModel.js');
          const {frontSupplyPlan}=await import('/src/game/FrontSupply.js');
          const {checkpoint}=await import('/src/game/SaveStore.js');
          const data=await loadCatalog();
          if(profile==='relief'){
            const game=new GameModel(data,2,'曹操',53);
            const city=name=>game.cities.find(c=>c.name===name);
            city('晋阳').food=0;
            city('襄阳').food=0;
            checkpoint(game.state);
            return city('晋阳').id;
          }
          if(profile==='front'){
            for(const s of data.scenarios)for(const ruler of s.rulers){
              if(s.cities.filter(c=>c.owner===ruler).length<2)continue;
              const g=new GameModel(data,s.id,ruler,25);
              for(const c of g.ownedCities())c.food=0;
              for(const donor of g.ownedCities()){
                donor.food=5000;
                const row=frontSupplyPlan(g).find(f=>f.columns.some(c=>c.front));
                if(row){
                  checkpoint(g.state);
                  return row.columns[0];
                }
                donor.food=0;
              }
            }
            throw Error('缺少可以互济的前线城池');
          }
          const game=new GameModel(data,0,'曹操',25);
          const c=game.ownedCities()[0];
          c.food=59;
          c.money=profile==='poor'?4:180;
          if(profile==='tired')for(const p of game.generals(c.id))p.stamina=1;
          checkpoint(game.state);
          return c.name;
        },profile);
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        return result;
      };
      const name=await load('isolated');
      const amount=page.locator('[data-economy-input=amount]');
      const adjust=async(field,n)=>page.locator('[data-economy-input='+field+']').evaluate((el,n)=>{
        el.value=n;
        el.dispatchEvent(new Event('input',{bubbles:true}));
      },n);
      await tap('open-command','domestic');
      await tap('open-economy','exchange');
      assert.equal(await amount.inputValue(),'36','内政买粮和粮账都按缺口预填');
      await adjust('amount',7);
      await tap('economy-direction','buy');
      assert.equal(await amount.inputValue(),'7','重复点击当前方向不丢失交易量');
      await tap('economy-direction','sell');
      await adjust('amount',11);
      await tap('economy-direction','buy');
      assert.equal(await amount.inputValue(),'7');
      await tap('economy-direction','sell');
      assert.equal(await amount.inputValue(),'11');
      await tap('economy-choose-general');await back();
      assert.equal(await amount.inputValue(),'11');
      await back();await back();
      await tap('month');
      const warning=page.locator('.isolated-grain');
      assert.ok((await warning.innerText()).includes(name));
      await shot('grain-month');
      await tap('grain-ledger');
      assert.match(await page.locator('.guard-stock').innerText(),/守城约/);
      await shot('grain-ledger');
      await tap('open-economy','exchange');
      assert.equal(await page.locator('[data-economy-input=amount]').inputValue(),'36');
      await back();
      assert.ok(await page.locator('.world-map-dialog[open] .guard-stock').isVisible());
      await tap('open-economy','exchange');
      await tap('economy-choose-general');
      await page.locator('[data-action=choose-general]:not(:disabled)').first().tap();
      await tap('submit-order');
      assert.match(await page.locator('.toast').innerText(),/买入 36 粮.*余 0 金/);
      assert.equal(await page.locator('.month-dispatch[open],.strategy-order-overlay').count(),0);
      assert.ok(await page.locator('.world-map-dialog[open] .guard-stock').isVisible());
      assert.ok(await page.locator('.world-panel-primary').isDisabled());
      await back();
      assert.ok(await page.locator('.month-end-dialog[open]').isVisible());
      await page.reload();
      const ledger=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const state=readCheckpoint().state;
        const city=state.cities.find(c=>c.owner===state.player);
        return [city.money,city.food,state.orders.filter(o=>o.type==='exchange').length];
      });
      assert.deepEqual(ledger,[0,95,1]);
      if(width===320){
        for(const profile of ['poor','tired']){
          await load(profile);
          await tap('open-map-panel','food');
          const buy=page.locator('.world-panel-primary');
          assert.ok(await buy.isDisabled());
          assert.match(await buy.innerText(),profile==='poor'?/金币不足/:/体力不足/);
          if(profile==='poor'){
            await back();
            await tap('open-command','domestic');await tap('open-economy','exchange');
            assert.equal(await page.locator('.economy-options .selected').getAttribute('data-id'),'sell');
            await tap('economy-direction','buy');
            assert.equal(await amount.inputValue(),'0');
            assert.equal(await page.locator('.exchange-presets button').count(),0);
          }
        }
      }
      const rear=await load('relief');
      await page.locator('.map-city[data-city=邺]').tap();
      await tap('open-command','domestic');
      await tap('open-economy','transport');
      const select=async name=>{
        await tap('economy-map-target');
        await page.locator('.map-city[data-city='+name+']').tap();
      };
      const food=page.locator('[data-economy-input=food]');
      await select('晋阳');
      assert.equal(await food.inputValue(),'73','按收粮前口粮缺口预填');
      await select('襄阳');
      assert.equal(await food.inputValue(),'323','重选前线城池时计入守粮');
      await select('许昌');
      assert.equal(await food.inputValue(),'0','无缺口时不沿用上一城建议');
      await adjust('food',12);
      await tap('economy-map-target');await tap('open-map-panel','destinations');
      await page.locator('.world-map-dialog [data-action=map-order-target][data-id="'+rear+'"]').tap();
      assert.equal(await food.inputValue(),'12','手动数量优先于自动建议');
      await tap('economy-choose-general');
      await page.locator('[data-action=choose-general]:not(:disabled)').first().tap();
      await tap('submit-order');
      await page.reload();
      const sent=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        return readCheckpoint().state.orders.find(o=>o.type==='transport');
      });
      assert.deepEqual([sent.targetId,sent.cargo],[rear,{food:12,money:0,troops:0}]);
      const column=await load('front');
      await tap('month');
      await tap('front-supply');
      const route=page.locator('.supply-route').first();
      assert.match(await route.innerText(),/前线互济/);
      await shot('grain-route');
      await tap('supply-all');
      assert.ok(await page.locator('[data-action=supply-send]').isDisabled());
      await back();
      assert.ok(await page.locator('.month-end-dialog').isVisible());
      await tap('front-supply');
      await tap('supply-send');
      assert.match(await page.locator('.month-end-dialog').innerText(),/已派 1 路/);
      await page.reload();
      const supplies=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        return readCheckpoint().state.orders.filter(o=>o.frontSupply);
      });
      assert.equal(supplies.length,1);
      assert.equal(supplies[0].cargo.food,column.food);
      assert.deepEqual(errors,[]);
      console.log(width+' 孤城预警、买粮、前线互济、月末重算和读档通过');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
