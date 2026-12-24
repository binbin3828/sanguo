// Real checkpoint, map and controls. No hooks into the main UI's state.
// GAME_URL=http://127.0.0.1:8080/ NODE_PATH=<playwright node_modules> node scripts/smoke-baye2-map.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {mkdirSync,writeFileSync}=require('node:fs');
const {archive,mount,root}=require('./apk-mount.cjs');
const output=process.env.SCREEN || 'test-results/map61';
const url=process.env.APK?root+'index.html':process.env.GAME_URL||'http://127.0.0.1:8080/';
mkdirSync(output,{recursive:true});

async function scenario({ruler,mode,light}){
  const {GameModel}=await import('./src/game/GameModel.js');
  const {loadCatalog}=await import('./src/game/GameData.js');
  const {checkpoint}=await import('./src/game/SaveStore.js');
  const {monthIndex}=await import('./src/game/Recovery.js');
  const {proposeAI,answerEnvoy}=await import('./src/game/Diplomacy.js');
  const game=new GameModel(await loadCatalog(),2,ruler,53);
  const own=game.ownedCities();
  const city=name=>game.cities.find(c=>c.name===name);
  const first=own[0];
  const enemy=city('寿春');
  const other=own[1];
  const officer=game.generals(first.id)[0];
  const data={count:own.length,first:first.name,id:first.id,next:other?.name,officer:officer.name,
    intel:enemy.id,neutral:game.expeditionTargets(first).find(c=>!c.owner)?.name};
  if(mode==='chores'||mode==='edge'){
    first.food=0;
    if(mode==='edge')Object.assign(first,{calamity:'flood',famine:true});
    first.money=12000;
    other.calamity='flood';
    other.money=2000;
    for(const [from,kind] of [['刘备','truce'],['曹操','gift']]){
      if(!proposeAI(game,{kind,from,to:ruler},[]))throw Error('生成国书失败');
    }
    const letter=game.state.diplomacy.inbox.find(l=>l.from==='刘备');
    letter.until=monthIndex(game.state)+1;
    letter.month=letter.until-3;
    officer.level=5;
    data.disaster=other.id;
    data.letter=letter.id;
    data.student=officer.id;
  }
  if(mode==='stale'){
    const record=game.recordCityIntel(enemy);
    record.year--;
    data.report=record.totalTroops;
    enemy.troops+=113;
  }
  if(mode==='alliance'||mode==='truce'){
    if(!proposeAI(game,{kind:mode,from:enemy.owner,to:ruler},[]))throw Error('生成盟约失败');
    answerEnvoy(game,game.state.diplomacy.inbox[0].id,true);
  }
  if(mode==='poor'){
    first.calamity='drought';
    first.food=first.money=0;
    for(const g of game.generals(first.id))g.stamina=0;
  }
  if(mode==='large'){
    own.at(-1).calamity='flood';
    own.at(-1).food=0;
    data.end=own.at(-1).name;
  }
  if(mode==='stamp'||mode==='grain'){
    const {assignPolicy}=await import('./src/game/Governance.js');
    assignPolicy(game,first.id,{enabled:false,paused:false,recruit:false,routeId:mode==='grain'?other.id:null});
  }
  checkpoint(game.state);
  if(light){
    localStorage.setItem('sanguo-baye2-presentation',JSON.stringify({quality:'light',pace:'skip',music:0,sound:0,intro:false}));
    localStorage.setItem('sanguo-baye2-sound-effects','off');
  }
  return data;
}

async function inventory(){
  const {readCheckpoint}=await import('./src/game/SaveStore.js');
  window.bayeSuspend();
  window.bayeResume();
  const s=readCheckpoint().state;
  return {months:s.worldHistory.length,year:s.year,month:s.month,random:s.random,
    cities:s.cities.map(c=>[c.id,c.owner,c.food,c.money,c.farming,c.domesticDelegation,c.calamity]),
    orders:s.orders.filter(o=>!o.ai).map(o=>[o.type,o.cityId,o.targetId,o.personId,o.cargo]),letters:s.diplomacy.inbox.map(l=>l.from),
    pending:!!s.pendingMonth};
}

async function layout(){
  const doc=document.documentElement;
  const problems=[];
  if(doc.scrollWidth>innerWidth+1 || doc.scrollHeight>innerHeight+1)problems.push(`page ${doc.scrollWidth}x${doc.scrollHeight}`);
  const scope=document.querySelector('dialog[open]') || document.querySelector('.command-overlay,.order-overlay,.play-menu[open]') || document;
  const fixed='.play-footer,.play-header,.play-city-card,.cp-reign,.cp-switch,.cp-tabs,.strategy-sheet-actions,.task-head,.world-map-tools,.month-end-actions,.edict-book footer';
  for(const e of scope.querySelectorAll(fixed+',.command-body,.strategy-order-scroll,.month-end-body,.edict-actions,.world-panel-content,.cp-entry,.cp-strip dd,.cp-heading,.cp-link,.cp-note,.cp-alert,.world-city-hints button,.cp-world-grid button,.play-menu[open] .play-menu-panel,.play-menu[open] button')){
    if(!e.clientWidth)continue;
    const box=e.getBoundingClientRect();
    const key=e.className||e.textContent.slice(0,22);
    if(e.scrollWidth>e.clientWidth+2||box.left< -1||box.right>innerWidth+1)
      problems.push(`${key}: width ${e.scrollWidth}/${e.clientWidth} at ${box.left.toFixed()}..${box.right.toFixed()}`);
    if(e.matches(fixed+',.play-menu-panel') && !e.closest('.play-city-dock,.strategy-order-dock') && (box.top< -1||box.bottom>innerHeight+1))
      problems.push(`${key}: y ${box.top.toFixed()}..${box.bottom.toFixed()}`);
  }
  for(const e of scope.querySelectorAll('.task-bar button,.play-footer button,.play-command-grid button,.jw-scale,.jw-layers,.cp-tabs button,.cp-switch button,.world-city-hints button,.ca-open,.cp-tools button,.cp-alert,.month-end-actions button,.strategy-sheet-actions button,.world-map-tools button,.world-city-stat[data-action],.cp-world-grid button,.play-menu[open] button')){
    if(!e.clientWidth)continue;
    const {x,y,width,height}=e.getBoundingClientRect();
    const main=e.matches('.play-footer button,.play-command-grid button,.primary,.month-end-actions button');
    if(width<43.9||height<(main?47.9:43.9))problems.push(`${e.textContent.trim()}: ${width.toFixed(1)}x${height.toFixed(1)}`);
    if(e.closest('.play-footer,.month-end-actions,.play-command-grid,.cp-alert,.play-menu[open]')&&!e.contains(document.elementFromPoint(x+width/2,y+height/2)))problems.push('covered '+e.textContent.trim());
  }
  return {problems,view:[innerWidth,innerHeight],map:document.querySelector('.jade-map-window')?.clientHeight};
}

