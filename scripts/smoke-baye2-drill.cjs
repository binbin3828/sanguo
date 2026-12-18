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
      const choose=name=>page.locator('[data-action=drill-select][data-type="'+name+'"]').tap();
      const shot=async stage=>{
        const overflow=await page.locator('.drill,.drill button,.drill-changes dd,.strategy-command-dock button').evaluateAll(nodes=>
          nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if(process.env.SCREEN)await page.screenshot({path:'test-results/drill-'+stage+'-'+width+'.jpg'});
      };
      const open=async()=>{
        await tap('open-command','city');
        await tap('city-tab','officers');
        await page.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
      };
      await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
      if(width===360){
        // Run the catalog audit on disposable state with funds for every officer.
        const rows=await page.evaluate(async()=>{
          const {loadCatalog}=await import('/src/game/GameData.js');
          const {GameModel}=await import('/src/game/GameModel.js');
          const data=await loadCatalog();
          const {armies,armyName,drillPreview,trainArmy,validateDrill}=await import('/src/game/ArmyTraining.js');
          const {validateLedger}=await import('/src/game/TreasureLedger.js');
          const {skillLearningPath,movementBudget}=await import('/src/game/BattleCore.js');
          const stats=[];
          for(const [index,s] of data.scenarios.entries()){
           const game=new GameModel(data,index,s.cities.find(c=>c.owner).owner,208);
           const row={index,officers:0,choices:0,swaps:0,conflicts:0};
           for(const c of game.cities){
            if(!c.owner)continue;
            game.state.player=c.owner;
            c.money=30000;
            for(const g of game.generals(c.id)){
             row.officers++;
             const offers=armies.map(t=>drillPreview(game,c,g,t));
             for(const plan of offers){
               row.choices++;
               if(!plan.after.mask.flat().some(Boolean))throw Error('无攻击区域 '+g.name+' '+plan.type);
             }
             const swap=offers.find(p=>!p.error && !p.seal && p.type!==armyName(g.armsType));
             if(!swap)throw Error('无法改编 '+g.name);
             trainArmy(game,c.id,g.id,swap.type);
             validateDrill(game.state,g);
             row.swaps++;
             if(swap.returned.length)row.conflicts++;
             const actual=game.battleUnits([g],'player',[{x:0,y:0}],c.owner)[0];
             if(movementBudget(actual)!==swap.after.move || actual.force!==swap.after.force || JSON.stringify([...skillLearningPath(actual)])!==JSON.stringify([...swap.after.skills]))throw Error('实战差异 '+g.name);
            }
           }
           validateLedger(game.state);
           stats.push(row);
          }
          return stats;
        });
        assert.equal(rows.length,4);
        console.log('剧本转兵校验',JSON.stringify(rows));
      }
      await tap('new');await tap('scenario','2');await tap('rulers');
      await page.locator('[data-ruler="刘备"]').first().tap();
      await tap('start');
      await open();
      await tap('drill-open');
      const panel=page.locator('.drill');
      assert.match(await panel.innerText(),/践踏/);
      assert.match(await panel.innerText(),/飞矢/);
      assert.equal(await panel.locator('.drill-range').count(),2);
      await shot('compare');
      await choose('玄兵');
      assert.ok(await page.locator('[data-action=drill-confirm]').isDisabled());
      await shot('locked');
      await choose('步兵');
      assert.match(await panel.innerText(),/火攻/);
      assert.ok(await page.evaluate(()=>window.bayeBack()));
      assert.match(await page.locator('.general-profile-head').innerText(),/弓兵/);
      await tap('drill-open');
      await tap('drill-confirm');
      const result=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const state=readCheckpoint().state,c=state.cities.find(c=>c.name==='江夏'),p=c.generals.find(p=>p.name==='赵云');
        return [p.armsType,c.money,p.troops,p.drill.to,state.orders.length,state.chronicle.officers[p.id].armsType];
      });
      assert.deepEqual(result,['骑兵',110,100,'骑兵',0,'骑兵']);
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await open();
      assert.match(await page.locator('.general-profile-head').innerText(),/骑兵/);
      assert.match(await page.locator('.general-skill-list').innerText(),/七进七出/);
      await tap('drill-open');
      assert.match(await panel.innerText(),/本月已转兵/);
      assert.ok(await page.locator('[data-action=drill-confirm]').isDisabled());
      await shot('saved');
      // Put the actual scenario seal and a conflicting item into Jiangxia.
      // The two entry points must leave exactly the same ownership and history.
      if(width!==360){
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
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        if(width===320){
          await open();
          await tap('drill-open');
          await choose('水军');
          assert.match(await panel.innerText(),/火药弹/);
          assert.doesNotMatch(await panel.innerText(),/100 → 100/);
          await shot('seal');
          await tap('drill-confirm');
        }else{
          await tap('open-command','personnel');
          await tap('open-command','items');
          await tap('open-command','give');
          await tap('select-give-item',setup.seal);
          await tap('review-give-item',setup.officer);
          assert.match(await page.locator('.drill-changes').innerText(),/火药弹/);
          assert.match(await page.locator('.give-item-review').innerText(),/弓兵 → 水军/);
          await shot('gift');
          await tap('confirm-personnel-review');
        }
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
        console.log(width,'兵符转兵、冲突品回库、战场兵种一致');
      }
      assert.deepEqual(errors,[]);
      console.log(width,'赵云预览、取消、转骑兵、重载及月限通过');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
