// Use the same local game service as the atlas tests. Setup grants
// levels and moves existing item instances in an isolated browser context.
// All command handoffs, decisions and saved changes go through the real UI.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const out=process.env.SCREEN || 'test-results/round55/paths';
mkdirSync(out,{recursive:true});

// The four scenarios never present every officer at once. Build an isolated
// catalogue gallery without writing it into a slot or a live campaign.
async function auditGallery() {
  const {GameModel}=await import('/src/game/GameModel.js');
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {artId,arts}=await import('/src/game/BattleArts.js');
  const {officerPlan}=await import('/src/game/OfficerPaths.js');
  const {mountOfficerBook}=await import('/src/jade/officerPaths.js');
  const {portraitStyle}=await import('/src/jade/art.js');
  const catalog=await loadCatalog();
  const game=new GameModel(catalog,2,'刘备',55),city=game.ownedCities()[0];
  const names=new Map(catalog.scenarios.flatMap(s=>[
    ...s.cities.flatMap(c=>c.generals),...s.arrivals.map(a=>a.general)
  ]).map(g=>[g.name,g]));
  const roster=city.generals=Array.from(names.values(),(g,i)=>({
    ...g,id:'folio-'+i,cityId:city.id,status:'active',owner:city.owner,level:[1,5,12,15,25][i%5]
  }));
  const book=document.createElement('section'),errors=[];
  book.className='officer-book';
  document.getElementById('app').append(book);
  mountOfficerBook(book,game,{index:0,backLabel:'名册',roster:roster.map(g=>({id:g.id,cityId:city.id}))},
    {safe:String,equipmentEffects:(_,name)=>[game.good(name)?.description]});
  const click=key=>book.querySelector('[data-go="'+key+'"]').click();
  for(const g of roster) {
    const plan=officerPlan(game,city,g);
    const talents=book.querySelector('.talents').textContent;
    const broken=()=>/undefined|NaN|\[object Object\]/.test(book.textContent) ||
      [...book.querySelectorAll('.identity,.stats,.hero,.tal,.body,.content,.slot,.signature')].some(n=>n.scrollWidth>n.clientWidth+2);
    if(!portraitStyle(g.name) || book.querySelector('h1').textContent!==g.name ||
      !plan.traits.length || plan.traits.some(t=>!talents.includes(t.name)) || !arts[artId(g)] || broken())
      errors.push(g.name);
    click('tab:1');
    if(!book.querySelector('.signature')?.textContent.includes(arts[artId(g)].name)||broken())errors.push(g.name+'战法');
    click('tab:2');
    if(book.querySelectorAll('.slot').length!==2||broken())errors.push(g.name+'装备');
    click('tab:0');
    click('switch:1');
  }
  book.remove();
  const single=document.createElement('section');
  single.className='officer-book';
  document.getElementById('app').append(single);
  mountOfficerBook(single,game,{index:0,backLabel:'名册',roster:[{id:roster[0].id,cityId:city.id}]},{safe:String});
  if(single.querySelector('.officer-switch') || !single.querySelector('footer [data-go=back]'))errors.push('单人名册底栏');
  single.remove();
  return {count:roster.length,errors};
}

async function swipeBanner(page,dx,selector='#book-base .hero') {
  const session=await page.context().newCDPSession(page);
  const r=await page.locator(selector).boundingBox();
  try {
    for(let i=0;i<=6;i++){
      const x=r.x+r.width*.28+dx*(i/6-.5), y=r.y+r.height*.5;
      await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y}]});
    }
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } finally { await session.detach(); }
}

