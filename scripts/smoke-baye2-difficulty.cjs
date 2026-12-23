// Open the actual game with mobile touch input. Setup for the battle report
// uses a separate in-memory campaign, played from order to settlement.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {archive,mount,root}=require('./apk-mount.cjs');
const out=process.env.SCREEN || 'test-results/round56/ui';
const zip=process.argv[2]?archive(process.argv[2]):null;
const url=zip?root+'index.html':process.env.GAME_URL || 'http://127.0.0.1:8080/';
const levels={novice:'初入乱世',standard:'群雄逐鹿',veteran:'诸侯争霸',expert:'乱世枭雄'};
const scenarios=[
  [320,568,0,'曹操','novice'],[360,800,1,'张绣','standard'],[390,844,2,'刘备','veteran'],
  [430,932,3,'曹丕','expert'],[568,320,2,'刘备','expert'],[844,390,0,'公孙度','standard'],
  [1280,800,3,'刘禅','veteran'],[375,812,1,'曹操','standard'],[393,852,3,'公孙康','novice'],
  [360,740,0,'刘焉','standard'],[412,915,0,'张邈','novice'],[740,360,1,'张邈','standard']
];
fs.mkdirSync(out,{recursive:true});
async function exercise(browser,[width,height,scenario,ruler,id]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
  page.on('console',m=>{if(/交互失败|绘制失败/.test(m.text()))errors.push(m.text());});
  const find=selector=>page.locator(selector).first();
  const tap=selector=>find(selector).tap();
  const action=(name,id)=>tap('[data-action="'+name+'"]'+(id==null?'':'[data-id="'+id+'"]'));
  const back=async()=>assert.ok(await page.evaluate(()=>window.bayeBack()));
  const text=selector=>find(selector).innerText();
  const name=levels[id];
  const shot=async label=>{
    await page.evaluate(()=>document.fonts.ready);
    const problems=await page.evaluate(()=>{
      const bad=[];
      const root=document.querySelector('dialog[open],.save-overlay')||document.querySelector('main.jade-opening,.jade-welcome,.play-menu[open]');
      if(!root)return bad;
      for(const e of root.querySelectorAll('.df-choices button,.df-dock,.df-peace,.df-open,.df-title,.df-heading,.df-assessment,.df-scroll,.jade-key,.jade-tale,.jade-chosen,.jade-sky,.df-growth,.df-growth dt,.df-growth dd,.play-menu-panel button,.save-slot,.save-slot-info,.jade-scroll,.df-sheet footer button')){
        if(!e.clientWidth)continue;
        if(e.scrollWidth>e.clientWidth+2)bad.push('横向溢出 '+e.className+' '+e.innerText);
        if(e.matches('button') && e.scrollHeight>e.clientHeight+2)bad.push('按钮文字截断 '+e.innerText);
        if(e.matches('.df-open,.df-choices button,.jade-key,.df-sheet footer button,.jade-tale')){
          const r=e.getBoundingClientRect();
          if(e.matches('.jade-tale')){
            const list=e.parentElement.getBoundingClientRect();
            if(r.top<list.top||r.bottom>list.bottom)continue;
          }
          if(r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1)bad.push('屏幕外 '+e.innerText);
          if(!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))bad.push('遮挡 '+e.innerText);
        }
      }
      return bad;
    });
    await page.screenshot({path:out+'/'+width+'-'+label+'.png'});
    assert.deepEqual(problems,[],width+' '+label+' '+JSON.stringify(problems));
    assert.deepEqual(errors,[]);
  };
  try{
    if(zip)await mount(page,zip,errors);
    await page.goto(url);
    await action('new');
    const chooseLevel=async choice=>{
      await action('open-difficulty');
      assert.equal(await page.locator('[data-df-preview]').count(),4);
      await tap('[data-df-preview][data-id='+choice+']');
      await tap('[data-df-confirm]');
    };
    assert.equal(await find('.df-dock').getAttribute('data-id'),'standard');
    for(const choice of Object.keys(levels)){
      await chooseLevel(choice);
      assert.equal(await find('.df-dock').getAttribute('data-id'),choice);
    }
    await chooseLevel(id);
    await action('scenario',scenario);
    await shot('tales');
    await action('open-difficulty');
    const other=id==='novice'?'expert':'novice';
    await tap('[data-df-preview][data-id='+other+']');
    assert.equal(await text('.df-heading h3'),levels[other]);
    await back();
    assert.equal(await find('.df-dock').getAttribute('data-id'),id);
    await action('rulers');
    assert.ok(await find('[data-action=start]').isDisabled());
    await tap('[data-ruler="'+ruler+'"]');
    const expected=await page.evaluate(async({scenario,ruler})=>{
      const {loadCatalog}=await import('./src/game/GameData.js');
      const {openingRisk}=await import('./src/game/Difficulty.js');
      return openingRisk((await loadCatalog()).scenarios[scenario],ruler);
    },{scenario,ruler});
    assert.ok((await text('.df-open')).includes(expected.label));
    assert.ok((await text('.df-open')).includes(name));
    await shot('rulers');
    await action('opening-detail');
    assert.ok((await text('.jade-faction-detail[open] .df-assessment')).includes(expected.advice));
    await shot('faction');
    await page.keyboard.press('Escape');
    await find('.jade-faction-detail').waitFor({state:'hidden'});
    await action('open-difficulty');
    assert.equal(await text('.df-sheet .df-heading h3'),name);
    assert.equal(await page.locator('.df-rules li').count(),3);
    assert.ok((await text('.df-sheet .df-assessment')).includes(expected.advice));
    await shot('detail');
    if(width===390){
      await page.setViewportSize({width:844,height:390});await shot('rotated');
      await page.setViewportSize({width,height});
    }
    await tap('[data-df-preview][data-id='+other+']');
    await tap('[data-df-confirm]');
    assert.ok((await text('.df-open')).includes(levels[other]));
    await action('scenarios');
    assert.equal(await find('.df-dock').getAttribute('data-id'),other);
    await chooseLevel(id);
    await action('rulers');
    assert.equal(await find('.jade-scroll [aria-pressed=true]').getAttribute('data-ruler'),ruler);
    await action('start');
    await tap('.play-menu summary');
    assert.ok((await text('[data-action=open-difficulty]')).includes(name));
    await shot('options');
    await action('open-difficulty');
    assert.equal(await text('.df-sheet[open] .df-heading h3'),name);
    assert.equal(await page.locator('.df-sheet[open] [data-df-preview]').count(),0);
    assert.ok((await text('.df-sheet[open] .df-assessment p')).length>5);
    await shot('guide');
    if(['张邈','刘焉'].includes(ruler)){
      assert.match(expected.advice,/空城/);
      assert.equal(await page.locator('[data-df-peace]').count(),0);
      const hint=await text('.df-sheet[open] .df-assessment p');
      assert.match(hint,/空城/);
      assert.doesNotMatch(hint,/求和|侦察|停战/);
      await tap('[data-df-confirm]');
    }else if(scenario===1 && ruler==='曹操'){
      assert.match(await text('.df-sheet[open] .df-assessment p'),/2 家邻国/);
      assert.match(await text('[data-df-peace]'),/与吕布议和/);
      await tap('[data-df-peace]');
      await action('embassy-dispatch');
      assert.match(await text('.fo-letter'),/停战/);
      await action('close-command');
      await tap('.play-menu summary');
      await action('open-difficulty');
      assert.match(await text('.df-sheet[open] .df-assessment p'),/侦察.*空城/);
      assert.doesNotMatch(await text('.df-sheet[open]'),/与吕布议和/);
      await tap('[data-df-confirm]');
    }else if(width===393){
      assert.match(await text('[data-df-peace]'),/议和/);
      await tap('[data-df-peace]');
      assert.equal(await text('[data-action=embassy-dispatch]'),'确认遣使');
      await shot('truce');
      await action('close-command');
      assert.equal(await page.locator('.command-overlay').count(),0);
      await tap('.play-menu summary');
      await action('open-difficulty');
      await tap('[data-df-peace]');
      assert.equal(await text('[data-action=embassy-back]'),'返回修改');
      await action('embassy-back');
      assert.equal(await text('[data-action=embassy-back]'),'返回地图');
      await back();
      assert.equal(await page.locator('.command-overlay').count(),0);
    }else await tap('[data-df-confirm]');
    await tap('.play-menu summary');
    await action('save');
    await action('save-slot');
    await tap('.play-menu summary');
    await action('save');
    assert.ok((await text('.save-slot-info')).includes(name));
    await shot('save');
    const slot=await page.evaluate(async()=>{
      const {readSlot}=await import('./src/game/SaveStore.js');
      const {difficulty,scenarioId,player,random}=readSlot(1).state;
      return {difficulty,scenarioId,player,random};
    });
    assert.deepEqual([slot.difficulty,slot.scenarioId,slot.player],[id,scenario,ruler]);
    await action('close-saves');
    await page.reload();
    assert.ok((await text('[data-action=load-slot]')).includes(name));
    await shot('continue');
    await action('open-saves');
    assert.ok((await text('.save-slot-info')).includes(name));
    await tap('.save-slot [data-action=load-slot]');
    await tap('.play-menu summary');
    await action('open-difficulty');
    assert.equal(await text('.df-sheet[open] .df-heading h3'),name);
    await page.keyboard.press('Escape');
    await find('.df-sheet[open]').waitFor({state:'detached'});
    await tap('.play-menu summary');
    await action('return-scenarios');
    await action('confirm-scenarios');
    assert.equal(await find('.df-dock').getAttribute('data-id'),'standard');
    const saved=await page.evaluate(async()=>{
      const {readCheckpoint}=await import('./src/game/SaveStore.js');
      const {difficulty,random}=readCheckpoint().state;
      return {difficulty,random};
    });
    assert.deepEqual(saved,{difficulty:id,random:slot.random});
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,scenario,ruler,name,expected.label,'四档切换、取消、难度保留、势力详情、局中建议、存读档和新局重置通过');
  }catch(e){
    await page.screenshot({path:out+'/'+width+'-failure.png'});
    console.error(width,errors);throw e;
  }finally{await page.close();}
}