async function run(browser,zip,key,ruler,mode,width,height,steps,{light=false,safe=false}={}){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,
    serviceWorkers:'block',reducedMotion:light?'reduce':'no-preference'});
  page.setDefaultTimeout(9500);
  const errors=[],trace=[],measurements={};
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('console',m=>{if(/交互失败|Uncaught|Exception/.test(m.text()))errors.push(m.text());});
  const file=output+'/'+key;
  const find=selector=>page.locator(selector).first();
  const click=async selector=>{trace.push(selector);await find(selector).tap();};
  const action=(a,id)=>`[data-action="${a}"]${id==null?'':`[data-id="${id}"]`}:not([inert],[inert] *)`;
  const tap=(a,id)=>click(action(a,id));
  const back=async()=>{trace.push('bayeBack');assert.equal(await page.evaluate(()=>window.bayeBack()),true);};
  const text=sel=>find(sel).innerText();
  const count=sel=>page.locator(sel).count();
  const focused=sel=>page.evaluate(s=>document.activeElement.matches(s),sel);
  const shot=async (name,check=true)=>{
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:file+'-'+name+'.png'});
    const stats=await page.evaluate(layout);
    measurements[name]=stats;
    if(check)errors.push(...stats.problems.map(issue=>name+': '+issue));
  };
  const checkMap=async name=>assert.equal(await find('.map-city.selected').getAttribute('data-city'),name);
  const marked=(tab,id)=>find(action(tab,id)).getAttribute('aria-pressed');
  const active=async (tab,id)=>assert.equal(await marked(tab,id),'true');
  const group=async name=>assert.equal(await find('.strategy-command-sheet').getAttribute('data-command-group'),String(name));
  const state=()=>page.evaluate(inventory);
  try{
    if(zip)await mount(page,zip,errors);
    await page.goto(url);
    const data=await page.evaluate(scenario,{ruler,mode,light});
    await page.reload();
    await click('[data-action="load-slot"][data-slot="0"]');
    await find('.play-city-main').waitFor();
    if(safe)await page.evaluate(()=>{
      // Replace env() values on the real stylesheet rules rather than resizing
      // a screenshot. These are synthetic insets, not a device notch.
      const apply=rules=>{
        for(const r of rules){
          if(r.cssRules)apply(r.cssRules);
          if(!r.style?.cssText.includes('safe-area-inset'))continue;
          r.style.cssText=r.style.cssText.replaceAll('env(safe-area-inset-top)','36px').replaceAll('env(safe-area-inset-bottom)','28px')
            .replaceAll('env(safe-area-inset-left)','6px').replaceAll('env(safe-area-inset-right)','6px');
        }
      };
      for(const sheet of document.styleSheets)apply(sheet.cssRules);
    });
    if(light){
      assert.equal(await page.locator('html').getAttribute('data-quality'),'light');
      assert.equal(await count('.rq-first'),0);
      assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion:reduce)').matches),true);
      assert.equal(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.target?.closest('.jade-atlas')).length),0);
      assert.equal(await find('[data-action=toggle-sound]').getAttribute('aria-pressed'),'false');
    }
    await checkMap(data.first);
    await shot('map');
    await steps({page,find,click,action,tap,back,text,count,focused,shot,checkMap,active,group,state,data});
    assert.deepEqual(errors,[]);
    console.log(key, '通过',trace.length,'步',data.count,'城');
  }catch(error){
    console.error(key,trace.slice(-4),errors,error.stack);
    console.error((await page.locator('body').innerText()).slice(-440));
    await page.screenshot({path:file+'-failure.png'});
    process.exitCode=1;
  }finally{
    writeFileSync(file+'.json',JSON.stringify({ruler,mode,trace,measurements,errors},null,2)+'\n');
    await page.close();
  }
}

