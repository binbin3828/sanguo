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
    const targetPos=await p.evaluate(async()=>{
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
      const {skillError}=await import('/src/game/BattleCore.js');
      const defender=g.battle.units.find(u=>u.side==='enemy');
      defender.troops=2500;
      for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
        defender.x=actor.x+dx;defender.y=actor.y+dy;
        if(!skillError(g.battle,actor,'dragonPass',defender)){
          const invalid=structuredClone(g.state);
          invalid.battle.units.find(u=>u.name==='赵云').resolve=101;
          let rejected=false;
          try {GameModel.restore(invalid,data)} catch (error) {rejected=/战意/.test(error.message)}
          if(!rejected)throw Error('错误战意存档未拦截');
          checkpoint(g.state);
          return {x:defender.x,y:defender.y,dx,dy};
        }
      }
      throw Error('找不到可用穿阵落点');
    });
    await p.reload();
    await p.locator('[data-action="load-slot"][data-slot="0"]').tap();
    await p.locator('[data-action="battle-skill-open"]').tap();
    const picks=await p.locator('[data-action="battle-skill-pick"]').evaluateAll(buttons=>buttons.map(b=>({
      id:b.dataset.id, disabled:b.disabled, kind:b.querySelector('.battle-skill-kind')?.textContent,
      recommended:!!b.querySelector('.battle-skill-recommend')
    })));
    assert.equal(picks.find(skill=>skill.id==='dragonPass').kind,'专属');
    assert.ok(picks.some(skill=>skill.kind==='通用'));
    const ready=picks.filter(skill=>!skill.disabled);
    assert.deepEqual(picks.slice(0,ready.length),ready);
    if(ready.length>1)assert.ok(ready[0].recommended);
    assert.ok(picks.slice(1).every(skill=>!skill.recommended));
    const info=p.locator('[data-action="battle-skill-info"][data-id="dragonPass"]');
    assert.ok((await p.locator('.battle-skill-list').innerText()).includes('100 / 100'));
    await info.tap();
    const dialog=p.locator('.battle-skill-dialog');
    assert.match(await dialog.innerText(),/穿阵|贯穿/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if(process.env.ART_SCREEN) await p.screenshot({path:process.env.ART_SCREEN});
    await dialog.locator('button').last().tap();
    assert.equal(await info.count(),1);
    await p.locator('[data-action="battle-skill-pick"][data-id="dragonPass"]').tap();
    await p.locator(`[data-action="tile"][data-x="${targetPos.x}"][data-y="${targetPos.y}"]`).evaluate(el=>el.click());
    await p.locator('[data-action="battle-preview-confirm"]').tap();
    await p.waitForFunction(({x,y,dx,dy})=>{
      return [0,1].some(i=>{
        const general=JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.units.find(u=>u.name==='赵云');
        return general?.resolve===0 && general.acted && general.x===x+dx && general.y===y+dy;
      });
    },targetPos);
    assert.deepEqual(errors,[]);
    console.log('208 刘备 · 赵云十二级战中恢复与绝技说明通过');
  } finally {await browser.close()}
})();
