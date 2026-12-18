// Keep the WebView origin and storage, exchange only the signed asset source.
// No emulator or installation is implied by this browser-level migration.
const {chromium}=require('playwright');
const {archive,mount,root}=require('./apk-mount.cjs');
const assert=require('node:assert/strict');
const [from='dist/sanguo-2-realms.apk',to='dist/sanguo-2-rc1.apk']=process.argv.slice(2);
const problems=[],assets=new Set();
async function open(context,path){
  const page=await context.newPage(),zip=archive(path);
  page.setDefaultTimeout(16000);
  page.on('pageerror',e=>problems.push(e.message));
  page.on('close',()=>zip.close());
  await mount(page,zip,problems,assets);
  console.log('正在打开',path);
  await page.goto(root+'index.html');
  await page.locator('[data-action=new]').waitFor();
  return page;
}
async function readSaved(){
  const {readSlot,readCheckpoint}=await import('./src/game/SaveStore.js');
  const a=readSlot(1),b=readCheckpoint();
  return [a,b].map(({state:s,savedAt})=>({random:s.random,player:s.player,city:s.battle.toId,
    turn:s.battle.turn,rng:s.battle.rngState,units:s.battle.units.map(u=>[u.id,u.x,u.y,u.troops,u.moved,u.acted,u.mp]),
    supplies:s.battle.supplies,version:s.battle.tactics?.version||0,savedAt}));
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  try{
    let page=await open(context,from);
    const tap=async s=>{if(process.env.TRACE)console.log('tap',s);await page.locator(s).first().tap()};
    const act=a=>tap('[data-action="'+a+'"]');
    await page.evaluate(async()=>{
      const {loadCatalog}=await import('./src/game/GameData.js');
      const {GameModel}=await import('./src/game/GameModel.js');
      const {createBattleRun}=await import('./src/game/BattleSimulation.js');
      const {writeSlot,checkpoint}=await import('./src/game/SaveStore.js');
      const data=await loadCatalog(),game=new GameModel(data,0,'董卓',6015);
      const home=game.city(data.names.indexOf('宛城')),target=game.city(data.names.indexOf('襄阳'));
      game.openAttackBattle(home,target,game.battleDefenders(home).slice(0,4),1500,0);
      writeSlot(1,game.state);
      const run=createBattleRun(game);
      while(game.battle.turn<3)run.step();
      checkpoint(game.state);
    });
    const before=await page.evaluate(readSaved);
    assert.deepEqual(before.map(b=>b.turn),[1,3]);
    await page.close();
    page=await open(context,to);
    assert.deepEqual(await page.evaluate(readSaved),before);
    await tap('[data-action=load-slot][data-slot="0"]');
    await page.locator('.jade-war-canvas').waitFor();
    await act('tactic-map');
    assert.equal(await page.locator('.ft-work').count(),0);
    await tap('.ft-sheet [data-close]');
    await act('battle-more');await act('quick-open');await act('quick-start');
    await page.locator('.dispatch-report[open]').waitFor({timeout:35000});
    assert.equal(await page.locator('.ft-review').count(),0);
    assert.deepEqual((await page.evaluate(async()=>{
      const {readSlot}=await import('./src/game/SaveStore.js');
      return readSlot(1).state.battle.turn;
    })),1);
    console.log('第 56 轮手动档及第 3 回合自动档保留。升级后续战至结算，未新增战中设施。');
    await page.close();

    // Verify a second, cold browser context can actually use a backup of
    // an expansion campaign including its new artwork and story records.
    const fresh=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page=await open(fresh,to);
    await act('new');await act('scenario-volume');await tap('[data-action=scenario][data-id="5"]');
    await act('rulers');await tap('[data-ruler="张角"]');await act('start');
    await tap('.sg-open');
    assert.ok(await page.locator('.sg-sheet[open]').isVisible());
    await page.evaluate(()=>window.bayeBack());
    await tap('.play-menu summary');await act('gallery59');
    assert.match(await page.locator('.rv-banner').innerText(),/黄巾|坛场/);
    await page.evaluate(()=>window.bayeBack());
    await tap('.play-menu summary');await act('save');await act('save-slot');
    const backup=await page.evaluate(async()=>{
      const {exportSlot}=await import('./src/game/SaveStore.js');
      return exportSlot(1);
    });
    const payload=JSON.parse(backup).state;
    assert.equal(payload.player,'张角');assert.equal(payload.scenarioId,5);
    assert.ok(assets.has('src/assets/jade/folio/replay-59.webp'));
    console.log('新档导出',backup.length);
    await fresh.close();
    const other=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page=await open(other,to);
    const copy=await page.evaluate(async text=>{
      const {writeSlot,readSlot,parseImport}=await import('./src/game/SaveStore.js');
      if(readSlot(1))throw Error('目标设备并非空白');
      writeSlot(1,parseImport(text).state);
      return JSON.stringify(readSlot(1).state);
    },backup);
    console.log('新档导入',copy.length);
    assert.deepEqual(JSON.parse(copy),payload);
    await page.reload();
    await act('open-saves');await tap('.save-slot-actions[data-slot="1"] [data-action=load-slot]');
    await page.locator('.play-menu summary').waitFor();
    await tap('.play-menu summary');await act('gallery59');
    assert.match(await page.locator('.rv-banner').innerText(),/黄巾|坛场/);
    await other.close();
    assert.deepEqual(problems,[]);
    console.log('黄巾张角、人物故事、战役图鉴、备份跨空白环境导入、重启读取通过。读取包内资源',assets.size);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