async function inspect({page,find,click,tap,back,text,count,focused,shot,checkMap,active,group,state,data}){
  const before=await state();
  assert.equal(data.first,'建业');
  assert.match(await text('.cp-count'),/5\/38/);
  assert.match(await find('.world-city-owned-hints [data-id=enemies]').getAttribute('aria-label'),/敌城 2.*无主 1/);
  assert.equal(await count('.world-city-stats button'),0);
  assert.equal(await count('.world-city-owned-hints button:not([role=switch])'),4);
  assert.equal(await count('.world-city-owned-hints [role=switch]'),1);
  // A clipped rectangular border loses its diagonal edges. Match the three
  // inset layers of the secondary map keys without grouping their tap targets.
  const frame=node=>[null,'::before','::after'].map(layer=>{
    const style=getComputedStyle(node,layer);
    return [style.clipPath,style.backgroundColor,style.backgroundImage,style.borderWidth,style.content];
  });
  const strip=await find('.world-city-owned-hints').evaluate(frame);
  assert.ok(strip.every(([clip])=>clip.startsWith('polygon(')));
  assert.deepEqual(strip,await find('.play-footer .strategy-footer-key').evaluate(frame),
    '城池操作栏的铜边和四角应与天下按钮一致');
  const side=await find('.play-map>.jw-scale').evaluate(frame);
  assert.deepEqual(side,await find('.play-map>.jw-layers').evaluate(frame),'缩放与图层共用切角金边');
  assert.ok(side.slice(0,2).every(([clip,,,border])=>clip.startsWith('polygon(')&&border==='0px'));
  const flag=await find('.play-header .cp-count').evaluate(frame);
  assert.deepEqual(flag,await find('.play-header .play-icon-button').evaluate(frame),'城池与选项共用旗形双金边');
  assert.ok(flag.every(([clip])=>clip.includes('50% 100%')),'旗面和金线都要延伸到旗尖');
  assert.ok(flag[2][0].startsWith('polygon(evenodd'),'内金线沿旗尖闭合');
  assert.equal(await count('.cp-alert'),0);
  await tap('open-map-panel','ready');
  await active('officer-filter','all');
  assert.doesNotMatch(await text('.command-body .officer-roster'),/待命/);
  assert.equal(await count('[data-action=officer-filter]'),2);
  assert.equal(await count('[data-action=roll-find],[data-action=roll-reset],[data-action=officer-filter][data-id=ready]'),0);
  await tap('roll-sort');
  assert.equal(await text('[data-action=roll-sort]'),'按统率');
  await shot('ready');
  const pane=find('.command-body');
  await pane.evaluate(e=>e.scrollTop=e.scrollHeight);
  const y=await pane.evaluate(e=>e.scrollTop);
  assert.ok(y>0);
  const officer=page.locator('[data-action=view-general]').last();
  const id=await officer.getAttribute('data-id');
  await officer.tap();
  await find('.officer-book[data-command-group=general]').waitFor();
  await back();
  await active('officer-filter','all');
  assert.equal(await text('[data-action=roll-sort]'),'按统率');
  assert.ok(await focused(`[data-action=view-general][data-id="${id}"]`));
  assert.ok(Math.abs(y-await pane.evaluate(e=>e.scrollTop))<=2);
  await back();
  assert.ok(await focused('[data-id=ready]'));
  await click('.play-city-main');
  await active('city-tab','overview');
  assert.equal(await count('.command-body button'),0);
  await click('.cp-policy-mark');
  assert.equal(await count('.cp-governance[open]'),1);
  await shot('overview');
  await tap('step-city','1');
  assert.equal(await text('.cp-city-name strong'),data.next);
  assert.deepEqual(await page.locator('.cp-tabs [data-action=city-tab]').allInnerTexts(),['概况','武将','特色']);
  await tap('city-tab','officers');
  await shot('officers');
  await tap('filter-city');
  assert.equal(await count('[data-action=filter-select]'),12);
  await tap('filter-select','front');
  await active('city-tab','officers');
  await tap('city-tab','atlas');
  await shot('atlas');
  const bottom=await pane.evaluate(e=>{
    const detail=e.querySelector('.ca-detail');
    e.scrollTop=e.scrollHeight;
    const road=detail.querySelector('.ca-road:last-child summary');
    const r=road.getBoundingClientRect();
    return {nested:detail.scrollHeight>detail.clientHeight+1 && getComputedStyle(detail).overflowY==='auto',
      accessible:r.bottom<=e.getBoundingClientRect().bottom+1 && road.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  });
  assert.deepEqual(bottom,{nested:false,accessible:true},'城池特色末尾的道路信息应完整可见');
  assert.equal(await count('[data-command-group=city] .cp-tools'),0);
  await shot('atlas-end');
  await click('.ca-road:last-child summary');
  assert.match(await text('.ca-road[open] p'),/宜用/);
  assert.equal(await count('.ca-road button,.ca-road a'),0);
  await active('city-tab','atlas');
  const viewed=await text('.cp-city-name strong');
  await back();
  await checkMap(viewed);
  await click(`.map-city[data-city="${data.first}"]`);
  await checkMap(data.first);
  await tap('open-map-panel','enemies');
  await shot('neighbors');
  await tap('inspect-city',data.intel);
  assert.match(await text('.command-body'),/兵力未知/);
  await back();
  assert.ok(await focused(`[data-action=inspect-city][data-id="${data.intel}"]`));
  await back();
  await checkMap(data.first);
  await tap('realm-edit',data.id);
  await click('[data-key=enabled]');
  if(await page.locator('.policy-grid').count())await click('[data-key=policy][data-id=commerce]');
  await back();
  assert.deepEqual(await state(),before);
  await tap('open-command','world');
  await shot('world');
  await tap('open-command','talents');
  assert.equal(await count('[data-action=talent-filter]'),0);
  await shot('talents');
  await back();await back();
  await tap('open-command','intel');
  for(const tab of ['tasks','army','civil','history']){
    await tap('intel-tab',tab);
    await active('intel-tab',tab);
  }
  await back();
  assert.deepEqual(await state(),before);
}

async function automation({find,click,tap,shot,back,text}){
  const entry=find('.automation-entry');
  const check=async (state,detail)=>{
    assert.equal(await entry.getAttribute('data-state'),state);
    assert.match(await entry.innerText(),detail);
    await shot(state);
  };
  await tap('open-command','domestic');
  await check('off',/未开启/);
  await entry.tap();
  assert.match(await text('.realm-edit'),/推荐「前线要塞」/);
  await tap('realm-option','frontier');
  await click('[data-key=replenish]');
  await shot('settings');
  await tap('realm-save');
  await check('active',/前线要塞 · 自动补兵/);
  await tap('step-city','1');
  assert.equal(await entry.getAttribute('data-state'),'off');
  await tap('filter-city');
  await click('[data-action=switch-city]:has-text("建业")');
  await entry.tap();
  await tap('realm-pause');
  await tap('realm-save');
  await check('paused',/下月恢复/);
  await entry.tap();
  await tap('realm-close');
  await back();
  assert.equal(await find('[data-action=realm-close]').isVisible(),true);
  await back();
  assert.equal(await entry.getAttribute('data-state'),'paused');
  await entry.tap();
  await tap('realm-close');
  await tap('realm-save');
  assert.equal(await entry.getAttribute('data-state'),'off');
  await entry.tap();
  await tap('realm-restore');
  assert.equal(await find('[data-key=replenish]').getAttribute('aria-checked'),'true');
  assert.equal(await find('[data-id=frontier]').getAttribute('aria-pressed'),'true');
  await click('[data-key=enabled]');
  await tap('realm-save');
  await check('military',/内政亲理 · 自动补兵/);
  await tap('close-command');
  await click('.play-city-main');
  assert.equal(await text('.cp-policy-mark'),'仅军务');
  await shot('city');
  await tap('step-city','1');
  assert.equal(await text('.cp-policy-mark'),'未托管');
}

async function stamp({page,find,tap,click,data,shot,back}){
  const badge=find('.world-city-owned-hints .office-compact');
  assert.equal(await badge.getAttribute('aria-checked'),'false');
  await tap('realm-edit',data.id);
  const control=find('[data-key=enabled]');
  const checked=()=>control.getAttribute('aria-checked');
  const options=page.locator('.policy-grid button');
  assert.equal(await checked(),'false');
  assert.equal(await options.count(),6);
  assert.equal(await page.locator('.policy-grid [aria-pressed=true]').count(),0);
  assert.equal(await find('[data-action=realm-save]').innerText(),'开启托管');
  await click('[data-key=replenish]');
  await shot('supply-draft');
  await tap('realm-save');
  assert.equal(await badge.getAttribute('aria-checked'),'true');
  await tap('open-command','military');
  await tap('open-command','distribution');
  assert.equal(await find('[data-action=auto-replenish]').getAttribute('aria-checked'),'true');
  assert.match(await find('[data-action=distribute-all]').innerText(),/自动补兵/);
  assert.match(await find('[data-action=menu-distribute-general] .officer-roster-stats').innerText(),/统.*武.*智/s);
  await shot('supply');
  await tap('auto-replenish');
  await back();
  await back();
  assert.equal(await badge.getAttribute('aria-checked'),'false');
  await tap('realm-edit',data.id);
  const slide=async right=>{
    const box=await control.locator('.office-track').boundingBox();
    const x=box.x+(right?16:52),y=box.y+17;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+(right?36:-36),y,{steps:5});
    await page.mouse.up();
  };
  await slide(true);
  assert.equal(await checked(),'true');
  assert.deepEqual(await options.allInnerTexts(),['均衡发展','农业重镇','商业重镇','军事重镇','前线要塞','访贤寻宝']);
  assert.equal(await options.first().getAttribute('aria-pressed'),'true');
  await slide(true);
  assert.equal(await checked(),'true');
  await slide(false);
  assert.equal(await options.count(),6);
  assert.equal(await page.locator('.policy-grid [aria-pressed=true]').count(),0);
  await control.press('Space');
  assert.equal(await checked(),'true');
  await control.press('Enter');
  assert.equal(await checked(),'false');
  await control.locator('.office-track').tap();
  assert.equal(await checked(),'true');
  await control.evaluate(button=>Promise.all(button.closest('.realm').getAnimations({subtree:true})
    .filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished)));
  await shot('balanced');
  await click('[data-key=policy][data-id=talent]');
  await shot('talent');
  await tap('realm-save');
  assert.equal(await badge.getAttribute('aria-checked'),'true');
  await shot('enabled');
  await page.locator('.world-city-owned-hints').screenshot({path:output+'/switch-'+page.viewportSize().width+'.png'});
  const track=await badge.locator('.office-track').boundingBox();
  await page.mouse.move(track.x+36,track.y+12);
  await page.mouse.down();
  await page.mouse.move(track.x+10,track.y+12,{steps:5});
  await page.mouse.up();
  assert.equal(await badge.getAttribute('aria-checked'),'false');
  await badge.tap();
  assert.equal(await badge.getAttribute('aria-checked'),'true');
  await tap('realm-edit',data.id);
  assert.equal(await checked(),'true');
  assert.equal(await options.last().getAttribute('aria-pressed'),'true');
  await shot('policy-active');
  assert.match(await find('.realm-edit').innerText(),/本月暂停[\s\S]*关闭托管/);
  await control.tap();
  assert.equal(await options.count(),6);
  assert.equal(await page.locator('.policy-grid [aria-pressed=true]').count(),0);
  await click('[data-key=recruit]');
  await tap('realm-save');
  assert.equal(await badge.getAttribute('aria-checked'),'true');
  await tap('realm-edit',data.id);
  assert.equal(await checked(),'false');
  assert.equal(await find('[data-key=recruit]').getAttribute('aria-checked'),'true');
  await back();
}

