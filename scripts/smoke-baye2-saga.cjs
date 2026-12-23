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
  const back=()=>p.evaluate(()=>window.bayeBack());
  const shot=async title=>{
    await p.evaluate(()=>document.fonts.ready);
    const overflow=await p.evaluate(()=>{
      const bad=[],root=document.querySelector('.sg-court[open],.sg-epilogue,.sg-history,.general-profile');
      if(!root)return ['missing'];
      for(const node of [root,...root.querySelectorAll('nav,button,.sg-journal,li,h3,p,label,section,article')]){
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
    assert.equal(await p.locator('[data-action=open-saga]').count(),0);
    await act('view-ruler');
    assert.match(await p.locator('.general-profile-head').innerText(),/刘备/);
    const bonds=p.locator('.general-profile-abilities .sg-bonds');
    assert.equal(await bonds.locator('h3.general-profile-section-title').innerText(),'羁绊');
    assert.equal(await bonds.locator('summary').count(),0);
    const peach=bonds.locator('li').filter({hasText:'桃园结义'});
    assert.ok(await peach.isVisible());
    assert.match(await peach.innerText(),/刘备、关羽、张飞/);
    assert.match(await peach.locator('p').innerText(),/战意/);
    await bonds.scrollIntoViewIfNeeded();
    await shot('ruler');
    await p.locator('.general-equipment-list').scrollIntoViewIfNeeded();
    await shot('equipment');
    await back();
    await p.evaluate(async()=>{
      const {GameModel}=await import('/src/game/GameModel.js');
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {writeSlot}=await import('/src/game/SaveStore.js');
      const data=await loadCatalog();
      for(const [slot,name] of [[1,'刘备'],[2,'曹操']]){
        const game=new GameModel(data,2,name,5601);
        game.runAI=()=>{};
        game.endMonth();
        writeSlot(slot,game.state);
      }
    });
    const load=async slot=>{
      await p.reload();
      await act('open-saves');
      await tap('.save-dialog [data-slot="'+slot+'"] [data-action=load-slot]');
    };
    await load(1);
    await tap('[data-action=open-command][data-id=intel]');
    await tap('[data-action=intel-tab][data-id=history]');
    await tap('.sg-history summary');
    assert.match(await p.locator('.sg-history').innerText(),/桃园结义/);
    assert.match(await p.locator('.sg-history').innerText(),/隆中旧话/);
    await shot('journal');
    await load(2);
    await p.locator('.sg-court[open] [data-action=accept-court]:enabled').waitFor();
    await shot('king');
    await p.setViewportSize({width:height,height:width});
    await shot('rotate');
    await p.setViewportSize({width,height});
    await back();
    assert.equal(await p.locator('.sg-court').count(),0);
    const read=()=>p.evaluate(async()=>(await import('/src/game/SaveStore.js')).readCheckpoint().state.saga);
    const deferred=await read();
    assert.ok(deferred.deferred&&!deferred.rank);
    await load(2);
    await act('accept-court');
    assert.equal((await read()).rank,1);
    assert.equal(await p.locator('.sg-court').count(),0);
    await p.evaluate(async()=>{
      const {readSlot}=await import('/src/game/SaveStore.js');
      const {campaignSummary,unlockCampaignChronicle,saveCampaignSummary}=await import('/src/game/CampaignChronicle.js');
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {state}=readSlot(1);
      const summary=campaignSummary(state,(await loadCatalog()).scenarios[state.scenarioId]);
      // Isolated archive UI fixture. Game settlement is covered by model tests.

      unlockCampaignChronicle();saveCampaignSummary(summary);
    });
    await p.reload();
    await act('open-chronicle-archive');
    await act('view-chronicle');
    await tap('.sg-epilogue summary');
    await shot('ending');
    assert.equal(await p.locator('[data-action=officer-career]').count(),0);

    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,'君主详情、自动羁绊、人物纪事、封王与暂缓、旋转、返回与结局通过');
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
