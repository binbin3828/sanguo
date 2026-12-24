// Exercise actual saves and navigation in isolated contexts at three phone sizes.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function seed(){
  const {GameModel}=await import('/src/game/GameModel.js');
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {checkpoint}=await import('/src/game/SaveStore.js');
  const game=new GameModel(await loadCatalog(),2,'刘备',208);
  const city=game.ownedCities()[0];
  const levels=[1,5,10,12,15,20,25];
  const ids=game.generals(city.id).slice(0,levels.length).map((g,i)=>{
    g.level=levels[i];
    g.experience=g.level===25?0:67;
    return g.id;
  });
  checkpoint(game.state);
  return ids.map((id,i)=>({id,level:levels[i]}));
}

async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:width===320?568:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const tap=(action,id)=>page.locator('[data-action="'+action+'"]'+(id?'[data-id="'+id+'"]':'')).first().tap();
  try{
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    const officers=await page.evaluate(seed);
    assert.equal(officers.length,7);
    await page.reload();
    await page.locator('[data-action=load-slot][data-slot="0"]').tap();
    await tap('open-command','personnel');
    assert.doesNotMatch(await page.locator('.command-body').innerText(),/培养|研修/);
    await tap('city-tab','officers');
    for(const {id,level} of officers){
      const expected='Lv.'+level;
      const row=page.locator('[data-action=view-general][data-id="'+id+'"]');
      assert.equal(await row.locator('.general-level-tag').innerText(),expected);
      await tap('view-general',id);
      const panel=page.locator('.officer-book');
      assert.equal(await panel.locator('.level .officer-level').innerText(),expected);
      const xp=panel.locator('.xp');
      assert.equal(await xp.locator('strong').innerText(),'经验');
      assert.match(await xp.locator('span').innerText(),level===25?/已满级/:/^67\//);
      assert.equal(await xp.locator('progress').evaluate(p=>p.value),level===25?100:67);
      assert.doesNotMatch(await panel.innerText(),/培养|研修|潜能|立志|精修|改修|undefined/);
      assert.ok(await xp.evaluate(p=>p.scrollWidth<=p.clientWidth+1));
      await panel.locator('[data-go=growth]').tap();
      assert.equal(await panel.locator('.sheet-growth .sub .officer-level').innerText(),expected);
      assert.equal(await panel.locator('.timeline strong').last().innerText(),'Lv.25');
      if(level<25)assert.ok((await panel.locator('.sheet-growth').innerText()).includes('距 '+(level+1)+' 级还差'));
      assert.match(await panel.locator('.sheet-growth').innerText(),/如何获得经验/);
      await panel.locator('.sheet-growth summary').first().tap();
      assert.match(await panel.locator('.sheet-growth').innerText(),/在职每月/);
      assert.ok(await page.evaluate(()=>window.bayeBack()));
      assert.ok(await page.evaluate(()=>window.bayeBack()));
      await page.locator('[data-action=view-general]').first().waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log(width,'武将名册、七个等级的经验进度和返回通过');
  }finally{await page.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const width of [320,390,430])await check(browser,width);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
