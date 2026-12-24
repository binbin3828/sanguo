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
   const tap=action=>page.locator('[data-action="'+action+'"]').tap();
   const chapter=id=>page.locator(`.play-command-grid [data-action=open-command][data-id="${id}"]`).tap();
   const entry=id=>page.locator(`.edict-actions [data-action=open-command][data-id="${id}"]`);
   const close=()=>page.locator('[role=dialog] [data-action=close-command]').tap();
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
     const rival=g.cities.find(c=>c.owner==='曹操' && g.generals(c.id).length>=4);
     const captive=g.generals(city.id).find(p=>p.name==='关羽');
     g.captureGeneral(captive);g.stationExpedition(city,rival,[captive]);
     g.generals(rival.id).filter(p=>p.name!=='曹操').slice(0,3).forEach(p=>{
       g.captureGeneral(p);g.stationExpedition(rival,city,[p]);
     });
     city.money=1800;
     checkpoint(g.state);
   });
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await chapter('personnel');
   assert.match(await entry('captives').innerText(),/可劝降 3\/3 人/);
   await shot('new-captives');
   await entry('captives').tap();
   assert.equal(await page.locator('.parley-retry').count(),0);
   assert.equal(await page.locator('[data-action=menu-surrender-target]:enabled').count(),3);
   await shot('parley');
   await page.locator('[data-action=menu-surrender-target]:enabled').first().tap();
   const people=page.locator('[data-action=choose-general]:enabled');
   assert.match(await people.first().innerText(),/交涉 \d+.*招降 \d+%/);
   await people.first().tap();await people.nth(1).tap();
   assert.match(await page.locator('.strategy-order-summary').innerText(),/预计成功率.*%/);
   await shot('ambassadors');
   await page.locator('[data-order-type=surrender] footer [data-action=cancel-order]').tap();
   await page.locator('[data-command-group=captives]').waitFor();
   await tap('command-back');
   await page.locator('.edict-book[data-chapter=personnel] footer [data-id=diplomacy]').tap();
   await entry('rescue').tap();
   assert.match(await page.locator('.inquiry').innerText(),/关羽/);
   assert.match(await page.locator('.inquiry-entry .officer-level').first().innerText(),/^Lv\.\d+$/);
   await shot('rescue-list');
   await page.locator('[data-action=rescue-select][data-other=""]').tap();
   await shot('ransom');
   assert.ok(await page.evaluate(()=>window.bayeBack()));
   await page.locator('[data-action=rescue-select]').nth(1).tap();
   await page.locator('[data-action=rescue-envoy]').nth(1).tap();
   await shot('swap');
   await tap('rescue-confirm');
   assert.match(await page.locator('.dispatch-report').innerText(),/关羽/);
   await shot('returned');
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await chapter('diplomacy');await entry('rescue').tap();
   assert.match(await page.locator('.command-body').innerText(),/暂无旧部/);
   const result=await page.evaluate(async()=>{
     const {readCheckpoint,checkpoint}=await import('/src/game/SaveStore.js');
     const {GameModel}=await import('/src/game/GameModel.js');
     const g=GameModel.restore(readCheckpoint().state);
     const city=g.ownedCities()[0];
     const prisoners=city.generals.filter(p=>p.status==='captive');
     const [p]=prisoners;
     g.roll=()=>99;
     for(const prisoner of prisoners){
       const actor=g.availableGenerals(city.id,'surrender')[0];
       g.action(city.id,'surrender',actor.id,{targetId:prisoner.id});
     }
     checkpoint(g.state);
     const saved=readCheckpoint().state.cities.find(c=>c.id===city.id).generals.find(x=>x.id===p.id);
     p.parley.will=999;
     let rejected=false;
     try { checkpoint(g.state); } catch(e) { rejected=e.message.includes('招降'); }
     return {rejected,will:saved.parley.will,back:city.generals.find(p=>p.name==='关羽').owner};
   });
   assert.deepEqual(result,{rejected:true,will:8,back:'刘备'});
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await chapter('personnel');
   assert.ok(await entry('captives').isDisabled());
   assert.match(await entry('captives').innerText(),/本月劝降未成[\s\S]*下月（2 月）可再劝/);
   await shot('parley-wait');
   await close();
   await page.locator('.play-city-main[data-id=city]').tap();
   await page.locator('[data-action=city-tab][data-id=officers]').tap();
   await page.locator('[data-action=officer-filter][data-id=captives]').tap();
   await page.locator('.command-body [data-action=open-command][data-id=captives]').tap();
   assert.match(await page.locator('[data-command-group=captives] .command-body').innerText(),/本月劝降未成/);
   assert.equal(await page.locator('[data-action=menu-surrender-target]:disabled').count(),2);
   assert.equal(await page.locator('[data-action=menu-surrender-target]:enabled').count(),0);
   await page.evaluate(async()=>{
     const {readCheckpoint,checkpoint}=await import('/src/game/SaveStore.js');
     const {state}=readCheckpoint();
     state.month++;
     state.orders=[];
     checkpoint(state);
   });
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await chapter('personnel');
   assert.match(await entry('captives').innerText(),/可劝降 2\/2 人/);
   assert.deepEqual(errors,[]);
   console.log('旧部归队 OK',width);
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
