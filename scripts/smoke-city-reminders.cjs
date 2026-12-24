// Exercise the city badges, city filters and report shortcuts on disposable saves.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {archive,mount,root}=require('./apk-mount.cjs');
const zip=process.argv[2]?archive(process.argv[2]):null;

async function seed(){
  const {GameModel}=await import('./src/game/GameModel.js');
  const {loadCatalog}=await import('./src/game/GameData.js');
  const {checkpoint}=await import('./src/game/SaveStore.js');
  const game=new GameModel(await loadCatalog(),2,'孙权',6172);
  const city=name=>game.ownedCities().find(c=>c.name===name);
  const a=city('建业'),b=city('吴'),c=city('庐江'),d=city('柴桑');
  const add=(city,kind,who)=>{
    (city.inquiries??=[]).push({owner:city.owner,kind,name:who.name,id:who.id,progress:0});
  };
  for(const place of game.ownedCities()){
    place.money=1500;place.food=50000;place.troops=0;
  }
  add(a,'talent',a.generals.find(g=>g.status==='free'));
  add(b,'treasure',b.items[0]);
  add(d,'treasure',d.items[0]);
  add(d,'talent',d.generals.find(g=>g.status==='free'));
  c.items[0].found=true;
  game.generals(c.id)[0].level=12;
  a.troops=200;
  checkpoint(game.state);
  return [a.id,b.id,c.id,d.id];
}
async function exercise(browser,width,height){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.text().includes('交互失败'))errors.push(m.text())});
  p.setDefaultTimeout(5500);
  if(zip)await mount(p,zip,errors);
  const el=s=>p.locator(s).first();
  const button=(a,id)=>el('[data-action="'+a+'"]'+(id==null?'':'[data-id="'+id+'"]'));
  const tap=(a,id)=>button(a,id).tap();
  const back=async()=>assert.ok(await p.evaluate(()=>window.bayeBack()));
  const mark=id=>p.locator('.chapter-bar').last().locator('[data-id="'+id+'"] .city-reminder').innerText();
  const title=()=>el('#command-title').innerText();
  const check=async name=>{
    await p.evaluate(()=>document.fonts.ready);
    if(process.env.SCREEN)await p.screenshot({path:'test-results/city-'+name+'-'+width+'.png'});
    const bad=await p.locator('.edict-action,.chapter-bar button,.chapter-steps button,.cp-filters button,.city-choices button,.world-panel-content,.cp-entry').evaluateAll(nodes=>
      nodes.filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+2).map(n=>n.innerText));
    assert.deepEqual(bad,[],name);
  };
  try{
    await p.goto(zip?root+'index.html':process.env.GAME_URL||'http://127.0.0.1:8080/');
    const [home,wu,lu,chai]=await p.evaluate(seed);
    await p.reload();await el('[data-action=load-slot][data-slot="0"]').tap();
    await el('.map-city[data-id="'+home+'"]:visible').tap();
    const domestic=await mark('domestic');
    assert.equal(domestic,'线索1');
    await tap('open-command','domestic');
    assert.equal(await mark('domestic'),domestic);
    assert.equal(await mark('military'),'待配兵');
    assert.equal(await el('.edict-action').getAttribute('data-id'),'search');
    assert.match(await button('menu-order','search').innerText(),/人物线索 1 条/);
    await check('domestic');
    await tap('step-city',1);
    assert.match(await title(),/吴 · 内政/);
    assert.match(await button('menu-order','search').innerText(),/宝物线索 1 条/);
    assert.equal(await p.locator('.edict-book .chapter-bar [data-id=military] .city-reminder').count(),0);
    await tap('step-city',1);
    assert.equal(await mark('personnel'),'宝物1');
    await el('.edict-book .chapter-bar [data-id=personnel]').tap();
    assert.equal(await mark('personnel'),'宝物1');
    assert.equal(await el('.edict-action[data-id=officers] .city-reminder').innerText(),'进阶1');
    await check('personnel');
    await tap('filter-city');
    assert.match(await button('filter-select','treasure').innerText(),/宝物线索\s*2/);
    assert.match(await button('filter-select','talent').innerText(),/人才线索\s*2/);
    assert.ok(await button('filter-select','captives').isDisabled());
    assert.match(await button('switch-city',chai).innerText(),/人才线索1.*宝物线索1/s);
    await check('picker');
    await tap('filter-select','treasure');
    assert.match(await title(),/吴 · 内政/);
    await tap('step-city',1);
    assert.match(await title(),/柴桑 · 内政/);
    assert.equal(await mark('domestic'),'线索2');
    await check('filtered');
    await tap('step-city',1);
    assert.match(await title(),/吴 · 内政/);
    await tap('filter-city');await tap('filter-select','items');
    assert.match(await title(),/庐江 · 人事/);
    assert.ok(await button('step-city',1).isDisabled());
    await tap('open-command','items');
    await el('[data-command-group=items]').waitFor();
    await back();
    await tap('close-command');
    await el('.play-city-main').tap();
    assert.equal(await el('.cp-city-name strong').innerText(),'庐江');
    await tap('filter-city');await tap('filter-select','distribution');
    assert.equal(await el('.cp-city-name strong').innerText(),'建业');
    assert.match(await el('.cp-city-name small').innerText(),/待配兵/);
    await tap('filter-city');await tap('filter-select','owned');
    assert.ok(await button('step-city',1).isEnabled());
    await tap('locate-city');
    assert.equal(await el('.map-city.selected').getAttribute('data-city'),'建业');
    await tap('open-command','intel');
    const task=(kind,id)=>el('[data-action=month-task][data-id^="'+kind+':'+id+'"]');
    await task('search',home).waitFor();
    assert.match(await task('search',home).innerText(),/人才线索/);
    assert.match(await task('search',wu).innerText(),/宝物线索/);
    await check('report');
    await task('items',lu).tap();
    await el('[data-command-group=items]').waitFor();
    await back();
    await task('search',wu).tap();
    await el('.local-inquiries [data-action=pursue-treasure]').tap();
    await el('[data-action=choose-general]:enabled').tap();
    await tap('submit-order');
    await el('[data-command-group=intel]').waitFor();
    assert.equal(await task('search',wu).count(),0);
    assert.equal(await task('search',home).count(),1);
    await task('distribution',home).tap();
    await tap('distribute-all');await tap('confirm-reinforce');await back();
    await el('[data-command-group=intel]').waitFor();
    assert.equal(await task('distribution',home).count(),0);
    assert.deepEqual(errors,[]);
    console.log(width,height,'角标、跨城筛选、追查和补兵后返回待办通过');
  }catch(e){
    console.error(width,errors,(await p.locator('body').innerText()).slice(-350));
    throw e;
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const size of [[390,844],[320,568],[430,932],[844,390],[568,320]])
      if(!process.env.WIDTH || size[0]===Number(process.env.WIDTH))await exercise(browser,...size);
  }finally{zip?.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
