// Set GAME_URL for a development server, or APK to run from the signed package.
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { chromium } = require('playwright');
const { archive, mount, root } = require('./apk-mount.cjs');

const url = process.env.APK ? root+'index.html' : process.env.GAME_URL || 'http://127.0.0.1:8080/';
const output = process.env.SCREEN || 'test-results/edicts-flow61';
const chapters = {
  domestic: ['farm', 'trade', 'patrol', 'govern', 'exchange', 'transport', 'search'],
  personnel: ['move', 'items', 'treat-people', 'captives', 'banish', 'execute'],
  military: ['battle', 'scout', 'recruit', 'distribution', 'raid'],
  diplomacy: ['embassy', 'induce', 'alienate', 'canvass', 'counterespionage', 'scout', 'rescue']
};
const last = { domestic: 'search', personnel: 'disposal', military: 'raid', diplomacy: 'rescue' };
const action = (key, id) => `[data-action="${key}"]${id == null ? '' : `[data-id="${id}"]`}`;
const group = key => `[data-command-group="${key}"]`;
const entry = key => `.edict-actions [data-id="${key}"]`;
const book = chapter => `.edict-book[data-chapter="${chapter}"]`;

// Run in a fresh browser context. Use the normal save writer and continue button.
async function fixture(known) {
  const { GameModel } = await import('./src/game/GameModel.js');
  const { loadCatalog } = await import('./src/game/GameData.js');
  const { expandedCatalog } = await import('./src/game/ScenarioExpansion.js');
  const { checkpoint } = await import('./src/game/SaveStore.js');
  const game = new GameModel(expandedCatalog(await loadCatalog()), 2, '孙权', 6172);
  const city = name => game.cities.find(c => c.name === name);
  const home = city('建业'), enemy = city('寿春');
  home.money = 5000;
  const capture = (from, to) => {
    const person = game.generals(from.id).find(g => g.name !== from.governor && g.name !== from.owner);
    game.captureGeneral(person, to.name);
    game.stationExpedition(from, to, [person]);
    return person;
  };
  const prisoner = capture(enemy, home);
  const missing = capture(home, enemy);
  game.generals(home.id)[0].stamina = 60;
  if (known) game.recordCityIntel(enemy);
  if (!checkpoint(game.state)) throw Error('未创建战局');
  return { prisoner: prisoner.name, missing: missing.name, enemy: enemy.id, unknown: city('许昌').id,
    friendly: city('吴').id, strength: game.totalTroops(enemy).toLocaleString('zh-CN') };
}

