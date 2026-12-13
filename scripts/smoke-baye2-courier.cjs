const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for(const width of [320,360]){
      const page=await browser.newPage({viewport:{width,height:690},isMobile:true,hasTouch:true});
      const errors=[];
      let workers=0;
      page.on('pageerror',e=>errors.push(e.message));
      page.on('worker',w=>{if(w.url().includes('RivalWorker'))workers++});
      if(width===360)await page.addInitScript(()=>Object.defineProperty(window,'Worker',{value:undefined}));
      else await page.addInitScript(()=>{
        window.Worker=class extends Worker {
          constructor(url,...args){
            super(url,...args);
            if(String(url).includes('RivalWorker'))this.addEventListener('message',({data})=>{
              if(data.state?.rivalBattle)window.workerSnapshot=true;
              if(data.state && !data.state.rivalBattle)window.workerSettled=true;
            });
          }
        };
      });
      await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
      await page.evaluate(async()=>{
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {GameModel}=await import('/src/game/GameModel.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const data=await loadCatalog();
        const sample=new GameModel(data,2,'刘备',208);
        const [from,to]=['江夏','襄阳'].map(name=>sample.cities.find(c=>c.name===name));
        const owner=data.scenarios[2].rulers.find(r=>![from.owner,to.owner].includes(r));
        const g=new GameModel(data,2,owner,208);
        const source=g.city(from.id),target=g.city(to.id);
        for(const city of [source,target]){
          city.food=1800;city.troops=0;
          for(const p of g.generals(city.id)) p.troops=Math.min(g.maxTroops(p),1300);
        }
        g.deferRivalBattles=true;
        g.runAI=()=>g.orderExpedition(source,target,g.battleDefenders(source).slice(0,10),1250);
        g.endMonth();
        if(!g.state.rivalBattle)throw Error('未生成战事');
        checkpoint(g.state);
      });
      const resume=async()=>{
        await page.reload();
        await page.locator('[data-action=load-slot][data-slot="0"]').tap();
        await page.locator('.jade-courier').waitFor();
      };
      const panel=page.locator('.jade-courier');
      await resume();
      const button=panel.locator('button');
      if(width===320) {
        await page.waitForFunction(()=>window.workerSnapshot);
        assert.equal(await page.evaluate(()=>window.bayeBack()),true);
        assert.equal(await page.evaluate(()=>window.bayeBack()),false);
        const steps=await page.evaluate(async()=>{
          const {readCheckpoint}=await import('/src/game/SaveStore.js');
          return readCheckpoint().state.rivalBattle.rival.steps;
        });
        assert.ok(steps>0);
      } else await button.tap();
      assert.equal(await button.innerText(),'继续');
      await page.screenshot({path:'test-results/courier'+width+'.jpg'});
      await resume();
      await panel.waitFor({state:'detached',timeout:30000});
      const result=await page.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const {state:s}=readCheckpoint();
        return {month:s.month,done:!s.rivalBattle && !s.pendingMonth && !s.battle,
          events:s.worldHistory[0].events.filter(e=>e.battleOutcome)};
      });
      console.log(width,workers,result,errors);
      assert.equal(result.month,2);
      assert.equal(result.done,true);
      assert.equal(result.events.length,1);
      assert.deepEqual(errors,[]);
      assert.equal(workers>0,width===320);
      assert.equal(await page.evaluate(()=>!!window.workerSettled),width===320);
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