async function grain({find}){
  assert.equal(await find('.world-city-owned-hints .office-compact').getAttribute('aria-checked'),'true');
}

async function labels({page,click,tap,text,shot,back,checkMap,group,state,data}){
  const before=await state();
  const list=selector=>page.locator(selector).evaluateAll(nodes=>nodes.map(e=>e.innerText.trim()));
  assert.deepEqual(await list('.play-command-grid button'),['内政','人事','军事\n待配兵','外交']);
  assert.deepEqual(await list('.play-footer button'),['天下','奏报','结束本月']);
  assert.match(await text('.world-city-owned-hints [data-action=realm-edit]'),/^托管$/);
  await tap('open-command','world');
  await shot('world');
  const tiles=page.locator('.cp-world-grid button');
  assert.deepEqual(await list('.cp-world-grid strong'),['城池管理','武将管理','访贤问宝','外交总览','城池特色','战役图鉴']);
  assert.deepEqual(await tiles.evaluateAll(nodes=>nodes.map(b=>[b.offsetLeft,b.offsetTop]).map(([x,y],i,a)=>
    x===a[i%2][0] && y===a[i-i%2][1] && (i%2===0 || x>a[0][0]))),Array(6).fill(true));
  for(const [i,target] of ['realm','talents','discoveries','embassy-map','.ca-sheet[open]','.rv-dialog[open]'].entries()){
    await tiles.nth(i).tap();
    if(target.startsWith('.'))await page.locator(target).waitFor();
    else await group(target);
    if(i===5){
      assert.equal(await text('.rv-dialog h2'),'战役图鉴');
      await click('.rv-dialog [data-rv=items]');
    }
    await back();
    await group('world');
  }
  await back();
  await click('.play-menu summary');
  assert.deepEqual(await list('.play-menu-panel h3'),['游戏进度','游戏设置','帮助指引','其他']);
  await shot('menu');
  await tap('save');
  assert.equal(await text('#save-title'),'存档与读档');
  await back();
  await click('.play-menu summary');
  await click('.play-menu-panel [data-guide]');
  assert.equal(await text('.rq-sheet [data-pane=guide]'),'新手指引');
  await back();
  await click('.play-menu summary');
  await page.locator('.play-menu-panel [data-action=return-scenarios]').scrollIntoViewIfNeeded();
  await shot('menu-end');
  await tap('return-scenarios');
  await tap('cancel-scenarios');
  await checkMap(data.first);
  assert.deepEqual(await state(),before);
}

