// Run with node --experimental-default-type=module scripts/test-treasure-clues.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameModel } from '../src/game/GameModel.js';

function fixture() {
  const generals = ['甲', '乙', '丙'].map((id, index) => ({
    id, name: id, status: 'active', owner: '刘禅', intelligence: 90 - index * 20,
    force: 60, troops: 100, stamina: 100, equipment: []
  }));
  const city = { id: 0, name: '成都', owner: '刘禅', money: 500, food: 5000, troops: 200, farming: 100,
    population: 1000, populationLimit: 5000, commerce: 20, disaster: 100, generals,
    items: [{ id: 'book', name: '六韬', found: false }, { id: 'fruit', name: '智力果', found: false }] };
  return GameModel.restore({ version: 8, scenarioId: 3, year: 225, month: 1, player: city.owner,
    cities: [city, { ...city, id: 1, name: '洛阳', owner: '曹丕', generals: [], items: [] }],
    goods: [{ name: '六韬', intelligence: 9, type: '装备', description: '智力+9' },
      { name: '智力果', intelligence: 2, type: '使用' }], messages: [], itemSystemInitialized: true });
}

function withRolls(values, action) {
  const original = Math.random;
  let index = 0;
  Math.random = () => values[index++] ?? 0.5;
  try { return action(); } finally { Math.random = original; }
}

function month(game, values) {
  game.runAI = () => {};
  return withRolls(values, () => game.endMonth()).reports;
}

test('寻访入队等级按我方在职武将中位数保底，封顶 15 级并保留更高原等级', () => {
  for (const [levels, baseLevel, expected] of [
    [[1, 5, 7], 1, 1],
    [[8, 12, 18], 1, 8],
    [[18, 22, 25], 1, 15],
    [[18, 22, 25], 19, 19]
  ]) {
    const game = fixture();
    const city = game.city(0);
    city.generals.forEach((general, index) => { general.level = levels[index]; });
    const candidate = { ...city.generals[0], id: '新人', name: '新人', owner: null, status: 'free', level: baseLevel };
    city.generals.push(candidate);
    game.action(0, 'search', '甲');
    const [report] = month(game, [.3, 0, 0, 0, 0]);
    assert.equal(candidate.level, expected);
    assert.deepEqual(report.resultDetail.metrics[0], { label: '入队等级', value: expected, unit: '级' });
    assert.equal(GameModel.restore(game.state).city(0).generals.find(general => general.id === candidate.id).level, expected);
  }
});

test('在途武将计入入队保底，在野和其他势力武将不计入', () => {
  const game = fixture();
  const city = game.city(0);
  const [searcher, second, traveler] = city.generals;
  searcher.level = 8;
  second.level = 12;
  traveler.level = 18;
  city.generals.pop();
  game.orders.push({ type: 'move', traveler, resolved: false });
  const candidate = { ...searcher, id: '新人', name: '新人', owner: null, status: 'free', level: 1 };
  city.generals.push(candidate, { ...candidate, id: '另一位在野武将', level: 25 });
  const enemyCity = game.city(1);
  const enemy = { ...searcher, id: '敌将', name: '敌将', owner: enemyCity.owner, level: 25 };
  const enemyRecruit = { ...candidate, id: '敌方新人', name: '敌方新人' };
  enemyCity.generals.push(enemy, enemyRecruit);
  withRolls([.3, 0, 0, 0, 0], () => game.searchCity(city, searcher));
  withRolls([.3, 0, 0, 0, 0], () => game.searchCity(enemyCity, enemy));
  assert.equal(candidate.level, 8);
  assert.equal(enemyRecruit.level, 1);
});

test('第 37 月起只略过托管寻访的普通金粮，资源照常入库', () => {
  for (const [year, turn, expectedReports] of [[227, 12, 3], [228, 1, 1]]) {
    const initial = fixture().state;
    Object.assign(initial, { year, month: turn });
    const catalog = { scenarios: { 3: { year: 225, cities: [] } } };
    // Older saves get their start date from the catalog when opened.
    const game = GameModel.restore(GameModel.restore(initial, catalog).state);
    const city = game.city(0);
    city.farmingLimit = city.farming;
    city.commerceLimit = city.commerce;
    game.monthlyFoodBalance = () => 0;
    game.setDomesticDelegation(city.id, true);
    game.action(city.id, 'search', '甲');
    const reports = month(game, [.6, 0, .6, 0, .8, 0]);
    assert.equal(city.money, 520);
    assert.equal(city.food, 5010);
    assert.equal(game.reports.length, expectedReports);
    assert.equal(reports.length, expectedReports);
    assert.equal(reports[0].personId, '甲');
  }
});

