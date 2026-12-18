// NODE_PATH=<playwright node_modules> node scripts/smoke-baye2-map-layers.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel:'chrome' });
const errors = [];
try {
  const page = await browser.newPage({ viewport:{width:390,height:844}, hasTouch:true });
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  page.setDefaultTimeout(5000);
  const shot = name => page.screenshot({path:`test-results/layers61/${name}.png`});
  const tap = selector => page.locator(selector).tap();
  const choose = async id => {
    await tap('.jw-layers');
    await tap(`.jw-layer-options [data-layer="${id}"]`);
    assert.equal(await page.locator('.jade-atlas').getAttribute('data-layer'), id);
  };
  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
  await tap('[data-action=new]');
  await page.locator('.jade-tale').filter({hasText:'赤壁'}).tap();
  await tap('[data-action=rulers]');
  await tap('[data-ruler=孙权]');
  await tap('[data-action=start]');
  await page.waitForSelector('.jw-layers');
  if (await page.locator('.rq-skip').count()) await tap('.rq-skip');
  await tap('.map-city[data-city=建业]');
  for (const [width,height] of [[390,844],[320,568],[360,740],[430,932],[568,320],[667,375],[1024,768]]) {
    await page.setViewportSize({width,height});
    await shot(`map-${width}`);
    for (const selector of ['.jw-layers','.jw-scale']) {
      const r = await page.locator(selector).boundingBox();
      assert.ok(r.width >= 44 && r.height >= 44 && r.x >= 0 && r.x+r.width <= width);
    }
    await tap('.jw-layers');
    await shot(`panel-${width}`);
    assert.equal(await page.locator('.jw-layer-options button').count(),6);
    await page.evaluate(() => window.bayeBack());
    assert.equal(await page.locator('.jw-layer-panel[open]').count(),0);
  }
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(() => document.documentElement.dataset.quality='light');
  for (const id of ['army','grain','trait','ties','officers','realm']) {
    await choose(id);
    await shot(id);
  }
  await tap('.jw-scale');
  await choose('grain');
  await shot('local');
  assert.equal(await page.locator('.jr-local').count(),1);
  await tap('[data-action=open-command][data-id=military]');
  await tap('[data-action=start-map-order][data-id=battle]');
  assert.equal(await page.locator('.move-target').count(),3);
  await tap('.jw-scale');
  await choose('army');
  await shot('picker');
  await tap('[data-action=cancel-map-order]');
  assert.equal(await page.locator('.jr-local[data-layer=grain]').count(),1);
  await page.evaluate(() => window.bayeBack());

  // Real model and fresh DOM for deterministic diplomacy, intel and picker transitions.
  await page.evaluate(async () => {
    const {loadCatalog} = await import('/src/game/GameData.js');
    const {GameModel} = await import('/src/game/GameModel.js');
    const {worldMap,worldScaleButton,mountWorld} = await import('/src/jade/world.js');
    const catalog = await loadCatalog();
    const id = catalog.scenarios.findIndex(s => s.year === 208);
    const check = (ok,msg) => { if (!ok) throw Error(msg); };
    let game = new GameModel(catalog,id,'孙权',5901);
    let selected = game.cities.find(c=>c.name==='建业'), order = null;
    const root = document.querySelector('.jade-campaign');
    const render = () => {
      const map = worldMap(game,selected,order,[], '目标', String);
      root.innerHTML = `<div class="jw-menu">${worldScaleButton()}</div><div class="play-map">${map}</div>`;
      mountWorld(root,game,render);
    };
    const q = s => root.querySelector(s);
    const choose = key => { q('.jw-layers').click(); q(`button[data-layer="${key}"]`).click(); };
    render();
    const enemy = game.expeditionTargets(selected).find(c=>c.owner);
    const node = () => q(`.map-city[data-city="${enemy.name}"]`);
    const attacks = () => q('.jw-road.attack path')?.getAttribute('d').split('M').length-1 || 0;
    check(attacks()===3,'initial routes');
    const pact = {a:game.player,b:enemy.owner,kind:'truce',until:1e6};
    game.state.diplomacy.treaties.push(pact);
    render();
    check(node().classList.contains('truce') && attacks()===game.expeditionTargets(selected).length,'truce');
    pact.kind='alliance';
    render();
    check(node().classList.contains('ally') && attacks()===game.expeditionTargets(selected).length,'ally');
    game.state.diplomacy.treaties.pop();
    selected.food=0;
    render();
    check(!attacks(),'no grain');
    selected.food=100;
    selected.acted=true;
    render();
    check(!attacks(),'no general');
    selected.acted=false;
    const report = game.recordCityIntel(enemy);
    for (const prop of ['food','troops','generals','calamity','famine']) {
      Object.defineProperty(enemy,prop,{get(){throw Error(`private ${prop}`);}});
    }
    for (const [key,value] of [['army',report.totalTroops],['grain',report.food],['officers',report.defenders.length]]) {
      report.year=game.state.year;
      choose(key);
      check(node().querySelector('.jw-mark').textContent===String(value),key);
      report.year--;
      render();
      check(node().getAttribute('aria-label').includes(`旧报 ${report.year}年1月`),'old');
      delete game.state.cityIntel[enemy.id];
      render();
      check(node().getAttribute('aria-label').includes('未知'),'hidden');
      game.state.cityIntel[enemy.id]=report;
    }
    q('.jw-scale').click();
    q('.jade-map-window').dispatchEvent(new WheelEvent('wheel',{deltaY:-300,clientX:60,clientY:100}));
    const transform = () => q('.jade-atlas').style.transform;
    const original = transform();
    check(q('.jr-local') && !original.includes('scale(1)'),'zoom');
    for (const type of ['battle','scout','transport']) {
      order={type,targets:[enemy]};
      render();
      check(!q('.jr-local') && attacks()===(type==='battle'?1:0),type);
      q('.jw-scale').click();
      const zoom = transform();
      choose('ties');
      check(zoom===transform(),'picker zoom');
      order=null;
      render();
      check(q('.jr-local[data-layer=officers]') && original===transform(),'restore');
    }
    game=new GameModel(catalog,id,'刘备',5901);
    selected=game.ownedCities()[0];
    render();
    check(!q('.jr-local') && q('.jade-atlas[data-layer=realm]') && transform().includes('scale(1)'),'reset');
    check(game.ownedCities().length===1,'single city');
    game=new GameModel(catalog,id,'曹操',5901);
    selected=game.ownedCities()[0];
    check(game.ownedCities().length>=15,'large faction');
    const before=JSON.stringify(game.state);
    render();
    for (const layer of ['army','grain','trait','ties','officers','realm']) {
      choose(layer);
      check(root.querySelectorAll('.map-city').length===38,layer);
    }
    check(JSON.stringify(game.state)===before,'render changed state');
  });
  assert.deepEqual(errors,[]);
  console.log('Map checks passed');
} finally {
  await browser.close();
}
