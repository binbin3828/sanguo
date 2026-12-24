// Seed a real 208 campaign and drive the mounted combat UI with touch input.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=process.env.SCREEN || 'test-results/round55/path-battle';
fs.mkdirSync(out,{recursive:true});

async function seed(skill){
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {GameModel}=await import('/src/game/GameModel.js');
  const {checkpoint}=await import('/src/game/SaveStore.js');
  const {tileAt,BATTLE_SKILLS,skillError}=await import('/src/game/BattleCore.js');
  const {promoteArmy}=await import('/src/game/ArmyBranches.js');
  const {tacticCost}=await import('/src/game/Cultivation.js');
  const {traitsFor,liveTraitText,fieldStudy}=await import('/src/game/OfficerTraits.js');
  const game=new GameModel(await loadCatalog(),2,'孙权',555);
  const home=game.ownedCities().find(c=>c.name==='庐江');
  const roster=game.generals(home.id);
  const caster=roster.find(g=>g.name===({fire:'周瑜',trap:'程普',volley:'甘宁'})[skill]);
  const ally=roster.find(g=>g.name==='太史慈');
  const to=game.expeditionTargets(home).find(c=>c.owner && game.battleDefenders(c).length);
  if(skill==='fire'){
    Object.assign(caster,{level:25,troops:1200,experience:0});
    promoteArmy(game,home.id,caster.id,'marksman');
  }else{
    Object.assign(caster,{level:3,troops:720,experience:0,armsType:skill==='trap'?'玄兵':'水兵'});
  }
  Object.assign(ally,{level:15,troops:1350});
  Object.assign(game.battleDefenders(to)[0],{level:15,troops:1550});
  game.openAttackBattle(home,to,[caster,ally],400,0);
  const b=game.battle,[u,a]=b.units,v=b.units.find(g=>g.side==='enemy');
  b.weather='晴';
  for(let y=3;y<b.map.height-4;y++)for(let x=3;x<b.map.width-4;x++){
    // The two junior units start away from allies so the UI must explain the lock.
    const points=[{x,y},{x:skill==='fire'?x+1:x-2,y},{x:x+2,y}];
    if(points.some(p=>!['grass','plain','forest'].includes(tileAt(b,p.x,p.y))))continue;
    if(b.units.some(w=>![u,v,a].includes(w) && Math.abs(x-w.x)+Math.abs(y-w.y)<=4))continue;
    [u,a,v].forEach((w,i)=>Object.assign(w,points[i]));
    if(skill==='fire'){
      const forecast=game.battleStrikePreview(u,v,skill);
      if(!forecast || forecast.defeated || forecast.countered)continue;
    }
    checkpoint(game.state);
    const base=BATTLE_SKILLS[skill];
    return {name:u.name,err:skillError(b,u,skill),x:v.x,y:v.y,mp:u.mp,cost:tacticCost(u,base),base:base.cost,
      traits:traitsFor(u).map(t=>['精通 · '+t.name,liveTraitText(t,u)]).flat(),path:fieldStudy[u.fieldPath]};
  }
  throw Error('庐江出征未找到可施计的平地');
}

async function seedSupport(level){
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {GameModel}=await import('/src/game/GameModel.js');
  const {checkpoint}=await import('/src/game/SaveStore.js');
  const {tileAt,skillError}=await import('/src/game/BattleCore.js');
  const g=new GameModel(await loadCatalog(),2,'刘备',208);
  const home=g.ownedCities().find(c=>g.generals(c.id).some(o=>o.name==='孙乾'));
  const group=['孙乾','关羽'].map(name=>g.generals(home.id).find(o=>o.name===name));
  group[0].level=level;
  group.forEach(u=>u.troops=500);
  const city=g.expeditionTargets(home).find(c=>c.owner&&g.battleDefenders(c).length);
  g.openAttackBattle(home,city,group,400,0);
  const b=g.battle,[sun,guan]=b.units,enemy=b.units.find(u=>u.side==='enemy');
  for(let y=3;y<b.map.height-4;y++)for(let x=3;x<b.map.width-4;x++){
    if([0,1,2].some(i=>!['grass','plain','forest'].includes(tileAt(b,x+i,y))))continue;
    if(b.units.some(u=>![sun,guan,enemy].includes(u)&&Math.abs(x-u.x)+Math.abs(y-u.y)<=4))continue;
    [sun,guan,enemy].forEach((u,i)=>Object.assign(u,{x:x+i,y}));
    if(skillError(b,sun,'ward',guan))continue;
    checkpoint(g.state);
    return {x:guan.x,y:guan.y,mp:sun.mp,note:g.battleStrikePreview(guan,enemy).note};
  }
  throw Error('没有可用的相邻支援位置');
}

