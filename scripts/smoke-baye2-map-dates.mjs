// GAME_URL=http://127.0.0.1:8317/ NODE_PATH=<playwright node_modules> node scripts/smoke-baye2-map-dates.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel:'chrome' });
const sizes = [[320,568],[360,740],[390,844],[430,932],[568,320]].filter(([w,h])=>!process.env.PORTRAIT || w<h);

async function check([width,height]) {
  const page = await browser.newPage({ viewport:{width,height}, isMobile:true, hasTouch:true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(8000);
  // Expose only this isolated page's model and render entry point. Use the
  // actual campaign, city card and touch handlers for every selection.
  await page.route('**/src/main.js*', async route => {
    const response = await route.fetch();
    await route.fulfill({response, body:await response.text() +
      '\nwindow.mapTest = {ui,pages,presentation,GameModel,render};'});
  });
  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
  await page.waitForFunction(() => window.mapTest?.ui.catalog?.scenarios);
  await page.evaluate(() => {
    const {ui,pages,presentation,GameModel,render} = window.mapTest;
    const scenario = ui.catalog.scenarios.findIndex(s => s.year === 208);
    const game = new GameModel(ui.catalog,scenario,'曹操',5901);
    const city = game.cities.find(c => c.name === '许昌');
    for (const c of game.ownedCities()) Object.assign(c,{food:65535,troops:65535,money:65535});
    Object.assign(city,{food:0,calamity:'flood',famine:true});
    game.recordCityIntel(game.cities.find(c => c.name === '小沛'));
    game.state.month = 2;
    pages.reset();
    Object.assign(ui,{game,scenario,ruler:game.player,cityId:city.id,screen:'game'});
    presentation.intro = true;
    render();
  });
  const tap = selector => page.locator(selector).tap();
  const choose = async layer => {
    await tap('.jw-layers');
    await tap(`.jw-layer-options button[data-layer=${layer}]`);
    assert.equal(await page.locator('.jade-atlas').getAttribute('data-layer'),layer);
  };
  await choose('grain');
  await page.evaluate(() => document.fonts.ready);
  const names = await page.locator('.map-city').evaluateAll(es => es.map(e => e.dataset.city));
  assert.equal(new Set(names).size,38);
  const fontSize = await page.evaluate(() => {
    const name = document.querySelector('.map-city:not(.selected) .jw-name');
    return (parseFloat(getComputedStyle(name).fontSize)*name.getScreenCTM().a).toFixed(2);
  });
  const hit = async (name,part) => {
    const node = page.locator(`.map-city[data-city="${name}"]${part}`);
    const r = await node.boundingBox();
    await page.touchscreen.tap(Math.round(r.x+r.width/2),Math.round(r.y+r.height/2));
    assert.equal(await page.locator('.map-city.selected').getAttribute('data-city'),name,`${width} ${name}${part}`);
    assert.equal(await page.locator('.world-city-identity strong').innerText(),name);
  };
  for (const part of ['', ' .jw-name', ' .jw-mark']) {
    for (const name of names) await hit(name,part);
  }
  const report = async status => {
    const date = status === 'unknown' ? '未知' : `${status === 'old' ? '旧报' : '侦报'} 208年1月`;
    const card = page.locator('.world-city-foreign');
    const text = (await card.innerText()).replace(/\s/g,'');
    if (status === 'unknown') {
      assert.match(text,/未知/);
      assert.doesNotMatch(text,/208年/);
    } else {
      assert.match(text,/208年1月情报/);
      assert.equal(text.includes('已过月'),status === 'old');
    }
    assert.ok(await card.evaluate(e => parseFloat(getComputedStyle(e).fontSize)>=14 &&
      e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight+1));
    assert.equal(await page.locator('.jade-atlas .jw-stamp').count(),0);
    assert.doesNotMatch(await page.locator('.jade-atlas').innerText(),/年\d+月/);
    const selected = page.locator('.map-city.selected');
    assert.ok((await selected.getAttribute('aria-label')).includes(date));
    assert.match(await selected.locator('.jw-mark').innerText(),
      status === 'old' ? /^旧\d+$/ : status === 'unknown' ? /^？$/ : /^\d+$/);
    await tap('.jw-layers');
    assert.ok((await page.locator('.jw-readout').innerText()).includes(date));
    await tap('.jw-layer-panel [aria-label=关闭图层]');
  };
  await hit('小沛',' .jw-name');
  await report('old');
  await hit('徐州',' .jw-name');
  await hit('小沛',' .jw-name');
  for (const local of [false,true]) {
    if (local) await tap('.jw-scale');
    assert.equal(await page.locator('.jr-local').count(),Number(local));
    for (const layer of ['army','officers','grain']) {
      await choose(layer);
      await report('old');
    }
  }
  await page.evaluate(() => {
    const {ui,render} = window.mapTest;
    ui.game.state.month = 1;
    render();
  });
  await report('current');
  await page.evaluate(() => {
    const {ui,render} = window.mapTest;
    ui.game.cities.find(c => c.name === '小沛').owner = '孙权';
    render();
  });
  await report('unknown');
  await tap('.jw-scale');
  await report('unknown');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(`${width}×${height}: ${fontSize}px map names; 114 hits; global/local intel passed`);
}

try {
  console.log('Chrome', browser.version());
  const runs = await Promise.allSettled(sizes.map(check));
  const failures = runs.filter(r => r.status === 'rejected');
  if (failures.length) throw new AggregateError(failures.map(r => r.reason));
} finally {
  await browser.close();
}
