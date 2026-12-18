const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=process.env.SCREEN||'test-results/round59/ui';
const url=process.env.GAME_URL||'http://127.0.0.1:8080/';
fs.mkdirSync(out,{recursive:true});
const cases=[[320,568,5,'张角'],[390,844,5,'张角'],[430,932,4,null],[568,320,6,'曹操'],
  [844,390,7,'刘备'],[375,812,8,'刘禅'],[1280,800,4,null],[360,740,0,'曹操']];
async function check(browser,[width,height,id,leader]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.setDefaultTimeout(7000);
  const custom=width===390||width===360;
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
  const tap=k=>page.locator(k).first().tap();
  const act=a=>tap('[data-action="'+a+'"]');
  const shot=async label=>{
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:out+'/'+width+'-'+label+'.png'});
    const bad=await page.evaluate(()=>{
      const issue=[];
      const root=document.querySelector('.rv-dialog[open],.jade-opening');
      if(!root)return issue;
      for(const el of root.querySelectorAll('.jade-tale,.jade-sky,.rv-dialog,.rv-body,.rv-nav,.rv-actions button,.rv-tabs button,.rv-maker,.rv-banner,.rv-grid,footer,.jade-scroll')){
        if(!el.clientWidth)continue;
        if(el.scrollWidth>el.clientWidth+2)issue.push('横向溢出 '+el.className);
        if(el.matches('button')&&el.scrollHeight>el.clientHeight+3)issue.push('文字截断 '+el.innerText);
        if(el.matches('.rv-nav,.rv-actions button,footer,.jade-tale')){
          const b=el.getBoundingClientRect();
          if(el.matches('.jade-tale') && el.getAttribute('aria-pressed')!=='true')continue;
          if(b.top< -1||b.left< -1||b.bottom>innerHeight+1||b.right>innerWidth+1)issue.push('屏外 '+el.innerText);
        }
      }
      return issue;
    });
    assert.deepEqual(bad,[],width+' '+label+' '+bad);
    assert.deepEqual(errors,[]);
  };
  try{
    await page.goto(url);
    await act('new');
    await tap('[data-action=scenario][data-id="'+id+'"]');
    await shot('tales');
    await act('rulers');
    if(!leader)leader=await page.locator('[data-ruler]').first().getAttribute('data-ruler');
    await tap('[data-ruler="'+leader+'"]');
    if(id===5)for(const officer of ['张角','何进','皇甫嵩','卢植','朱儁'])assert.match(
      await page.locator('[data-ruler="'+officer+'"] i').getAttribute('style'),/replay-59.webp/);
    await shot('rulers');
    await act('draft59');
    await shot('rules');
    if(custom){
      for(const key of ['single','shufflePeople','shuffleItems','lifetime'])await page.locator('[name='+key+']').check();
      await page.locator('[name=seed]').fill('5959');
      await page.locator('[name=years]').selectOption('10');
      await page.locator('[name=casualty]').selectOption('fierce');
      for(const [index,key] of ['king','vassal'].entries()){
        await page.locator('.rv-maker summary').nth(index).tap();
        await page.locator('[name='+key+']').fill(index?'苏平':'曹操');
      }
      await tap('.rv-dialog [type=submit]');
      assert.match(await page.locator('.rv-dialog output').innerText(),/重名/);
      await page.locator('[name=king]').fill('苏澈');
      await page.locator('[name=king-arms]').selectOption('弓兵');
      await shot('creation');
    }
    await tap('.rv-dialog [type=submit]');
    await page.locator('.rv-dialog').waitFor({state:'detached'});
    if(custom)assert.match(await page.locator('.jade-lord-art').getAttribute('style'),/replay-59.webp/);
    await shot('configured');
    await act('start');
    await tap('.play-menu summary');await act('gallery59');
    await shot('gallery');
    if(id>=4)assert.ok(await page.locator('.rv-banner b').innerText());
    await tap('[data-rv=items]');
    await page.evaluate(()=>window.bayeBack());
    await tap('.play-menu summary');await act('save');await act('save-slot');
    const save=await page.evaluate(async()=>{
      const {readSlot}=await import('/src/game/SaveStore.js');
      const {player,scenarioId,replay,random,cities}=readSlot(1).state;
      return {scenarioId,player,replay,seed:random.seed,count:cities.filter(c=>c.owner===player).length};
    });
    assert.equal(save.player,custom?'苏澈':leader);
    assert.equal(save.scenarioId,id);
    if(custom)assert.deepEqual([save.count,save.seed,save.replay.vassal.name],[1,5959,'苏平']);
    await page.reload();await act('open-saves');await tap('.save-slot [data-action=load-slot]');
    await tap('.play-menu summary');await act('gallery59');
    assert.ok((await page.locator('.rv-banner b').innerText()).includes(String(save.seed)));
    await page.keyboard.press('Escape');
    await page.locator('.rv-dialog').waitFor({state:'detached'});
    await tap('.play-menu summary');await act('return-scenarios');await act('confirm-scenarios');
    await act('gallery59');await shot('collection');
    assert.deepEqual(errors,[]);
    console.log(width,height,id,save.player,save.count);
  }catch(e){
    await page.screenshot({path:out+'/'+width+'-failure.png'});
    console.log(errors);
    throw e;
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const row of cases)if(!process.env.WIDTH||row[0]===Number(process.env.WIDTH))await check(browser,row);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
