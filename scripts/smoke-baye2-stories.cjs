const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const width of [320,360,430]){
      const page=await browser.newPage({viewport:{width,height:width===320?640:820},isMobile:true,hasTouch:true});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(/交互失败|保存失败|绘制失败/.test(m.text()))errors.push(m.text())});
      page.setDefaultTimeout(5500);
      const tap=(a,id)=>page.locator('[data-action="'+a+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).first().tap();
      try{
        await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
        const id=await page.evaluate(async()=>{
          const {loadCatalog}=await import('/src/game/GameData.js');
          const {GameModel}=await import('/src/game/GameModel.js');
          const {checkpoint}=await import('/src/game/SaveStore.js');
          const {battleStoryRecorder}=await import('/src/game/BondStories.js');
          const g=new GameModel(await loadCatalog(),2,'刘备',208);
          const city=g.ownedCities()[0], team=g.generals(city.id);
          const pair=['赵云','关羽'].map(name=>({side:'player',name,personId:team.find(o=>o.name===name).id}));
          g.state.battle={toId:city.id,turn:3};
          battleStoryRecorder(g.state)('tigers',...pair);
          const newStories=g.state.battle.newStories;
          g.state.battle=null;
          const archive=await import('/src/game/CampaignChronicle.js');
          archive.saveCampaignSummary(archive.campaignSummary(g.state));
          archive.unlockCampaignChronicle();
          g.state.pendingMonth={year:208,month:1,lastBattleReportIndex:0,events:[],before:[],reports:[{}]};
          g.state.lastBattleReport={mode:'defend',cityId:city.id,round:3,winner:'player',reason:'守住核心',playerLoss:20,enemyLoss:60,newStories};
          checkpoint(g.state);
          return pair.map(u=>u.personId);
        });
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        const report=page.locator('.siege-dispatch[open]');
        await report.locator('.memory-link').tap();
        await page.locator('.memory-replay .memory-close').tap();
        assert.ok(await report.isVisible());
        if(process.env.SCREEN)await page.screenshot({path:'test-results/story-report-'+width+'.jpg'});
        await page.evaluate(async()=>{
          const {loadCatalog}=await import('/src/game/GameData.js');
          const {GameModel}=await import('/src/game/GameModel.js');
          const {checkpoint}=await import('/src/game/SaveStore.js');
          const {campaignArchive}=await import('/src/game/CampaignChronicle.js');
          const g=new GameModel(await loadCatalog(),2,'刘备',208);
          for(const o of campaignArchive()[0].officers)g.state.chronicle.officers[o.id].career=o.career;
          const city=g.ownedCities()[0],from=g.cities.find(c=>c.name==='襄阳');
          const date={year:207,month:12};
          const reports=['张飞','周仓'].map(personName=>({...date,personName,cityId:city.id,type:'search',
            result:'此行暂无新消息。',resultDetail:{status:'empty',label:'无所得'}}));
          for(const [personName,value] of [['赵云',720],['关羽',830]])reports.push({...date,personName,
            cityId:from.id,destinationId:city.id,type:'move',result:'已抵达'+city.name+'。随行 '+value+' 兵。',
            resultDetail:{status:'success',metrics:[{label:'随行兵力',value,unit:'兵'}]}});
          g.worldHistory.push({...date,reports,events:[]});
          checkpoint(g.state);
        });
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        await tap('open-command','intel');
        await tap('intel-tab','history');
        const savedMonth=page.locator('[data-action=open-world-report][data-id="0"]');
        assert.match(await savedMonth.innerText(),/政令 4/);
        await savedMonth.tap();
        const month=page.locator('.month-dispatch[open]');
        assert.equal(await month.locator('.story-index').innerText(),'1 / 2');
        assert.match(await month.locator('.story-result').innerText(),/张飞.*周仓/);
        await month.locator('.aud-next').tap();
        assert.match(await month.locator('.story-result').innerText(),/赵云 720 兵、关羽 830 兵/);
        assert.match(await month.locator('.story-gains').innerText(),/1,?550/);
        assert.ok(await month.locator('.story-paper').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
        await month.locator('.aud-rewind').tap();
        assert.equal(await month.locator('.story-index').innerText(),'1 / 2');
        assert.ok(await page.evaluate(()=>window.bayeBack()));
        assert.match(await savedMonth.innerText(),/政令 4/);
        await tap('close-command');
        await tap('open-command','city');
        await tap('city-tab','officers');
        for(const who of id){
          assert.ok(await page.locator('[data-command-group=city] [data-id=officers][aria-pressed=true]').isVisible());
          await tap('view-general',who);
          await tap('officer-career');
          const modal=page.locator('.career-scroll[open]');
          await modal.locator('nav button').nth(2).tap();
          const link=modal.locator('.memory-link');
          assert.match(await link.innerText(),/望旗/);
          await link.scrollIntoViewIfNeeded();
          if(process.env.SCREEN)await page.screenshot({path:'test-results/story-list-'+width+'.jpg'});
          await link.tap();
          const story=page.locator('.memory-replay[open]');
          assert.equal(await story.locator('.story-name').innerText(),'赵云');
          await story.locator('.aud-next').tap();
          assert.equal(await story.locator('.story-name').innerText(),'关羽');
          await story.locator('.aud-rewind').tap();
          await story.locator('.aud-auto').tap();
          await story.locator('.story-scene').tap();
          await story.locator('.aud-next').tap();
          assert.match(await story.locator('.story-result').innerText(),/第 3 回合/);
          await page.waitForTimeout(350);
          assert.ok(await story.evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight+1));
          if(process.env.SCREEN)await page.screenshot({path:'test-results/story-'+width+'.jpg'});
          if(who===id[0])assert.ok(await page.evaluate(()=>window.bayeBack()));
          else await story.locator('.aud-next').tap();
          await story.waitFor({state:'hidden'});
          assert.ok(await link.isVisible());
          assert.notEqual(await page.evaluate(()=>localStorage.getItem('sanguo-baye2-month-autoplay')),'1');
          await modal.locator('form button').tap();
          await modal.waitFor({state:'hidden'});
          if(who===id[0])await tap('command-back');
        }
        await page.reload();
        await tap('open-chronicle-archive');
        await tap('view-chronicle');
        await tap('officer-career',id[0]);
        const saved=page.locator('.career-scroll[open]');
        await saved.locator('nav button').nth(2).tap();
        await saved.locator('.memory-link').tap();
        assert.match(await page.locator('.memory-replay .story-words').innerText(),/面旗/);
        await page.keyboard.press('Escape');
        assert.ok(await saved.isVisible());
        console.log(width,'月报四令两幕、回看、战报、双人生涯、连播、返回与纪事通过');
      }finally{console.log(errors);await page.close();assert.deepEqual(errors,[])}
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
