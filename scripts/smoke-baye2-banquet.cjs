// Run against a development server in an isolated browser profile.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function seed() {
  const { GameModel } = await import('/src/game/GameModel.js');
  const { loadCatalog } = await import('/src/game/GameData.js');
  const { checkpoint } = await import('/src/game/SaveStore.js');
  const game = new GameModel(await loadCatalog(), 0, '刘备', 816);
  const city = game.ownedCities().find(c => game.generals(c.id).some(g => g.name === '关羽'));
  city.money = 3000;
  const people = ['关羽','张飞','刘备'].map(name => game.generals(city.id).find(g => g.name === name));
  for (const person of people) person.stamina = 10;
  if (!checkpoint(game.state)) throw Error('未创建宴请测试存档');
  return { city:city.name, ids:people.map(p => p.id) };
}

async function run(browser,width,height) {
  const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8500);
  const tap = selector => page.locator(selector).first().tap();
  const panel = page.locator('.month-dispatch[open]');
  const skip = panel.locator('[data-action=skip-banquet]');
  const shot = async name => {
    if(process.env.SCREEN) await page.screenshot({path:'test-results/banquet-'+width+'-'+name+'.png'});
  };
  try {
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
    const {city,ids} = await page.evaluate(seed);
    await page.reload();
    await tap('[data-action=load-slot][data-slot="0"]');
    const home = page.locator('.map-city[data-city="'+city+'"]');
    if (await home.getAttribute('aria-pressed') !== 'true') await home.tap();
    await tap('[data-action=open-command][data-id=domestic]');
    await tap('.edict-book footer [data-action=open-command][data-id=personnel]');
    async function invite(guests) {
      await tap('.edict-actions [data-id=treat-people]');
      for (const id of guests) await tap('[data-action=choose-treat][data-id="'+id+'"]');
      await tap('[data-action=review-treat-batch]');
      await tap('[data-action=confirm-treat-batch]');
      await panel.waitFor();
      assert.ok(await panel.locator('.story-bust').isVisible());
      assert.ok(await panel.locator('.story-choices').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    await invite([ids[0]]);
    assert.equal(await panel.locator('.story-name').innerText(),'关羽');
    assert.match(await panel.locator('.story-words').innerText(),/关某/);
    assert.match(await panel.locator('.story-gains').innerText(),/体力\s*10 → 50[\s\S]*忠诚[\s\S]*100 金/);
    assert.ok(await skip.isHidden());
    await shot('single');
    await panel.locator('.aud-next').tap();
    await panel.waitFor({state:'hidden'});
    await invite([ids[1],ids[0],ids[2]]);
    assert.equal(await panel.locator('.story-name').innerText(),'张飞');
    assert.match(await panel.locator('.story-words').innerText(),/俺/);
    assert.match(await panel.locator('.story-date').innerText(),/3 人.*300 金/);
    assert.ok(await skip.isVisible());
    await shot('batch');
    await panel.locator('.aud-next').tap();
    assert.equal(await panel.locator('.story-name').innerText(),'关羽');
    await panel.locator('.aud-rewind').tap();
    assert.equal(await panel.locator('.story-name').innerText(),'张飞');
    await skip.tap();
    await panel.waitFor({state:'hidden'});
    await page.reload();
    const saved = await page.evaluate(async ({city,ids})=>{
      const {readCheckpoint} = await import('/src/game/SaveStore.js');
      const state = readCheckpoint().state;
      const home = state.cities.find(c=>c.name===city);
      return [home.money,state.reports.filter(r=>r.type==='宴请').length,...ids.map(id=>home.generals.find(p=>p.id===id).stamina)];
    },{city,ids});
    assert.deepEqual(saved,[2600,4,90,50,50]);
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,'单人台词、多人翻页和跳过、读档结算通过');
  } catch (error) {
    await shot('failure');
    console.error(errors, (await page.locator('body').innerText()).slice(-350));
    throw error;
  } finally { await page.close(); }
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for(const [width,height] of [[320,568],[390,844],[844,390]]) await run(browser,width,height);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
