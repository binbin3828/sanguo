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
          const {studyOfficer}=await import('/src/game/OfficerStudy.js');
          const {recordCampaignBattle}=await import('/src/game/CampaignChronicle.js');
          const {train}=await import('/src/game/Cultivation.js');
          const g=new GameModel(await loadCatalog(),2,'刘备',208);
          const city=g.ownedCities()[0],z=g.generals(city.id).find(o=>o.name==='赵云');
          z.level=25;
          train(g,city.id,z.id,'focus');
          studyOfficer(g,city.id,z.id,{foundation:'command',mastery:'insight',potential:'frugal'});
          const u={side:'player',personId:z.id,name:z.name,service:{damage:3456,healed:1200,routed:2,guards:1,rescues:2,arts:1,tactics:1}};
          for(let i=0;i<13;i++)recordCampaignBattle(g.state,{mode:i%2?'defend':'attack',units:[u,{side:'enemy'}]},
            i===3?'enemy':'player',{name:'襄阳'},['江夏'],'守军溃败');
          checkpoint(g.state);
          return z.id;
        });
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        await tap('open-command','city');
        await tap('city-tab','officers');
        await tap('view-general',id);
        await tap('officer-career');
        const modal=page.locator('.career-scroll[open]');
        const content=await modal.innerText();
        assert.match(content,/突破 · 巧算/);
        assert.match(content,/44,928/);
        assert.deepEqual(await modal.locator('.career-tally dd').allTextContents().then(a=>a.slice(0,3)),['13','12','1']);
        assert.equal((content.match(/守军溃败/g)||[]).length,12);
        assert.ok(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth && el.querySelector('section').scrollHeight>el.clientHeight));
        if(process.env.SCREEN)await page.screenshot({path:'test-results/career-'+width+'.jpg'});
        await modal.locator('nav button').nth(1).tap();
        assert.equal(await modal.locator('.honor-row').count(),11);
        assert.match(await modal.locator('.earned').allInnerTexts().then(a=>a.join(' ')),/不动如山|妙手回春/);
        if(process.env.SCREEN)await page.screenshot({path:'test-results/honors-'+width+'.jpg'});
        await modal.locator('nav button').nth(2).tap();
        assert.match(await modal.innerText(),/五虎协击/);
        assert.equal(await modal.locator('.bond-members .general-arm-frame').count(),4);
        if(process.env.SCREEN)await page.screenshot({path:'test-results/bonds-'+width+'.jpg'});
        await modal.locator('nav button').first().tap();
        await modal.locator('summary').tap();
        await modal.locator('li').last().scrollIntoViewIfNeeded();
        assert.ok(await page.evaluate(()=>window.bayeBack()));
        await modal.waitFor({state:'hidden'});
        await tap('officer-career');
        await modal.locator('form button').tap();
        await modal.waitFor({state:'hidden'});
        assert.equal(await page.locator('.general-profile').count(),1);
        await loadTalents();
        async function loadTalents(){
          await page.reload();
          await page.locator('[data-action=load-slot][data-slot="0"]').tap();
          await tap('open-command','world');
          await tap('open-command','talents');
          await page.locator('[data-command-group=talents] .career-roster summary').tap();
          assert.match(await page.locator('.career-roster button').first().innerText(),/赵云/);
          await tap('officer-career',id);
          assert.match(await modal.innerText(),/突破 · 巧算/);
          await page.keyboard.press('Escape');
          await modal.waitFor({state:'hidden'});
          assert.ok(await page.locator('.career-roster[open]').isVisible());
        }
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        await tap('open-command','military');
        await tap('start-map-order','battle');
        await page.locator('.map-city:not(:disabled)').first().tap();
        const roster=page.locator('[data-action="choose-general"]:not(:disabled)');
        for(const name of ['赵云','关羽','张飞'])await roster.filter({hasText:name}).first().tap();
        if(process.env.SCREEN)await page.screenshot({path:'test-results/bond-pick-'+width+'.jpg'});
        await tap('deployment-bonds');
        assert.match(await modal.innerText(),/五虎协击/);
        assert.match(await modal.innerText(),/桃园结义/);
        assert.ok(await page.evaluate(()=>window.bayeBack()));
        await modal.waitFor({state:'hidden'});
        assert.match(await page.locator('.expedition-summary').innerText(),/已选 3 将/);
        console.log(width,'生涯、荣誉、羁绊、出征预览与返回通过');
      }finally{console.log(errors);await page.close();assert.deepEqual(errors,[])}
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
