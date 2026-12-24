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
      const tap=(action,id)=>page.locator('[data-action="'+action+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).tap();
      const military=page.locator('.play-command-grid [data-action=open-command][data-id=military]');
      const troops=cityId=>page.evaluate(async id=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const game=GameModel.restore(readCheckpoint().state);
        const staff=game.generals(id).map(p=>[p.id,p.troops]);
        return {reserve:game.city(id).troops,staff:Object.fromEntries(staff)};
      },cityId);
      const checkDistribution=async(cityId,count)=>{
        const {reserve,staff}=await troops(cityId);
        const values=Object.values(staff);
        assert.equal(values.length,count);
        assert.ok(values.every(n=>n>=100),'原有的一百兵不得被抽走');
        assert.equal(reserve,0);
        assert.equal(values.reduce((n,v)=>n+v,0),count*100+1500);
        assert.ok(await page.locator('[data-action=distribute-all]').isDisabled());
        return staff;
      };
      const begin=async()=>{
        await military.tap();
        await page.locator('.edict-book[data-chapter=military] [data-action=start-map-order][data-id=battle]').tap();
      };
      const shot=async label=>{
        const overflow=await page.locator('.march-briefing, .march-briefing>div, .expedition-sheet, .expedition-dock, .march-risk, .march-choice, .joint-columns').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if(process.env.SCREEN) await page.screenshot({path:'test-results/'+label+width+'.jpg'});
      };
      await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      await tap('new'); await tap('scenario','0'); await tap('rulers');
      await page.locator('[data-ruler="曹操"]').first().tap();
      await tap('start');
      const open=async()=>{
        await begin();
        await page.locator('.map-city:not(:disabled)').first().tap();
      };
      await open();
      await tap('march-intel');
      const briefing=page.locator('.march-briefing');
      const food=page.locator('#expedition-food');
      const carried=async key=>(await page.locator('[data-carried='+key+'],[data-cargo-value='+key+']').innerText()).replaceAll(',','');

      const select=async n=>{
        for(let i=0;i<n;i++)await page.locator('.march-officer:enabled').nth(i).tap();
      };
      const chosen=()=>page.locator('.march-officer[aria-pressed=true]').evaluateAll(nodes=>nodes.map(row=>row.dataset.id));
      const preview=page.locator('[data-battle-cargo-preview]');
      const checkFood=async()=>{
        const summary=await page.locator('.expedition-summary').innerText();
        const troops=Number(summary.match(/带兵\s*([\d,]+)/)[1].replaceAll(',',''));
        await tap('march-review');
        const expected=Math.min(Number(await food.getAttribute('max')),30*Math.floor(Math.sqrt(troops)/2)+1);
        assert.equal(Number(await carried('food')),expected);
        assert.equal(await food.inputValue(),String(expected));
        assert.equal(await page.locator('.march-dialog,.march-check [data-action=command-mode]').count(),0);
        await tap('march-roster');
      };
      assert.equal(await page.locator('[data-carried=food]').count(),0);
      assert.match(await briefing.innerText(),/敌情未明/);
      await tap('march-scout');
      assert.match(await briefing.innerText(),/20 金/);
      await tap('march-cancel-scout');
      await tap('march-roster');
      assert.equal(await page.locator('[data-action=march-review]').isDisabled(),true);
      const levels=await page.locator('.march-name .officer-level').allTextContents();
      assert.ok(levels.length && levels.every(text=>/^Lv\.\d+$/.test(text)));
      assert.equal(await page.locator('.march-sheet .order-roster-tools,.march-sheet .company').count(),0);
      await select(2);
      const ids=await chosen();
      await tap('march-review');await tap('battle-cargo-preset','money');
      await tap('march-roster');await tap('march-intel');
      await tap('march-scout');await tap('march-scout');
      assert.match(await briefing.innerText(),/本月侦报/);
      await tap('march-distribute');
      assert.match(await page.locator('[data-action=command-back]').getAttribute('aria-label'),/返回出征/);
      await tap('command-back');await tap('march-roster');
      assert.deepEqual(await chosen(),ids);
      await tap('march-review');
      const money=page.locator('#expedition-money');
      assert.equal(await money.inputValue(),await money.getAttribute('max'));
      await tap('battle-cargo-preset','reset-money');
      assert.match(await page.locator('.march-garrison').innerText(),/留守/);
      await tap('march-roster');await shot('march');
      await checkFood();
      const recommended=Number(await carried('food'));
      const first=ids[0];
      await tap('choose-general',first);
      assert.equal(await page.locator('[data-action=march-clear]').count(),0);
      assert.ok(Number(await carried('food'))<recommended);
      await checkFood();
      await tap('choose-general',first);
      await tap('march-clear');
      assert.deepEqual(await chosen(),[]);
      await tap('march-clear');
      assert.deepEqual(await chosen(),ids);
      await tap('march-review');await tap('battle-cargo-preset','food');
      await tap('battle-cargo-preset','reset-food');
      assert.equal(await carried('food'),String(recommended),'恢复推荐应重算军粮');
      await tap('battle-cargo-preset','food');
      assert.match(await page.locator('.march-risk').innerText(),/恐断粮/);
      await page.locator('[data-action=submit-order]:enabled').waitFor();
      await food.fill(String(20*Math.floor((recommended-1)/30)));
      assert.match(await preview.innerText(),/20 回合/);
      assert.match(await page.locator('.march-risk').innerText(),/不足 30 回合/);
      await shot('short-rations');
      await food.fill('1');
      assert.match(await page.locator('.march-risk').innerText(),/军粮偏少/);
      await tap('march-roster');await tap('choose-general',first);
      assert.equal(await carried('food'),'1');
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await open();await select(2);await tap('march-intel');
      assert.match(await briefing.innerText(),/本月侦报/);
      await tap('march-distribute');await tap('distribute-all');await tap('confirm-reinforce');
      await tap('command-back');await tap('march-roster');
      assert.deepEqual(await chosen(),ids,'分兵后不替换手选武将');
      await checkFood();
      const shown=Number(await carried('food'));
      await tap('march-review');await tap('submit-order');
      const sent=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        return readCheckpoint().state.orders.find(o=>o.type==='battle'&&!o.ai).cargo.food;
      });
      assert.equal(sent,shown);
      assert.equal(await briefing.count(),0);
      assert.match(await page.locator('.toast').innerText(),/携带.*月末进军/);
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').waitFor();
      const fixture=await page.evaluate(async()=>{
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const {marchTargets}=await import('/src/game/MarchCouncil.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const data=await loadCatalog();
        for(const s of data.scenarios){
          for(const ruler of s.rulers){
            if(s.cities.filter(c=>c.owner===ruler).length<2)continue;
            const game=new GameModel(data,s.id,ruler,12345);
            for(const city of game.ownedCities()){
              const row=marchTargets(game,city).find(o=>o.support);
              if(!row)continue;
              game.recordCityIntel(row.target);
              checkpoint(game.state);
              return {ids:row.plan.ids,source:city.id,target:row.target.id,name:row.target.name,ally:row.support.source.name};
            }
          }
        }
      });
      assert.ok(fixture,'需要一个能从两城合围的剧本');
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await page.locator('.map-city[data-id="'+fixture.source+'"]:visible').tap();
      await begin();
      await page.locator('.jw-map-orders [data-action=open-map-panel][data-id=destinations]').tap();
      const panel=page.locator('.world-map-dialog[data-panel=destinations]');
      assert.match(await panel.innerText(),/选城参谋/);
      assert.ok((await panel.innerText()).includes(fixture.ally+'可合围'));
      await shot('choices');
      await panel.locator('[data-action=map-order-target][data-id="'+fixture.target+'"]').tap();
      for(const id of fixture.ids)await tap('choose-general',id);
      await tap('march-intel');
      await tap('march-preview');
      const joint=page.locator('.joint-columns');
      assert.equal(await joint.locator('section').count(),2);
      assert.ok((await joint.innerText()).includes(fixture.ally));
      await shot('joint');
      await tap('march-back');
      assert.ok(await briefing.isVisible());
      await tap('march-preview');
      await tap('march-confirm');
      assert.equal(await joint.count(),0);
      assert.ok((await page.locator('.toast').innerText()).includes('已下令合围'+fixture.name));
      const orders=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        return readCheckpoint().state.orders.filter(o=>o.type==='battle');
      });
      assert.equal(orders.length,2);
      assert.ok(orders.every(o=>o.targetId===fixture.target));
      assert.notEqual(orders[0].cityId,orders[1].cityId);
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await military.waitFor();
      // 官渡濮阳原有的智能分配会把张辽补到 1762 人，仅推荐徐晃 238 人。
      await page.reload();
      await page.locator('[data-action=load-slot]').first().waitFor();
      const route=await page.evaluate(async()=>{
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {expandedCatalog}=await import('/src/game/ScenarioExpansion.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const game=new GameModel(expandedCatalog(await loadCatalog(),5901),6,'曹操',5901,'standard');
        checkpoint(game.state);
        return ['濮阳','南皮'].map(name=>game.cities.find(c=>c.name===name).id);
      });
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await page.locator('.map-city[data-id="'+route[0]+'"]:visible').tap();
      await begin();
      await page.locator('.jw-map-orders [data-action=open-map-panel][data-id=destinations]').tap();
      const nanpi=panel.locator('[data-action=map-order-target][data-id="'+route[1]+'"]');
      assert.match(await nanpi.innerText(),/建议侦察/);
      await nanpi.tap();await select(2);const pair=await chosen();await tap('march-intel');
      const verdict=page.locator('[data-march-verdict]');
      assert.equal(await verdict.innerText(),'建议侦察');
      await tap('march-scout');await tap('march-scout');
      assert.equal(await verdict.innerText(),'先增兵');
      assert.match(await page.locator('.march-risk').innerText(),/兵力居劣/);
      await tap('march-distribute');
      await tap('distribute-all');await tap('confirm-reinforce');
      await checkDistribution(route[0],5);
      await tap('command-back');await tap('march-roster');
      assert.deepEqual(await chosen(),pair);
      assert.match(await page.locator('.expedition-summary').innerText(),/带兵 1,500/);
      await tap('march-review');
      assert.match(await preview.innerText(),/30 回合/);
      assert.match(await page.locator('.march-garrison').innerText(),/留守 3 将\s+500 兵/);
      assert.equal(await carried('food'),'571');
      await shot('march-guandu');
      await food.fill('190');
      await tap('march-roster');await tap('march-intel');
      assert.equal(await verdict.innerText(),'先补粮');
      await tap('march-roster');await tap('march-review');
      assert.equal(await carried('food'),'190','返回选将不覆盖手调粮食');
      await food.fill('550');
      const secondCommander=pair[1];
      await page.locator('[data-action=lineup][data-page=chief]').tap();
      await page.locator(`[data-sheet=radio][data-id="${secondCommander}"]`).tap();
      await page.locator('[data-sheet=confirm]').tap();
      assert.equal(await page.locator('.march-mode').count(),0);
      await tap('submit-order');
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await military.waitFor();
      const loaded=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const game=GameModel.restore(readCheckpoint().state);
        const order=game.orders.find(o=>o.type==='battle'&&!o.ai), source=game.city(order.cityId);
        return [!!order.delegate,order.cityId,order.targetId,order.personIds[0],order.cargo.food,source.food,
          game.expeditionAttackers(source,order).reduce((n,p)=>n+p.troops,0),
          game.battleDefenders(source).reduce((n,p)=>n+p.troops,0)];
      });
      assert.deepEqual(loaded,[false,...route,secondCommander,550,400,1500,500]);
      // 江夏有十四名各带一百兵的武将。城内自动分配后仍可单独手动退兵。
      await page.reload();
      await page.locator('[data-action=load-slot]').first().waitFor();
      const jiangxia=await page.evaluate(async()=>{
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const game=new GameModel(await loadCatalog(),2,'刘备',5901);
        checkpoint(game.state);
        return game.ownedCities().find(c=>c.name==='江夏').id;
      });
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await military.tap();
      await tap('open-command','distribution');
      const log=page.locator('[data-command-group=distribution] .command-log');
      assert.match(await log.innerText(),/后备兵 1,500.*补 1,500 兵/);
      await tap('distribute-all');await tap('confirm-reinforce');
      assert.match(await log.innerText(),/后备兵 0/);
      const staff=await checkDistribution(jiangxia,14);
      const id=Object.keys(staff).find(id=>staff[id]===100);
      await tap('menu-distribute-general',id);
      await page.locator('[data-action=distribution-amount][data-amount="0"]').tap();
      await tap('save-distribution');
      assert.deepEqual(await troops(jiangxia),{reserve:100,staff:{...staff,[id]:0}});
      assert.match(await log.innerText(),/后备兵 100.*补 100 兵/);
      assert.ok(await page.locator('[data-action=distribute-all]').isEnabled());
      // 赤壁刘璋的梓潼只有 144 粮，推荐阵容的实际库存不够 30 回合。
      await page.reload();
      await page.locator('[data-action=load-slot]').first().waitFor();
      await page.evaluate(async()=>{
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        checkpoint(new GameModel(await loadCatalog(),2,'刘璋',5901).state);
      });
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await page.locator('.map-city[data-id="19"]:visible').tap();
      await begin();
      await page.locator('.jw-map-orders [data-action=open-map-panel][data-id=destinations]').tap();
      await panel.locator('[data-action=map-order-target][data-id="14"]').tap();
      await select(2);
      assert.equal(await carried('food'),'144');
      await tap('march-intel');assert.equal(await verdict.innerText(),'先补粮');
      assert.match(await page.locator('.march-risk').innerText(),/本城恐断粮.*不足 30 回合/);
      await tap('march-roster');await tap('march-review');
      assert.match(await preview.innerText(),/20 回合/);
      assert.match(await page.locator('.march-risk').innerText(),/本城恐断粮.*不足 30 回合/);
      await shot('march-liuzhang');await tap('submit-order');
      assert.equal(await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        return readCheckpoint().state.orders.find(o=>o.type==='battle'&&!o.ai).cargo.food;
      }),144);
      assert.deepEqual(errors,[]);
      console.log(width+' 侦察、编成、城内及出征补兵、手动退兵与调粮、重载、选城与合围通过');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
