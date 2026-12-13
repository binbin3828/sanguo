const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
  await page.evaluate(async()=>{
    const {GameModel}=await import('/src/game/GameModel.js');
    const {loadCatalog}=await import('/src/game/GameData.js');
    const {writeSlot,readSlot,checkpoint,readCheckpoint}=await import('/src/game/SaveStore.js');
    const catalog=await loadCatalog();
    const g=new GameModel(catalog,2,'刘备',208);
    const source=g.ownedCities().find(c=>g.generals(c.id).some(u=>u.name==='赵云'));
    const target=g.expeditionTargets(source).find(c=>c.owner&&g.battleDefenders(c).length);
    const zhao=g.generals(source.id).find(u=>u.name==='赵云');
    g.queueExpedition(source.id,target.id,[zhao.id]);
    writeSlot(1,g.state);
    const fork=GameModel.restore(readSlot(1).state,catalog);
    const fingerprint=model=>JSON.stringify([model.state.random,model.state.year,model.state.month,
      model.cities.map(c=>[c.id,c.troops,c.food,c.money,c.owner,c.generals.map(u=>[u.name,u.level,u.troops])]),
      model.state.lastBattleReport,model.battle?.rngState,model.battle?.weather,model.battle?.units.map(u=>[u.id,u.troops,u.mp])]);
    for(const model of [g,fork]){
      model.endMonth();
      if(!model.battle||model.battle.mode!=='attack')throw Error('应有一场出征');
      model.battle.units.find(u=>u.name==='赵云').troops=20;
      model.retreat();
    }
    if(fingerprint(g)!==fingerprint(fork))throw Error('读档改变随机结果');
    checkpoint(g.state);
    for(const seed of [-1,NaN,1.5]){
      const bad=structuredClone(g.state);
      bad.random.world=seed;
      let rejected=false;
      try {checkpoint(bad)}catch{rejected=true}
      if(!rejected)throw Error('无效存档未拦截');
    }
    const set=Storage.prototype.setItem;
    try{
      Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')};
      let rejected=false;
      try{checkpoint({...g.state,probe:true})}catch{rejected=true}
      if(!rejected)throw Error('没有收到存储不足信号');
    }finally{Storage.prototype.setItem=set}
    if(fingerprint(GameModel.restore(readCheckpoint().state,catalog))!==fingerprint(g))throw Error('损坏回退错误');
  });
  for(let attempt=0;attempt<2;attempt++){
    await page.reload();
    await page.locator('[data-action=load-slot][data-slot="0"]').tap();
    const report=page.locator('.battle-dispatch');
    assert.match(await report.innerText(),/撤离/);
    assert.match(await report.innerText(),/江夏收治 24 人，下月起分 2 个月归队/);
    assert.match(await report.innerText(),/208 年 1 月/);
  }
  if(process.env.REPORT_SCREEN)await page.screenshot({path:process.env.REPORT_SCREEN});
  await page.locator('[data-action=close-report]').tap();
  await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state.month===2));
  await page.reload();
  await page.locator('[data-action=load-slot][data-slot="0"]').tap();
  assert.equal(await page.locator('.battle-dispatch').count(),0);
  assert.deepEqual(errors,[]);
  console.log('同种子重放、存储不足回退、两次恢复未读战报、跨月一次通过');
 } finally{await browser.close()}
})();
