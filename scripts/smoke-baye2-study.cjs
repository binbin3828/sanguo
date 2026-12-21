const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    const potential=process.env.POTENTIAL==='1';
    for(const width of [320,360,430]){
      const page=await browser.newPage({viewport:{width,height:width===320?640:820},isMobile:true,hasTouch:true});
      const errors=[];
      page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
      page.on('console',m=>{if(/交互失败|保存失败|绘制失败/.test(m.text()))errors.push(m.text())});
      page.setDefaultTimeout(6500);
      const button=(a,id)=>page.locator('[data-action="'+a+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).first();
      const tap=(a,id)=>button(a,id).tap();
      const back=async()=>assert.ok(await page.evaluate(()=>window.bayeBack()));
      const load=async()=>{
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      };
      const roster=async()=>{
        await tap('open-command','world');
        await tap('open-command','talents');
        await page.locator('[data-command-group=talents] [data-action=study-roster]').tap();
      };
      const shot=async stage=>{
        const overflow=await page.locator('.lesson,.lesson-preview,.academy-row,.lesson button,.academy button,.study-entry,.strategy-command-dock button').evaluateAll(nodes=>
          nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if(process.env.SCREEN)await page.screenshot({path:'test-results/'+(potential?'potential-':'study-')+stage+'-'+width+'.jpg'});
      };
      try{
        await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
        const setup=await page.evaluate(async potential=>{
          const {loadCatalog}=await import('/src/game/GameData.js');
          const {GameModel}=await import('/src/game/GameModel.js');
          const {checkpoint}=await import('/src/game/SaveStore.js');
          const {train}=await import('/src/game/Cultivation.js');
          const g=new GameModel(await loadCatalog(),2,'刘备',208);
          const city=g.ownedCities()[0],team=g.generals(city.id);
          const z=team.find(o=>o.name==='赵云'),others=team.filter(o=>o!==z).slice(0,4);
          z.level=potential?25:15;
          z.troops=1700;
          train(g,city.id,z.id,'focus');
          others.forEach((p,i)=>{p.level=i<2?5:potential?25:15;});
          checkpoint(g.state);
          return {id:z.id,others:others.map(p=>p.id),capacity:g.maxTroops(z),money:city.money};
        },potential);
        await load();
        await roster();
        await shot('roster');
        assert.match(await button('study-apply').innerText(),/4 将/);
        assert.equal(await page.locator('.focus-study').count(),1);
        await tap('study-all');
        assert.ok(await button('study-apply').isDisabled());
        await tap('study-all');
        await tap('study-toggle',setup.others[0]);
        assert.match(await button('study-apply').innerText(),/3 将/);
        if(potential){
          await tap('study-open',setup.others[2]);
          const selected=async id=>(await button('study-choice',id).getAttribute('aria-pressed'))==='true';
          if(await selected('vanguard'))await tap('study-choice','strategy');
          await tap('study-choice','vanguard');
          assert.ok(await selected('drive')&&await selected('initiative'));
          assert.match(await page.locator('.lesson-preview').innerText(),/破锋普攻增伤 0% → 12%/);
          await tap('study-choice','command');
          assert.ok(await selected('bastion')&&await selected('bulwark'));
          assert.match(await page.locator('.lesson-preview').innerText(),/背水普攻减伤 0% → 18%/);
          await tap('study-choice','detect');
          await tap('study-choice','insight');
          assert.ok(await selected('detect'));
          await tap('study-choice','detect');
          await tap('study-choice','drive');
          assert.equal(await page.locator('[data-study=potential] [aria-pressed=true]').count(),0);
          await shot('draft');
          await back();
        }
        await tap('study-open',setup.id);
        assert.ok(await button('study-confirm').isDisabled());
        await tap('study-choice','command');
        assert.match(await button('study-choice','bastion').innerText(),/推荐/);
        assert.equal(await page.locator('[data-study=mastery] [aria-pressed=true]').count(),0);
        await tap('study-choice','insight');
        if(potential)assert.match(await button('study-choice','frugal').innerText(),/推荐/);
        const text=await page.locator('.lesson-preview').innerText();
        assert.match(text,/带兵上限/);
        assert.match(text,/计谋点/);
        assert.ok(text.includes(String(setup.capacity+36)));
        await shot('mentor');
        await back();
        assert.match(await button('study-apply').innerText(),/3 将/);
        await tap('study-apply');
        await shot('partial');
        await load();
        await tap('open-command','city');
        await tap('city-tab','officers');
        await tap('view-general',setup.id);
        await tap('study-open');
        assert.ok(await button('study-confirm').isDisabled());
        await tap('study-choice','command');
        await tap('study-choice','insight');
        if(potential){
          const preview=page.locator('.lesson-preview');
          await tap('study-choice','frugal');
          assert.match(await preview.innerText(),/计谋最多节省 0 → 3/);
          await tap('study-choice','initiative');
          assert.match(await preview.innerText(),/开战战意 28 → 52/);
          assert.doesNotMatch(await preview.innerText(),/巧算/);
          await preview.scrollIntoViewIfNeeded();
          await shot('preview');
        }else assert.ok(await button('study-choice','frugal').isDisabled());
        await tap('study-confirm');
        assert.match(await button('study-open').innerText(),/深谋/);
        await button('study-open').scrollIntoViewIfNeeded();
        await shot('profile');
        await tap('study-open');
        assert.equal(await page.locator('[data-study=foundation] [data-action=study-choice]:disabled').count(),3);
        assert.equal(await page.locator('[data-study=mastery] [data-action=study-choice]:disabled').count(),5);
        assert.equal(await page.locator('[data-study=potential] [data-action=study-choice]:disabled').count(),5);
        await back();
        await load();
        await roster();
        assert.match(await button('study-apply').innerText(),/1 将/);
        await tap('study-apply');
        assert.match(await page.locator('.academy').innerText(),/暂无待培养/);
        const evidence=await page.evaluate(async({id,others,potential})=>{
          const {GameModel}=await import('/src/game/GameModel.js');
          const {readCheckpoint,checkpoint}=await import('/src/game/SaveStore.js');
          const game=GameModel.restore(readCheckpoint().state);
          const city=game.ownedCities()[0],z=city.generals.find(g=>g.id===id);
          const {masteryOf}=await import('/src/game/Cultivation.js');
          const expected=others.map(other=>Object.keys(city.generals.find(p=>p.id===other).studies).length);
          const target=game.cities.find(c=>c.name==='濮阳');
          game.openAttackBattle(city,target,[z],800,0);
          const u=game.battle.units[0];
          u.mp-=13;
          const malformed=structuredClone(game.state);
          if(potential)malformed.battle.units[0].potential='frugal';
          else malformed.battle.units[0].mastery='drive';
          if(potential && u.resolve!==52)throw Error('未应用先声');
          u.resolve=7;
          let invalid=false;
          try{checkpoint(malformed)}catch(err){invalid=/修习/.test(err.message);}
          checkpoint(game.state);
          const loaded=readCheckpoint().state.battle.units[0];
          return {expected,invalid,resolve:loaded.resolve,potential:loaded.potential,mastery:masteryOf(z),max:game.maxTroops(z),mp:u.maxMp,spent:loaded.maxMp-loaded.mp};
        },{...setup,potential});
        assert.deepEqual(evidence.expected,potential?[1,1,3,3]:[1,1,2,2]);
        assert.equal(evidence.resolve,7);
        assert.equal(evidence.potential,potential?'initiative':undefined);
        assert.ok(evidence.invalid);
        assert.equal(evidence.spent,13);
        assert.equal(evidence.max,setup.capacity+36);
        assert.equal(evidence.mastery,'insight');
        await load();
        await tap('branch-info');
        assert.match(await page.locator('#branch-panel').innerText(),/深谋/);
        if(potential)assert.match(await page.locator('#branch-panel').innerText(),/突破 · 先声/);
        await shot('battle');
        assert.deepEqual(errors,[]);
        console.log(width,'批量勾选、重点手选、取消、月限、战中读档通过',JSON.stringify(evidence));
      }catch(e){
        console.error(width,(await page.locator('body').innerText()).slice(-420));
        throw e;
      }finally{await page.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
