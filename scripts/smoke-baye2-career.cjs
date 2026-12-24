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

          const g=new GameModel(await loadCatalog(),2,'刘备',208);
          const city=g.ownedCities()[0],z=g.generals(city.id).find(o=>o.name==='赵云');

          z.level=25;

          checkpoint(g.state);
          return z.id;
        });
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        await tap('open-command','city');
        await tap('city-tab','officers');
        await tap('view-general',id);
        const book=page.locator('.officer-book');
        await book.locator('[data-go=stats]').tap();
        const guide=book.locator('.sheet-stats');
        assert.equal(await guide.locator('summary:visible').count(),7);
        await guide.locator('summary').first().tap();
        assert.match(await guide.innerText(),/带兵上限/);
        await guide.locator('button').tap();
        await book.locator('[data-go="tab:1"]').tap();
        assert.equal(await book.locator('.signature').count(),1);
        const tactics=book.locator('.skillgrid .sk');
        const levels=await tactics.evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.level)));
        assert.ok(levels.length>1 && levels.every(Number.isFinite));
        assert.deepEqual(levels,[...levels].sort((a,b)=>a-b));
        assert.ok(await book.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        assert.equal(await page.locator('[data-action=officer-career]').count(),0);
        await book.locator('[data-go="tab:3"]').tap();
        assert.match(await book.innerText(),/五虎协击/);
        await book.locator('.bondmore').first().tap();
        assert.ok(await book.locator('.sheet-bond .grid').isVisible());
        assert.ok(await page.evaluate(()=>window.bayeBack()));
        const modal=page.locator('.roll-sheet[data-page=squad][open]');

        assert.equal(await page.locator('.officer-book').count(),1);
        await loadTalents();
        async function loadTalents(){
          await page.reload();
          await page.locator('[data-action=load-slot][data-slot="0"]').tap();
          await tap('open-command','world');
          await tap('open-command','talents');
          assert.equal(await page.locator('.career-roster').count(),0);

        }
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        await tap('open-command','military');
        await tap('start-map-order','battle');
        await page.locator('.map-city:not(:disabled)').first().tap();
        const roster=page.locator('[data-action="choose-general"]:not(:disabled)');
        for(const name of ['赵云','关羽','张飞'])await roster.filter({hasText:name}).first().tap();
        if(process.env.SCREEN)await page.screenshot({path:'test-results/bond-pick-'+width+'.jpg'});
        await page.locator('.roll-party').tap();
        assert.match(await modal.innerText(),/五虎协击/);
        assert.match(await modal.innerText(),/桃园结义/);
        assert.ok(await page.evaluate(()=>window.bayeBack()));
        await modal.waitFor({state:'hidden'});
        assert.match(await page.locator('.expedition-summary').innerText(),/阵容 3\/10/);
        console.log(width,'武将详情、羁绊、出征预览与返回通过');
      }finally{console.log(errors);await page.close();assert.deepEqual(errors,[])}
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
