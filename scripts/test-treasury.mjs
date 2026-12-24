import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { treasuryFor, startTab, stockCounts } from '../src/game/Treasury.js';
import { validateLedger, knownHoldings } from '../src/game/TreasureLedger.js';
import { rivalGrantPlan } from '../src/game/LoadoutCouncil.js';
import { perspective } from '../src/game/RivalCouncil.js';

function fixture() {
  const goods = [
    { name: '统率力果', type: '使用', force: 0, intelligence: 0, leadership: 2 },
    { name: '太玄兵符', type: '使用', armyType: '玄兵' },
    { name: '三略', type: '装备', intelligence: 8 },
    { name: '火药弹', type: '装备', force: 3 },
    { name: '望月枪', type: '装备', force: 3 },
    { name: '赤兔', type: '装备', speed: 3 }
  ];
  const item = (name, id) => ({ name, id });
  const officer = {
    id: 'z',
    cityId: 0,
    name: '赵云',
    status: 'active',
    owner: '刘备',
    level: 1,
    leadership: 94,
    force: 98,
    intelligence: 87,
    armsType: '弓兵',
    loyalty: 88,
    experience: 0,
    stamina: 100,
    equipment: [item('望月枪', '0:g:z:0'), item('三略', '0:g:z:1')]
  };
  const other = {
    ...officer,
    id: 'c',
    name: '曹仁',
    owner: '曹操',
    cityId: 1,
    armsType: '步兵',
    force: 99,
    leadership: 72,
    equipment: []
  };
  const city = {
    id: 0,
    name: '江夏',
    owner: '刘备',
    money: 800,
    food: 4000,
    troops: 200,
    initialGeneralTroops: 100,
    farming: 100,
    farmingLimit: 300,
    commerce: 200,
    commerceLimit: 300,
    disaster: 70,
    loyalty: 80,
    generals: [officer],
    items: ['统率力果', '太玄兵符', '火药弹', '赤兔'].map((name, n) => ({ name, id: '0:c:' + n, found: n !== 3 }))
  };
  const enemy = {
    ...city,
    id: 1,
    name: '襄阳',
    owner: '曹操',
    generals: [other, { ...other, id: 'd', name: '张辽', force: 80, leadership: 98 }],
    items: []
  };
  const catalog = { goods, scenarios: [{ year: 208, rulers: ['刘备', '曹操'], cities: [city, enemy] }] };
  const game = new GameModel(catalog, 0, '刘备', 124);
  const home = game.city(0);
  return { catalog, game, home, g: home.generals[0], vault: treasuryFor(game, home) };
}

test('统率力果按实际带兵上限预览，满装使用只消耗一枚，读档后保留属性与归属', () => {
  const { game, home, g, vault } = fixture();
  const [fruit] = home.items;
  const before = structuredClone(game.state);
  const { p } = vault.draft(g, fruit);
  assert.deepEqual(vault.attrSummary(p), { 统率: 96, 武力: 101, 智力: 95, 带兵上限: 1762, 忠诚: 96 });
  assert.equal(vault.battleStats(p).data.物攻, 101);
  assert.deepEqual(game.state, before);
  const report = game.manageItem(home.id, g.id, fruit.id, 'give');
  assert.match(report.resultDetail.summary, /统率 \+2.*1762/);
  assert.doesNotMatch(report.resultDetail.summary, /武力|智力/);
  assert.deepEqual(g, p);
  assert.equal(g.troops, before.cities[0].generals[0].troops);
  assert.deepEqual(g.equipment, before.cities[0].generals[0].equipment);
  assert.throws(() => game.manageItem(home.id, g.id, fruit.id, 'give'));
  const restored = GameModel.restore(game.state);
  assert.equal(restored.city(0).generals[0].leadership, 96);
  assert.equal(knownHoldings(restored).filter((i) => i.group === 'used' && i.itemId === fruit.id).length, 1);
  validateLedger(restored.state);
});

