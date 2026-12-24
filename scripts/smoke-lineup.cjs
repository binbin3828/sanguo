// Exercise selection in the real order dialog, with a disposable browser save.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {archive,mount,root}=require('./apk-mount.cjs');
const zip=process.argv[2]?archive(process.argv[2]):null;

async function seed(mode){
  const {GameModel}=await import('./src/game/GameModel.js');
  const {loadCatalog}=await import('./src/game/GameData.js');
  const {checkpoint}=await import('./src/game/SaveStore.js');
  const {promoteArmy}=await import('./src/game/ArmyBranches.js');
  const {roleOf}=await import('./src/game/OfficerTraits.js');
  const data=await loadCatalog();
  const game=new GameModel(data,2,'刘备',208);
  const city=game.ownedCities()[0], officers=game.generals(city.id);
  const p=name=>officers.find(g=>g.name===name);
  for(const [name,branch] of [['诸葛亮','advisor'],['关平','shield']]){
    const g=p(name);
    g.level=12;
    promoteArmy(game,city.id,g.id,branch);
  }
  const target=game.expeditionTargets(city).find(c=>c.name==='襄阳');
  if(mode==='defense'){
    game.runAI=()=>game.orderExpedition(target,city,game.battleDefenders(target).slice(0,3),Math.min(target.food,300));
    game.endMonth();
  }else game.action(city.id,'farm',p('刘琦').id);
  checkpoint(game.state);
  return {target:target.id,people:Object.fromEntries(officers.map(g=>[g.name,{
    id:g.id,grade:['SSS','SS','S','A','B'][g.tier],lv:g.level,role:roleOf(g)
  }]))};
}

