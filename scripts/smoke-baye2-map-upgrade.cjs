// Keep the same offline origin. Play the same month in both versions from
// identical saves, including a pending shipment, an envoy and two instant orders.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {archive,mount,root}=require('./apk-mount.cjs');
const [from='dist/sanguo-2-scrolls.apk',to=process.env.GAME_URL||'http://127.0.0.1:8080/']=process.argv.slice(2);

// Serve the current checkout through the same resource adapter as the old
// build. This keeps the existing localStorage origin across the upgrade.
function source(path){
  if(!/^https?:/.test(path))return archive(path);
  const base=new URL(path);
  return {
    async read(name){
      const url=new URL(name,base);
      if(url.origin!==base.origin)return null;
      const response=await fetch(url,{redirect:'error'});
      return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
    },
    close(){}
  };
}

async function fixture(){
  const {GameModel}=await import('./src/game/GameModel.js');
  const {loadCatalog}=await import('./src/game/GameData.js');
  const {checkpoint,writeSlot}=await import('./src/game/SaveStore.js');
  const {proposeAI}=await import('./src/game/Diplomacy.js');
  const game=new GameModel(await loadCatalog(),2,'孙权',53);
  const city=name=>game.cities.find(c=>c.name===name);
  const first=(name,type)=>game.availableGenerals(city(name).id,type)[0].id;
  const home=city('建业'),source=city('吴');
  writeSlot(1,game.state);
  checkpoint(game.state);
  game.action(home.id,'farm',first('建业','farm'));
  game.action(home.id,'scout',first('建业','scout'),{targetId:city('寿春').id});
  game.action(source.id,'transport',first('吴','transport'),{targetId:home.id,money:7,food:100,troops:0});
  if(!proposeAI(game,{from:'刘备',to:game.player,kind:'truce'},[]))throw Error('来使未抵');
  writeSlot(2,game.state);
  checkpoint(game.state);
}

async function history(){
  const {readSlot,checkpointHistory}=await import('./src/game/SaveStore.js');
  const {saves,damaged}=checkpointHistory({preview:true});
  return {manual:[readSlot(1),readSlot(2)],saves,damaged};
}

async function play(browser,oldZip,newZip,initialStorage){
  const upgrade=!!initialStorage;
  const ctx=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[],assets=new Set();
  const open=async zip=>{
    const page=await ctx.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/交互失败|自动保存失败/.test(m.text()))errors.push(m.text());});
    await mount(page,zip,errors,assets);
    await page.goto(root+'index.html');
    await page.locator('[data-action=new]').waitFor();
    return page;
  };
  try{
    let page=await open(oldZip);
    // Share the exact save bytes, including the unique campaign ID, both
    // timestamps and their integrity digests. A new game with the same seed
    // would still get its own ID.
    if(upgrade)await page.evaluate(entries=>{
      for(const [key,value] of entries)localStorage.setItem(key,value);
    },initialStorage);
    else await page.evaluate(fixture);
    const storage=await page.evaluate(()=>Object.entries(localStorage));
    const before=await page.evaluate(history);
    assert.equal(before.damaged,0);
    const ownCount=s=>s.state.orders.filter(o=>!o.ai).length;
    assert.deepEqual(before.saves.map(ownCount),[3,0]);
    assert.deepEqual(before.manual.map(ownCount),[0,3]);
    assert.deepEqual(before.saves[0].state.orders.filter(o=>o.ai).map(o=>o.type),['出使']);
    await page.close();
    page=await open(upgrade?newZip:oldZip);
    assert.deepEqual(await page.evaluate(history),before);
    const tap=sel=>page.locator(sel).first().tap();
    const resume=()=>tap('[data-action=load-slot][data-slot="0"]');
    const back=async()=>assert.equal(await page.evaluate(()=>window.bayeBack()),true);
    await resume();
    if(upgrade){
      await tap('.play-footer [data-id=intel]');
      assert.match(await page.locator('[data-action=read-letter]').innerText(),/刘备/);
      await tap('[data-action=intel-tab][data-id=army]');
      assert.match(await page.locator('.command-body').innerText(),/寿春.*本月侦报/s);
      await back();
      await tap('.play-command-grid [data-id=domestic]');
      await tap('[data-action=menu-order][data-id=trade]');
      await tap('[data-action=roster-next]');
      await page.evaluate(()=>window.bayeSuspend());
      await page.reload();
      await resume();
      assert.equal(await page.locator('.order-overlay,.command-overlay,dialog[open]').count(),0);
      assert.deepEqual((await page.evaluate(history)).saves[0].state,before.saves[0].state);
    }
    await tap('[data-action=month]');
    if(upgrade){
      const text=await page.locator('.cp-month-summary').innerText();
      assert.match(text,/已下令 3 道/);
      assert.match(text,/已完成 2.*月末执行 1/);
      assert.match(text,/运输 1 路/);
    }
    await tap('[data-action=confirm-month]');
    await page.locator('.month-dispatch[open]').waitFor({timeout:35000});
    await page.evaluate(()=>window.bayeSuspend());
    const after=await page.evaluate(history);
    assert.deepEqual(after.manual,before.manual);
    const state=after.saves[0].state;
    assert.equal(state.month,2);
    assert.equal(state.worldHistory.length,1);
    assert.equal(state.worldHistory[0].reports.filter(o=>o.type==='transport'&&!o.ai).length,1);
    await page.reload();
    await resume();
    assert.deepEqual((await page.evaluate(history)).saves[0].state,state);
    assert.deepEqual(errors,[]);
    console.log(upgrade?'升级到地图版':'原长卷版',state.year+' 年 '+state.month+' 月，读取资源',assets.size);
    return {state,storage};
  }finally{await ctx.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const oldZip=source(from),newZip=source(to);
  try{
    const baseline=await play(browser,oldZip,newZip);
    const upgraded=await play(browser,oldZip,newZip,baseline.storage);
    assert.deepEqual(upgraded.state,baseline.state);
    console.log('两份手动档、两代自动档、未提交草稿丢弃、已下达政令保留、结月一次通过；两版结算后完整战局一致。');
  }finally{oldZip.close();newZip.close();await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
