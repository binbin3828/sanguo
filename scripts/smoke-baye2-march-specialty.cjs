const assert = require('node:assert/strict');
const {chromium} = require('playwright');

// Use active armies from the four opening scenarios, without adding troops,
// supplies or reconnaissance. Switch among the real roads on each viewport.
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for(const [width,height,ground] of [[320,568,'river'],[360,800,'hills'],[390,844,'plain'],[430,932,'river'],[568,320,'plain'],[844,390,'hills']]) {
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
      page.setDefaultTimeout(6000);
      const errors=[];
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      page.on('response',r=>{if(r.status()>=400)console.error(r.url(),r.status())});
      const tap=action=>page.locator('[data-action="'+action+'"]').tap();
      const layout=async label=>{
        const overflow=await page.locator('.march-briefing, .march-route-advice, .march-conquest, .march-choice, .expedition-sheet, .expedition-dock, .strategy-order-scroll').evaluateAll(nodes=>
          nodes.filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+1).map(n=>[n.className,n.innerText]));
        assert.deepEqual(overflow,[],label);
        const clipped=await page.locator('.expedition-dock .strategy-sheet-actions button').evaluateAll(nodes =>
          nodes.filter(n=>{
            const rect=n.getBoundingClientRect(), dock=n.closest('.expedition-dock').getBoundingClientRect();
            return rect.top<dock.top-1 || rect.bottom>dock.bottom+1 || n.scrollWidth>n.clientWidth+1;
          }).map(n=>n.innerText));
        assert.deepEqual(clipped,[],label+' 固定操作区不应遮挡确认与返回');
        if(process.env.SCREEN)await page.screenshot({path:'test-results/'+label+'-'+width+'.png'});
      };
      await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      await page.locator('[data-action=new]').first().waitFor();
      const pick=await page.evaluate(async ground=>{
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const {recommendMarch}=await import('/src/game/MarchCouncil.js');
        const {marchTerrain}=await import('/src/game/MarchTerrain.js');
        const {citySpecialty}=await import('/src/game/CitySpecialties.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const catalog=await loadCatalog();
        for (const scenario of catalog.scenarios) for(const ruler of scenario.rulers) {
          const game=new GameModel(catalog,scenario.id,ruler,54);
          for(const source of game.ownedCities()) for(const target of game.expeditionTargets(source)) {
            const route=marchTerrain(source,target);
            if(!target.owner || route?.ground!==ground) continue;
            const plan=recommendMarch(game,source,target);
            if(!plan.ids || !checkpoint(game.state)) continue;
            const {title,benefits}=citySpecialty(target);
            return {from:source.id,to:target.id,city:target.name,plan,route,title,benefits};
          }
        }
      },ground);
      assert.ok(pick,ground);
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await page.locator('.map-city[data-id="'+pick.from+'"]:visible').tap();
      await page.locator('.play-command-grid [data-action=open-command][data-id=military]').tap();
      await page.locator('.edict-book[data-chapter=military] [data-action=start-map-order][data-id=battle]').tap();
      const inline=await page.locator('.jw-order-choices').isVisible();
      if(!inline)await page.locator('.jw-map-orders [data-action=open-map-panel][data-id=destinations]').tap();
      const choice=page.locator((inline?'.jw-order-choices':'.world-map-dialog')+' .march-choice[data-id="'+pick.to+'"]');
      assert.ok((await choice.innerText()).includes(pick.title));
      await layout('march-options');
      await choice.tap();await tap('march-intel');
      const preview=page.locator('.march-conquest');
      assert.ok((await preview.innerText()).includes(pick.title));
      assert.ok(pick.benefits.every(b=>b),pick.city);
      const text=await preview.textContent();
      for(const b of pick.benefits)assert.ok(text.includes(b),b);
      const path=await page.locator('.march-route-advice').textContent();
      assert.ok(path.includes(pick.route.name));
      assert.ok(path.includes(pick.route.focus));
      await layout('march-benefit');
      await tap('march-roster');
      for(const id of pick.plan.ids)await page.locator('.march-officer[data-id="'+id+'"]').tap();
      const ids=await page.locator('.march-officer[aria-pressed=true]').evaluateAll(rows=>rows.map(row=>row.dataset.id));
      assert.deepEqual(ids.sort(),[...pick.plan.ids].sort());
      await tap('march-intel');
      const readDraft=()=>page.evaluate(()=>({
        summary:document.querySelector('.expedition-summary').innerText,
        food:Number(document.querySelector('[data-carried=food]').textContent.replaceAll(',',''))
      }));
      const draft=await readDraft();
      assert.equal(draft.food,pick.plan.food);
      await preview.tap();
      const detail=page.locator('.ca-detail');
      assert.equal(await detail.getAttribute('data-city'),String(pick.to));
      assert.ok((await detail.innerText()).includes(pick.title));
      await page.locator('[data-ca-step="1"]').tap();
      await page.locator('[data-ca-close]').tap();
      await preview.waitFor();
      assert.deepEqual(await readDraft(),draft);
      await layout('march-restored');
      await tap('march-roster');await tap('march-review');await tap('submit-order');
      await preview.waitFor({state:'detached'});
      assert.ok((await page.locator('.toast').innerText()).includes('月末进军'+pick.city));
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').waitFor();
      const order=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        return readCheckpoint().state.orders.find(o=>o.type==='battle');
      });
      assert.equal(order.targetId,pick.to);
      assert.deepEqual(order.personIds,pick.plan.ids);
      assert.equal(order.cargo.food,draft.food);
      assert.deepEqual(errors,[]);
      console.log(width+'×'+height+' '+pick.route.name+' → '+pick.city+' · '+pick.title+' 选城、占领收益、编成、城略返回与出征读档通过');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