async function exercise(browser,width,height){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.text().includes('交互失败'))errors.push(m.text())});
  if(zip)await mount(p,zip,errors);
  const el=s=>p.locator(s).first();
  const act=(a,id)=>el('[data-action="'+a+'"]'+(id==null?'':'[data-id="'+id+'"]'));
  const tap=(a,id)=>act(a,id).tap();
  const sheet=(a,id)=>el('[data-sheet="'+a+'"]'+(id==null?'':'[data-id="'+id+'"]'));
  const hit=(a,id)=>sheet(a,id).tap();
  const back=async()=>assert.ok(await p.evaluate(()=>window.bayeBack()));
  const modal=()=>el('.roll-sheet[open]');
  const check=async name=>{
    await p.evaluate(()=>document.fonts.ready);
    if(process.env.SCREEN)await p.screenshot({path:'test-results/roster-'+name+'-'+width+'.png'});
    const bad=await p.locator('.roll-entry,.roll-tools,.march-name,.roll-warrior,.roll-stats,.roll-sheet section,.roll-sheet footer,.roll-sheet button,.roll-dock,.roll-who,.roll-meta,.roll-gear,.march-check,.strategy-order-scroll,.roll-face .roster-grade').evaluateAll(nodes=>
      nodes.filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.scrollWidth,n.clientWidth,n.innerText.slice(0,65)]));
    assert.deepEqual(bad,[],name);
    assert.deepEqual(errors,[]);
    assert.doesNotMatch(await el('body').innerText(),/undefined|NaN|\[object Object\]/);
  };
  try{
    await p.goto(zip?root+'index.html':process.env.GAME_URL||'http://127.0.0.1:18762/');
    const {target,people}=await p.evaluate(seed,'march');
    const id=n=>people[n].id;
    const pick=n=>tap('choose-general',id(n));
    const peek=n=>tap('lineup',id(n));
    const party=()=>el('[data-page=squad][data-action=lineup]').tap();
    const count=()=>p.locator('.march-officer[aria-pressed=true]').count();
    await p.reload();await tap('load-slot');
    await tap('open-command','world');await tap('open-command','talents');
    await check('book');
    await tap('roll-find');await hit('role','军师');await hit('type','军师');
    await hit('apply');
    assert.equal(await p.locator('[data-action=view-general]').count(),1);
    const zhuge=act('view-general',id('诸葛亮'));
    assert.match(await zhuge.innerText(),/进阶[\s\S]*军师/);
    await zhuge.tap();await back();
    assert.equal(await p.locator('[data-action=view-general]').count(),1);
    await tap('roll-find');await hit('wipe');await hit('apply');await tap('roll-sort');
    assert.ok(await p.locator('[data-action=view-general]').count()>10);
    await back();await back();
    await tap('open-command','domestic');await tap('menu-order','farm');await check('farm');
    await tap('roster-next');await tap('review-order');await check('order');
    assert.ok(await act('submit-order').isEnabled());
    await back();await back();await back();
    await tap('open-command','military');await tap('open-command','distribution');
    await check('supply');await tap('distribute-all');await check('refill');await back();
    await tap('menu-distribute-general',id('关羽'));await check('distribute');await back();await back();
    await tap('start-map-order','battle');
    assert.equal(await el('#target-title').innerText(),'选择目标城');
    assert.equal(await p.locator('.play-menu').count(),0);
    const cancel=act('cancel-map-order'),layers=el('.jw-map-orders .task-bar .jw-layers');
    assert.equal((await cancel.innerText()).trim(),'取消操作');
    const left=await layers.boundingBox(),right=await cancel.boundingBox();
    assert.ok(left.x+left.width<right.x && left.y+left.height<right.y);
    assert.ok(Math.min(left.width,left.height,right.width,right.height)>=44);
    await check('destination');
    await layers.tap();await el('.jw-layer-panel[open]').waitFor();await back();
    await cancel.tap();await el('.edict-book[data-chapter=military]').waitFor();
    await tap('start-map-order','battle');
    await el('.map-city[data-id="'+target+'"]:visible').tap();
    await el('.march-officer').waitFor();
    const shown=await p.locator('.roll-warrior').evaluateAll(nodes=>nodes.map(row=>{
      const read=q=>row.querySelector(q).textContent;
      const rect=q=>row.querySelector(q).getBoundingClientRect();
      const face=rect('.roll-face'),badge=rect('.roster-grade');
      return {name:read('.officer-roster-name'),grade:read('.roster-grade').replace('品级',''),lv:read('.officer-level'),role:read('.roll-role'),
        off:Math.abs(face.left+face.width/2-badge.left-badge.width/2)};
    }));
    for(const g of shown){
      const real=people[g.name];
      assert.equal(g.grade,real.grade);assert.equal(g.lv,'Lv.'+real.lv);
      assert.equal(g.role,real.role);assert.ok(g.off<1);
    }
    assert.match(await act('choose-general',id('关平')).innerText(),/重盾兵/);
    await pick('关羽');await check('march');
    await peek('赵云');await check('peek');
    assert.match(await modal().innerText(),/五虎协击/);
    await hit('trial');await hit('distance',2);await check('trial');
    const links=await p.locator('.roll-sheet .roll-match').allInnerTexts();
    assert.match(links[0],/超出距离/);assert.match(links[1],/距离符合/);
    await back();await hit('pick',id('赵云'));assert.equal(await count(),2);
    await peek('关平');await hit('trial');
    assert.match(await modal().innerText(),/父子同袍/);
    assert.doesNotMatch(await modal().innerText(),/五虎协击/);
    await back();await back();assert.equal(await count(),2);
    await party();await check('squad');
    await hit('chief');await hit('radio',id('赵云'));await hit('confirm');
    assert.match(await el('.roll-party').innerText(),/赵云/);
    await party();await hit('options','找同袍');await check('partners');await hit('pick',id('张飞'));
    assert.equal(await count(),3);
    await tap('roll-find');await el('.roll-search').fill('关');await hit('role','护卫');await check('find');await hit('apply');
    assert.equal(await p.locator('.march-officer:enabled').count(),1);
    await pick('关平');await tap('roll-find');await hit('wipe');await hit('apply');
    assert.equal(await count(),4);
    await el('.march-roster summary').tap();await peek('刘琦');
    assert.equal(await sheet('pick').count(),0);await back();
    for(const name of ['刘备','诸葛亮','周仓','廖化','刘封','孙乾'])await pick(name);
    assert.equal(await count(),10);
    await party();await check('full');await back();
    await pick('糜芳');await hit('radio',id('赵云'));await check('swap');
    assert.match(await modal().innerText(),/新主帅/);
    await back();assert.match(await el('.roll-party').innerText(),/赵云/);
    await pick('糜芳');await hit('radio',id('孙乾'));await hit('confirm');
    assert.equal(await count(),10);
    assert.equal(await act('choose-general',id('糜芳')).getAttribute('aria-pressed'),'true');
    await tap('march-clear');assert.equal(await count(),0);
    await tap('march-clear');assert.equal(await count(),10);
    await tap('march-review');await check('review');
    assert.equal(await p.locator('.march-check .roster-grade').count(),10);
    await peek('关羽');assert.equal(await sheet('pick').count(),0);await back();
    await el('[data-action=lineup][data-page=chief]').tap();
    await hit('radio',id('关羽'));await hit('confirm');
    assert.match(await el('.march-chief').innerText(),/关羽/);
    await tap('march-roster');assert.equal(await count(),10);
    await p.evaluate(seed,'defense');await p.reload();await tap('load-slot');
    await tap('choose-defender',id('关羽'));await tap('choose-defender',id('赵云'));
    await party();await hit('chief');await hit('radio',id('赵云'));await hit('confirm');
    assert.match(await el('.roll-party').innerText(),/赵云/);
    await check('defense');
    console.log(width,height,'名册、内政、配兵、出征、速览、站位、换帅、满编换人、军令、守城通过');
  }catch(e){
    console.error(width,errors,(await p.locator('body').innerText()).slice(-320));
    await p.screenshot({path:'test-results/roster-failed-'+width+'.png'});
    throw e;
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const size of [[390,844],[320,568],[430,932],[844,390],[568,320]])
      if(!process.env.WIDTH||size[0]===Number(process.env.WIDTH))await exercise(browser,...size);
  }finally{zip?.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
