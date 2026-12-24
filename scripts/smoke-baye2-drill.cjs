const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const width of [320,360,430]){
      const page=await browser.newPage({viewport:{width,height:width===320?640:800},isMobile:true,hasTouch:true});
      page.setDefaultTimeout(6000);
      const errors=[];
      page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
      const tap=(action,id)=>page.locator('[data-action="'+action+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).first().tap();
      const shot=async stage=>{
        const overflow=await page.locator('.sheet-drill,.sheet-drill button,.drill,.drill button,.drill-changes dd,.strategy-command-dock button').evaluateAll(nodes=>
          nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if(process.env.SCREEN)await page.screenshot({path:'test-results/drill-'+stage+'-'+width+'.jpg'});
      };
      const open=async()=>{
        await tap('open-command','city');
        await tap('city-tab','officers');
        await page.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
        await page.locator('[data-go="tab:2"]').tap();
      };
      await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
      const load=async()=>{
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      };
      const setup=await page.evaluate(async()=>{
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const g=new GameModel(await loadCatalog(),2,'刘备',208);
        const c=g.ownedCities()[0],z=g.generals(c.id).find(p=>p.name==='赵云');
        const port=g.cities.find(city=>city.name==='南皮');
        const [seal]=port.items.splice(port.items.findIndex(i=>i.name==='水战兵符'),1);
        if(seal.name!=='水战兵符')throw Error('剧本道具位置变化');
        c.items.push({...seal,found:true});
        const bomb=c.items.find(i=>i.name==='火药弹');
        bomb.found=true;
        g.grantCityItem(c,z,bomb.id);
        checkpoint(g.state);
        return {seal:seal.id,officer:z.id,bomb:bomb.id};
      });
      await load();
      await open();
      assert.equal(await page.locator('[data-go=drill]').count(),0);
      assert.equal(await page.locator('[data-go=branch]').count(),1);
      await load();
      await tap('open-command','personnel');
      await tap('open-command','items');
      const vault=id=>page.locator('.vault-screen [data-do="'+id+'"]');
      await vault('pick:'+setup.seal).tap();
      await vault('review:'+setup.officer).tap();
      const review=page.locator('.vault-screen .check');
      assert.match(await review.locator('.warn').innerText(),/火药弹/);
      assert.match(await review.innerText(),/弓兵 → 水军/);
      assert.equal(await review.locator('.mask').count(),2);
      assert.match(await review.innerText(),/永久解锁水军/);
      assert.match(await review.innerText(),/一次性 · 不占装备格/);
      assert.equal(await review.locator('.swapChoice').count(),0);
      await shot('gift');
      await vault('confirm').tap();
      await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.usedItems?.some(item=>item.name==='水战兵符')));
      const after=await page.evaluate(async({seal,officer,bomb})=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const game=GameModel.restore(readCheckpoint().state);
        const city=game.ownedCities()[0],z=city.generals.find(p=>p.id===officer);
        const u=game.battleUnits([z],'player',[{x:2,y:2}],game.player)[0];
        return [z.armsType,u.armsType,city.money,city.items.filter(i=>i.id===bomb && i.found).length,
          game.state.usedItems.filter(i=>i.id===seal).length,u.equipmentNames.includes('火药弹')];
      },setup);
      assert.deepEqual(after,['水军','水军',160,1,1,false]);
      await load();
      await open();
      await page.locator('[data-go=drill]').tap();
      assert.match(await page.locator('.sheet-drill').innerText(),/免费切换/);
      assert.equal(await page.locator('[data-go^="choose:"]').count(),0);
      assert.equal(await page.locator('[data-go=change]').innerText(),'切换为弓兵');
      await shot('return');
      assert.equal(await page.locator('.sheet-drill header button').count(),0);
      await page.locator('.sheet-drill footer [data-go=back]').tap();
      assert.match(await page.locator('.officer-book .hero').innerText(),/水军/);
      for(const name of ['弓兵','水军','弓兵']){
        await page.locator('[data-go=drill]').tap();
        await page.locator('[data-go=change]').tap();
        assert.ok((await page.locator('.officer-book .hero').innerText()).includes(name));
      }
      await load();
      await open();
      assert.match(await page.locator('.officer-book .hero').innerText(),/弓兵/);
      await page.locator('[data-go=drill]').tap();
      assert.match(await page.locator('[data-go=change]').innerText(),/水军/);
      assert.deepEqual(await page.evaluate(async()=>{
        const {state}=(await import('/src/game/SaveStore.js')).readCheckpoint();
        return [state.cities.find(c=>c.name==='江夏').money,state.usedItems.length,state.orders.length];
      }),[160,1,0]);
      if(width===320){
        await page.evaluate(async id=>{
          const {checkpoint,readCheckpoint}=await import('/src/game/SaveStore.js');
          const {GameModel}=await import('/src/game/GameModel.js');
          const game=GameModel.restore(readCheckpoint().state);
          game.state.month++;
          const city=game.ownedCities()[0];
          const source=game.cities.find(c=>c.items.some(i=>i.name==='铁骑兵符'));
          const [seal]=source.items.splice(source.items.findIndex(i=>i.name==='铁骑兵符'),1);
          city.items.push({...seal,found:true});
          game.manageItem(city.id,id,seal.id,'give');
          checkpoint(game.state);
        },setup.officer);
        await load();
        await open();
        await page.locator('[data-go=drill]').tap();
        assert.deepEqual(await page.locator('[data-go^="choose:"]').evaluateAll(nodes=>nodes.map(n=>n.textContent.split(' · ')[0])),['弓兵','水军']);
        await page.locator('[data-go="choose:1"]').tap();
        await shot('multiple');
        await page.locator('[data-go=change]').tap();
        assert.match(await page.locator('.officer-book .hero').innerText(),/水军/);
      }
      assert.deepEqual(errors,[]);
      console.log(width,'兵符解锁、冲突装备回库、同月免费切换和重载通过');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