async function edge({page,click,back,shot,count,text,focused}){
  for(const [width,height] of [[568,320],[320,568],[844,390],[568,320]]){
    await page.setViewportSize({width,height});
    await page.locator(width>height?'.play-header .cp-alert':'.play-city-dock .cp-alert').waitFor();
    assert.equal(await count('.cp-alert'),1);
    assert.match(await text('.world-city-disasters'),/水灾\s*饥荒/);
    await shot('edge-'+width);
    const buttons=await page.locator('.play-command-grid button').evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect(), dock=node.closest('.play-city-dock').getBoundingClientRect();
      return r.top>=dock.top-1 && r.bottom<=dock.bottom+1 && node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    assert.deepEqual(buttons,[true,true,true,true]);
  }
  await click('.cp-alert');await back();
  assert.ok(await focused('.cp-alert'));
}

async function chores({page,find,click,tap,back,text,count,focused,shot,active,state,data}){
  assert.equal(await count('.cp-alert'),1);
  assert.match(await text('.cp-alert'),/去补粮/);
  assert.equal(await text('.play-footer b'),'3');
  await click('.cp-alert');
  await shot('ledger');
  await back();assert.ok(await focused('.cp-alert'));
  await tap('open-command','intel');
  await shot('todo');
  assert.equal(await text('#command-title'),'奏报');
  assert.match(await text('.command-body'),/紧急事项[\s\S]*去答复[\s\S]*去救灾[\s\S]*其他事项[\s\S]*查看国书/);
  assert.equal(await count('[data-action=read-letter]'),2);
  assert.equal(await count('[data-action=govern-city]'),1);
  assert.equal(await count('[data-action=study-open]'),0);
  await tap('govern-city',data.disaster);
  await tap('roster-next');await tap('submit-order');
  await active('intel-tab','tasks');
  assert.equal(await count('[data-action=govern-city]'),0);
  assert.equal(await text('.play-footer b'),'2');
  await tap('review-receipt');await back();
  await active('intel-tab','tasks');
  await tap('intel-tab','civil');
  await tap('read-order');await back();
  await active('intel-tab','civil');
  assert.ok(await focused('[data-action=read-order]'));
  await back();
  await tap('month');
  await shot('month');
  await tap('read-letter',data.letter);
  assert.match(await text('.fo-letter'),/刘备来使/);
  await click('[data-action=embassy-reply][data-accept=yes]');
  await back();await back();
  assert.ok(await focused(`[data-action=read-letter][data-id="${data.letter}"]`));
  assert.equal((await state()).letters.length,2);
  await tap('read-letter',data.letter);await click('[data-action=embassy-reply][data-accept=yes]');
  await tap('embassy-answer');await back();
  assert.equal(await count('.month-end-dialog[open]'),1);
  assert.deepEqual((await state()).letters,['曹操']);
  await tap('grain-ledger',data.id);
  await tap('open-economy','exchange');
  await tap('economy-choose-general');await tap('roster-next');await tap('submit-order');
  assert.equal(await count('.world-map-dialog[open]'),1);
  await back();
  assert.equal(await count('.month-end-dialog[open]'),1);
  assert.equal(await count('.play-footer b'),0);
  assert.match(await text('.cp-month-summary'),/已下令 2 道/);
  await shot('resolved');
  await back();
  await tap('month');
  await find('[data-action=confirm-month]:enabled').waitFor();
  const before=await state();
  assert.equal(before.orders.length,2);
  await page.evaluate(()=>{
    const button=document.querySelector('[data-action=confirm-month]');
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    button.click();
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.deepEqual(await state(),before);
  await page.evaluate(()=>{
    const button=document.querySelector('[data-action=confirm-month]');
    button.click();button.click();window.bayeSuspend();window.bayeResume();
  });
  const after=await state();
  assert.equal(after.months+(after.pending?1:0),1);
  assert.ok(after.month===2||after.pending);
  await page.reload();await click('[data-action=load-slot][data-slot="0"]');
  const loaded=await state();
  assert.equal(loaded.months+(loaded.pending?1:0),1);
  assert.equal(await count('.month-end-dialog[open]'),0);
}

async function reverse({find,click,tap,back,text,count,shot,checkMap,group,state,data}){
  const before=await state();
  await click(`.map-city[data-city="${data.neutral}"]`);
  assert.equal(await count('.play-command-grid'),0);
  await tap('march-origins');await tap('choose-origin',data.id);
  assert.match(await text('.expedition-sheet'),new RegExp(data.neutral));
  await back();await group('origins');await back();await checkMap(data.neutral);
  await click('.map-city[data-city=寿春]');
  assert.equal(await count('.play-command-grid'),0);
  await shot('foreign');
  await tap('march-origins');
  assert.match(await text('.command-head'),/207 年 1 月旧报/);
  await shot('origins');
  await tap('choose-origin',data.id);
  assert.match(await text('.order-dialog-head'),/建业 → 寿春/);
  await click('.march-officer:enabled');
  await tap('march-review');await tap('battle-cargo-preset','money');
  await tap('battle-cargo-preset','food');
  const draft=async()=>[await text('[data-cargo-value=food]'),await text('[data-cargo-value=money]'),
    await text('.march-chief')];
  const first=await draft();
  await back();await tap('march-intel');await tap('march-distribute');await back();await back();await tap('march-review');
  assert.deepEqual(await draft(),first);
  await shot('march');
  await back();await back();await back();await checkMap('寿春');
  assert.deepEqual(await state(),before);
  await tap('march-origins');await tap('choose-origin',data.id);
  await click('.march-officer:enabled');await tap('march-review');await tap('submit-order');
  await checkMap('寿春');
  const {orders}=await state();
  assert.equal(orders.length,1);
  assert.deepEqual(orders[0].slice(0,3),['battle',data.id,data.intel]);
  await tap('month');
  assert.match(await text('.cp-month-summary'),/出征 1 路/);
  await back();
  await click('.map-city[data-city=建业]');
  await tap('open-command','personnel');
  const stationed=Number(/本城驻将 (\d+) 人/.exec(await text('.edict-book'))[1]);
  assert.ok(stationed<16 && stationed>0);
  await tap('city-tab','officers');
  assert.equal(await text('[data-action=officer-filter][data-id=all]'),'驻将 '+stationed);
  assert.match(await text('.command-body'),new RegExp(`出征中 ${16-stationed} 将`));
  assert.equal(await count('[data-action=city-tab][data-id=orders]'),0);
  await tap('locate-city');
  await tap('open-command','military');
  await tap('open-command','orders');
  assert.equal(await count('.city-ledger .ledger-line'),1);
  assert.match(await text('.city-ledger'),/出征 寿春[\s\S]*军粮 [\d,]+[\s\S]*出征中/);
  assert.doesNotMatch(await text('.strategy-command-sheet'),/政令/);
  await shot('troops');
  await back();
  assert.equal(await count('.edict-book[data-chapter=military]'),1);
}

async function mapReturns({page,find,click,tap,text,count,shot,checkMap,data}){
  const verify=async (name,caption,primary,paired=false)=>{
    const key='.task-back:not([inert] *)';
    assert.equal(await text(key),caption);
    assert.equal(await count(key+'.campaign-primary-key'),Number(primary));
    assert.equal(await count(key+' .back-mark'),Number(!primary));
    assert.equal(await count('.strategy-sheet-actions > .button.primary'),Number(paired));
    await shot(name);
  };
  for(const id of ['world','intel','domestic','personnel','military','diplomacy']){
    await tap('open-command',id);
    await verify(id,'回地图',true);
    if(id==='world'){
      await tap('open-command','talents');
      await verify('talents','返回',false);
      await click('.task-back');
    }
    await click('.task-back');
    await checkMap(data.first);
  }
  await tap('open-command','city');
  const touch=await page.context().newCDPSession(page);
  const swipe=async direction=>{
    const box=await find('.task-banner').boundingBox();
    const point=f=>({x:box.x+box.width*f,y:box.y+box.height/2});
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(.5+direction*.25)]});
    await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(.5-direction*.25)]});
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  assert.equal(await count('.cp-tabs [data-action=city-tab]'),3);
  for(const tab of ['overview','officers','atlas']){
    await tap('city-tab',tab);
    await verify('city-'+tab,'回地图',false);
    assert.equal(await count('.command-head button'),0);
    assert.equal(await count('.strategy-command-dock .cp-switch button'),3);
    assert.equal(await count('.command-body [data-action=realm-edit]'),0);
    assert.equal(await count('.command-body [data-action=open-map-panel], .command-body [data-action=promote-ready]'),0);
    if(tab==='officers')assert.equal(await count('.command-body [data-action=roll-find],.command-body [data-id=ready]'),0);
    await swipe(1);
    assert.equal(await text('.cp-city-name strong'),data.next);
    await swipe(-1);
    assert.equal(await text('.cp-city-name strong'),data.first);
    assert.equal(await find('.cp-tabs [aria-pressed=true]').getAttribute('data-id'),tab);
  }
  await touch.detach();
  await tap('step-city',1);
  await click('.task-back');
  await checkMap(data.next);
  assert.equal(await text('.play-city-main strong'),data.next);
  await click(`.map-city[data-city="${data.first}"]`);
  await checkMap(data.first);
  await tap('realm-edit',data.id);
  await verify('realm','回地图',false,true);
  await click('.task-back');
  await checkMap(data.first);
  await tap('view-ruler');
  assert.equal(await text('.officer-actions .task-back'),'回地图');
  await shot('ruler');
  await click('.officer-actions .task-back');
  await checkMap(data.first);
  await click('.play-menu summary');
  await tap('open-game-help');
  assert.equal(await text('.play-help-dialog[open] form button'),'回地图');
  await click('.play-help-dialog[open] form button');
  await checkMap(data.first);
  const viewport=await find('.jade-map-window').boundingBox();
  await page.mouse.move(viewport.x+20,viewport.y+20);
  await page.mouse.wheel(0,-700);
  const selected=find('.map-city.selected');
  await page.waitForFunction(()=>document.querySelector('.map-city.selected').getBoundingClientRect().x>innerWidth);
  const zoomed=await selected.boundingBox();
  await click('.play-city-main');
  await tap('locate-city');
  const located=await selected.boundingBox();
  assert.ok(Math.abs(located.width-zoomed.width)<1);
  assert.ok(Math.abs(located.x+located.width/2-viewport.x-viewport.width/2)<2);
  assert.ok(Math.abs(located.y+located.height/2-viewport.y-viewport.height/2)<2);
}

