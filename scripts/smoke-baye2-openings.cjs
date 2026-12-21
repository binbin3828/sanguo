// Fresh browser storage for every scenario, also runnable against the offline package.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {archive,mount,root}=require('./apk-mount.cjs');
const rulers=['董卓','袁绍','曹操','曹丕',null,'何进','曹操','曹操','曹叡'];
const sizes=[[320,568],[390,844],[844,390]];

async function inspect(browser,zip,id,ruler){
  const [width,height]=sizes[id%sizes.length];
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  const tap=selector=>page.locator(selector).first().tap();
  const action=name=>tap('[data-action="'+name+'"]');
  const selected=()=>page.locator('.map-city.selected').getAttribute('data-city');
  try{
    if(zip)await mount(page,zip,errors);
    await page.goto(zip?root+'index.html':process.env.GAME_URL||'http://127.0.0.1:8080/');
    await action('new');
    await tap('[data-action=scenario][data-id="'+id+'"]');
    const title=await page.locator('.tale-summary strong').innerText();
    await action('rulers');
    // The random chapter generates a different set of rulers on every new game.
    if(!ruler)ruler=await page.locator('[data-ruler]').first().getAttribute('data-ruler');
    await tap('[data-ruler="'+ruler+'"]');
    const summary=await page.locator('.jade-chosen p').first().innerText();
    await action('opening-detail');
    const first=await page.locator('.jade-faction-detail[open] section').first().innerText();
    await action('close-opening-detail');
    await action('start');
    await page.locator('.map-city.selected').waitFor();
    assert.equal(await page.locator('.map-city').count(),38);
    const start=await page.evaluate(async()=>{
      window.bayeSuspend();
      const {readCheckpoint}=await import('./src/game/SaveStore.js');
      const {state:{cities,player,scenarioId,random},resumeCityId}=readCheckpoint();
      const own=cities.filter(c=>c.owner===player);
      const home=own.find(c=>c.generals.some(p=>p.name===player && p.owner===player));
      const other=own.find(c=>c.id!==home.id);
      window.bayeResume();
      return {player,scenarioId,random,resumeCityId,home:home.name,id:home.id,other:other?.name};
    });
    assert.deepEqual([start.scenarioId,start.player,start.resumeCityId],[id,ruler,start.id]);
    assert.equal(await selected(),start.home);
    assert.ok(summary.replace(/\s/g,'').startsWith('城池'+start.home),summary);
    assert.ok(first.startsWith(start.home) && first.includes(ruler),first);
    await page.reload();
    await tap('[data-action=load-slot][data-slot="0"]');
    assert.equal(await selected(),start.home);
    const choice=start.other||start.home;
    if(start.other)await tap('.map-city[data-city="'+choice+'"]');
    assert.equal(await selected(),choice);
    const focus=await page.evaluate(async()=>{
      window.bayeSuspend();
      const {checkpointHistory}=await import('./src/game/SaveStore.js');
      const {saves}=checkpointHistory();
      window.bayeResume();
      return [saves[0].state.cities.find(c=>c.id===saves[0].resumeCityId)?.name,
        saves.some(s=>Object.hasOwn(s.state,'resumeCityId'))];
    });
    assert.deepEqual(focus,[choice,false]);
    await tap('.play-menu summary');
    await action('save');
    await action('save-slot');
    const saved=await page.evaluate(async()=>{
      const {readSlot}=await import('./src/game/SaveStore.js');
      const {state,resumeCityId}=readSlot(1);
      return [state.cities.find(c=>c.id===resumeCityId)?.name,state.random];
    });
    assert.deepEqual(saved,[choice,start.random]);
    await page.reload();
    await action('open-saves');
    await tap('.save-slot [data-action=load-slot]');
    assert.equal(await selected(),choice);
    assert.deepEqual(errors,[]);
    console.log(title,ruler,width+'×'+height,'开局与续玩',start.home,'手动存读',choice);
  }finally{await page.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const zip=process.argv[2]?archive(process.argv[2]):null;
  try{
    for(const [id,ruler] of rulers.entries())await inspect(browser,zip,id,ruler);
  }finally{zip?.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
