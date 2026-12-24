const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function run(browser, width) {
  const page = await browser.newPage({ viewport:{width,height:720}, isMobile:true, hasTouch:true });
  page.setDefaultTimeout(8000);
  try {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', line => { if (line.type() === 'error' && /交互失败/.test(line.text())) errors.push(line.text()); });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
    const fixture = await page.evaluate(async () => {
      const { GameModel } = await import('/src/game/GameModel.js');
      const { loadCatalog } = await import('/src/game/GameData.js');
      const { checkpoint } = await import('/src/game/SaveStore.js');
      const game = new GameModel(await loadCatalog(),2,'刘备',20261213);
      const city = game.ownedCities().find(city => city.name === '江夏');
      const archer = city.generals.find(person => person.name === '赵云');
      const sailor = city.generals.find(person => person.name === '周仓');
      const stock = name => {
        const source = game.cities.find(candidate => candidate.items.some(item => item.name === name));
        if (!source) throw Error(`剧本府库缺少${name}`);
        const index = source.items.findIndex(item => item.name === name);
        const [item] = source.items.splice(index,1);
        city.items.push(item);
        game.discoverItem(city,item,true);
        return item.id;
      };
      // Prepare two full kits from existing scenario items. Awards and swaps under test use the UI.
      game.grantCityItem(city,archer,stock('三略'));
      game.grantCityItem(city,sailor,stock('惊帆'));
      game.grantCityItem(city,sailor,stock('青囊书'));
      const bow = {person:archer.id, incoming:stock('火药弹'), outgoing:archer.equipment.find(item => item.name === '望月枪').id};
      const navy = {person:sailor.id, incoming:stock('走舸'), outgoing:sailor.equipment.find(item => item.name === '惊帆').id};
      const fruit = stock('统率力果');
      checkpoint(game.state);
      return {cityId:city.id,bow,navy,fruit};
    });

    const action = (key, id) => page.locator(`[data-action="${key}"]${id == null ? '' : `[data-id="${id}"]`}:not([inert],[inert] *)`).first();
    const tap = (key, id) => action(key,id).tap();
    const vault = id=>page.locator('.vault-screen [data-do="'+id+'"]');
    const report = page.locator('.vault-screen .receipt');
    const load = async () => {
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
    };
    const swap = async ({person,incoming,outgoing}, rejected) => {
      assert.ok(await page.locator('.edict-book[data-chapter=personnel]').isVisible());
      await tap('open-command','items');
      await vault('pick:'+incoming).tap();
      assert.ok(await vault('review:'+rejected).isDisabled());
      await vault('review:'+person).tap();
      await vault('swap:'+outgoing).tap();
    };
    const confirm = async incoming => {
      await vault('confirm').tap();
      assert.match(await report.innerText(),/已装备.*退回江夏府库/);
      await vault('finish').tap();
      await vault('back').tap();
      await page.waitForFunction(id => [0,1].some(slot => {
        const state = JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+slot))?.state;
        return state?.cities.some(city => city.generals.some(person => person.equipment.some(item => item.id === id)));
      }),incoming);
    };

    await load();
    await tap('city',fixture.cityId);
    await tap('open-command','personnel');
    await tap('open-command','items');
    await vault('filter:果实').tap();
    await vault('pick:'+fixture.fruit).tap();
    await vault('review:'+fixture.bow.person).tap();
    const fruitPreview = await page.locator('.vault-screen .check').innerText();
    assert.match(fruitPreview,/统率\s*94\s*→\s*96/);
    assert.match(fruitPreview,/带兵上限\s*1,738\s*→\s*1,762/);
    assert.equal(await page.locator('.vault-screen [data-do^="swap:"]').count(),0);
    await vault('confirm').tap();
    assert.match(await report.innerText(),/已使用统率力果/);
    await vault('finish').tap();
    await vault('book').tap();
    await vault('filter:已用').tap();
    assert.match(await page.locator('.vault-screen').innerText(),/赵云已使用/);
    await vault('back').tap();
    await vault('back').tap();
    await load();
    const saved = await page.evaluate(async ({cityId,bow,fruit}) => {
      const { readCheckpoint } = await import('/src/game/SaveStore.js');
      const { state } = readCheckpoint();
      const city = state.cities.find(c=>c.id===cityId);
      const z = city.generals.find(g=>g.id===bow.person);
      return [z.leadership,z.force,z.intelligence,z.equipment.map(i=>i.name),state.usedItems.filter(i=>i.id===fruit).length];
    },fixture);
    assert.deepEqual(saved,[96,98,87,['望月枪','三略'],1]);
    await tap('city',fixture.cityId);
    await tap('open-command','personnel');
    await swap(fixture.bow,fixture.navy.person);
    const review = page.locator('.vault-screen .check');
    const grids = review.locator('.mask');
    // 两件武器同为武力 +3，换下三略才会引起实际攻防变化。
    assert.doesNotMatch((await review.innerText()).replace(/\s+/g,' '),/物攻 \d+ → \d+/);
    await review.getByRole('button',{name:'换下三略'}).tap();
    const stats=review.locator('summary').filter({hasText:'攻防变化'});
    if(await stats.count())await stats.tap();
    assert.match((await review.innerText()).replace(/\s+/g,' '),/物攻 \d+ → \d+/);
    assert.match((await review.innerText()).replace(/\s+/g,' '),/谋攻 \d+ → \d+/);
    assert.ok(await review.locator('.scroll').evaluate(el => el.scrollWidth <= el.clientWidth+1));
    await vault('swap:'+fixture.bow.outgoing).tap();
    assert.equal(await grids.count(),2);
    assert.match(await grids.first().getAttribute('aria-label'),/平原普攻范围/);
    assert.equal(await grids.nth(0).locator('i').count(),8);
    assert.equal(await grids.nth(1).locator('i').count(),24);
    assert.ok(await review.locator('.scroll').evaluate(el => el.scrollWidth <= el.clientWidth+1));
    await confirm(fixture.bow.incoming);

    await swap(fixture.navy,fixture.bow.person);
    assert.match((await review.innerText()).replace(/\s+/g,' '),/平原移动力 6 → 5/);
    assert.match((await review.innerText()).replace(/\s+/g,' '),/水面起步移动力 6 → 7/);
    await confirm(fixture.navy.incoming);

    const scene = await page.evaluate(async ({cityId,bow,navy}) => {
      const { GameModel } = await import('/src/game/GameModel.js');
      const { attackRangeContains, battleMovementBudget } = await import('/src/game/BattleCore.js');
      const { checkpoint, readCheckpoint } = await import('/src/game/SaveStore.js');
      const game = GameModel.restore(readCheckpoint().state);
      const city = game.city(cityId);
      const force = [bow,navy].map(kit => {
        const person = city.generals.find(person => person.id === kit.person);
        if (!person.equipment.some(item => item.id === kit.incoming) || !city.items.some(item => item.id === kit.outgoing && item.found))
          throw Error('存档没有保存换装或原物');
        return person;
      });
      const enemyCity = game.expeditionTargets(city).find(other => game.generals(other.id).some(person => person.troops));
      game.openAttackBattle(city,enemyCity,force,800,0);
      const battle = game.battle;
      const [archer,sailor] = battle.units;
      const target = battle.units.find(unit => unit.side === 'enemy');
      // Fixed positions give the bow a straight three-tile shot and the navy two starting terrains.
      const [x,y] = [5,5];
      for (const pos of [{x,y},{x:x+3,y},{x,y:y+1}]) battle.map.tiles[pos.y][pos.x] = 'plain';
      Object.assign(archer,{x,y});
      Object.assign(target,{x:x+3,y});
      Object.assign(sailor,{x,y:y+1});
      const shore = battleMovementBudget(battle,sailor);
      battle.map.tiles[y+1][x] = 'river';
      const water = battleMovementBudget(battle,sailor);
      const originalCanAttack = attackRangeContains(battle,{...archer,equipmentNames:['望月枪','三略']},target);
      const preview = game.battleStrikePreview(archer,target);
      if (shore !== 5 || water !== 7 || originalCanAttack || !preview?.losses) throw Error('出战结果与换装预览有差异');
      checkpoint(game.state);
      return {target:target.id,x:target.x,y:target.y,remaining:target.troops-preview.losses};
    },fixture);

    await load();
    await page.locator('.jade-viewport').waitFor();
    await tap('battle-attack');
    await page.locator(`[data-action="tile"][data-x="${scene.x}"][data-y="${scene.y}"]`).evaluate(tile => tile.click());
    await page.locator('.battle-forecast').waitFor();
    await tap('battle-preview-confirm');
    await page.waitForFunction(({target,remaining}) => [0,1].some(slot => {
      const units = JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+slot))?.state?.battle?.units;
      return units?.find(unit => unit.id === target)?.troops === remaining;
    }),scene);
    await load();
    await page.locator('.jade-viewport').waitFor();
    const remaining = await page.evaluate(async id => {
      const { readCheckpoint } = await import('/src/game/SaveStore.js');
      return readCheckpoint().state.battle.units.find(unit => unit.id === id)?.troops;
    },scene.target);
    assert.equal(remaining,scene.remaining);
    assert.deepEqual(errors,[]);
    console.log(`${width} 宽 · 统率力果、赵云换火药弹、周仓换走舸、兵种拒绝、府库原物、出战兵损及读档通过`);
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for (const width of [320,430]) await run(browser,width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
