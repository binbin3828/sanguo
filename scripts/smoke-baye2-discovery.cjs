const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try {
  for(const width of [320,360,430]) {
   const page=await browser.newPage({viewport:{width,height:width===320?640:800},isMobile:true,hasTouch:true});
   page.setDefaultTimeout(4000);
   const errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    const tap=(action,id)=>page.locator('[data-action="'+action+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).first().tap();
    const discoveries=async()=>{
      await tap('open-command','world');
      await tap('open-command','discoveries');
      assert.ok(await page.locator('[data-command-group=discoveries]').isVisible());
    };
    const pursuitSent=async source=>{
      assert.match(await page.locator('.toast').innerText(),/追查.*已下令.*月末执行/);
      assert.equal(await page.locator('.month-dispatch[open],.strategy-order-overlay').count(),0);
      assert.ok(await page.locator(source).isVisible());
    };
   const shot=async label=>{
     const overflow=await page.locator('.inquiry,.inquiry button,.inquiry-entry,.strategy-order-summary').evaluateAll(nodes=>
       nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
     assert.deepEqual(overflow,[]);
     if(process.env.SCREEN) await page.screenshot({path:'test-results/'+label+width+'.jpg'});
   };
   await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
   await page.evaluate(async()=>{
     const {GameModel}=await import('/src/game/GameModel.js');
     const {loadCatalog}=await import('/src/game/GameData.js');
     const {checkpoint}=await import('/src/game/SaveStore.js');
     const g=new GameModel(await loadCatalog(),2,'刘备',208);
     const city=g.ownedCities()[0];
     city.searchMisses={treasure:2};
     const actor=g.generals(city.id)[0];
     g.action(city.id,'search',actor.id,{direction:'treasure'});
     g.resolveOrders();
     if(!city.inquiries?.length) throw Error('未获线索');
     g.state.orders=[];
     checkpoint(g.state);
   });
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   assert.match(await page.locator('.play-command-grid [data-id=domestic] .city-reminder').innerText(),/线索1/);
   await shot('clue-map');
   await tap('open-command','domestic');
   assert.match(await page.locator('.edict-action.is-priority[data-id=search]').innerText(),/寻访[\s\S]*宝物线索 1 条/);
   await shot('clue-domestic');
   await tap('menu-order','search');
   await page.locator('.local-inquiries [data-action=pursue-treasure]').first().waitFor();
   await tap('search-direction','talent');
   await shot('visit');
   await tap('pursue-treasure');
   await tap('inquiry-period',0);await tap('inquiry-period',1);
   const people=page.locator('[data-action=choose-general]:enabled');
    const lead=await people.nth(1).getAttribute('data-id');
    const helper=await people.first().getAttribute('data-id');
    await people.nth(1).tap();await people.first().tap();
   assert.match(await page.locator('.strategy-order-summary').innerText(),/预计 0 → (35|40|45)/);
   await shot('pursuit');
   await tap('submit-order');
    await pursuitSent('.edict-book[data-chapter=domestic]');
    await tap('close-command');
    await discoveries();
    const assigned=await page.evaluate(async()=>{
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      return readCheckpoint().state.orders.filter(o=>o.type==='investigate').map(o=>[o.personId,!!o.assisted,!!o.assistant]);
    });
    assert.deepEqual(assigned,[[lead,true,false],[helper,false,true]]);
   await page.locator('[data-ask-officer]').fill('诸葛亮');
   assert.match(await page.locator('[data-answer]').innerText(),/效力/);
   await tap('inquiry-pause',undefined);
   await shot('inquiry');
   await tap('inquiry-resume');await tap('inquiry-stop');
   assert.equal(await page.locator('[data-action=inquiry-stop]').count(),0);
   assert.ok(await page.evaluate(()=>window.bayeBack()));
    assert.equal(await page.locator('[data-command-group=world]').count(),1);

   await page.reload();
   // The preceding campaign is finished. Start this smoke with empty test storage.
   await page.evaluate(()=>localStorage.clear());
   await tap('new'); await tap('scenario',3); await tap('rulers');
   await page.locator('[data-ruler="公孙康"]').tap();
    await tap('start'); await discoveries();
   await page.locator('[data-ask-officer]').fill('孙膑兵法');
   assert.doesNotMatch(await page.locator('[data-answer]').innerText(),/北平/);
   assert.equal(await page.locator('[data-inquiry-options] button').count(),0);
   const alternative=page.locator('.inquiry-alternatives .inquiry-entry').filter({hasText:'吴子兵法'});
   assert.match(await alternative.innerText(),/襄平.*已有线索/s);
   assert.match(await alternative.innerText(),/智力\s*\+4/);
   await shot('liaodong-alternative');
   await alternative.locator('[data-action=pursue-treasure]').tap();
    // 公孙渊主办，谋略路线追查宝物额外推进 5。
    assert.match(await page.locator('.strategy-order-summary').innerText(),/预计 0 → 30[\s\S]*主办 公孙渊/);
    await tap('submit-order');
    await pursuitSent('[data-command-group=discoveries]');
   await page.waitForFunction(()=>[0,1].some(slot=>{
     const state=JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+slot))?.state;
     return state?.scenarioId===3 && state.player==='公孙康' && state.orders.some(order=>order.type==='investigate');
   }));
   const months=await page.evaluate(async()=>{
     const {GameModel}=await import('/src/game/GameModel.js');
     const {loadCatalog}=await import('/src/game/GameData.js');
     const {checkpoint,readCheckpoint,writeSlot}=await import('/src/game/SaveStore.js');
     const {informantReply}=await import('/src/jade/DiscoveryPanel.js');
     const catalog=await loadCatalog();
     let game=GameModel.restore(readCheckpoint().state,catalog);
     const home=game.ownedCities()[0];
     const book=home.items.find(item=>item.name==='吴子兵法');
     const order=game.orders.find(row=>row.type==='investigate');
     if(book?.found!==false || !order || order.targetId!==book.id || home.tracking?.id!==book.id)
       throw Error('备选未关联开局实物和逐月追查 '+JSON.stringify({player:game.player,book,order:order?.targetId,tracking:home.tracking}));
     const foreign=new GameModel(catalog,3,'曹丕',225);
     const enemyReply=informantReply(foreign,'吴子兵法');
     if((enemyReply.text+enemyReply.actions+enemyReply.alternatives).includes('襄平')) throw Error('外城线索泄露');
     const priorCatalog=structuredClone(catalog);
     const priorHome=priorCatalog.scenarios[3].cities[home.id];
     priorHome.items=priorHome.items.filter(item=>item.id!==book.id);
     delete priorHome.inquiries;
     const prior=new GameModel(priorCatalog,3,'公孙康',225);
     if(GameModel.restore(prior.state,catalog).city(home.id).items.some(item=>item.id===book.id))
       throw Error('开局备选被加入旧存档');
     for(let month=1;month<=4;month++){
       // Isolate the UI's delegated pursuit. The pace smoke keeps rival moves enabled.
       game.runAI=()=>{};
       game.endMonth();
       checkpoint(game.state);
       game=GameModel.restore(readCheckpoint().state,catalog);
       const item=game.city(home.id).items.find(row=>row.id===book.id);
       if(item.found && item.origin.startsWith('襄平追查')) {
         writeSlot(2,game.state);
         return month;
       }
     }
     throw Error('追查后未取得同一件吴子兵法');
   });
   assert.equal(months,4);
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="2"]').tap();
    await discoveries(); await tap('open-command','treasure-book');
   await page.locator('.vault-screen .itemRow').filter({hasText:'吴子兵法'}).locator('.inspect').tap();
   assert.match(await page.locator('.vault-shell dialog[open]').innerText(),/襄平追查/);

   const originalId=await page.evaluate(async()=>{
     const {GameModel}=await import('/src/game/GameModel.js');
     const {loadCatalog}=await import('/src/game/GameData.js');
     const {writeSlot}=await import('/src/game/SaveStore.js');
     const game=new GameModel(await loadCatalog(),1,'吕布',20261213);
     const city=name=>game.cities.find(candidate=>candidate.name===name);
     const origin=city('徐州'), refuge=city('小沛'), base=city('濮阳');
     const original=origin.items.find(item=>item.name==='爪黄飞电');
     const holder=game.generals(origin.id).find(person=>person.name==='关羽');
     game.discoverItem(origin,original,true);
     game.grantCityItem(origin,holder,original.id);
     const ruler=game.generals(origin.id).find(person=>person.name==='刘备');
     game.stationExpedition(origin,refuge,[holder,ruler]);
     game.occupyCity(origin,[{source:base,attackers:[game.generals(base.id).find(person=>person.name==='张辽')]}],[]);
     writeSlot(1,game.state);
     game.captureGeneral(holder,origin.name);
     game.stationExpedition(refuge,origin,[holder]);
     writeSlot(3,game.state);
     return original.id;
   });
   const ask=async(slot)=>{
     await page.reload();
     if(slot) {
       await tap('open-saves');
       await page.locator('.save-slot-actions[data-slot="'+slot+'"] [data-action=load-slot]').tap();
     } else await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await discoveries();
     await page.locator('[data-ask-officer]').fill('爪黄飞电');
   };
   await ask(1);
   const answer=page.locator('[data-answer]');
   assert.match(await answer.innerText(),/徐州 · 原藏已不在本城，去向待查/);
   assert.doesNotMatch(await answer.innerText(),/关羽|小沛/);
   assert.equal(await page.locator('[data-action=review-confiscate-item]').count(),0);
   await shot('stale-treasure-lead');
   const inspectItems=async(slot,action,expected)=>{
     await page.reload();
     if(slot){
       await tap('open-saves');
       await page.locator('.save-slot-actions[data-slot="'+slot+'"] [data-action=load-slot]').tap();
     }else await page.locator('[data-action=load-slot][data-slot="0"]').tap();
     await page.locator('.map-city:visible').filter({hasText:'徐州'}).first().tap();
     // A newly captured officer can now be approached immediately. The
     // higher-priority parley badge and item details must coexist.
     const badge=await page.locator('.play-command-grid [data-id=personnel] .city-reminder').innerText();
     assert.match(badge,/^(招降|宝物)\d+$/);
     await shot('treasure-map');
     await tap('open-command','personnel');
     if(badge.startsWith('招降'))await page.locator('.edict-action.is-priority[data-id=captives]:enabled').waitFor();
     const items=page.locator('.edict-action.is-priority[data-id=items]');
     assert.match(await items.locator('.city-reminder').innerText(),/^宝物\d+$/);
     assert.match(await items.innerText(),expected);
     await shot('treasure-'+action);
     await items.tap();
     const target=page.locator('[data-do="tab:'+(action==='confiscate'?'prison':'store')+'"]');
     assert.match((await target.innerText()).replace(/\s+/g,' '),expected);
     await shot('item-'+action);
     if(action==='confiscate'){
       await target.tap();
       await page.locator('[data-do^="take:"][data-do$=":'+originalId+'"]').waitFor();
     }
   };
   await inspectItems(3,'confiscate',/俘虏携带 \d+ 件/);
   await ask(3);
   assert.match(await answer.innerText(),/徐州 · 关羽携带，可没收/);
   await tap('review-confiscate-item',originalId);
   assert.match(await page.locator('.vault-screen .check').innerText(),/关羽[\s\S]*俘虏[\s\S]*爪黄飞电/);
   await page.locator('.vault-screen [data-do=back]').tap();
   assert.match(await answer.innerText(),/关羽携带/);
   await tap('review-confiscate-item',originalId);
   await page.locator('.vault-screen [data-do=confirm]').tap();
   await page.locator('.vault-screen [data-do=finish]').tap();
   await page.waitForFunction(id=>[0,1].some(slot=>{
     const state=JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+slot))?.state;
     return state?.scenarioId===1 && state.cities.some(city=>city.name==='徐州' &&
       city.items.some(item=>item.id===id && item.found && item.recovered?.includes('关羽')));
   }),originalId);
   await inspectItems(0,'give',/库存 \d+ 件/);
   await ask(0);
   assert.match(await answer.innerText(),/徐州 · 可赏赐/);
   await tap('open-command','treasure-book');
   await page.locator('.vault-screen .itemRow').filter({hasText:'爪黄飞电'}).locator('.inspect').tap();
   assert.match(await page.locator('.vault-shell dialog[open]').innerText(),/徐州 · 从关羽处收缴/);
   // Separate save for a public patron requirement and an almost-complete lead.
   await page.reload();
   const visitors=await page.evaluate(async()=>{
     const {GameModel}=await import('/src/game/GameModel.js');
     const {loadCatalog}=await import('/src/game/GameData.js');
     const {checkpoint}=await import('/src/game/SaveStore.js');
     const g=new GameModel(await loadCatalog(),0,'刘备',62),city=g.ownedCities()[0];
     const [liu,guan]=g.generals(city.id),guest=city.generals.find(p=>p.name==='吴懿');
     guest.patron=liu.name;
     city.inquiries=[{id:guest.id,kind:'talent',owner:city.owner,name:guest.name,progress:90}];
     checkpoint(g.state);
     return {liu:liu.id,guan:guan.id,guest:guest.id,city:city.id,stamina:guan.stamina};
   });
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await tap('open-command','domestic');await tap('menu-order','search');await tap('search-direction','talent');
   const next=page.locator('[data-action=roster-next]');
   assert.equal(await next.getAttribute('data-id'),visitors.liu);
   const visitor=id=>page.locator('[data-action=choose-general][data-id="'+id+'"]');
   assert.match(await visitor(visitors.liu).innerText(),/交涉 93/);
   await page.locator('.inquiry-entry').filter({hasText:'吴懿'}).locator('[data-action=pursue-treasure]').tap();
   assert.ok(await visitor(visitors.guan).isDisabled());
   await next.tap();
   assert.match(await visitor(visitors.liu).innerText(),/主办 \+10/);
   assert.match(await visitor(visitors.guan).innerText(),/协办无增益/);
   assert.ok(await next.isDisabled());
   await visitor(visitors.guan).tap();await visitor(visitors.liu).tap();
   assert.ok(await page.locator('[data-action=submit-order]').isDisabled());
   await next.tap();
   assert.match(await page.locator('.strategy-order-summary').innerText(),/主办 刘备.*协办 关羽/s);
   await visitor(visitors.guan).tap();
   await shot('visit-finish');
   await tap('submit-order');
   await page.reload();
   const joined=await page.evaluate(async({liu,guan,city,guest})=>{
     const {readCheckpoint}=await import('/src/game/SaveStore.js');
     const {GameModel}=await import('/src/game/GameModel.js');
     const game=GameModel.restore(readCheckpoint().state);
     if(game.orders.length!==1 || game.orders[0].personId!==liu || game.orders[0].targetId!==guest)throw Error('主办错误');
     game.resolveOrders();
     return [game.generals(city).some(p=>p.id===guest),game.generals(city).find(p=>p.id===guan).stamina];
   },visitors);
   assert.deepEqual(joined,[true,visitors.stamina]);
   assert.deepEqual(errors,[]);
   console.log('访贤问宝 OK',width);
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
