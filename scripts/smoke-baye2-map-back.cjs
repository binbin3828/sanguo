// NODE_PATH=<playwright node_modules> GAME_URL=http://127.0.0.1:8317/ node scripts/smoke-baye2-map-back.cjs
// Set APK=/path/to/game.apk to use packaged assets instead of GAME_URL.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {mkdirSync,writeFileSync}=require('node:fs');
const {archive,mount,root}=require('./apk-mount.cjs');
const url=process.env.APK?root+'index.html':process.env.GAME_URL||'http://127.0.0.1:8080/';
const output=process.env.SCREEN || 'test-results/map-back61/'+(process.env.APK?'apk':'web');
mkdirSync(output,{recursive:true});

async function seed(ruler){
  const {GameModel}=await import('./src/game/GameModel.js');
  const {loadCatalog}=await import('./src/game/GameData.js');
  const {checkpoint}=await import('./src/game/SaveStore.js');
  const game=new GameModel(await loadCatalog(),2,ruler,53);
  checkpoint(game.state);
  return game.cities.find(c=>c.name==='庐江').id;
}

async function calendar(){
  const {readCheckpoint}=await import('./src/game/SaveStore.js');
  const {year,month,worldHistory,pendingMonth}=readCheckpoint().state;
  return [year,month,worldHistory.length,!!pendingMonth];
}

async function run(browser,zip,[name,ruler,test]){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,
    isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(6500);
  const errors=[],trace=[];
  page.on('pageerror',e=>errors.push(e.stack||e.message));
  page.on('console',m=>{if(/交互失败|Uncaught|Exception/.test(m.text()))errors.push(m.text());});
  const loc=s=>page.locator(s);
  const tap=async s=>{trace.push(s);await loc(s).tap();};
  const back=async key=>{
    trace.push(key);
    if(key==='Escape')await page.keyboard.press(key);
    else assert.equal(await page.evaluate(()=>window.bayeBack()),true,'硬件返回未被处理');
  };
  const shot=label=>page.screenshot({path:`${output}/${name}-${label}.png`});
  const map=async city=>{
    assert.equal(await loc('dialog[open],.command-overlay,.order-overlay,.jw-map-orders').count(),0,'未回到地图');
    assert.equal(await loc('.map-city.selected').getAttribute('data-city'),city);
    assert.equal(await loc('.play-city-main strong').innerText(),city);
    assert.ok(await loc('.play-footer:not([inert])').isVisible());
  };
  try{
    if(zip)await mount(page,zip,errors);
    await page.goto(url);
    const target=await page.evaluate(seed,ruler);
    await page.reload();
    await tap('[data-action=load-slot][data-slot="0"]');
    await loc('.play-city-main').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await map(ruler==='曹操'?'北平':'江夏');
    await test({page,loc,tap,back,map,shot,target,trace});
  }catch(e){
    errors.push(e.stack||String(e));
    await shot('failure').catch(()=>{});
  }finally{
    await page.close();
  }
  console.log(errors.length?'FAIL':'PASS',name,errors.join('\n'));
  return {name,errors,trace};
}

async function month({page,loc,tap,map,shot,trace},gesture){
  const before=[208,1,0,false],after=[208,2,1,false];
  assert.deepEqual(await page.evaluate(calendar),before);
  const start=loc('[data-action=month]');
  const dialog=loc('.month-end-dialog[open]');
  if(gesture){
    // Use viewport coordinates twice: the original button disappears after tap one.
    await page.evaluate(()=>{
      window.auditInputs=[];
      for(const type of ['pointerdown','click'])document.addEventListener(type,e=>{
        if(e.isTrusted)window.auditInputs.push([type,e.clientX,e.clientY,e.timeStamp,e.target.closest('[data-action]')?.dataset.action]);
      },true);
    });
    const box=await start.boundingBox();
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
    if(gesture==='mouse')await page.mouse.dblclick(x,y);
    else{
      await page.touchscreen.tap(x,y);
      await page.touchscreen.tap(x,y);
    }
    const inputs=await page.evaluate(()=>window.auditInputs);
    trace.push(inputs);
    const downs=inputs.filter(e=>e[0]==='pointerdown');
    assert.equal(downs.length,2,'必须实际送达两次按下');
    assert.equal(downs[0][4],'month');
    assert.deepEqual(downs[1].slice(1,3),downs[0].slice(1,3));
  }else await tap('[data-action=month]');
  // Allow the opening gesture guard to expire before a deliberate confirmation.
  await page.waitForTimeout(1000);
  const interim=await page.evaluate(calendar);
  trace.push({interim});
  assert.deepEqual(interim,before,'确认前不得结月或产生月报');
  assert.ok(await dialog.isVisible(),'应停留在月末确认页');
  assert.equal(await loc('.dispatch-report[open]').count(),0);
  // A rectangular inset shadow is clipped away at the four diagonal edges.
  const frame=button=>{
    const layer=(node,pseudo)=>{
      const s=getComputedStyle(node,pseudo);
      return [s.display!=='none',s.clipPath,s.backgroundColor,s.backgroundImage,s.boxShadow];
    };
    return [layer(button),layer(button,'::before'),layer(button,'::after'),
      layer(button.querySelector('.campaign-key-copy'),'::before')];
  };
  const reference=await start.evaluate(frame);
  assert.ok(reference.every(([visible,clip])=>visible && clip.startsWith('polygon(')));
  assert.deepEqual(await dialog.locator('[data-action=confirm-month]').evaluate(frame),reference,
    '确认结束本月应完整保留地图主按钮的四层切角');
  await shot('preview');
  await tap('.month-end-dialog[open] [data-action=confirm-month]');
  const report=loc('.month-dispatch[open]');
  await report.waitFor();
  const confirmed=await page.evaluate(calendar);
  trace.push({confirmed});
  assert.deepEqual(confirmed,after,'正常确认只结算一次');
  if(await report.locator('.aud-auto').innerText()==='暂停')await tap('.month-dispatch[open] .aud-auto');
  for(let i=0;i<200 && await report.isVisible();i++)await tap('.month-dispatch[open] .aud-next');
  assert.equal(await report.count(),0,'月报应已关闭');
  const petition=loc('.sg-court[open]');
  assert.equal(await petition.locator('h2').innerText(),'受封为王');
  await shot('king');
  if(gesture==='mouse')await page.keyboard.press('Escape');
  else await tap('[data-action=defer-court]');
  assert.equal(await petition.count(),0);
  const closed=await page.evaluate(calendar);
  trace.push({closed,city:await loc('.map-city.selected').getAttribute('data-city')});
  assert.deepEqual(closed,after,'月报关闭时不可再次结算');
  await shot('closed');
  if(!gesture)await map('北平');
}

