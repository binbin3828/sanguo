// Exercise the production order page and save writer in an isolated browser context.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for(const [width,height] of [[390,820],[320,640],[430,860],[844,390]]) {
      const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
      page.setDefaultTimeout(4500);
      const errors=[];
      page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
      const find=s=>page.locator(s);
      const tap=action=>find('[data-action="'+action+'"]').first().tap();
      const officer=name=>find('.levy-row').filter({hasText:name});
      const select=name=>officer(name).locator('.levy-person').tap();
      const edit=name=>officer(name).locator('button.levy-amount').tap();
      const bill=find('.levy-bill');
      const snapshot=async name=>{
        if(process.env.SCREEN)await page.screenshot({path:process.env.SCREEN+'/'+name+width+'.png'});
        const overflow=await find('.levy-sheet,.levy-row,.levy-heading,.levy-list,.levy-bill,.levy-forecast,.levy-editor').evaluateAll(nodes=>
          nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className));
        assert.deepEqual(overflow,[]);
      };
      const open=async crowded=>{
        const id=await page.evaluate(async crowded=>{
          const {GameModel}=await import('/src/game/GameModel.js');
          const {loadCatalog}=await import('/src/game/GameData.js');
          const {checkpoint}=await import('/src/game/SaveStore.js');
          const game=new GameModel(await loadCatalog(),1,'刘备',5901);
          const c=game.ownedCities().find(c=>c.name==='徐州');
          if(crowded)c.troops=4680;
          checkpoint(game.state);
          return c.id;
        },crowded);
        await page.reload();
        await find('[data-action=load-slot][data-slot="0"]').tap();
        await find('.map-city[data-id="'+id+'"]:visible').tap();
        await find('.play-command-grid [data-action=open-command][data-id=military]').tap();
        await find('.edict-book [data-action=menu-order][data-id=recruit]').tap();
        await bill.waitFor();
      };
      await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      await find('[data-action=new]').first().waitFor();
      await open(false);
      await snapshot('initial');
      assert.match(await bill.innerText(),/2,080[\s\S]*208[\s\S]*62/);
      assert.equal(await find('.levy-person[aria-pressed=true]').count(),2);
      if(height>=640)assert.ok(await find('.levy-list').evaluate(n=>n.scrollHeight<=n.clientHeight+1));
      await tap('recruit-reset');
      assert.ok(await find('[data-action=submit-order]').isDisabled());
      await tap('recruit-reset');
      await select('刘备');
      assert.match(await officer('刘备').innerText(),/620/);
      assert.ok(await officer('关羽').locator('button').isDisabled());
      await snapshot('spent');
      await select('孙乾');
      assert.match(await officer('刘备').innerText(),/620/);
      await select('张飞');
      await edit('刘备');
      const input=find('.levy-editor input[type=range]');
      await input.fill('120');
      assert.ok(await page.evaluate(()=>window.bayeBack()));
      assert.match(await officer('刘备').innerText(),/620/);
      await edit('刘备');
      await snapshot('editing');
      assert.equal(await input.inputValue(),'620');
      assert.equal(await input.getAttribute('step'),'10');
      await input.press('Home');
      assert.equal(await input.inputValue(),'10');
      await input.press('End');
      assert.equal(await input.inputValue(),'620');
      const track=await input.boundingBox();
      await page.touchscreen.tap(track.x+track.width/2,track.y+track.height/2);
      const n=Number(await input.inputValue());
      assert.ok(n>=300 && n<=330 && n%10===0);
      assert.equal(await find('.levy-editor output').innerText(),String(n));
      await input.fill('120');
      assert.equal(await find('.levy-editor [role=status]').innerText(),'本将花费 12 金 · 征后余 50 金');
      await snapshot('adjusted');
      await find('.levy-editor [type=submit]').tap();
      assert.match(await bill.innerText(),/2,200[\s\S]*220[\s\S]*50/);
      await tap('submit-order');
      await find('[data-action=recruit-distribute]').waitFor();
      const result=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const s=readCheckpoint().state,c=s.cities.find(c=>c.name==='徐州');
        return [c.money,c.troops,Object.fromEntries(s.orders.filter(o=>o.type==='recruit').map(o=>[o.personName,o.amount]))];
      });
      assert.deepEqual(result,[50,3700,{陈圭:1040,刘备:120,张飞:1040}]);
      await open(true);
      await select('刘备');
      await snapshot('surplus');
      assert.match(await find('[data-recruit-status=surplus]').innerText(),/366/);
      assert.ok(await find('[data-action=submit-order]').isEnabled());
      await tap('cancel-order');
      await find('.edict-book [data-action=menu-order][data-id=recruit]').tap();
      assert.equal(await find('.levy-person[aria-pressed=true]').count(),2);
      assert.deepEqual(errors,[]);
      console.log(width+' 徐州逐将征兵、单独改量、取消、余金与超额检查通过');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