async function prepare() {
  const {GameModel}=await import('/src/game/GameModel.js');
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {checkpoint}=await import('/src/game/SaveStore.js');
  const {validateLedger}=await import('/src/game/TreasureLedger.js');
  const {loadoutOptions,recommendLoadout}=await import('/src/game/LoadoutCouncil.js');
  const {combatRatings}=await import('/src/game/CombatRatings.js');
  const {officerPlan}=await import('/src/game/OfficerPaths.js');
  const {liveTraitText}=await import('/src/game/OfficerTraits.js');
  const game=new GameModel(await loadCatalog(),2,'刘备',208);
  const city=game.ownedCities()[0],officers=game.generals(city.id);
  const g=officers.find(o=>o.name==='赵云');
  g.level=15; g.troops=game.maxTroops(g);
  g.equipment.push(officers.find(p=>p.name==='张飞').equipment.pop());
  city.items.find(i=>i.name==='火药弹').found=true;
  const wu=game.cities.find(c=>c.name==='吴');
  const [book]=wu.items.splice(wu.items.findIndex(i=>i.name==='三略'),1);
  book.found=true;
  city.items.push(book);
  const busy=officers.find(o=>o.name==='糜竺');
  game.action(city.id,'farm',busy.id);
  validateLedger(game.state);
  const plan=officerPlan(game,city,g);
  checkpoint(game.state);
  const best=recommendLoadout(game,city,g);
  const ratings=p=>combatRatings(game.battleUnits([p],'player',[{x:1,y:1}],city.owner)[0]);
  const original=ratings(g);
  return {id:g.id,name:g.name,cityId:city.id,before:g.troops,reserve:city.troops,
    after:game.maxTroops(g),loyalty:g.loyalty,ability:plan.ability,traits:plan.traits.map(t=>liveTraitText(t,g)),busy:busy.id,
    roster:officers.map(p=>({id:p.id,name:p.name,traits:officerPlan(game,city,p).traits.map(t=>t.name)})),
    awards:loadoutOptions(game,city,g).map(p=>{
      const after=ratings(p.after);
      const deltas=Object.keys(original).filter(key=>original[key]!==after[key])
        .map(key=>key+' '+original[key]+' → '+after[key]);
      return {id:p.item.id,replace:p.replace.id,name:p.item.name,slot:g.equipment.indexOf(p.replace),changes:[...p.changes,...deltas]};
    }),
    best:{id:best.item.id,replace:best.replace.id,name:best.item.name}};
}