async function run(browser, zip, width, height, known) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers:'block' });
  const session = await page.context().newCDPSession(page);
  page.setDefaultTimeout(4500);
  const prefix = `${output}/${width}-${known ? 'known' : 'unknown'}`;
  const result = { width, height, known, tabs: [], actions: [], ends: [], reviews: [], errors: [] };
  page.on('pageerror', e => result.errors.push(String(e.stack)));
  page.on('console', m => { if (m.type() === 'error' && /交互失败|保存失败/.test(m.text())) result.errors.push(m.text()); });
  const loc = selector => page.locator(selector).first();
  const see = selector => loc(selector).waitFor({ state: 'visible' });
  const tap = selector => loc(selector).tap();
  const back = () => tap('.strategy-command-sheet .task-back, .vault-screen [data-do=back]');
  const shot = name => page.screenshot({ path: `${prefix}-${name}.png` });
  const text = selector => loc(selector).innerText();
  let step = 'load', data, baseline;

  // Flush any unsaved mutations too, including RNG, news, cooldowns and city inventories.
  async function snapshot() {
    return page.evaluate(async () => {
      const { readCheckpoint } = await import('./src/game/SaveStore.js');
      window.bayeSuspend();
      window.bayeResume();
      if (/自动保存失败|其他窗口已有新进度/.test(document.body.innerText)) throw Error('无法核对自动档');
      return readCheckpoint().state;
    });
  }
  async function unchanged() {
    const now = await snapshot();
    const diff = [...new Set([...Object.keys(baseline), ...Object.keys(now)])]
      .filter(k => JSON.stringify(baseline[k]) !== JSON.stringify(now[k]));
    assert.deepEqual(diff, [], `${step} 改动战局字段：${diff.join('、')}`);
  }
  async function review(open, confirm) {
    // Two fast taps near the bottom of the screen must only open the review,
    // even if the final confirmation is placed at the same coordinates.
    await loc(open).scrollIntoViewIfNeeded();
    const box=await loc(open).boundingBox();
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
    await page.touchscreen.tap(x,y);
    const guarded=await loc(confirm).isDisabled();
    await page.touchscreen.tap(x,y);
    assert.ok(guarded,`${step} 打开确认页时未拦截连点`);
    await see(confirm+':enabled');
    result.reviews.push({step,x,y});
  }
  async function switchTo(chapter) {
    step = 'tab-' + chapter;
    await tap(`.edict-book footer ${action('open-command', chapter)}`);
    await see(`${book(chapter)} footer ${action('open-command', chapter)}[aria-pressed=true]`);
    assert.equal(await page.locator('.edict-book footer [aria-pressed=true]').count(), 1);
    result.tabs.push(chapter);
  }
  // A real touch drag, before Playwright can auto-scroll the last button for a tap.
  async function checkEnd(chapter) {
    const id = last[chapter];
    step = chapter + '-end';
    assert.equal(await loc('.edict-actions > :last-child').getAttribute('data-id'), id);
    const pane = await loc('.edict-actions').boundingBox();
    const bottom = pane.y + pane.height;
    if (await loc(entry(id)).evaluate(el => el.getBoundingClientRect().bottom > el.parentElement.getBoundingClientRect().bottom)) {
      const touch = (type, y) => session.send('Input.dispatchTouchEvent', {
        type, touchPoints: y == null ? [] : [{ x: width * .72, y }]
      });
      await touch('touchStart', bottom - 20);
      for (let n = 1; n <= 10; n++) await touch('touchMove', bottom - 20 - n * pane.height * .065);
      await touch('touchEnd');
    }
    await page.waitForFunction(id => {
      const button = document.querySelector(`.edict-actions [data-id="${id}"]`);
      if (!button) return false;
      const r = button.getBoundingClientRect(), footer = document.querySelector('.edict-book footer').getBoundingClientRect();
      return r.bottom <= footer.top + 1 && r.top >= button.parentElement.getBoundingClientRect().top - 1 &&
        button.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 4));
    }, id);
    assert.deepEqual(await page.locator('.edict-book, .edict-actions, .edict-action').evaluateAll(nodes =>
      nodes.filter(n => n.scrollWidth > n.clientWidth + 1 || (n.matches('button') && n.offsetHeight < 48)).map(n => n.dataset.id || n.className)), []);
    await shot(chapter + '-end');
    result.ends.push(id);
  }
  async function order(type) {
    const sheet = type === 'battle' ? '.expedition-sheet' : `[data-order-type="${type}"]`;
    await see(`${sheet} ${action('choose-general')}:enabled`);
    if(type==='recruit' && await loc(`${sheet} [data-action=recruit-reset]`).isVisible())await tap(`${sheet} [data-action=recruit-reset]`);
    await tap(`${sheet} ${action('choose-general')}:enabled`);
    await see(`${sheet} ${action('choose-general')}[aria-pressed=true]`);
    const submit = {recruit:'确认征兵', exchange:'确认卖粮', transport:'确认运输', raid:'核对掠夺', battle:'核对军令'};
    if(['farm','trade','move','scout','search','surrender','alienate','canvass'].includes(type)){
      await tap(`${sheet} ${action('review-order')}`);
      assert.equal(await text(`.roll-sheet ${action('submit-order')}`),'确认下令');
      await unchanged();await tap('.roll-sheet footer [data-sheet=back]');
    }else assert.equal(await text(`${sheet} ${action(type==='battle'?'march-review':'submit-order')}`),submit[type] || '确认下令');
    if (type === 'raid') {
      await review(action('submit-order'),`${group('raid-review')} ${action('confirm-raid')}`);
      assert.match(await text('.cp-danger'), /民忠、农业、商业各减半.*不可撤回/);
      await unchanged();
      await shot('raid-review');
      await tap(action('cancel-raid'));
      await see(`${sheet} ${action('choose-general')}[aria-pressed=true]`);
    }
    await tap(`${sheet} .task-actions ${action('cancel-order')}`);
  }
  async function destination(type) {
    const title = { scout: '选择侦察城', move: '选择调入城', battle: '选择目标城', transport: '选择目的城' };
    assert.ok((await text('.jw-map-orders #target-title')).includes(title[type]));
    await tap(action('open-map-panel', 'destinations'));
    const list = 'dialog[data-panel=destinations]';
    const row = id => `${list} ${action('map-order-target', id)}`;
    if (type === 'battle') {
      assert.match(await text(row(data.unknown)), /许昌[\s\S]*兵力未知/);
      assert.match(await text(row(data.enemy)), known ? new RegExp(`寿春[\\s\\S]*本月 ${data.strength} 兵`) : /寿春[\s\S]*兵力未知/);
      await shot('battle-targets');
    }
    await tap(row(['move', 'transport'].includes(type) ? data.friendly : data.enemy));
    if (type === 'transport') return;
    await order(type);
    if (await loc(list).isVisible()) await tap(`${list} ${action('close-map-panel')}`);
    await tap(action('cancel-map-order'));
  }
  async function disposal(kind) {
    await tap(entry('disposal'));
    await tap(`${group('disposal')} ${action('open-command', kind)}`);
    const target = page.locator(`${group(kind)} ${action('choose-disposal')}`).filter({ hasText: data.prisoner });
    await target.tap();
    await review(action('review-dispose'),`${group(kind + '-review')} ${action('confirm-personnel-review')}`);
    assert.equal(await text('.disposal-review-names li'), data.prisoner);
    assert.match(await text('.strategy-personnel-review'), kind === 'execute' ? /永久.*无法撤销/ : /在野.*随机/);
    await unchanged();
    await shot(kind + '-review');
    await tap(action('cancel-personnel-review'));
    assert.equal(await target.getAttribute('aria-pressed'), 'true');
    await back();
    await see(group('disposal'));
    await back();
  }
  async function visit(chapter, id, tab) {
    step = `${chapter}-${id}${tab ? '-' + tab : ''}`;
    if (id === 'execute' || id === 'banish') await disposal(id);
    else {
      await tap(entry(id) + (tab ? `[data-tab="${tab}"]` : id==='embassy'?':not([data-tab])':''));
      if (['farm', 'trade', 'govern', 'patrol', 'search', 'raid', 'recruit'].includes(id)) await order(id);
      else if (['battle', 'move', 'scout'].includes(id)) await destination(id);
      else if (['induce', 'alienate', 'canvass', 'counterespionage'].includes(id)) {
        if(['alienate','canvass'].includes(id))await tap(`${group('diplomacy-targets')} ${action('review-enemy')}:enabled`);
        await tap(`${action('diplomacy-target')}:enabled`);
        await order(id);
        await see(group('diplomacy-targets'));
        await back();
      } else if (id === 'embassy') {
        await see(`${group('embassy-' + (tab || 'map'))} .fo-tabs [data-tab="${tab || 'map'}"][aria-pressed=true]`);
        await back();
      } else {
        await see(group(id));
        if (id === 'transport' || id === 'exchange') {
          if (id === 'transport') {
            await tap(action('economy-map-target'));
            await destination('transport');
            await tap(action('economy-max', 'food'));
          } else await tap(action('economy-direction', 'sell'));
          await tap(action('economy-choose-general'));
          await order(id);
        } else if (id === 'items') {
          for(const tab of ['store','army','prison'])await see('.vault-screen [data-do="tab:'+tab+'"]');
        } else if (id === 'treat-people') {
          await tap(action('choose-treat') + ':enabled');
          await tap(action('review-treat-batch'));
          await see(group('treat-review'));
          await tap(action('cancel-personnel-review'));
        } else if (id === 'captives') {
          await tap(action('menu-surrender-target') + ':enabled');
          await order('surrender');
        } else if (id === 'distribution') {
          await tap(action('menu-distribute-general') + ':enabled');
          await tap(action('cancel-distribution'));
        } else if (id === 'rescue') {
          await tap(action('rescue-select') + ':enabled');
          assert.ok((await text(group('rescue-terms'))).includes(data.missing));
          await back();
        }
        await see(group(id));
        await back();
      }
    }
    await see(book(chapter));
    await unchanged();
    result.actions.push({ chapter, id, tab });
    console.log(width, known ? 'known' : 'unknown', step, 'OK');
  }
  try {
    if(zip)await mount(page,zip,result.errors);
    await page.goto(url);
    data = await page.evaluate(fixture, known);
    await page.reload();
    await tap('[data-action=load-slot][data-slot="0"]');
    await see('.map-city[data-city="建业"]');
    if (await loc('.map-city[data-city="建业"]').getAttribute('aria-pressed') !== 'true') await tap('.map-city[data-city="建业"]');
    baseline = await snapshot();
    await tap(action('open-command', 'domestic'));
    await see(book('domestic'));
    if (known) {
      await switchTo('diplomacy');
      for (const [chapter, ids] of Object.entries(chapters)) {
        await switchTo(chapter);
        await checkEnd(chapter);
        for (const id of ids) await visit(chapter, id);
      }
      for (const tab of ['inbox', 'pacts', 'military']) await visit('diplomacy', 'embassy', tab);
      assert.equal(new Set(result.actions.map(a => a.id)).size, 24);
      assert.equal(new Set(result.tabs).size, 4);
      assert.equal(result.reviews.length,3);
    } else {
      await switchTo('diplomacy');
      for (const id of ['alienate', 'canvass', 'counterespionage']) {
        assert.ok(await loc(entry(id)).isDisabled());
        assert.match(await text(entry(id)), /侦察/);
      }
      await checkEnd('diplomacy');
      await visit('diplomacy', 'scout');
      await switchTo('military');
      await visit('military', 'battle');
    }
    await tap('.edict-book .task-back');
    await loc('.edict-book').waitFor({ state: 'hidden' });
    await unchanged();
    assert.deepEqual(result.errors, []);
    result.passed = true;
  } catch (error) {
    result.failed = step;
    result.errors.push(error.stack);
    result.screen = await page.locator('body').innerText().catch(() => '');
    await shot('failure-' + step).catch(() => {});
    console.error(prefix, step, error.message);
    process.exitCode = 1;
  } finally {
    writeFileSync(prefix + '.json', JSON.stringify(result, null, 2));
    await page.context().close();
  }
}

(async () => {
  mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const zip = process.env.APK ? archive(process.env.APK) : null;
  try {
    for (const [width, height] of [[320, 568], [390, 844]]) {
      for (const known of [false, true]) await run(browser, zip, width, height, known);
    }
  } finally { zip?.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
