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
   await tap('open-command','domestic');
   await tap('menu-order','search');
   await tap('search-direction','talent');
   await shot('visit');
   await tap('pursue-treasure');
   await tap('inquiry-period',0);await tap('inquiry-period',1);
   const people=page.locator('[data-action=choose-general]:enabled');
   await people.nth(1).tap();await people.first().tap();
   assert.match(await page.locator('.strategy-order-summary').innerText(),/预计 0 → (35|40|45)/);
   await shot('pursuit');
   await tap('submit-order');
   if(await page.locator('[data-action=next-world-report]').count()) await tap('next-world-report');
   if(await page.locator('[data-action=close-report]').count()) await tap('close-report');
   await tap('open-command','intel');await tap('open-command','discoveries');
   await page.locator('[data-ask-officer]').fill('诸葛亮');
   assert.match(await page.locator('[data-answer]').innerText(),/效力/);
   await tap('inquiry-pause',undefined);
   await shot('inquiry');
   await tap('inquiry-resume');await tap('inquiry-stop');
   assert.equal(await page.locator('[data-action=inquiry-stop]').count(),0);
   assert.ok(await page.evaluate(()=>window.bayeBack()));
   assert.equal(await page.locator('[data-command-group=intel]').count(),1);
   assert.deepEqual(errors,[]);
   console.log('访贤问宝 OK',width);
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
