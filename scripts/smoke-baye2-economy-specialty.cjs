// Against the local game service. Run in disposable mobile browser contexts.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const output=process.env.SCREEN || 'test-results/economy-specialty';
mkdirSync(output,{recursive:true});

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for(const [width,height] of [[320,568],[390,844],[430,932]]) {
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
      page.setDefaultTimeout(6500);
      const errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
      const action=(a,id)=>page.locator('[data-action="'+a+'"]'+(id!==undefined?'[data-id="'+id+'"]':'')).first();
      const tap=(a,id)=>action(a,id).tap();
      const town=name=>page.locator('.map-city[data-city="'+name+'"]').tap();
      const domestic=page.locator('.edict-book[data-chapter=domestic]');
      const feedback=async pattern=>{
        assert.match(await page.locator('.toast').innerText(),pattern);
        assert.ok(await domestic.isVisible());
        assert.equal(await page.locator('.month-dispatch[open],.strategy-order-overlay,[data-action=close-report]').count(),0);
      };
      const snapshot=async(name,ruler,orders=0)=>{
        await page.waitForFunction(([ruler,orders])=>{
          const snapshots=[0,1].map(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))).filter(Boolean);
          const state=snapshots.sort((a,b)=>b.savedAt-a.savedAt)[0]?.state;
          return state?.player===ruler && state.orders.length===orders;
        },[ruler,orders]);
        return page.evaluate(async name=>{
          const {readCheckpoint}=await import('/src/game/SaveStore.js');
          const game=readCheckpoint().state,c=game.cities.find(c=>c.name===name);
          return {money:c.money,food:c.food,orders:game.orders.filter(o=>o.type==='exchange'&&o.cityId===c.id).length};
        },name);
      };
      const capture=async name=>{
        await page.evaluate(()=>document.fonts.ready);
        const overflow=await page.locator('.exchange-form,.exchange-form button,.economy-preview,.strategy-order-dock,.inquiry').evaluateAll(nodes=>
          nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        await page.screenshot({path:output+'/'+width+'-'+name+'.png'});
      };
      try {
        for(const [ruler,name,direction,price] of [['曹操','徐州','sell',3],['孙权','吴','buy',4]]) {
          await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
          await tap('new');await tap('scenario',2);await tap('rulers');
          await page.locator('[data-ruler="'+ruler+'"]').first().tap();
          await tap('start');await town(name);
          const before=await snapshot(name,ruler);
          const buy=direction==='buy', text=buy?'支出':'获得';
          await tap('open-command','domestic');
          assert.ok((await action('open-economy','exchange').innerText()).includes(buy?'每粮买 4 金，卖 2 金':'每粮买 5 金，卖 3 金'));
          await tap('open-economy','exchange');await tap('economy-direction',direction);
          const slider=page.locator('[data-economy-input="amount"]');
          assert.equal(Number(await slider.getAttribute('max')),buy?Math.floor(before.money/price):Math.min(before.food,Math.floor((30000-before.money)/price)));
          await slider.evaluate(e=>{e.value=10;e.dispatchEvent(new Event('input',{bubbles:true}));});
          const expected={food:before.food+(buy?10:-10),money:before.money+(buy?-10:10)*price,orders:1};
          const preview=await page.locator('.economy-preview').innerText();
          assert.ok(preview.includes(text+' '+(10*price)+' 金'),preview);
          assert.ok(preview.includes('交易后 '+expected.food.toLocaleString('zh-CN')+' 粮、'+expected.money.toLocaleString('zh-CN')+' 金'),preview);
          await capture(direction);
          await tap('economy-choose-general');
          assert.equal(await action('submit-order').innerText(),buy?'确认买粮':'确认卖粮');
          await page.locator('[data-action="choose-general"]:not(:disabled)').first().tap();
          assert.ok((await page.locator('.strategy-order-amount').innerText()).includes(text+' '+(10*price)+' 金'));
          await tap('submit-order');
          await feedback(new RegExp(name+'.*'+(buy?'买入':'卖出')+' 10 粮.*余 '+expected.money.toLocaleString('zh-CN')+' 金'));
          assert.deepEqual(await snapshot(name,ruler,1),expected);
          await tap('close-command');
          await tap('open-command','intel');
          await tap('intel-tab','history');
          const entry=page.locator('.story-archive [data-action=read-order]').filter({hasText:'粮食买卖'}).filter({hasText:name});
          assert.equal(await entry.count(),1);
          await entry.tap();
          const report=page.locator('.month-dispatch[open]');
          await report.waitFor();
          assert.match(await report.innerText(),buy?/买入粮草\s*10/:/卖出粮草\s*10/);
          assert.match(await report.innerText(),new RegExp((buy?'支出':'所得')+'\\s*'+(10*price)+' 金'));
          await report.locator('[data-month-next]').tap();
          assert.ok(await page.locator('[data-action=intel-tab][data-id=history][aria-pressed=true]').isVisible());
          assert.deepEqual(await snapshot(name,ruler,1),expected);
          await page.reload();
          await page.locator('[data-action="load-slot"][data-slot="0"]').first().tap();
          await town(name);
          assert.deepEqual(await snapshot(name,ruler,1),expected);
          await tap('open-command','domestic');
          await tap('open-economy','exchange');
          const restored=await page.locator('.exchange-form p').innerText();
          assert.ok(restored.includes(expected.food.toLocaleString('zh-CN')+' 粮、'+expected.money.toLocaleString('zh-CN')+' 金'),restored);
          if(!buy) {
            assert.ok(await page.evaluate(()=>window.bayeBack()));
            assert.ok(await domestic.isVisible());
            assert.ok(await page.evaluate(()=>window.bayeBack()));
            await town('洛阳');await tap('open-command','domestic');await tap('menu-order','search');
            await page.locator('[data-action="choose-general"]:not(:disabled)').first().tap();
            await page.locator('.inquiry summary').tap();
            assert.match(await page.locator('.inquiry details').innerText(),/人物线索权重已加 12/);
            await capture('discovery');
            await tap('review-order');
            await tap('submit-order');
            await feedback(/洛阳.*寻访.*已下令.*月末执行/);
            assert.ok(await action('menu-order','search').isDisabled());
            assert.deepEqual(await snapshot(name,ruler,2),expected);
          }
        }
        assert.deepEqual(errors,[]);
        console.log(width+'×'+height+' 徐州卖粮、吴买粮的单价、上限、滑动、确认和重载，洛阳寻访机缘通过');
      } catch(e) {
        console.error(errors,await page.locator('body').innerText().then(s=>s.slice(-900)));
        await page.screenshot({path:output+'/'+width+'-error.png'});
        throw e;
      } finally {await page.close();}
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
