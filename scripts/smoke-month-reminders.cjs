// Run against the local game in a fresh browser context, never a player's save.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function seed(){
  const {GameModel}=await import('/src/game/GameModel.js');
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {checkpoint}=await import('/src/game/SaveStore.js');
  const game=new GameModel(await loadCatalog(),2,'孙权',6172);
  const city=name=>game.cities.find(c=>c.name===name);
  const home=city('建业'),other=city('吴'),enemy=city('寿春');
  function capture(from,to){
    const p=game.generals(from.id).find(p=>p.name!==from.owner && p.name!==from.governor);
    game.captureGeneral(p,to.name);
    game.stationExpedition(from,to,[p]);
    return p;
  }
  capture(enemy,home);
  capture(home,enemy);
  const g=game.generals(home.id)[0];
  g.level=10;
  home.money=4000;
  home.food=20000;
  home.troops=100;
  other.money=1000;
  other.food=0;
  other.calamity='flood';
  if(!checkpoint(game.state))throw Error('无法创建测试战局');
  return {home:home.id,other:other.id};
}

async function check(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/交互失败/.test(m.text()))errors.push(m.text())});
  const action=(key,id)=>page.locator('[data-action="'+key+'"]'+(id==null?'':'[data-id="'+id+'"]')).first();
  const tap=(key,id)=>action(key,id).tap();
  const back=async()=>assert.ok(await page.evaluate(()=>window.bayeBack()));
  const shot=async name=>{
    const overflow=await page.locator('.month-end-body,.month-end-dialog button,.edict-action,.play-command-grid button')
      .evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
    assert.deepEqual(overflow,[]);
    if(process.env.SCREEN)await page.screenshot({path:'test-results/reminder-'+name+'-'+width+'.png'});
  };
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
  const {home,other}=await page.evaluate(seed);
  const load=async()=>{await page.reload();await page.locator('[data-action=load-slot][data-slot="0"]').tap()};
  await load();
  const city=id=>page.locator('.map-city[data-id="'+id+'"]:visible').tap();
  await city(home);
  await shot('map');
  await tap('open-command','personnel');
  for(const id of ['officers','captives'])await page.locator('.edict-action.is-priority[data-id='+id+']').waitFor();
  await shot('staff');
  await tap('city-tab','officers');
  const promotable=page.locator('.can-promote[data-action=view-general]').first();
  assert.match(await promotable.innerText(),/可进阶/);
  await promotable.tap();
  await page.locator('.officer-book [data-go="tab:2"]').tap();
  await page.locator('.officer-book [data-go="branch"]').tap();
  await back();
  await back();
  await page.locator('[data-command-group=city]').waitFor();
  await back();await back();
  await city(other);
  await tap('month');
  const dialog=page.locator('.month-end-dialog[open]');
  const task=kind=>dialog.locator('[data-action=month-task][data-id^="'+kind+':'+home+'"]');
  await dialog.waitFor();
  await shot('list');
  for(const [key,selector] of [['govern-city','[data-order-type=govern]'],['grain-ledger','.world-map-dialog[open]']]){
    await tap(key,other);
    await page.locator(selector).waitFor();
    await back();await dialog.waitFor();
  }
  for(const kind of ['captives','rescue']){
    await dialog.locator('[data-action=month-task][data-id^="'+kind+':"]').first().tap();
    await page.locator('[data-command-group='+kind+']').waitFor();
    await back();await dialog.waitFor();
  }
  await task('promotion').first().tap();
  await page.locator('.sheet-branch [data-go=promote]').tap();
  await dialog.waitFor();
  assert.equal(await task('promotion').count(),0);
  assert.equal(await task('academy').count(),0);
  await task('distribution').tap();
  await tap('distribute-all');await tap('confirm-reinforce');
  await back();await dialog.waitFor();
  assert.equal(await task('distribution').count(),0);
  await tap('toggle-month-reminders');
  assert.equal(await dialog.locator('.cp-entry').count(),0);
  await load();await tap('month');
  assert.equal(await action('toggle-month-reminders').getAttribute('aria-checked'),'false');
  await tap('toggle-month-reminders');
  await dialog.locator('[data-action=month-task]').first().waitFor();
  await dialog.locator('[data-action=confirm-month]:enabled').waitFor();
  await tap('confirm-month');
  await dialog.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width+' 月末六项跳转、跨城处理、清除已办和开关持久化通过');
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {for(const [w,h] of [[320,640],[390,844],[844,390]])await check(browser,w,h)}
  finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