async function office({find,click,tap,back,text,count,shot,checkMap,group,state,data}){
  const before=await state();
  await tap('open-command','diplomacy');
  await click('.edict-book [data-action=open-embassy]:not([data-tab])');
  await click(`.fo-city[data-city="${data.intel}"]`);
  await tap('scout-foreign',data.intel);
  assert.match(await text('.order-dialog-head'),/建业 → 寿春/);
  await back();
  await group('embassy-map');
  assert.equal(await count(`.fo-city[aria-pressed=true][data-city="${data.intel}"]`),1);
  assert.deepEqual(await state(),before);
  await tap('scout-foreign',data.intel);await tap('roster-next');await tap('review-order');await tap('submit-order');
  await find('.dispatch-report[open]').waitFor();
  assert.equal(await text('.dispatch-report-footer button'),'返回');
  assert.equal(await count('.dispatch-report-footer .back-mark'),1);
  await shot('scout-return');
  await tap('close-report');
  await group('embassy-map');
  assert.equal(await count(`.fo-city[aria-pressed=true][data-city="${data.intel}"]`),1);
  await back();await back();await checkMap('建业');
  await tap('open-command','intel');await tap('intel-tab','army');
  await shot('army');
  await tap('inspect-city',data.intel);assert.match(await text('.command-body'),/本月侦报/);
  await back();await back();
  const after=await state();
  assert.equal(after.orders.length,1);
  assert.deepEqual(after.orders[0].slice(0,3),['scout',data.id,data.intel]);
}

