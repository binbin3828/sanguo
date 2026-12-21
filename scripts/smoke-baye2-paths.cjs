// Use the same local game service as the study and atlas tests. Setup grants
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
  const {showOfficerPaths}=await import('/src/jade/officerPaths.js');
  const {portraitStyle,itemPicture}=await import('/src/jade/art.js');
  const catalog=await loadCatalog();
  const game=new GameModel(catalog,2,'刘备',55),city=game.ownedCities()[0];
  const names=new Map(catalog.scenarios.flatMap(s=>[
    ...s.cities.flatMap(c=>c.generals),...s.arrivals.map(a=>a.general)
  ]).map(g=>[g.name,g]));
  const roster=city.generals=Array.from(names.values(),(g,i)=>({
    ...g,id:'folio-'+i,cityId:city.id,status:'active',owner:city.owner,level:[1,5,12,18,25][i%5]
  }));
  const generalPortrait=g=>'<span class="general-arm-frame jade-portrait" style="'+portraitStyle(g.name)+'"></span>';
  showOfficerPaths(document.getElementById('app'),game,city,roster[0].id,
    {generalPortrait,itemPicture,equipmentEffects:(_,name)=>[game.good(name)?.description]});
  const modal=document.querySelector('.op-sheet[open]'),errors=[];
  const picker=modal.querySelector('.op-picker select');
  for(const g of roster) {
    picker.value=g.id;
    picker.dispatchEvent(new Event('change',{bubbles:true}));
    const text=modal.querySelector('.op-paper').textContent;
    if(!portraitStyle(g.name) || modal.querySelector('h3').textContent!==g.name ||
      !modal.querySelector('.op-trait') || !text.includes(arts[artId(g)].name) ||
      /undefined|NaN|\[object Object\]/.test(text) ||
      [...modal.querySelectorAll('h3,.op-identity,.op-stats,.op-paper,.op-art button')].some(n=>n.scrollWidth>n.clientWidth+2))
      errors.push(g.name);
  }
  modal.close();
  return {count:roster.length,errors};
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
  g.level=18; g.path='command'; g.troops=game.maxTroops(g);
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
  // Only the discarded setup model is changed here. Equipment comparisons
  // run after the real UI changes direction and recalculates effective force.
  g.path='vanguard';
  const best=recommendLoadout(game,city,g);
  const ratings=p=>combatRatings(game.battleUnits([p],'player',[{x:1,y:1}],city.owner)[0]);
  const original=ratings(g);
  return {id:g.id,name:g.name,cityId:city.id,before:g.troops,reserve:city.troops,
    after:game.maxTroops(g),loyalty:g.loyalty,paths:plan.paths,traits:plan.traits.map(t=>liveTraitText(t,g)),busy:busy.id,
    roster:officers.map(p=>({id:p.id,name:p.name,traits:officerPlan(game,city,p).traits.map(t=>t.name)})),
    partner:plan.partners[0].person.name,
    awards:loadoutOptions(game,city,g).map(p=>{
      const after=ratings(p.after);
      const deltas=Object.keys(original).filter(key=>original[key]!==after[key])
        .map(key=>key+' '+original[key]+' → '+after[key]);
      return {id:p.item.id,replace:p.replace.id,changes:[...p.changes,...deltas]};
    }),
    best:{id:best.item.id,replace:best.replace.id,name:best.item.name}};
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
  const tab=name=>tap('[data-op-tab="'+name+'"]');
  const go=name=>tap('[data-op-go="'+name+'"]');
  const back=async()=>assert.ok(await p.evaluate(()=>window.bayeBack()));
  const reload=async()=>{await p.reload();await button('load-slot');};
  const title=()=>p.locator('.op-sheet[open] h3').innerText();
  const copy=()=>p.locator('.op-sheet[open] .op-paper').innerText();
  const open=async()=>{await button('open-paths');await p.locator('.op-sheet[open]').waitFor();};
  const shot=async label=>{
    await p.evaluate(()=>document.fonts.ready);
    const geometry=await p.locator('.op-sheet[open]').evaluate(sheet=>{
      const overflow=[],clipped=[],blocked=[];
      for(const e of sheet.querySelectorAll('header,nav,footer,.op-hero,.op-paper,.op-stats,h3,h4,h5,button,.op-slot')){
        if(e.clientWidth && e.scrollWidth>e.clientWidth+2)overflow.push(e.className||e.innerText);
      }
      for(const e of sheet.querySelectorAll('header button,header select,nav button,footer button,.op-identity,.op-stats')){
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
      await open();
      assert.match(await copy(),/12 级解锁/);
      assert.match(await copy(),/18 级改为/);
      await shot('opening');
      await tab('gear');
      assert.match(await copy(),/本城府库暂无可用装备/);
      assert.equal(await p.locator('.op-wish').count(),2);
      assert.equal(await p.locator('[data-op-go=award]').count(),0);
      await shot('wishlist');
      await tab('path');
      await tap('[data-op-path=envoy]');
      assert.match(await copy(),/5 级起/);
      await p.setViewportSize({width:height,height:width});
      await shot('rotated');
      assert.equal(await p.locator('[data-op-path=envoy]').getAttribute('aria-pressed'),'true');
      await p.setViewportSize({width,height});
      await go('ask');
      await p.keyboard.press('Escape');
      await p.locator('.op-sheet[open] [data-op-path=envoy]').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.op-sheet[open]').waitFor({state:'hidden'});
      assert.ok(await p.locator('.general-profile').isVisible());
      await p.reload();
    }
    const test=await p.evaluate(prepare);
    const officer=s=>s.cities.find(c=>c.id===test.cityId).generals.find(g=>g.id===test.id);
    const house=s=>s.cities.find(c=>c.id===test.cityId);
    const general=async()=>{await officers();await button('view-general',test.id);};
    await reload();
    const initial=await read();
    await general();
    assert.match(await p.locator('.op-entry').innerText(),/武将流派/);
    await open();
    assert.equal(await title(),test.name);
    assert.equal(await p.locator('.op-picker option').count(),test.roster.length);
    for(const text of test.traits)assert.ok((await copy()).includes(text));
    assert.match(await copy(),/已精通/);
    assert.doesNotMatch(await copy(),/18 级改为/);
    assert.match(await copy(),/七进七出/);
    await shot('talent');
    await tap('[data-op-step="1"]');
    assert.notEqual(await title(),test.name);
    await tap('[data-op-step="-1"]');
    assert.equal(await title(),test.name);
    const choose=id=>p.locator('.op-picker select').selectOption(id);
    if(width===320||width===844)for(const o of test.roster) {
      await choose(o.id);
      assert.equal(await title(),o.name);
      assert.deepEqual(await p.locator('.op-trait h5').allTextContents(),o.traits);
    }
    await choose(test.busy);
    await tab('path');
    assert.match(await copy(),/已接令/);
    assert.equal(await p.locator('[data-op-go=ask]').count(),0);
    await tab('gear');
    assert.match(await copy(),/已接令/);
    assert.equal(await p.locator('[data-op-go=award]').count(),0);
    await choose(test.id);
    await tab('team');
    await shot('team');
    await tap('[data-op-mate]');
    assert.equal(await title(),test.partner);
    await go('profile');
    assert.ok((await p.locator('.general-profile-head').innerText()).includes(test.partner));
    await open();
    await choose(test.id);
    await go('art');
    await button('general-skill-back');
    await open();
    await tab('path');
    await go('branch');
    await p.locator('.branch-compare').waitFor();
    await button('drill-back');
    await open();
    await tab('path');
    await go('drill');
    await p.locator('.drill-choices').waitFor();
    await button('drill-back');
    await open();
    await go('study');
    await p.locator('.lesson').waitFor();
    await back();
    await open();
    await tab('path');
    for(const plan of test.paths){
      await tap('[data-op-path="'+plan.id+'"]');
      assert.ok((await copy()).includes(plan.text));
      assert.equal(await p.locator('[data-op-go="ask"]').count(),Number(!plan.active));
    }
    await tap('[data-op-path=vanguard]');
    await shot('path');
    await go('ask');
    assert.equal(test.before,test.after,'切换战术流派不改变带兵上限');
    assert.match(await copy(),/切换只改变战场特效，长期研修进度保留/);
    await shot('confirmation');
    await go('cancel');
    await back();
    await p.locator('.op-sheet[open]').waitFor({state:'hidden'});
    assert.deepEqual(await read(),initial,'查阅、返回和取消不应改档');
    await open();
    await tab('path');
    await tap('[data-op-path=vanguard]');
    await go('ask');
    await go('train');
    await p.locator('.op-sheet[open]').waitFor();
    assert.equal(await title(),test.name);
    await tab('path');
    await tap('[data-op-path=command]');
    assert.match(await copy(),/本月已改修/);
    assert.equal(await p.locator('[data-op-go=ask]').count(),0);
    await back();
    await reload();
    const trained=await read();
    assert.equal(officer(trained).path,'vanguard');
    assert.equal(officer(trained).troops,test.after);
    assert.equal(house(trained).troops,test.reserve+test.before-test.after);
    await general();
    await open();
    await tab('gear');
    assert.equal(await p.locator('[data-op-item]').inputValue(),test.best.id);
    assert.equal(await p.locator('[data-op-replace][aria-pressed=true]').getAttribute('data-op-replace'),test.best.replace);
    await shot('gear');
    assert.equal(test.awards.length,4);
    for(const award of test.awards){
      await p.locator('[data-op-item]').selectOption(award.id);
      await tap('[data-op-replace="'+award.replace+'"]');
      assert.deepEqual(await p.locator('.op-candidate .op-changes span').allTextContents(),award.changes);
    }
    await p.locator('[data-op-item]').selectOption(test.best.id);
    await tap('[data-op-replace="'+test.best.replace+'"]');
    await go('award');
    assert.match(await p.locator('.give-item-review').innerText(),/三略/);
    assert.equal(await p.locator('[data-action=choose-equipment-replacement][aria-pressed=true]').getAttribute('data-id'),test.best.replace);
    await button('cancel-personnel-review');
    assert.deepEqual(await read(),trained,'取消换装不应改档');
    await open();
    await tab('gear');
    await go('award');
    await button('confirm-personnel-review');
    await p.locator('[data-action=close-report]').first().waitFor();
    await reload();
    const equipped=await read();
    assert.ok(officer(equipped).equipment.some(i=>i.id===test.best.id));
    assert.equal(officer(equipped).loyalty,test.loyalty);
    assert.ok(house(equipped).items.some(i=>i.id===test.best.replace && i.found));
    assert.equal(house(equipped).items.some(i=>i.id===test.best.id),false);
    assert.deepEqual(equipped.random,initial.random);
    if(width===320) {
      assert.deepEqual(await p.evaluate(auditGallery),{count:339,errors:[]});
      assert.deepEqual(await read(),equipped);
      console.log('320 宽独立名册核对四剧本 339 人的头像、特性、战法和排版，未改写战局');
    }
    assert.deepEqual(errors,[]);
    console.log(width+' × '+height+' 将略、同阵、战法、进阶、转兵、修习、五向改修、两槽试装、确认与重载通过');
  }finally{await p.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const [width,height] of [[390,844],[320,568],[360,800],[430,932],[568,320],[844,390],[1280,800]]){
      if(!process.env.WIDTH || Number(process.env.WIDTH)===width)await exercise(browser,width,height);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