async function report(browser,width,height){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  try{
    if(zip)await mount(p,zip,errors);
    await p.goto(url);
    const growth=await p.evaluate(async()=>{
      const {GameModel}=await import('./src/game/GameModel.js');
      const {loadCatalog}=await import('./src/game/GameData.js');
      const {checkpoint}=await import('./src/game/SaveStore.js');
      const {createBattleRun}=await import('./src/game/BattleSimulation.js');
      const game=new GameModel(await loadCatalog(),2,'刘备',5601,'veteran');
      const home=game.cities.find(c=>c.name==='江夏'),city=game.cities.find(c=>c.name==='襄阳');
      const people=['赵云','关羽','张飞','诸葛亮'].map(name=>home.generals.find(g=>g.name===name));
      for(const [i,g] of people.entries())Object.assign(g,{troops:900,level:i===0?11:2,experience:0});
      for(const [i,g] of game.battleDefenders(city).entries())g.troops=i?0:1200;
      home.food=city.food=2300;
      game.orderExpedition(home,city,people,950);
      game.runAI=()=>{};
      game.endMonth();
      if(!game.battle)throw Error('战斗未开始');
      const run=createBattleRun(game);
      while(!run.finished)run.step();
      if(!game.state.lastBattleReport?.growth?.length)throw Error('没有有效参战者');
      checkpoint(game.state);
      return game.state.lastBattleReport.growth;
    });
    await p.reload();
    await p.locator('[data-action=load-slot]').first().tap();
    const sheet=p.locator('.dispatch-report[open] .df-growth');
    await sheet.locator('summary').tap();
    const rows=sheet.locator('dl>div');
    assert.equal(await rows.count(),growth.length);
    assert.ok(growth.some(g=>g.mentoring===12));
    for(const [index,item] of growth.entries()){
      const row=rows.nth(index);
      assert.equal(await row.locator('dt').innerText(),item.name);
      const expected=(item.mentoring===item.amount?'随军':'经验')+' +'+item.amount;
      assert.equal(await row.locator('dd span').innerText(),expected);
      if(item.mentoring && item.mentoring<item.amount)
        assert.equal(await row.locator('dd small').innerText(),'含随军 '+item.mentoring);
      assert.equal(await row.locator('dd').last().innerText(),(item.to>item.from?item.from+' → ':'')+item.to+' 级');
    }
    assert.ok(await sheet.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await sheet.evaluate(e=>e.scrollIntoView({block:'center'}));
    await p.screenshot({path:out+'/'+width+'-growth.png'});
    await sheet.locator('summary').tap();
    assert.equal(await sheet.getAttribute('open'),null);
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,'月末实战、战报恢复和历练逐将核对通过',JSON.stringify(growth));
  }finally{await p.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const config of scenarios)if(!process.env.WIDTH || +process.env.WIDTH===config[0]){
      if(!process.env.GROWTH_ONLY)await exercise(browser,config);
      if([320,390,430,844].includes(config[0]))await report(browser,...config.slice(0,2));
    }
  }finally{zip?.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