async function vaultCities({click,tap,back,text,count,active,shot,checkMap,data}){
  await tap('open-command','personnel');
  await tap('filter-city');
  const choices='.world-map-dialog[open] .city-choices';
  assert.equal(await count(choices+' .ink-key'),data.count);
  await active('switch-city',data.id);
  await tap('close-map-panel');
  await tap('open-command','items');
  await click('[data-do="tab:army"]');
  await click('footer [data-do=town]');
  assert.equal(await count(choices+' .ink-key'),data.count);
  await active('switch-city',data.id);
  assert.match(await text(choices),/库存 \d+ 件\s+己方装备 \d+ 件\s+俘虏携带 \d+ 件/);
  await shot('vault-cities');
  await click(choices+' [aria-pressed=false]');
  assert.equal(await text('.vault-shell h1'),data.next+'府库');
  assert.equal(await count('[data-do="tab:army"][aria-pressed=true]'),1);
  await click('footer [data-do=town]');
  assert.equal(await text(choices+' [aria-pressed=true] strong'),data.next);
  await back();
  assert.equal(await count(choices),0);
  assert.equal(await text('.vault-shell h1'),data.next+'府库');
  await back();
  await tap('close-command');
  await checkMap(data.first);
}

async function draft({page,find,click,tap,back,text,active,shot,checkMap,group,state,data}){
  const initial=await state();
  await tap('open-command','domestic');
  await tap('step-city','1');
  assert.match(await text('.edict-book #command-title'),new RegExp(data.next));
  await click('.edict-book footer [data-id=military]');
  assert.match(await text('.edict-book #command-title'),new RegExp(data.next));
  await tap('filter-city');
  await tap('close-map-panel');
  await tap('close-command');
  await checkMap(data.next);
  await tap('open-command','military');
  await tap('filter-city');
  await tap('switch-city',data.id);
  await click('.edict-book footer [data-id=domestic]');
  await tap('open-economy','transport');
  const nextStep='[data-command-group=transport] footer .primary';
  assert.equal(await text(nextStep),'选择目的城');
  assert.match(await text('.convoy-destination'),/地图选城/);
  await click('[data-economy-input=money]');
  await tap('transport-pick-city');
  const hint=await find('.world-target-hint').evaluate(bar=>{
    const bounds=bar.getBoundingClientRect();
    const back=bar.querySelector('.task-back').getBoundingClientRect();
    return [...bar.querySelectorAll('[aria-live] > *')].map(line=>{
      const range=document.createRange();
      range.selectNodeContents(line);
      const box=range.getBoundingClientRect();
      return {offset:box.left+box.width/2-bounds.left-bounds.width/2,gap:box.left-back.right};
    });
  });
  assert.equal(hint.length,2);
  assert.ok(hint.every(line=>Math.abs(line.offset)<1 && line.gap>=8),'运输选城两行提示应居中，避开返回键');
  await click('.map-city[data-city=吴]');
  assert.match(await text('.convoy-destination'),/吴[\s\S]*改选/);
  assert.equal(await text(nextStep),'选择押送武将');
  await click('[data-economy-input=food]');
  const cargo=()=>page.locator('[data-economy-input]').evaluateAll(els=>els.map(e=>e.value));
  const saved=await cargo();
  assert.ok(Number(saved[0])>0&&Number(saved[1])>0);
  await tap('economy-map-target');
  await tap('open-map-panel','destinations');
  await back();await back();
  await group('transport');
  assert.deepEqual(await cargo(),saved);
  await tap('economy-choose-general');await back();
  assert.deepEqual(await cargo(),saved);
  await back();
  await click('.edict-book footer [data-id=military]');
  assert.equal(await page.locator('[data-action=company-open]').count(),0);
  await tap('start-map-order','battle');await tap('open-map-panel','destinations');
  await click('.world-map-dialog [data-action=map-order-target]');
  await click('.march-officer:enabled');
  assert.match(await text('.expedition-summary'),/阵容 1\/10/);
  await tap('march-review');await back();
  assert.match(await text('.expedition-summary'),/阵容 1\/10/);
  await back();await back();await back();await back();await checkMap(data.first);
  assert.deepEqual(await state(),initial);
  await tap('open-command','domestic');
  await tap('menu-order','farm');await tap('roster-next');await tap('review-order');await tap('submit-order');
  await shot('receipt');
  await tap('menu-order','farm');await tap('roster-next');await tap('review-order');await tap('submit-order');
  assert.equal((await state()).orders.length,2);
}

