// Exercise the mobile drill and a real saved defensive deployment in fresh browser contexts.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.GAME_URL||'http://127.0.0.1:8080/';
const levels={novice:'初入乱世',standard:'群雄逐鹿',veteran:'诸侯争霸',expert:'乱世枭雄'};

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for(const [width,height,difficulty,pair] of [[320,640,'expert',false],[390,844,'novice',true],[960,680,'veteran',false]]){
      const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:true});
      page.setDefaultTimeout(12000);
      const errors=[];
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      const find=(action,attr='')=>page.locator('[data-action="'+action+'"]'+attr).first();
      const tap=(action,attr)=>find(action,attr).tap();
      const check=async (label,selector)=>{
        if(process.env.SCREEN)await page.screenshot({path:'test-results/siege-'+label+width+'.jpg'});
        const overflow=await page.locator(selector).evaluateAll(nodes=>nodes
          .filter(n=>n.scrollWidth>n.clientWidth+1||n.scrollHeight>n.clientHeight+2)
          .map(n=>[n.className,n.innerText,n.scrollWidth,n.clientWidth,n.scrollHeight,n.clientHeight]));
        assert.deepEqual(overflow,[],label+width+' '+JSON.stringify(overflow));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      };
      await page.goto(url);
      const deployment=await page.evaluate(async difficulty=>{
        const {GameModel}=await import('/src/game/GameModel.js');
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {checkpoint,readCheckpoint}=await import('/src/game/SaveStore.js');
        const catalog=await loadCatalog();
        const city=catalog.scenarios[0].cities[catalog.names.indexOf('襄阳')];
        const g=new GameModel(catalog,0,city.owner,98,difficulty);
        const source=g.cities.find(c=>c.name==='宛城');
        const target=g.cities.find(c=>c.name==='襄阳');
        g.startDefenseBattle(source,target,g.battleDefenders(source).slice(0,4),2000);
        checkpoint(g.state);
        const saved=readCheckpoint().state;
        GameModel.restore(saved,catalog);
        return JSON.stringify(saved);
      },difficulty);
      await tap('front-gallery');
      await tap('front-city','[data-city="汉中"]');
      await tap('front-city','[data-city="成都"]');
      assert.equal(await page.locator('[data-action=front-difficulty]').count(),4);
      const notes=new Set();
      for(const id of [...Object.keys(levels),difficulty]){
        await tap('front-difficulty','[data-id="'+id+'"]');
        assert.equal(await find('front-difficulty','[aria-pressed=true]').innerText(),levels[id]);
        notes.add(await page.locator('.front-difficulty-note').innerText());
      }
      assert.equal(notes.size,4);
      if(pair)await tap('front-mode','[data-mode="pair"]');
      await check('drill','.front-difficulty button,.front-difficulty-note');
      await tap('front-practice','[data-from="梓潼"]');
      if(pair)await tap('front-practice',':not([data-from="梓潼"])');
      await page.locator('.battle-shell:not([inert])').waitFor();
      await page.waitForTimeout(450);
      assert.equal(await page.getByRole('button',{name:/战术/}).count(),0);
      await check('start','.battle-instruction-text');
      const brief=await page.locator('.battle-instruction-text').innerText();
      assert.match(brief,/敌军/);
      await tap('battle-overview');
      assert.ok((await page.locator('.siege-report').innerText()).includes(brief));
      await check('map','.siege-report,.battle-route-picks button');
      const gate=page.locator('[data-action=battle-route-focus]').filter({hasText:'东门'}).first();
      await gate.tap();
      assert.equal(await page.locator('.battle-overview-dialog').count(),0);
      await tap('battle-log');
      assert.ok((await page.locator('.battle-log-context').innerText()).includes(levels[difficulty]));
      assert.ok((await page.locator('.battle-log-entries').innerText()).includes(brief));
      await tap('battle-log-close');
      assert.equal(await page.evaluate(async()=>JSON.stringify((await import('/src/game/SaveStore.js')).readCheckpoint().state)),deployment);
      await page.goto(url);
      await tap('load-slot');
      const recommend=find('defense-formation');
      assert.equal(await recommend.getAttribute('aria-pressed'),'true');
      await tap('defense-bulk');
      const chosen=await page.locator('.defense-strength').innerText();
      await recommend.tap();
      assert.equal(await recommend.getAttribute('aria-pressed'),'false');
      if(width!==390)await recommend.tap();
      assert.equal(chosen,await page.locator('.defense-strength').innerText());
      assert.equal(await page.getByRole('button',{name:/战术/}).count(),0);
      await check('deployment','.defense-formation,.defense-formation strong,.defense-formation span');
      await tap('deploy-defenders');
      await page.locator('.battle-shell:not([inert])').waitFor();
      assert.equal(await page.getByRole('button',{name:/战术/}).count(),0);
      await check('hold','.battle-instruction-text');
      assert.match(await page.locator('.battle-instruction-text').innerText(),/我军/);
      await tap('battle-auto-toggle');
      assert.equal(await page.locator('.battle-playback [aria-pressed=true]').first().innerText(),'1×');
      await tap('battle-auto-toggle');
      const crossings=[['徐州','北海',0],['寿春','建业',1]];
      for(const [origin,target,scenario] of width<600?crossings:[]){
        // Use a separate campaign in this throwaway page. Check all three
        // troop selections before any march order is actually submitted.
        await page.goto(url);
        const sea=await page.evaluate(async({origin,target,scenario})=>{
          const {GameModel}=await import('/src/game/GameModel.js');
          const {loadCatalog}=await import('/src/game/GameData.js');
          const {checkpoint}=await import('/src/game/SaveStore.js');
          const data=await loadCatalog();
          const from=data.names.indexOf(origin);
          const g=new GameModel(data,scenario,data.scenarios[scenario].cities[from].owner,1234);
          const [foot,ship]=g.availableGenerals(from,'battle');
          foot.troops=ship.troops=1000;
          foot.armsType='步兵';
          ship.armsType='水军';
          g.city(from).food=3000;
          g.city(from).money=3000;
          checkpoint(g.state);
          return {id:data.names.indexOf(target),foot:foot.id,ship:ship.id};
        },{origin,target,scenario});
        await page.reload();
        await tap('load-slot','[data-slot="0"]');
        const city=page.locator('.map-city[data-city="'+origin+'"]');
        await city.waitFor();
        if(await city.getAttribute('aria-pressed')!=='true')await city.tap();
        await tap('open-command','[data-id="military"]');
        await page.locator('.edict-actions [data-id="battle"]').first().tap();
        await tap('open-map-panel','[data-id="destinations"]');
        await page.locator('dialog[data-panel=destinations] [data-action=map-order-target][data-id="'+sea.id+'"]').tap();
        const advice=page.locator('.landing-advice');
        const choose=id=>tap('choose-general','[data-id="'+id+'"]');
        assert.match(await advice.innerText(),target==='北海'?/海上出发/:/大江无桥.*浅滩/);
        await check('crossing-'+target,'.landing-advice,.landing-advice strong,.landing-advice span');
        await choose(sea.foot);
        assert.match(await advice.innerText(),/涉水攻防降低/);
        await choose(sea.ship);
        await advice.scrollIntoViewIfNeeded();
        await check('landing','.landing-advice,.landing-advice strong,.landing-advice span');
        assert.match(await advice.innerText(),/水军 1 将[\s\S]*掩护抢滩/);
        await choose(sea.foot);
        assert.match(await advice.innerText(),/全员可水战/);
        await tap('march-intel');
        await tap('march-survey');
        const notes=await page.locator('.ft-notes').innerText();
        if(target==='北海'){
          assert.match(notes,/半岛登陆/);
          assert.match(notes,/海域/);
          assert.doesNotMatch(notes,/过门|河流|城门/);
        }else assert.match(notes,/横浦无桥/);
        await page.locator('.ft-sheet [data-close]').tap();
      }
      assert.deepEqual(errors,[]);
      console.log('siege OK',width,levels[difficulty],pair?'双路':'单路',brief);
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
