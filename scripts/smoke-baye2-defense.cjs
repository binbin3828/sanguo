// Real mobile defense picker, guard order, doctrine and save/resume.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const width of [320,360,430]){
      const page=await browser.newPage({viewport:{width,height:width===320?640:800},isMobile:true,hasTouch:true});
      page.setDefaultTimeout(12000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const tap=key=>page.locator('[data-action="'+key+'"]').first().tap();
      const shot=async name=>{
        const overflow=await page.locator('.strategy-order-sheet,.defense-pick,.defense-strength,.march-mode,.strategy-order-dock').evaluateAll(nodes=>
          nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if(process.env.SCREEN)await page.screenshot({path:'test-results/defense-'+name+width+'.jpg'});
      };
      await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
      const count=await page.evaluate(async width=>{
        const {GameModel}=await import('/src/game/GameModel.js');
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const data=await loadCatalog();
        const game=new GameModel(data,2,'刘备',208);
        const city=game.ownedCities()[0];
        const source=game.expeditionTargets(city).find(c=>c.owner&&game.battleDefenders(c).length);
        if(width===320)city.food=14;
        game.runAI=()=>game.orderExpedition(source,city,game.battleDefenders(source).slice(0,3),Math.min(source.food,300));
        game.endMonth();
        if(!game.battle?.deployment)throw Error('未触发守城');
        checkpoint(game.state);
        return Math.min(10,game.battleDefenders(city).length);
      },width);
      await page.reload();
      await tap('load-slot');
      const deploy=page.locator('[data-action=deploy-defenders]');
      await deploy.waitFor();
      assert.ok(await deploy.isDisabled());
      const list=page.locator('[data-action=choose-defender]');
      const guard=await list.nth(1).getAttribute('data-id');
      const name=await list.nth(1).locator('.officer-roster-name').innerText();
      await list.nth(1).tap();
      await tap('defense-bulk');
      const summary=page.locator('.defense-strength');
      assert.ok((await summary.innerText()).includes(name));
      assert.ok((await summary.innerText()).includes('已选 '+count+' 将'));
      if(width===320)assert.equal(await summary.locator('.is-low').count(),1);
      await shot('pick');
      await tap('deployment-bonds');
      const preview=page.locator('.career-scroll[open]');
      assert.match(await preview.innerText(),/五虎协击/);
      await shot('bonds');
      await preview.locator('form button').tap();
      await preview.waitFor({state:'hidden'});
      assert.ok((await summary.innerText()).includes(name));
      await tap('defense-bulk');
      assert.ok(await deploy.isDisabled());
      await list.nth(1).tap();
      await tap('defense-bulk');
      await page.locator('[data-action=command-mode][data-id=delegate]').tap();
      await page.locator('[data-action=command-tactic][data-id=guard]').tap();
      assert.match(await page.locator('.march-mode').innerText(),/贴近核心/);
      await page.locator('[data-action=command-mode][data-id=manual]').tap();
      await shot('tactic');
      await deploy.tap();
      await page.locator('.battle-shell:not([inert])').waitFor();
      const result=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const {battle:b}=readCheckpoint().state;
        const u=b.units.find(u=>u.x===b.map.objective.x&&u.y===b.map.objective.y);
        return [b.tactic,u?.personId,b.cityDefense];
      });
      assert.deepEqual(result,['guard',guard,true]);
      if(width===360){
        await page.getByLabel('剩余回合 30 / 30',{exact:true}).waitFor();
        await tap('battle-auto-toggle');
        await page.getByLabel('剩余回合 29 / 30',{exact:true}).waitFor();
        await tap('battle-auto-toggle');
        await page.locator('.battle-auto-toggle:not(.active):enabled').waitFor();
        await shot('control');
        console.log('守城整队后自动进入次回合，可接管');
      }
      assert.deepEqual(errors,[]);
      console.log(width,count,name,'选满、清空、核心守将、守势、战中存档通过');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
