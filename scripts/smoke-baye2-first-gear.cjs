const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { chromium } = require('playwright');

const openings = [
  { scenario: 1, ruler: '张绣', city: '宛城', item: '孙膑兵法', register: true, width: 360 },
  { scenario: 3, ruler: '公孙康', city: '襄平', item: '吴子兵法', register: false, width: 320 }
];
const loadout = { scenario: 0, ruler: '董卓', city: '洛阳', item: '护心镜', register: true, recipient: '吕布', replace: '赤兔' };
const seed = 20261213;

async function run(browser, opening, path) {
  const page = await browser.newPage({ viewport: { width: opening.width, height: 720 }, isMobile: true, hasTouch: true });
  try {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', line => { if (line.type() === 'error' && /交互失败/.test(line.text())) errors.push(line.text()); });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
    const setup = await page.evaluate(async ({ opening, seed }) => {
      const { GameModel } = await import('/src/game/GameModel.js');
      const { loadCatalog } = await import('/src/game/GameData.js');
      const { checkpoint } = await import('/src/game/SaveStore.js');
      const game = new GameModel(await loadCatalog(), opening.scenario, opening.ruler, seed);
      const city = game.ownedCities().find(city => city.name === opening.city);
      const item = city.items.find(item => item.name === opening.item);
      const good = game.good(item.name);
      const actor = game.availableGenerals(city.id, 'investigate').sort((a, b) => game.intelligence(b) - game.intelligence(a))[0];
      const recipient = game.itemTargets(city, 'give').find(person => opening.recipient
        ? person.name === opening.recipient && game.equipmentReplacements(city, person, good).some(old => old.name === opening.replace)
        : !game.itemUseError(person, good));
      if (item.found || !actor || !recipient) throw Error('开局缺少待查装备或执行人选');
      checkpoint(game.state);
      return { itemId: item.id, actor: actor.id, recipient: recipient.id, cityId: city.id,
        original: recipient.equipment.find(item => item.name === opening.replace),
        retained: recipient.equipment.find(item => item.name !== opening.replace) };
    }, { opening, seed });

    let taps = 0;
    const action = (name, id) => page.locator('[data-action="' + name + '"]' +
      (id === undefined ? '' : '[data-id="' + id + '"]')).first();
    const tap = async (name, id) => {
      await action(name, id).tap();
      taps++;
    };
    const vault = key=>page.locator('.vault-screen [data-do="'+key+'"]');
    const choose = async key=>{await vault(key).tap();taps++;};
    const receipt = page.locator('.vault-screen .receipt');
    const audience = page.locator('.month-dispatch[open]');
    const next = audience.locator('[data-month-next]');
    const advance = async () => {
      await next.tap();
      taps++;
    };
    async function finishAudience() {
      for (let count = 0; await audience.isVisible(); count++) {
        if (count === 60) throw Error('月报没有结束');
        await advance();
      }
    }
    async function openCityVault(itemId) {
      await tap('open-command', 'personnel');
      await tap('open-command', 'items');
      await choose('pick:'+itemId);
    }
    function waitForGear(itemId, returnedId) {
      return page.waitForFunction(({ cityId, recipient, itemId, returnedId }) => {
        const newest = [0, 1].map(slot => JSON.parse(localStorage.getItem('sanguo-baye2-auto-' + slot)))
          .filter(Boolean).sort((a, b) => b.savedAt - a.savedAt)[0];
        const city = newest?.state.cities.find(city => city.id === cityId);
        return city && !city.items.some(item => item.id === itemId) &&
          (!returnedId || city.items.some(item => item.id === returnedId && item.found)) &&
          city.generals.find(person => person.id === recipient)?.equipment.some(item => item.id === itemId);
      }, { cityId: setup.cityId, recipient: setup.recipient, itemId, returnedId }, { timeout: 5000 });
    }

    await page.reload();
    await page.locator('[data-action=load-slot][data-slot="0"]').tap();
    await action('month').waitFor();
    const start = performance.now();
    await tap('open-command', 'world');
    await tap('open-command', 'discoveries');
    await page.locator('[data-ask-officer]').fill(opening.item);
    if (opening.register) await tap('inquiry-register', setup.itemId);
    await page.locator('.inquiry-entry').filter({ hasText: opening.item }).locator('[data-action=pursue-treasure]').tap();
    taps++;
    await tap('choose-general', setup.actor);
    await tap('submit-order');
    assert.match(await page.locator('.toast').innerText(), /追查.*已下令.*月末执行/);
    assert.equal(await audience.count(), 0);
    assert.ok(await page.locator('[data-command-group=discoveries]').isVisible());
    await tap('command-back');
    assert.ok(await page.locator('[data-command-group=world]').isVisible());
    await tap('command-back');

    const award = audience.locator('[data-world-award][data-id="' + setup.itemId + '"]:visible');
    let monthAtAcquisition;
    for (let month = 1; month <= 6 && !monthAtAcquisition; month++) {
      await tap('month');
      await tap('confirm-month');
      await audience.waitFor();
      for (let count = 0; await audience.isVisible(); count++) {
        if (await award.count()) {
          monthAtAcquisition = month;
          break;
        }
        if (count === 60) throw Error('月报没有结束');
        await advance();
      }
    }
    assert.ok(monthAtAcquisition, '六次月结内应取得开局附近指定装备');
    const acquired = performance.now();
    const acquisitionTaps = taps;
    const reportPosition = await audience.locator('[data-month-position]').textContent();

    if (path === 'shortcut') {
      assert.ok(await audience.locator('.story-choices').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await award.tap();
      taps++;
      if (process.env.CHECK_CANCEL) {
        await choose('back');
        assert.equal(await audience.locator('[data-month-position]').textContent(), reportPosition);
        await award.tap();
        taps++;
      }
    } else {
      await finishAudience();
      if (setup.original) await tap('city', setup.cityId);
      await openCityVault(setup.itemId);
    }
    const review = page.locator('.vault-screen .check');
    if (setup.original) assert.match(await vault('review:'+setup.recipient).innerText(), /需替换/);
    await choose('review:'+setup.recipient);
    assert.match((await review.innerText()).replace(/\s+/g,' '), new RegExp(opening.item));
    if (setup.original) {
      assert.ok(await vault('confirm').isDisabled());
      assert.equal(await review.locator('.swapChoice').count(), 2);
      await choose('swap:'+setup.retained.id);
      assert.match((await review.innerText()).replace(/\s+/g,' '), /方天画戟退回洛阳府库/);
      if (process.env.CHECK_CANCEL) {
        await choose('back');
        await choose('review:'+setup.recipient);
        assert.ok(await vault('confirm').isDisabled());
      }
      await choose('swap:'+setup.original.id);
      assert.match((await review.innerText()).replace(/\s+/g,' '), /赤兔退回洛阳府库/);
      assert.match((await review.innerText()).replace(/\s+/g,' '), /平原移动力 8 → 5/);
      assert.match((await review.innerText()).replace(/\s+/g,' '), /失去.*普攻与物理绝技增伤 15%/);
      assert.ok(await review.locator('.swaps').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    }
    await choose('confirm');
    const equipped = performance.now();
    const awardTaps = taps - acquisitionTaps;
    assert.ok(await receipt.isVisible());
    assert.ok((await receipt.innerText()).includes(opening.item));
    await waitForGear(setup.itemId, setup.original?.id);
    await choose('finish');
    if (path === 'shortcut') {
      assert.ok(await audience.isVisible());
      assert.equal(await audience.locator('[data-month-position]').textContent(), reportPosition);
      assert.equal(await award.count(), 0);
    }
    if (setup.original) {
      const readLoadout = () => page.evaluate(async ({ cityId, recipient }) => {
        const { readCheckpoint } = await import('/src/game/SaveStore.js');
        const city = readCheckpoint().state.cities.find(city => city.id === cityId);
        const person = city.generals.find(person => person.id === recipient);
        return { vault: city.items, equipment: person.equipment, loyalty: person.loyalty };
      }, setup);
      await finishAudience();
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await action('month').waitFor();
      const equipped = await readLoadout();
      assert.deepEqual(equipped.equipment.map(item => item.id), [setup.retained.id, setup.itemId]);
      assert.deepEqual(equipped.vault.find(item => item.id === setup.original.id), { ...setup.original, found: true });
      await tap('city', setup.cityId);
      await openCityVault(setup.original.id);
      await choose('review:'+setup.recipient);
      await choose('swap:'+setup.itemId);
      assert.match((await review.innerText()).replace(/\s+/g,' '), /护心镜退回洛阳府库/);
      assert.match((await review.innerText()).replace(/\s+/g,' '), /平原移动力 5 → 8/);
      assert.match((await review.innerText()).replace(/\s+/g,' '), /失去.*兵损减少三分之一/);
      await choose('confirm');
      await waitForGear(setup.original.id, setup.itemId);
      assert.ok(await receipt.isVisible());
      assert.match(await receipt.innerText(), /赤兔/);
      const restored = await readLoadout();
      assert.deepEqual(restored.equipment, [setup.retained, setup.original]);
      assert.deepEqual(restored.vault.find(item => item.id === setup.itemId), { ...equipped.equipment[1], found: true });
      assert.equal(restored.loyalty, equipped.loyalty);
      await choose('finish');
    }
    assert.deepEqual(errors, []);
    return { ...opening, path, seed, monthAtAcquisition, acquisitionTaps,
      awardTaps,
      textEntries: 1, acquisitionMs: Math.round(acquired - start), awardMs: Math.round(equipped - acquired) };
  } finally {
    await page.close();
  }
}

(async () => {
  const checkLoadout = process.env.SCENARIO === '0';
  const selected = checkLoadout ? [320, 430].map(width => ({ ...loadout, width }))
    : openings.filter(opening => !process.env.SCENARIO || opening.scenario === Number(process.env.SCENARIO));
  const paths = (checkLoadout ? ['shortcut'] : ['manual', 'shortcut']).filter(path => !process.env.PATH_MODE || path === process.env.PATH_MODE);
  assert.ok(selected.length && paths.length, 'SCENARIO 可选 0、1 或 3，剧本 0 仅验月报直达换装');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const opening of selected) {
      for (const path of paths) {
        console.log(JSON.stringify(await run(browser, opening, path)));
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
