// Play with touch input through the public launcher, then reopen the exported diary.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=process.env.SCREEN||'test-results/round58/ui';
const url=process.env.GAME_URL||'http://127.0.0.1:8080/';
fs.mkdirSync(out,{recursive:true});
async function exercise(browser,width,height){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
  p.setDefaultTimeout(7000);
  const tap=q=>p.locator(q).first().tap();
  const act=name=>tap('[data-action="'+name+'"]');
  const tab=n=>tap('[data-sg-page="'+n+'"]');
  const order=key=>tap('[data-sg-act="'+key+'"]');
  const shot=async title=>{
    await p.evaluate(()=>document.fonts.ready);
    const overflow=await p.evaluate(()=>{
      const bad=[],root=document.querySelector('.sg-sheet[open],.sg-epilogue');
      if(!root)return ['missing'];
      for(const node of [root,...root.querySelectorAll('nav,button,.sg-body,.sg-route,li,h3,p,label,section,article')]){
        if(node.clientWidth&&node.scrollWidth>node.clientWidth+2)bad.push(node.className+' '+node.innerText.slice(0,26));
        if(node.matches('button')&&node.clientHeight<38)bad.push('too small '+node.innerText);
      }
      if(root.matches('dialog')){
        const r=root.getBoundingClientRect();
        if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)bad.push('outside');
      }
      return bad;
    });
    await p.screenshot({path:out+'/'+width+'-'+title+'.png'});
    assert.deepEqual(overflow,[],title+' '+JSON.stringify(overflow));
    assert.deepEqual(errors,[]);
  };
  try{
    await p.goto(url);
    await act('new');
    await tap('[data-action="scenario"][data-id="2"]');
    await act('rulers');
    await tap('[data-ruler="刘备"]');
    await act('start');
    await tap('.sg-open');
    await shot('court');
    await order('oath');
    assert.match(await p.locator('.sg-reply').innerText(),/桃|三人/);
    assert.equal(await p.locator('[data-sg-act=oath]').count(),0);
    assert.equal(await p.locator('.sg-scene .sg-face').count(),3);
    await shot('oath');
    await order('visit');
    assert.match(await p.locator('.sg-reply').innerText(),/孔明/);
    await tab(1);
    await p.selectOption('.sg-form select[name=path]','civil');
    await order('pledge');
    assert.match(await p.locator('.sg-body').innerText(),/经世/);
    await shot('vows');
    await tab(2);
    assert.match(await p.locator('.sg-body').innerText(),/结义/);
    await shot('links');
    await tab(3);
    assert.match(await p.locator('.sg-body').innerText(),/桃园结义/);
    await shot('journal');
    await p.setViewportSize({width:height,height:width});
    await shot('rotate');
    await p.setViewportSize({width,height});
    assert.ok(await p.evaluate(()=>window.bayeBack()));
    await tap('.play-menu summary');
    await tap('.play-menu [data-action=open-saga]');
    await tap('.sg-sheet form button');
    const saved=await p.evaluate(async()=>{
      const {readCheckpoint,writeSlot}=await import('/src/game/SaveStore.js');
      const {state}=readCheckpoint();
      writeSlot(1,state);
      return state.saga;
    });
    assert.ok(saved.marks.oath&&saved.marks.visit3);
    assert.equal(saved.pledges.length,1);
    await p.reload();
    await tap('[data-action=load-slot][data-slot="1"]');
    await tap('.sg-open');
    await tab(1);
    assert.match(await p.locator('.sg-body').innerText(),/经世/);
    await tab(3);
    await shot('restored');
    await p.evaluate(async()=>{
      const {readSlot}=await import('/src/game/SaveStore.js');
      const {campaignSummary,unlockCampaignChronicle,saveCampaignSummary}=await import('/src/game/CampaignChronicle.js');
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {state}=readSlot(1);
      const summary=campaignSummary(state,(await loadCatalog()).scenarios[state.scenarioId]);
      // Isolated archive UI fixture. Game settlement is covered by model tests.
      summary.officers[0].career.damage=900;
      unlockCampaignChronicle();saveCampaignSummary(summary);
    });
    await p.reload();
    await act('open-chronicle-archive');
    await act('view-chronicle');
    await tap('.sg-epilogue summary');
    await shot('ending');
    await tap('.sg-epilogue [data-action=officer-career]');
    await p.locator('dialog.career-scroll[open]').waitFor();
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,'桃园、隆中、夙愿、师友、列传、旋转、返回、存档、纪事与个人生涯通过');
  }catch(e){
    console.error(errors,await p.locator('body').innerText().then(s=>s.slice(0,300)));
    await p.screenshot({path:out+'/'+width+'-failure.png'});
    throw e;
  }finally{await p.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const [width,height] of [[320,568],[390,844],[430,932],[844,390],[1280,800]])
      if(!process.env.WIDTH||+process.env.WIDTH===width)await exercise(browser,width,height);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