async function foreign({loc,tap,back,map,shot,target}){
  await tap('[data-action=open-map-panel][data-id=enemies]');
  await tap(`dialog[open] [data-action=inspect-city][data-id="${target}"]`);
  await tap('[data-action=city-tab][data-id=orders]');
  const file=async()=>{
    const title=await loc('#command-title').innerText();
    assert.equal(title,'城池详情',`应直接回到庐江详情，实际页面：${title}`);
    assert.match(await loc('[data-command-group=city] .command-head').innerText(),/庐江/);
    assert.equal(await loc('[data-action=city-tab][data-id=orders]').getAttribute('aria-pressed'),'true');
  };
  await file();
  await tap('.command-body [data-action=open-embassy]');
  const profile=async()=>{
    assert.match(await loc('.command-head').innerText(),/孙权/);
    assert.equal(await loc('[data-action=scout-foreign]').getAttribute('data-id'),String(target),'外交侦察应保留庐江');
  };
  await shot('profile');
  await profile();
  await tap('[data-action=scout-foreign]');
  assert.match(await loc('[data-order-type=scout] .order-dialog-head').innerText(),/江夏\s*→\s*庐江/);
  await shot('scout');
  await back('hardware');
  await profile();
  await back('Escape');
  await file();
  await back('hardware');
  assert.ok(await loc('.world-map-dialog[open][data-panel=enemies]').isVisible());
  await back('Escape');
  await map('江夏');
}

async function roster({loc,tap,back,map,shot}){
  const personnel='.edict-book[data-chapter=personnel]';
  await tap('.play-command-grid [data-id=personnel]');
  for(let i=0;i<3;i++){
    await tap(`${personnel} [data-action=city-tab][data-id=officers]`);
    assert.ok(await loc('[data-command-group=city] [data-id=officers][aria-pressed=true]').isVisible());
    await tap('.strategy-command-dock [data-action=open-command][data-id=personnel]');
    assert.match(await loc(`${personnel} #command-title`).innerText(),/江夏 · 人事/);
  }
  await tap(`${personnel} [data-action=city-tab][data-id=officers]`);
  await shot('roster');
  await back('hardware');
  if(await loc(personnel).isVisible())await back('Escape');
  await map('江夏');
}

async function modal({loc,tap,back,map,shot},action,selector,key){
  await tap('.play-command-grid [data-id=military]');
  await tap('[data-action=start-map-order][data-id=scout]');
  const picker=loc('.jw-map-orders .task-head');
  const title=await picker.innerText();
  assert.match(title,/选择侦察城[\s\S]*江夏侦察/);
  await tap('.play-menu summary');
  await tap(`.play-menu [data-action=${action}]`);
  await loc(selector+'[open]').waitFor();
  await shot('dialog');
  await back(key);
  await loc(selector+'[open]').waitFor({state:'hidden'});
  assert.equal(await loc('dialog[open]').count(),0);
  assert.ok(await picker.isVisible(),`${key} 关闭 ${action} 时误退侦察选城`);
  assert.equal(await picker.innerText(),title);
  await tap('[data-action=cancel-map-order]');
  assert.ok(await loc('.edict-book[data-chapter=military]').isVisible());
  await back('hardware');
  await map('江夏');
}

(async()=>{
  const cases=[
    ['double-touch','曹操',ctx=>month(ctx,'touch')],
    ['double-mouse','曹操',ctx=>month(ctx,'mouse')],
    ['month-city','曹操',month],
    ['foreign','刘备',foreign],
    ['roster','刘备',roster]
  ];
  for(const [action,selector] of [['open-game-help','.play-help-dialog'],['gallery59','.rv-dialog']]){
    for(const key of ['Escape','hardware'])cases.push([`${action}-${key}`,'刘备',ctx=>modal(ctx,action,selector,key)]);
  }
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const zip=process.env.APK?archive(process.env.APK):null;
  const results=[];
  try{
    for(const row of cases){
      if(process.env.ONLY&&!process.env.ONLY.split(',').includes(row[0]))continue;
      results.push(await run(browser,zip,row));
      writeFileSync(output+'/results.json',JSON.stringify(results,null,2));
    }
    assert.ok(results.length,'ONLY 未匹配任何用例');
    const failed=results.filter(r=>r.errors.length);
    console.log(`${results.length-failed.length}/${results.length} passed`,output);
    if(failed.length)process.exitCode=1;
  }finally{zip?.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
