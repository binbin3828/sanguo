// Run a real first battle via the mobile menu, reclaim control, save and resume.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try {
  for(const width of [430,320,390]) {
   const page=await browser.newPage({viewport:{width,height:width===320?640:800},isMobile:true,hasTouch:true});
   page.setDefaultTimeout(10000);
   const errors=[];
   page.on('pageerror',err=>{console.error(err.message);errors.push(err.message)});
   page.on('console',line=>{if(line.type()==='error')console.error(line.text().slice(0,200))});
   const tap=action=>page.locator('[data-action="'+action+'"]').first().tap();
   const shot=async label=>{
     const overflow=await page.locator('.quick-battle,.quick-battle button,.battle-more-menu,.battle-playback button').evaluateAll(nodes=>
       nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
     assert.deepEqual(overflow,[]);
     if(process.env.SCREEN) await page.screenshot({path:'test-results/'+label+width+'.jpg'});
   };
   await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
   const expected=await page.evaluate(async delegated=>{
     const {GameModel}=await import('/src/game/GameModel.js');
     const {loadCatalog}=await import('/src/game/GameData.js');
     const {createBattleRun}=await import('/src/game/BattleSimulation.js');
     const {checkpoint,readCheckpoint}=await import('/src/game/SaveStore.js');
     const catalog=await loadCatalog();
     const g=new GameModel(catalog,2,'刘备',208);
     const city=g.ownedCities()[0];
     const target=g.expeditionTargets(city).find(c=>c.owner&&g.battleDefenders(c).length);
     g.queueExpedition(city.id,target.id,g.availableGenerals(city.id,'battle').slice(0,7).map(p=>p.id),{delegate:delegated});
     g.endMonth();
     if(!g.battle || g.battle.deployment)throw Error('开局没有战斗');
     checkpoint(g.state);
     const reference=GameModel.restore(readCheckpoint().state,catalog);
     const run=createBattleRun(reference);
     let slices=0;
     while(!run.finished){run.slice();slices++}
     return {report:reference.state.lastBattleReport,random:reference.state.random,slices,actions:run.actions};
   },width===430);
   const load=async()=>{
     await page.reload();await tap('load-slot');
     await page.locator('.battle-shell:not([inert])').waitFor();
   };
   await load();
   if(width!==430){
     await tap('battle-more');
     assert.equal(await page.locator('[data-action=quick-open]').count(),0);
     await tap('battle-more');
     await page.evaluate(async()=> (await import('/src/game/Presentation.js')).setPresentation({pace:'skip'}));
     assert.equal(await page.evaluate(()=>document.documentElement.dataset.pace),'normal');
     await tap('battle-auto-toggle');
     const bar=page.locator('.battle-playback');
     const speed=rate=>bar.locator('[data-rate="'+rate+'"]');
     assert.deepEqual(await bar.locator('button').allTextContents(),['1×','2×','3×','接管']);
     assert.equal(await speed(1).getAttribute('aria-pressed'),'true');
     await shot('watch');
     if(width===320) {
       await page.setViewportSize({width:640,height:320});
       await page.waitForFunction(()=>document.querySelector('.battle-playback').getBoundingClientRect().height>90);
       await shot('watch-landscape');
       assert.ok(await bar.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
       await page.setViewportSize({width:320,height:640});
       await page.waitForFunction(()=>document.querySelector('.battle-playback').getBoundingClientRect().height<90);
     }
     for(const rate of [2,3]){
       await speed(rate).tap();
       assert.equal(await bar.locator('[aria-pressed=true]').innerText(),rate+'×');
     }
     await page.locator('.battle-end-turn').filter({hasText:'进行中'}).waitFor({state:'attached'});
     assert.equal(await page.locator('.rq-skip').count(),0);
     await speed(1).tap();
     assert.equal(await bar.locator('[aria-pressed=true]').innerText(),'1×');
     await bar.locator('[data-action=battle-auto-toggle]').tap();
     await page.locator('[data-action=battle-auto-toggle]:enabled').waitFor();
     assert.equal(await bar.count(),0);
     await tap('battle-auto-toggle');
     assert.equal(await speed(1).getAttribute('aria-pressed'),'true');
     assert.ok(await page.evaluate(()=>window.bayeBack()));
     assert.equal(await bar.count(),0);
     assert.deepEqual(errors,[]);
     console.log('战场三档倍速、接管、返回通过',width);
     await page.close();
     continue;
   }
   await page.locator('.quick-battle [data-action=quick-stop]').waitFor();
   await shot('delegated');
   await page.locator('.quick-battle').waitFor({state:'detached'});
   await page.locator('.battle-dispatch[open],.siege-dispatch[open]').waitFor({timeout:20000});
   await shot('quick-result');
   const actual=await page.evaluate(async()=>{
     const {readCheckpoint}=await import('/src/game/SaveStore.js');
     const {state}=readCheckpoint();
     if(state.battle||!state.pendingMonth)throw Error("战报跨过了本月");
     return {report:state.lastBattleReport,random:state.random};
   });
   assert.deepEqual(actual.report,JSON.parse(JSON.stringify(expected.report)));
   assert.deepEqual(actual.random,expected.random);
   await page.reload();await tap('load-slot');await page.locator('.battle-dispatch,.siege-dispatch').waitFor();
   assert.deepEqual(errors,[]);
   console.log('委派作战、战果一致、战报重载通过',width,expected.actions,expected.slices);
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