test('旧存档只更新道具定义，不重算已使用的果实或改写存档快照', () => {
  const { catalog, game } = fixture();
  const def = game.good('统率力果');
  delete def.leadership;
  Object.assign(def, { force: 1, intelligence: 1, description: '武力+1、智力+1' });
  const snapshot = structuredClone(game.state);
  for (const data of [catalog, null]) {
    const saved = GameModel.restore(snapshot, data);
    const [g] = saved.city(0).generals;
    assert.deepEqual([g.force, g.intelligence, g.leadership], [98, 87, 94]);
    saved.manageItem(0, g.id, '0:c:0', 'give');
    assert.deepEqual([g.force, g.intelligence, g.leadership], [98, 87, 96]);
  }
  game.manageItem(0, 'z', '0:c:0', 'give');
  const past = GameModel.restore(game.state, catalog).city(0).generals[0];
  assert.deepEqual([past.force, past.intelligence, past.leadership], [99, 88, 94]);
  assert.equal(snapshot.goods[0].force, 1);
});

test('敌方以统率评估统率力果，实际使用与玩家一致', () => {
  const { game, home } = fixture();
  const enemy = game.city(1);
  enemy.items.push(home.items.shift());
  const plan = rivalGrantPlan(perspective(game, enemy.owner), enemy);
  assert.equal(plan.g.name, '张辽');
  game.awardAICityItem(enemy);
  assert.equal(enemy.generals[1].leadership, 100);
  assert.equal(enemy.generals[1].force, 80);
  assert.equal(enemy.items.length, 0);
  assert.equal(
    knownHoldings(game).some((i) => i.name === '统率力果'),
    false
  );
  validateLedger(game.state);
});

test('换装按物品实例校验，显示净变化与已知兵符门槛，不暴露未发现道具', () => {
  const { game, home, g, vault } = fixture();
  const [, seal, bomb] = home.items;
  const [lance, book] = g.equipment;
  const before = structuredClone(game.state);
  assert.equal(vault.draft(g, bomb, lance.id).lostSeal, undefined);
  const preview = vault.draft(g, bomb, book.id);
  assert.equal(preview.lostSeal, seal);
  assert.equal(game.intelligence(preview.p), 87);
  assert.deepEqual(game.state, before);
  seal.found = false;
  assert.equal(vault.draft(g, bomb, book.id).lostSeal, undefined);
  assert.ok(vault.validate(g, bomb, 'give', 'missing'));
  assert.ok(vault.validate(g, { ...bomb }, 'give', book.id));
  assert.ok(vault.validate(g, seal, 'give'));
  assert.equal(vault.validate(g, bomb, 'give', book.id), '');
  game.manageItem(0, g.id, bomb.id, 'give', book.id);
  assert.deepEqual(vault.attrSummary(g), vault.attrSummary(preview.p));
  assert.ok(vault.stored(book.id));
  validateLedger(game.state);
});

test('满装备转兵不选替换，兵符一次消耗，只有不兼容的火药弹退回', () => {
  const { game, home, g, vault } = fixture();
  const [, seal, bomb] = home.items;
  assert.equal(vault.eligibility(g, seal).replace.length, 0);
  assert.equal(vault.draft(g, seal).removed.length, 0);
  game.manageItem(0, g.id, bomb.id, 'give', g.equipment[0].id);
  const before = structuredClone(game.state);
  const { p, removed } = vault.draft(g, seal);
  assert.deepEqual(
    removed.map((k) => k.id),
    [bomb.id]
  );
  assert.deepEqual(game.state, before);
  game.manageItem(0, g.id, seal.id, 'give');
  assert.deepEqual(g.equipment, p.equipment);
  assert.equal(g.armsType, '玄兵');
  assert.equal(vault.stored(seal.id), undefined);
  assert.ok(vault.stored(bomb.id));
  validateLedger(game.state);
});

test('三类库存按件统计，分组优先级与没收后的归属正确', () => {
  const { game, home, g, vault } = fixture();
  assert.deepEqual(stockCounts(home), { store: 3, army: 2, prison: 0 });
  assert.equal(startTab(home), 'store');
  for (const i of home.items) i.found = false;
  assert.equal(startTab(home), 'army');
  game.captureGeneral(g, home.name);
  assert.equal(startTab(home), 'prison');
  const item = g.equipment[0];
  const { p } = vault.draft(g, item, null, 'take');
  game.manageItem(0, g.id, item.id, 'confiscate');
  assert.equal(g.loyalty, p.loyalty);
  assert.deepEqual(stockCounts(home), { store: 1, army: 0, prison: 1 });
  assert.match(vault.stored(item.id).recovered, /赵云/);
  assert.equal(startTab(home), 'store');
  validateLedger(game.state);
});