async function inView(locator){
  await locator.waitFor({state:'visible'});
  const result=await locator.evaluate(el=>{
    const {top,bottom,left,right}=el.getBoundingClientRect();
    return {top,bottom,left,right,w:innerWidth,h:innerHeight,overflow:el.scrollWidth-el.clientWidth};
  });
  const {top,bottom,left,right,w,h,overflow}=result;
  assert.ok(top>=-1 && bottom<=h+1 && left>=-1 && right<=w+1 && overflow<=1,JSON.stringify(result));
}

async function run(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/特效中断|交互失败|绘制失败|保存失败/.test(m.text()))errors.push(m.text())});
  page.setDefaultTimeout(12000);
  const shot=tag=>page.screenshot({path:out+'/'+width+'-'+tag+'.png'});
  const action=(name,id)=>page.locator('[data-action="'+name+'"]'+(id?'[data-id="'+id+'"]':''));
  const load=async()=>{
    await page.reload();
    await page.locator('[data-action=load-slot][data-slot="0"]').tap();
    await page.locator('.jade-viewport').waitFor();
  };
  const inspect=async id=>{
    await action('battle-skill-info',id).tap();
    const dialog=page.locator('.battle-skill-dialog');
    await inView(dialog);
    await inView(dialog.locator('[data-action="battle-skill-info-close"]'));
    const content=dialog.locator('.skill-info-details');
    if(id==='fire'){
      const cost=content.locator('div').filter({hasText:'消耗'}).filter({hasText:'原需'}).locator('dd');
      await cost.scrollIntoViewIfNeeded();
      assert.match(await cost.innerText(),/火计[^。]*4 点/);
    }else{
      await dialog.locator('.battle-skill-unavailable').scrollIntoViewIfNeeded();
    }
    await shot(id);
    const text=await dialog.innerText();
    await dialog.locator('[data-action="battle-skill-info-close"]').tap();
    await dialog.waitFor({state:'hidden'});
    return text;
  };
  try{
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    const scene=await page.evaluate(seed,'fire');
    assert.deepEqual([scene.name,scene.base,scene.cost,scene.err],['周瑜',15,11,null]);
    await load();
    const trigger=action('branch-info'),panel=page.locator('#branch-panel');
    assert.equal(await page.locator('.battle-detail-name h2').innerText(),scene.name);
    assert.equal(await page.locator('.battle-unit-detail .battle-level').innerText(),'Lv.25');
    await trigger.tap();
    await inView(panel);
    assert.equal(await trigger.getAttribute('aria-expanded'),'true');
    const details=await panel.innerText();
    for(const value of ['神射兵','远狙','战法联动','百战',...scene.traits,...scene.path])
      assert.ok(details.includes(value),'战场详情缺少 '+value);
    await shot('traits');
    await panel.locator('p').last().scrollIntoViewIfNeeded();
    await inView(panel.locator('p').last());
    await shot('study');
    await action('branch-close').tap();
    assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    await trigger.tap();
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'hidden'});
    await action('battle-skill-open').tap();
    const pick=action('battle-skill-pick','fire');
    assert.ok((await pick.innerText()).includes(scene.cost+' 计谋点'));
    const text=await inspect('fire');
    // 现行四维战斗不再随机判失败，但被敌方阵法反制仍扣点和行动。
    assert.doesNotMatch(text,/失败也会消耗/);
    for(const key of ['11 计谋点及本回合行动','原需 15 点','火计','少耗 4 点','最低 2 点','按谋攻与谋防结算','被鹰视狼顾反制时，仍消耗计谋点和本回合行动'])
      assert.ok(text.includes(key),'火攻说明缺少 '+key);
    await pick.tap();
    const target=async(cell=scene)=>{
      const p=await page.locator('.jade-viewport').evaluate((el,cell)=>{
        const screen=el.jadeLayer.camera.project(cell),box=el.getBoundingClientRect();
        return {x:box.left+screen.x,y:box.top+screen.y};
      },{x:cell.x,y:cell.y});
      await page.touchscreen.tap(p.x,p.y);
    };
    const forecast=page.locator('.battle-forecast');
    await target();
    await inView(forecast);
    assert.deepEqual(await forecast.locator('.battle-forecast-matchup .battle-level').allTextContents(),['Lv.25','Lv.15']);
    assert.match(await forecast.innerText(),/消耗\s+11 点/);
    await action('battle-preview-cancel').tap();
    await forecast.waitFor({state:'hidden'});
    await target();
    await inView(forecast);
    await shot('preview');
    await action('battle-preview-confirm').tap();
    await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.units[0]?.acted));
    await page.locator('[data-action=battle-skill-open]:enabled').waitFor();
    await load();
    const saved=await page.evaluate(async()=>{
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      const u=readCheckpoint().state.battle.units[0];
      return [u.name,u.mp,u.acted,u.fieldPath,u.mastery,u.potential,u.branch];
    });
    assert.deepEqual(saved,['周瑜',scene.mp-11,true,'strategy',undefined,undefined,'marksman']);
    for(const skill of ['trap','volley']){
      const junior=await page.evaluate(seed,skill);
      assert.equal(junior.err,'须与未受混乱或石化的异兵种友军相邻');
      await load();
      assert.equal(await page.locator('.battle-detail-name h2').innerText(),junior.name);
      await action('battle-skill-open').tap();
      const option=action('battle-skill-pick',skill);
      assert.ok(await option.isDisabled());
      assert.ok((await option.innerText()).includes(junior.err));
      const rule=await inspect(skill);
      assert.ok(rule.includes(junior.err));
      assert.match(rule,/未受混乱或石化的异兵种友军相邻/);
      assert.match(rule,/城墙阻断/);
      assert.match(rule,skill==='trap'?/未满 6 级[\s\S]*已定身或有奇门/:/上岸后/);
      await action('battle-skill-close').tap();
    }
    for(const level of [1,5,15]){
      const ally=await page.evaluate(seedSupport,level);
      await load();
      const cost=level>=15?2:3;
      const summary=page.locator('.battle-talent-names');
      assert.equal(await summary.innerText(),level<5?'解厄':'解厄 · 激励三军');
      assert.equal(ally.note.includes('孙乾·激励三军 +6%'),level>=5);
      await trigger.tap();
      assert.equal((await panel.innerText()).includes('5 级解锁 · 激励三军'),level<5);
      assert.equal((await panel.innerText()).includes('关羽 · 激励三军 +6%'),level>=5);
      assert.ok((await panel.innerText()).includes('实耗 '+cost+' 点'));
      await shot('support-'+level);
      await action('branch-close').tap();
      await action('battle-skill-open').tap();
      assert.match(await action('battle-skill-pick','ward').innerText(),new RegExp(cost+' 计谋点'));
      await action('battle-skill-pick','ward').tap();
      await target(ally);
      await inView(forecast);
      assert.match(await forecast.innerText(),new RegExp('消耗\\s+'+cost+' 点'));
      await action('battle-preview-confirm').tap();
      await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.units[0]?.acted));
      await load();
      const spent=await page.evaluate(async()=>(await import('/src/game/SaveStore.js')).readCheckpoint().state.battle.units[0].mp);
      assert.equal(spent,ally.mp-cost);
      assert.equal(await page.locator('.battle-detail-name h2').innerText(),'关羽');
      const support=page.locator('.battle-detail-context .battle-support');
      if(level>=5)assert.equal(await support.innerText(),'激励三军 +6%（孙乾）');
      else assert.equal(await support.count(),0);
      await shot('ally-'+level);
    }
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,'天赋、百战、进阶、火攻 15 → 11、触屏预览与取消、施计扣点重载、陷阱及飞矢、激励三军和奇门 3 → 2 通过');
  }catch(e){
    console.error(width+'×'+height,errors);
    await shot('failure');
    throw e;
  }finally{await page.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const [width,height] of [[320,568],[390,844],[844,390]])await run(browser,width,height);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