test('第 37 月起隐藏托管寻访无所得，手动寻访和前期仍有回报', () => {
  for (const [year, turn, expectedOfficers] of [[227, 12, ['甲', '乙', '丙']], [228, 1, ['甲']]]) {
    const game = fixture();
    Object.assign(game.state, { scenarioStartYear: 225, year, month: turn });
    const city = game.city(0);
    city.items = [];
    city.farmingLimit = city.farming;
    city.commerceLimit = city.commerce;
    game.setDomesticDelegation(city.id, true);
    game.action(city.id, 'search', '甲');
    const reports = month(game, [0, 0, 0]);
    assert.deepEqual(reports.map(report => report.personId), expectedOfficers);
    assert.ok(reports.every(report => report.resultDetail.status === 'empty'));
    assert.equal(game.reports.length, expectedOfficers.length);
  }
});

test('后期托管寻访的宝物、招募和线索仍进入月末回报', () => {
  const game = fixture();
  Object.assign(game.state, { year: 228, scenarioStartYear: 225 });
  const city = game.city(0);
  city.farmingLimit = city.farming;
  city.commerceLimit = city.commerce;
  city.items.push({ id: 'clue-book', name: '六韬', found: false });
  city.generals.push({ ...city.generals[0], id: '新人', name: '新人', owner: null, status: 'free', level: 1 });
  game.setDomesticDelegation(city.id, true);
  const reports = month(game, [.3, .02, 0, .3, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(reports.map(report => report.resultDetail.label), ['寻得道具', '武将加入', '访得线索']);
});

test('同城多人共享一次线索判定，只替换一次空手回报', () => {
  const game = fixture();
  game.issueOrders(0, 'search', ['甲', '乙', '丙']);
  const failed = month(game, [0, 0, 0, .30, 0]);
  assert.deepEqual(failed.map(row => row.resultDetail.status), ['empty', 'empty', 'empty']);
  game.issueOrders(0, 'search', ['甲', '乙', '丙']);
  const mixed = month(game, [.6, 0, 0, 0, .29, 0]);
  assert.deepEqual(mixed.map(row => row.resultDetail.label), ['寻得物资', '访得线索', '无所得']);
  assert.equal(game.treasureLead(game.city(0)).id, 'book');
  assert.doesNotMatch(mixed[1].result, /六韬/);
  game.issueOrders(0, 'search', ['甲']);
  assert.equal(month(game, [0, 0])[0].resultDetail.status, 'empty');
});

test('首次寻访可以直接得宝，已经找到的宝物、果实和指定伯乐物品不会产生线索', () => {
  const game = fixture();
  game.city(0).items.push({ id: 'patron-book', name: '六韬', found: false, patron: '诸葛亮' });
  game.issueOrders(0, 'search', ['甲', '乙']);
  const reports = month(game, [0, .3, .02, 0, 0]);
  assert.equal(reports.find(row => row.personId === '乙').resultDetail.itemName, '六韬');
  assert.equal(reports.find(row => row.personId === '甲').resultDetail.status, 'empty');
  assert.equal(game.treasureLead(game.city(0)), undefined);
});

test('首次追查受智力影响，失败后读档、换将和失城收复都保留进度', () => {
  let game = fixture();
  game.issueOrders(0, 'search', ['甲']);
  month(game, [0, 0, 0]);
  const target = { targetId: 'book' };
  const alternative = GameModel.restore(game.state);
  alternative.action(0, 'investigate', '甲', target);
  assert.equal(month(alternative, [.65])[0].resultDetail.itemName, '六韬');
  const funds = game.city(0).money;
  assert.throws(() => game.issueOrders(0, 'investigate', ['乙', '丙'], target), /一名/);
  assert.throws(() => game.action(0, 'investigate', '乙', { targetId: 'fruit' }), /失效/);
  game.action(0, 'investigate', '丙', target);
  assert.equal(game.city(0).generals[2].stamina, 92);
  assert.throws(() => game.action(0, 'investigate', '乙', target), /已派/);
  assert.equal(game.city(0).generals[1].stamina, 100);
  assert.equal(game.city(0).money, funds);
  game = GameModel.restore(game.state);
  assert.equal(month(game, [.65])[0].resultDetail.label, '已查明下落');
  game.city(0).owner = '曹丕';
  assert.equal(game.treasureLead(game.city(0)), undefined);
  assert.throws(() => game.action(0, 'investigate', '乙', target), /己方/);
  game = GameModel.restore(game.state);
  game.city(0).owner = '刘禅';
  assert.equal(game.treasureLead(game.city(0)).treasureLeads[game.player], 'narrowed');
  game.action(0, 'investigate', '乙', target);
  assert.match(month(game, [.99])[0].result, /寻得六韬，已入成都道具库。智力\+9/);
  assert.equal(game.treasureLead(game.city(0)), undefined);
});

test('同月普通寻访先得目标，追查取消并返还体力', () => {
  let game = fixture();
  game.city(0).items[0].treasureLead = 'heard';
  game = GameModel.restore(game.state);
  game.action(0, 'investigate', '甲', { targetId: 'book' });
  game.action(0, 'search', '乙');
  const reports = month(game, [.3, .02, 0]);
  assert.deepEqual(reports.map(row => row.resultDetail.status), ['success', 'cancelled']);
  assert.equal(game.city(0).generals[0].stamina, 100);
  assert.deepEqual(game.city(0).items.filter(item => item.found).map(item => item.id), ['book']);
  assert.equal(game.treasureLead(game.city(0)), undefined);
});

test('月末中途读档，再次结算只发一条线索', () => {
  let game = fixture();
  game.issueOrders(0, 'search', ['甲', '乙']);
  game.state.pendingMonth = { year: 225, month: 1, before: [...game.worldSnapshot()], events: [], reports: [] };
  game.state.pendingMonth.reports.push(...withRolls([0, 0], () => game.resolveOrders()));
  game = GameModel.restore(game.state);
  const world = withRolls([0, 0], () => game.finishPendingMonth());
  assert.deepEqual(world.reports.map(row => row.resultDetail.status), ['lead', 'empty']);
  assert.equal(game.reports.length, 2);
  assert.equal(game.finishPendingMonth(), null);
});

function enemySearchFixture() {
  const game = fixture();
  game.state.player = '曹丕';
  const city = game.city(0);
  city.farmingLimit = 1000;
  city.commerceLimit = 1000;
  city.loyalty = 80;
  game.state.goods.push({ name: '孙子兵法', type: '装备', intelligence: 10 });
  city.generals[1].intelligence = 85;
  city.generals[1].equipment.push({ id: 'manual', name: '孙子兵法' });
  for (const person of city.generals) person.loyalty = 80;
  return game;
}

test('敌军寻访空手只判一次，次月独立于内政策略派实际智力最高者，查明后换将并赏赐', () => {
  let game = enemySearchFixture();
  const city = game.city(0);
  // Three empty searches, followed by a single city roll. No second chance at .30.
  assert.deepEqual(withRolls([0, .45, .45, .45, 0, 0, 0, .30, 0], () => game.endMonth()).reports, []);
  assert.equal(game.treasureLead(city, city.owner), undefined);
  assert.deepEqual(withRolls([0, .45, .45, .45, 0, 0, 0, .29, 0], () => game.endMonth()).reports, []);
  assert.deepEqual(game.treasureLead(city, city.owner).treasureLeads, { 刘禅: 'heard' });
  assert.equal(game.treasureLead(city), undefined);
  assert.equal(city.generals[1].stamina, 100);

  withRolls([.6, 0, 0], () => game.runAI([])); // Diplomacy month; 乙 has 85 + 10 intelligence.
  const queued = game.treasureInvestigator(city, city.owner);
  assert.equal(queued.personId, '乙');
  assert.equal(queued.targetId, 'book');
  game.queueAITreasureInvestigation(city);
  assert.equal(game.orders.filter(o => o.personId === '乙').length, 1);
  assert.equal(city.generals[1].stamina, 92);
  game.state.pendingMonth = { year: game.state.year, month: game.state.month, events: [], reports: [], before: [...game.worldSnapshot()] };
  game = GameModel.restore(game.state);
  assert.deepEqual(withRolls([.99], () => game.finishPendingMonth()).reports, []);
  const restored = game.city(0);
  assert.equal(game.treasureLead(restored, restored.owner).treasureLeads.刘禅, 'narrowed');
  restored.generals[1].stamina = 7;
  withRolls([0, 0, 0], () => game.runAI([]));
  assert.equal(game.treasureInvestigator(restored, restored.owner).personId, '甲');
  game.state.pendingMonth = { year: game.state.year, month: game.state.month, events: [], reports: [], before: [...game.worldSnapshot()] };
  assert.deepEqual(withRolls([.99], () => game.finishPendingMonth()).reports, []);
  assert.equal(restored.items.some(i => i.id === 'book'), false);
  assert.deepEqual(restored.generals[1].equipment.map(i => i.id), ['manual', 'book']);
  assert.equal(game.treasureLead(restored, restored.owner), undefined);
  assert.deepEqual(game.reports, []);
  assert.ok(game.state.messages.every(message => !/寻访|追查|六韬/.test(message)));
});

test('失城保留原线索，新城主独立打听；继位后仍可取回，一件入库即结束各方追查', () => {
  const game = enemySearchFixture(), city = game.city(0);
  const book = city.items[0];
  book.treasureLeads = { 刘禅: 'narrowed' };
  city.owner = game.player;
  for (const general of city.generals) general.owner = city.owner;
  assert.equal(game.treasureLead(city), undefined);
  game.action(city.id, 'search', '乙');
  assert.equal(month(game, [0, 0, 0])[0].resultDetail.label, '访得线索');
  assert.deepEqual(book.treasureLeads, { 刘禅: 'narrowed', 曹丕: 'heard' });
  game.installSuccessor('刘禅', { name: '刘备' });
  city.owner = '刘备';
  for (const general of city.generals) general.owner = city.owner;
  assert.equal(game.treasureLead(city), undefined);
  assert.equal(game.treasureLead(city, city.owner).treasureLeads.刘备, 'narrowed');
  withRolls([.99], () => game.investigateTreasure(city, city.generals[0], book.id));
  assert.equal(book.found, true);
  assert.equal(book.treasureLeads, undefined);
});

test('军备月先保留正式出征队伍，待命或体力不足时的派将规则一致', () => {
  const game = enemySearchFixture(), city = game.city(0);
  city.items[0].treasureLeads = { 刘禅: 'heard' };
  city.generals[2].troops = 1500;
  city.generals[1].troops = 1800;
  city.generals.push({ ...city.generals[0], id: '丁', name: '丁', troops: 1300, equipment: [] });
  game.expeditionTargets = () => [game.city(1)];
  withRolls([.99, 0, .8, 0], () => game.runAI([]));
  const expedition = game.orders.find(o => o.type === 'battle');
  assert.ok(expedition.personIds.includes('乙'));
  assert.equal(game.treasureInvestigator(city, city.owner).personId, '甲');
  game.state.orders = [];
  for (const general of city.generals) general.stamina = 7;
  game.queueAITreasureInvestigation(city);
  assert.equal(game.orders.length, 0);
  assert.equal(game.treasureLead(city, city.owner).treasureLeads.刘禅, 'heard');
});

test('敌军空手的月份可以中途读档，同月普通寻访直接取回会取消追查并返还体力', () => {
  let game = enemySearchFixture();
  withRolls([0, .45, 0, 0], () => game.runAI([]));
  game.state.pendingMonth = { year: 225, month: 1, before: [...game.worldSnapshot()], events: [], reports: [] };
  assert.deepEqual(withRolls([0], () => game.resolveOrders()), []);
  game = GameModel.restore(game.state);
  assert.deepEqual(withRolls([0, 0], () => game.finishPendingMonth()).reports, []);
  const city = game.city(0);
  assert.equal(game.treasureLead(city, city.owner).id, 'book');
  withRolls([0, .45, 0], () => game.runAI([]));
  assert.equal(city.generals[1].stamina, 92);
  assert.deepEqual(withRolls([.3, .02, 0], () => game.resolveOrders()), []);
  assert.equal(city.generals[1].stamina, 100);
  assert.equal(city.items[0].found, true);
  assert.equal(city.items[0].treasureLeads, undefined);
});