// Cross a city boundary while a preview is open. Use the destination's own
// reserve and inventory, then restore the originating row on return.
async function crossCity(browser){
  const p=await browser.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(6500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const tap=s=>p.locator(s).first().tap();
  const go=k=>tap('.officer-book [data-go="'+k+'"]:not([inert] *)');
  const back=async()=>assert.ok(await p.evaluate(()=>window.bayeBack()));
  try{
    await p.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    const cities=await p.evaluate(async()=>{
      const {GameModel}=await import('/src/game/GameModel.js');
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {checkpoint}=await import('/src/game/SaveStore.js');
      const game=new GameModel(await loadCatalog(),2,'孙权',208);
      const cities=game.ownedCities();
      const city=cities.find(c=>game.generals(c.id).some(g=>g.name===game.player));
      const ruler=game.generals(city.id).find(g=>g.name===game.player);
      game.action(city.id,'move',ruler.id,{targetId:game.transportTargets(city.id)[0].city.id});
      checkpoint(game.state);
      return Object.fromEntries(cities.map(c=>[c.id,c.name]));
    });
    await p.reload();
    await tap('[data-action=load-slot][data-slot="0"]');
    await tap('[data-action=view-ruler]');
    assert.match(await p.locator('.officer-book .hero').innerText(),/孙权/);
    assert.match(await p.locator('.officer-book .ready').innerText(),/调动途中/);
    assert.equal(await p.locator('[data-go=troop]').count(),0);
    await go('tab:2');
    assert.equal(await p.locator('[data-go=gear],[data-go=branch],[data-go=drill]').count(),0);
    await back();
    await tap('[data-action=open-command][data-id=world]');
    await tap('[data-action=open-command][data-id=talents]');
    const rows=p.locator('[data-action=view-general]');
    const roster=await rows.evaluateAll(elements=>elements.map(e=>({city:e.dataset.city,name:e.querySelector('.officer-roster-name').textContent})));
    const i=roster.findIndex((row,j)=>j>0&&row.city!==roster[j-1].city);
    assert.ok(i>0);
    const start=rows.nth(i-1);
    await start.tap();
    await go('tab:2');
    await go('gear');
    await go('switch:1');
    const next=cities[roster[i].city];
    const sub=await p.locator('.sheet-gear .sub').innerText();
    assert.ok(sub.includes(next)&&sub.includes(roster[i].name));
    await back();
    await go('tab:0');
    assert.ok((await p.locator('.officer-book .ready').innerText()).includes(next));
    assert.equal(await p.locator('.officer-book .troop button').count(),0);
    await back();
    assert.ok(await start.evaluate(node=>document.activeElement===node));
    assert.deepEqual(errors,[]);
    console.log('调动中君主只读、跨城切将、核对府库与军情、返回名册通过');
  }finally{await p.close();}
}


async function exercise(browser,width,height) {
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];
  p.setDefaultTimeout(6000);
  p.on('pageerror',error=>errors.push(error.message));
  p.on('console',m=>{if(/交互失败|保存失败|绘制失败/.test(m.text()))errors.push(m.text());});
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
  const read=()=>p.evaluate(async()=>{
    const {readCheckpoint}=await import('/src/game/SaveStore.js');
    return readCheckpoint().state;
  });
  const tap=selector=>p.locator(selector).first().tap();
  const button=(name,id)=>tap('[data-action="'+name+'"]'+(id==null?'':'[data-id="'+id+'"]'));
  const officers=async()=>{
    await button('open-command','city');
    await button('city-tab','officers');
  };
  const go=name=>tap('.officer-book [data-go="'+name+'"]:not([inert] *)');
  const back=async()=>assert.ok(await p.evaluate(()=>window.bayeBack()));
  const reload=async()=>{await p.reload();await button('load-slot');};
  const title=()=>p.locator('.officer-book .identity h1').textContent();
  const copy=()=>p.locator('.sheet-gear').innerText();
  const open=async()=>{await go('tab:2');await go('gear');await p.locator('.sheet-gear').waitFor();};
  const shot=async label=>{
    await p.evaluate(()=>document.fonts.ready);
    await p.locator(".sheet-gear").evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished)));
    const geometry=await p.locator('.sheet-gear').evaluate(sheet=>{
      const overflow=[],clipped=[],blocked=[];
      for(const e of sheet.querySelectorAll('header,nav,footer,.sub,.body,.line,h3,button,.slot')){
        if(e.clientWidth && e.scrollWidth>e.clientWidth+2)overflow.push(e.className||e.innerText);
      }
      for(const e of sheet.querySelectorAll('header button,footer button,.sub')){
        const r=e.getBoundingClientRect();
        if(r.top< -1||r.bottom>innerHeight+1||r.left< -1||r.right>innerWidth+1)clipped.push(e.innerText);
        if(e.matches('button,select')&&!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))blocked.push(e.innerText);
      }
      return {overflow,clipped,blocked};
    });
    assert.deepEqual(geometry,{overflow:[],clipped:[],blocked:[]},width+' '+label+' '+JSON.stringify(geometry));
    assert.doesNotMatch(await copy(),/undefined|NaN|\[object Object\]/);
    assert.deepEqual(errors,[]);
    await p.screenshot({path:out+'/'+width+'-'+label+'.png'});
  };
  try {
    await p.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    if(width===320 || width===390){
      await button('new');await button('scenario',2);await button('rulers');
      await tap('[data-ruler="刘备"]');await button('start');
      await officers();
      await p.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
      await go('trait:0');
      assert.match(await p.locator('.sheet-trait').innerText(),/15 级精通/);
      assert.equal(await p.locator('.sheet-trait header .close').count(),1);
      await back();
      await go('tab:2');
      await go('branch');
      assert.equal(await p.locator('.sheet-branch footer button').count(),1);
      await tap('.sheet-branch footer .task-back');
      await go('tab:1');
      assert.match(await p.locator('.signature').innerText(),/12 级习得/);
      await open();
      assert.match(await copy(),/本城府库暂无可用装备/);
      assert.equal(await p.locator('.sheet-gear .wish').count(),2);
      assert.equal(await p.locator('[data-go=confirm]').count(),0);
      assert.equal(await p.locator('.sheet-gear .action-summary,.sheet-gear header button').count(),0);
      assert.equal(await p.locator('.sheet-gear .action-row button').count(),3);
      await shot('wishlist');
      await p.setViewportSize({width:height,height:width});
      await shot('rotated');
      assert.equal(await p.locator('.sheet-gear .slot').count(),2);
      await p.setViewportSize({width,height});
      await p.keyboard.press('Escape');
      await p.locator('.sheet-gear').waitFor({state:'hidden'});
      assert.ok(await p.locator('.officer-book').isVisible());
      await p.reload();
    }
    const test=await p.evaluate(prepare);
    const officer=s=>s.cities.find(c=>c.id===test.cityId).generals.find(g=>g.id===test.id);
    const house=s=>s.cities.find(c=>c.id===test.cityId);
    const general=async()=>{await officers();await button('view-general',test.id);};
    await reload();
    const initial=await read();
    await general();
    const book=p.locator('.officer-book');
    assert.doesNotMatch(await book.innerText(),/研修|培养|精修|潜能|改修/);
    assert.equal(await book.locator('.xp strong').innerText(),'经验');
    assert.doesNotMatch(await book.locator('.level').innerText(),/刘备/);
    await p.screenshot({path:out+'/'+width+'-general.png'});
    assert.equal(await book.locator('#book-base header button').count(),0);
    assert.equal(await book.locator('.officer-actions .task-back').innerText(),'返回');
    assert.equal(await book.locator('.officer-switch button').count(),2);
    if(width===390 || width===320){
      await go('tab:2');
      await swipeBanner(p,-88);
      assert.notEqual(await title(),test.name);
      assert.equal(await book.locator('nav .sel').getAttribute('data-go'),'tab:2');
      await swipeBanner(p,88);
      assert.equal(await title(),test.name);
      await swipeBanner(p,20);
      assert.equal(await title(),test.name);
      await go('switch:-1');
      assert.notEqual(await title(),test.name);
      await go('switch:1');
      assert.equal(await title(),test.name);
      await go('tab:0');
    }
    assert.match(await book.locator('.talents').innerText(),/已精通/);
    for(const [i,text] of [...test.traits,test.ability[1]].entries()){
      await go('trait:'+i);
      assert.ok((await book.locator('.sheet-trait').innerText()).includes(text));
      await back();
    }
    await go('bio');
    assert.match(await book.locator('.sheet-bio').innerText(),/用兵建议/);
    await back();
    assert.equal(await book.locator('[data-go=troop],.troop button').count(),0);
    assert.equal(await book.locator('.troop b').innerText(),test.before.toLocaleString('en-US'));
    assert.match(await book.locator('.troop small').innerText(),/平原移动/);
    await go('tab:1');
    assert.match(await book.locator('.signature').innerText(),/七进七出/);
    await go('skill:dragonPass');
    assert.equal(await book.locator('.sheet-skill footer button').count(),3);
    assert.equal(await book.locator('.sheet-skill header button,.sheet-skill .body [data-go^="turn:"]').count(),0);
    assert.match(await book.locator('.sheet-skill').innerText(),/20 级自动觉醒/);
    await go('aim:0');
    await go('block');
    assert.match(await book.locator('.sheet-skill').innerText(),/无法穿阵/);
    await go('turn:1');
    assert.equal(await book.locator('.demo').count(),0);
    await back();
    await open();
    assert.equal(await title(),test.name);
    assert.match(await book.locator('.sheet-gear footer .officer-switch span').textContent(),new RegExp('/ '+test.roster.length+'$'));
    assert.equal(await book.locator('.sheet-gear .action-summary [data-go=confirm]').count(),1);
    const gearRow=book.locator('.sheet-gear .action-row');
    const fixed=await gearRow.boundingBox();
    if(width===390 || width===320){
      await swipeBanner(p,-88,'.sheet-gear .sub');
      assert.notEqual(await title(),test.name);
      await swipeBanner(p,88,'.sheet-gear .sub');
      assert.equal(await title(),test.name);
    }
    await go('switch:1');
    assert.notEqual(await title(),test.name);
    await go('switch:-1');
    assert.equal(await title(),test.name);
    const seen=new Set();
    for(let i=0;i<test.roster.length;i++){
      const name=await title();
      seen.add(name);
      if(name===test.roster.find(g=>g.id===test.busy).name){
        assert.match(await copy(),/已接令/);
        assert.equal(await book.locator('[data-go=confirm]').count(),0);
        assert.deepEqual(await gearRow.boundingBox(),fixed);
      }
      assert.equal(await book.locator('.tab2 .slot').count(),2);
      await go('switch:1');
    }
    assert.equal(seen.size,test.roster.length);
    assert.equal(await title(),test.name);
    await back();
    await go('tab:3');
    assert.match(await book.innerText(),/五虎协击/);
    await go('tab:2');
    await go('item:0');
    assert.match(await book.locator('.sheet-item').innerText(),/望月枪/);
    await back();
    await go('seal');
    assert.match(await book.locator('.sheet-seal').innerText(),/兵符/);
    await back();
    await go('branch');
    await book.locator('.branch').waitFor();
    await back();
    await open();
    await back();
    await p.locator('.sheet-gear').waitFor({state:'hidden'});
    assert.deepEqual(await read(),initial,'查阅和返回不应改档');
    await reload();
    const reloaded=await read();
    assert.equal(officer(reloaded).path,'vanguard');
    assert.equal(officer(reloaded).troops,test.after);
    assert.equal(house(reloaded).troops,test.reserve+test.before-test.after);
    await general();
    await open();
    const best=test.awards.find(a=>a.id===test.best.id&&a.replace===test.best.replace);
    const chosenItem=p.locator('.sheet-gear [data-go^="try:"][aria-pressed=true] b');
    const chosenSlot=p.locator('.sheet-gear [data-go^="replace:"][aria-pressed=true]');
    assert.equal(await chosenItem.innerText(),best.name);
    assert.equal(await chosenSlot.getAttribute('data-go'),'replace:'+best.slot);
    await shot('gear');
    assert.equal(test.awards.length,4);
    const tryOn=async award=>{
      await p.locator('.sheet-gear [data-go^="try:"]').filter({hasText:award.name}).tap();
      await go('replace:'+award.slot);
    };
    for(const award of test.awards){
      await tryOn(award);
      const changes=await p.locator('.sheet-gear .line').evaluateAll(rows=>rows.map(row=>
        [...row.children].map(n=>n.textContent.replace(/ [↓↑]$/,'')).join(' ')));
      assert.deepEqual(changes,award.changes);
    }
    await tryOn(best);
    await go('confirm');
    assert.match(await p.locator('.vault-screen .check').innerText(),/三略/);
    await back();
    assert.equal(await chosenSlot.getAttribute('data-go'),'replace:'+best.slot);
    assert.deepEqual(await read(),reloaded,'取消换装不应改档');
    await go('confirm');
    await p.locator('.vault-screen [data-do="confirm"]').tap();
    await p.locator('.vault-screen [data-do="finish"]').tap();
    await p.locator('.vault-screen .check').waitFor({state:'hidden'});
    await reload();
    const equipped=await read();
    assert.ok(officer(equipped).equipment.some(i=>i.id===test.best.id));
    assert.equal(officer(equipped).loyalty,test.loyalty);
    assert.ok(house(equipped).items.some(i=>i.id===test.best.replace && i.found));
    assert.equal(house(equipped).items.some(i=>i.id===test.best.id),false);
    assert.deepEqual(equipped.random,initial.random);
    await button('open-command','military');
    await button('open-command','distribution');
    await button('menu-distribute-general',test.id);
    await tap('[data-action=distribution-amount][data-amount="0"]');
    const qty=p.locator('[data-distribution-input]');
    assert.equal(await qty.inputValue(),'0');
    await qty.fill('200');
    await button('save-distribution');
    await reload();
    const distributed=await read();
    assert.equal(officer(distributed).troops,200);
    assert.equal(house(distributed).troops,test.reserve+test.before-200);

    if(width===320) {
      assert.deepEqual(await p.evaluate(auditGallery),{count:339,errors:[]});
      assert.deepEqual(await read(),distributed);
      console.log('320 宽独立名册核对四剧本 339 人的头像、特性、战法和排版，未改写战局');
    }
    assert.deepEqual(errors,[]);
    console.log(width+' × '+height+' 天赋、同阵、战法、进阶、推荐配装、两槽试装、确认与重载通过');
  }finally{await p.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    if(!process.env.WIDTH||process.env.WIDTH==='cross')await crossCity(browser);
    for(const [width,height] of [[390,844],[320,568],[360,800],[430,932],[568,320],[844,390],[1280,800]]){
      if(!process.env.WIDTH || Number(process.env.WIDTH)===width)await exercise(browser,width,height);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