async function small({find,tap,back,text,count,shot,state}){
  const before=await state();
  await tap('open-command','city');
  assert.equal(await count('.cp-switch'),0);
  assert.equal(await text('.strategy-command-dock'),'回地图');
  await shot('only-city');
  await tap('locate-city');
  assert.equal(await text('.play-footer b'),'2');
  await tap('open-command','intel');
  await shot('blocked');
  assert.ok(await find('[data-action=buy-grain]').isDisabled());
  assert.ok(await find('[data-action=supply-origins]').isDisabled());
  assert.ok(await find('[data-action=govern-city]').isDisabled());
  assert.match(await text('.command-body'),/无相连己城/);
  await back();
  await tap('open-command','domestic');
  assert.equal(await count('[data-action=step-city]:disabled'),1);
  await shot('no-officers');
  await back();await tap('month');await shot('month');
  await back();assert.deepEqual(await state(),before);
}

async function large({page,click,tap,back,text,count,focused,active,shot,state,data}){
  assert.ok(data.count>=15);
  const before=await state();
  await tap('open-command','world');
  assert.equal(await count('[data-action=inspect-city]'),data.count);
  await page.locator('[data-action=inspect-city]').last().tap();
  assert.equal(await text('.cp-city-name strong'),data.end);
  await back();assert.ok(await focused('[data-action=inspect-city]'));
  await tap('open-command','talents');
  await page.locator('[data-action=view-general]').last().tap();
  await back();assert.ok(await focused('[data-action=view-general]'));
  await back();await back();
  await click('.play-city-main');await tap('filter-city');await tap('filter-select','disaster');
  assert.equal(await text('.cp-city-name strong'),data.end);
  await active('city-tab','overview');
  await shot('filtered');
  await back();
  await tap('open-command','intel');await shot('todo');
  await back();await tap('month');await shot('month');await back();
  assert.deepEqual(await state(),before);
}

async function treaty({find,click,text,shot,data}){
  await click('.map-city[data-city=寿春]');
  assert.ok(await find('[data-action=march-origins]').isDisabled());
  assert.match(await text('.world-city-neighbors'),/须先解约/);
  assert.ok(await find('[data-action=scout-selected-city]').isEnabled());
  await shot('protected');
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const zip=process.env.APK?archive(process.env.APK):null;
  const cases=[
    ['auto-small','孙权','stamp',320,640,automation],
    ['auto','孙权','stamp',390,844,automation],
    ['auto-large','孙权','stamp',430,932,automation],
    ['auto-wide','孙权','stamp',844,390,automation],
    ['stamp-small','孙权','stamp',320,640,stamp],
    ['stamp-large','孙权','stamp',430,932,stamp],
    ['stamp','孙权','stamp',390,844,stamp],
    ['grain-small','孙权','grain',320,568,grain],
    ['grain-wide','孙权','grain',844,390,grain],
    ['grain-large','孙权','grain',430,932,grain],
    ['narrow','孙权','plain',320,568,inspect],
    ['labels-small','孙权','plain',320,568,labels],
    ['labels-safe','孙权','plain',390,844,labels,{safe:true}],
    ['chores','孙权','chores',320,568,chores],
    ['chores-safe','孙权','chores',390,844,chores,{safe:true}],
    ['march','孙权','stale',360,740,reverse],
    ['office','孙权','plain',390,844,office],
    ['returns','孙权','plain',390,844,mapReturns],
    ['returns-small','孙权','plain',320,568,mapReturns],
    ['vault-small','孙权','plain',320,568,vaultCities],
    ['vault-wide','孙权','plain',844,390,vaultCities],
    ['draft','孙权','plain',430,932,draft,{light:true}],
    ['single','刘备','poor',320,568,small,{light:true}],
    ['large','曹操','large',430,932,large],
    ['truce','孙权','truce',360,740,treaty],
    ['ally','孙权','alliance',390,844,treaty],
    ['landscape','孙权','plain',568,320,inspect],
    ['edge','孙权','edge',568,320,edge],
    ['wide','孙权','plain',844,390,inspect],
  ];
  try{
    for(const row of cases)if(!process.env.ONLY||process.env.ONLY.split(',').includes(row[0]))
      await run(browser,zip,...row);
  }finally{
    zip?.close();await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
