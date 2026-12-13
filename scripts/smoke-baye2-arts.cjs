const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(12000);
    await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
    await p.evaluate(async()=>{
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {GameModel}=await import('/src/game/GameModel.js');
      const {checkpoint}=await import('/src/game/SaveStore.js');
      const data=await loadCatalog();
      const g=new GameModel(data,2,'刘备');
      const city=g.ownedCities().find(c=>g.generals(c.id).some(u=>u.name==='赵云'));
      const target=g.expeditionTargets(city).find(t=>t.owner&&g.generals(t.id).some(u=>u.troops));
      const zhao=g.generals(city.id).find(u=>u.name==='赵云');
      zhao.level=12;
      g.queueExpedition(city.id,target.id,[zhao.id]);
      g.runAI=()=>{};
      g.endMonth();
      const actor=g.battle.units.find(u=>u.name==='赵云');
      if(actor.resolve!==28) throw Error('首回合战意错误');
      actor.resolve=100;
      actor.hitsTaken=1;
      checkpoint(g.state);
    });
    await p.reload();
    await p.locator('[data-action="load-slot"][data-slot="0"]').tap();
    await p.locator('[data-action="battle-skill-open"]').tap();
    const info=p.locator('[data-action="battle-skill-info"][data-id="dragonPass"]');
    assert.ok((await p.locator('.battle-skill-list').innerText()).includes('100 / 100'));
    await info.tap();
    const dialog=p.locator('.battle-skill-dialog');
    assert.match(await dialog.innerText(),/穿阵|贯穿/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if(process.env.ART_SCREEN) await p.screenshot({path:process.env.ART_SCREEN});
    await dialog.locator('button').last().tap();
    assert.equal(await info.count(),1);
    assert.deepEqual(errors,[]);
    console.log('208 刘备 · 赵云十二级战中恢复与绝技说明通过');
  } finally {await browser.close()}
})();
