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
   const report=await page.evaluate(async(width)=>{
     const {GameModel}=await import('/src/game/GameModel.js');
     const {loadCatalog}=await import('/src/game/GameData.js');
     const {checkpoint,writeSlot,readSlot}=await import('/src/game/SaveStore.js');
     const {localLegend,leads}=await import('/src/game/Discovery.js');
     const {validateLedger,holdings}=await import('/src/game/TreasureLedger.js');
     const {legends}=await import('/src/game/RelicStories.js');
     const catalog=await loadCatalog();
     const report=[];
     if(width===320) for(const scenario of catalog.scenarios){
       const g=new GameModel(catalog,scenario.id,scenario.rulers[0],20261213);
       const artifacts=[...holdings(g.state)].filter(h=>Object.hasOwn(legends,h.item.name));
       const path=[];
       for(const {person,item,city} of artifacts){
         const place=person?.name||city.name;
         path.push([item.name,place,person?'持有':item.found?'府库':'故事']);
         if(person || item.found) continue;
         // Explore the actual map instance after simulated friendly occupation.
         const home=g.ownedCities()[0];
         const actor=g.generals(home.id)[0];
         if(city!==home) g.stationExpedition(home,city,[actor]);
         city.owner=g.player;
         localLegend(g,city);
         const lead=leads(city).find(l=>l.id===item.id);
         if(!lead) throw Error('missing story '+item.name);
         for(let m=0;m<4 && !item.found;m++){
           actor.stamina=100;
           g.state.orders=[];
           g.action(city.id,'investigate',actor.id,{targetId:item.id,legendRoute:'pledge'});
           g.resolveOrders();
         }
         if(!item.found || !item.origin.includes(legends[item.name].pledge)) throw Error('unreachable '+item.name);
         if(city!==home) g.stationExpedition(city,home,[actor]);
       }
       validateLedger(g.state);
       writeSlot(2,g.state);
       if(!readSlot(2)) throw Error('reload');
       report.push(path);
     }
     const scenario=catalog.scenarios[2];
     const destination=scenario.cities.find(c=>c.name==='襄阳');
     const g=new GameModel(catalog,2,destination.owner,208);
     const city=g.city(destination.id);
     localLegend(g,city);
     if(!leads(city).length)throw Error('missing fan');
     checkpoint(g.state);
     return report;
   },width);
   if(width===320) {
     console.log(JSON.stringify(report));
     assert.deepEqual(report.map(r=>r.length),[7,7,8,8]);
   }
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
    await tap('open-command','world');await tap('open-command','discoveries');
   await page.locator('[data-ask-officer]').fill('白羽扇');
   assert.match(await page.locator('[data-answer]').innerText(),/襄阳/);
   await shot('relic-rumor');
   await page.locator('.inquiry-entry').filter({hasText:'白羽扇'}).locator('[data-action=pursue-treasure]').tap();
   await tap('legend-route','swift');
   await page.locator('[data-action=choose-general]:enabled').first().tap();
   const preview=async()=>Number((await page.locator('.strategy-order-summary').innerText()).match(/→ (\d+)/)[1]);
   const fast=await preview();
   await tap('legend-route','pledge');
   const slow=await preview();
   assert.equal(fast-slow,10);
   await shot('relic-choice');
    await tap('submit-order');
    assert.match(await page.locator('.toast').innerText(),/襄阳.*追查.*已下令.*月末执行/);
    assert.ok(await page.locator('[data-command-group=discoveries]').isVisible());
    assert.equal(await page.locator('.month-dispatch[open],.strategy-order-overlay').count(),0);
   await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state.orders.some(o=>o.type==='investigate')));
   const result=await page.evaluate(async()=>{
     const {GameModel}=await import('/src/game/GameModel.js');
     const {readCheckpoint,checkpoint}=await import('/src/game/SaveStore.js');
     const g=GameModel.restore(readCheckpoint().state);
     const c=g.cities.find(c=>c.name==='襄阳'), item=c.items.find(i=>i.name==='白羽扇');
     const order=g.orders.find(o=>o.type==='investigate');
     if(order?.legendRoute!=='pledge') throw Error('route missing '+JSON.stringify(g.orders));
     let message;
     for(let i=0;i<5 && !item.found;i++) {
       if(i>0)g.action(c.id,'investigate',order.personId,{targetId:item.id});
       message=g.resolveOrders()[0];
       g.state.orders=[];
     }
     checkpoint(g.state);
     return {message:message.result,origin:item.origin};
   });
   assert.match(result.message,/安置流民/);
   assert.match(result.origin,/羽落茅庐/);
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
    await tap('open-command','world');await tap('open-command','discoveries');
   await tap('open-command','treasure-book');
   await page.locator('.vault-screen .itemRow').filter({hasText:'白羽扇'}).locator('.inspect').tap();
   assert.match(await page.locator('.vault-shell dialog[open]').innerText(),/羽落茅庐/);
   assert.ok(await page.evaluate(()=>window.bayeBack()));
   await shot('relic-book');
   assert.ok(await page.evaluate(()=>window.bayeBack()));
    assert.equal(await page.locator('[data-command-group=discoveries]').count(),1);
    await tap('command-back');
    assert.ok(await page.locator('[data-command-group=world]').isVisible());
   assert.deepEqual(errors,[]);
   console.log('神器故事 OK',width);
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
