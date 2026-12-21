import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameModel } from '../src/game/GameModel.js';
import { monthAudienceEntries } from '../src/game/MonthAudience.js';

const ruler = '刘禅';
const officer = (id, intelligence, stamina = 100) => ({
  id, name: id, owner: ruler, status: 'active', force: 60, intelligence, stamina,
  troops: 300, loyalty: 80, level: 1, equipment: []
});
const city = (id, generals, fields = {}) => ({
  id, name: id ? '汉中' : '成都', owner: ruler, generals, money: 500, food: 100,
  farming: 100, farmingLimit: 1000, commerce: 100, commerceLimit: 1000,
  population: 1000, populationLimit: 5000, disaster: 100, troops: 500, loyalty: 80,
  items: [], ...fields
});

function fixture(home, other = city(1, [officer('异城武将', 50)])) {
  const game = GameModel.restore({
    version: 8, scenarioId: 3, year: 225, month: 1, player: ruler, goods: [],
    cities: [home, other, { ...city(2, []), name: '洛阳', owner: '曹丕' }],
    itemSystemInitialized: true, messages: []
  });
  game.runAI = () => {};
  game.searchCity = () => ({ text: '寻访未有所获。', detail: { status: 'empty', label: '无所得' } });
  return game;
}

const actions = plan => plan.orders.map(order => [order.type, order.personId]);

test('托管预览只安排本城待命武将，先治灾再宴请，并自动保留城中金币', () => {
  const game = fixture(city(0, [
    officer('手动武将', 99), officer('治理武将', 40), officer('开发武将', 85),
    officer('疲劳武将', 65, 5), officer('待命武将', 60)
  ], { calamity: 'drought', money: 400 }));
  game.action(0, 'search', '手动武将');
  game.setDomesticDelegation(0, true);
  assert.equal(game.domesticDelegationEnabled(1), false);
  const state = JSON.stringify(game.state);
  const [plan] = game.domesticDelegationPlans();
  assert.deepEqual(actions(plan), [['govern', '治理武将'], ['banquet', '疲劳武将'],
    ['search', '开发武将'], ['farm', '疲劳武将'], ['search', '待命武将']]);
  assert.equal(plan.cost, 200);
  assert.equal(plan.untreated, false);
  assert.equal(JSON.stringify(game.state), state);

  const world = game.endMonth();
  assert.equal(game.city(0).money, 200);
  assert.equal(game.city(1).money, 500);
  assert.equal(game.city(0).calamity, undefined);
  assert.equal(game.city(0).generals.find(person => person.id === '疲劳武将').stamina, 51);
  assert.deepEqual(world.reports.map(report => report.type), ['govern', '宴请', 'farm', 'search', 'search', 'search']);
  const shown = monthAudienceEntries(world,game,type=>type).flat();
  assert.ok(shown.some(shot=>shot.type==='farm'));
  assert.ok(!shown.some(shot=>shot.type==='宴请'));
  const archive = monthAudienceEntries(world,game,type=>type,{history:true}).flat();
  const banquet = archive.find(shot=>shot.type==='宴请');
  assert.equal(banquet.speaker,'疲劳武将');
  assert.equal(banquet.line,world.reports[1].resultDetail.dialogue);
});

test('没人能治灾时允许动用留存金币，并在城中金币不足时标出未接令武将', () => {
  const game = fixture(city(0, [officer('军师', 90, 5), officer('守将', 50, 7)], { calamity: 'flood', money: 150 }));
  game.setDomesticDelegation(0, true);
  const [plan] = game.domesticDelegationPlans();
  assert.deepEqual(actions(plan), [['banquet', '守将'], ['govern', '守将']]);
  assert.equal(plan.idle, 1);

  game.city(0).money = 49;
  const [unfunded] = game.domesticDelegationPlans();
  assert.deepEqual(actions(unfunded), []);
  assert.equal(unfunded.cost, 0);
  assert.equal(unfunded.idle, 2);
  assert.equal(unfunded.untreated, true);
});

test('旧档保留各城托管开关，金币紧张时仍可托管免费寻访', () => {
  const game = fixture(city(0, [officer('闲将', 90), officer('疲劳武将', 60, 6)], { money: 180 }));
  game.city(0).domesticDelegation = { enabled: true, budget: 0 };
  game.city(1).domesticDelegation = { enabled: false, budget: 250 };
  assert.throws(() => game.setDomesticDelegation(2, true), /无法设置/);

  const restored = GameModel.restore(game.state);
  assert.equal(restored.domesticDelegationEnabled(0), true);
  assert.equal(restored.domesticDelegationEnabled(1), false);
  assert.deepEqual(restored.city(0).domesticDelegation, { enabled: true, nextDevelopment: 'farm' });
  assert.deepEqual(actions(restored.domesticDelegationPlans()[0]), [['search', '闲将']]);
  restored.city(0).money = 70;
  assert.deepEqual(actions(restored.domesticDelegationPlans()[0]), [['search', '闲将']]);
  assert.equal(restored.domesticDelegationPlans()[0].nextDevelopment, 'farm');
  assert.equal(restored.domesticDelegationPlans()[0].idle, 1);
  restored.city(0).money = 0;
  assert.equal(restored.domesticDelegationPlans()[0].cost, 0);
});

test('粮草吃紧优先开垦，预览保留上限余量并以免费寻访补足剩余政令', () => {
  const game = fixture(city(0, [officer('甲', 90), officer('乙', 70), officer('丙', 50)], {
    food: 5, farming: 990, commerce: 1000
  }));
  game.setDomesticDelegation(0, true);
  const [plan] = game.domesticDelegationPlans();
  assert.equal(plan.foodWarning, true);
  assert.deepEqual(actions(plan), [['farm', '甲'], ['search', '乙'], ['search', '丙']]);
  assert.equal(plan.cost, 50);
  const world = game.endMonth();
  assert.equal(game.city(0).money, 450);
  assert.deepEqual(world.reports.map(report => report.type), ['farm', 'search', 'search']);
});

test('缺粮先开垦，此后处理低民忠与低防灾，常规轮换包含寻访', () => {
  const game = fixture(city(0, [officer('甲', 90), officer('乙', 80), officer('丙', 70), officer('丁', 60), officer('戊', 50)], {
    food: 5, loyalty: 49, disaster: 39, money: 900
  }));
  game.setDomesticDelegation(0, true);
  const types = () => game.domesticDelegationPlans()[0].orders.map(order => order.type);
  assert.deepEqual(types(), ['farm', 'patrol', 'govern', 'search', 'farm']);
  game.city(0).calamity = 'flood';
  assert.deepEqual(types(), ['govern', 'farm', 'patrol', 'search', 'farm']);
  Object.assign(game.city(0), { calamity: null, food: 1000, loyalty: 50, disaster: 40 });
  assert.deepEqual(types(), ['search', 'farm', 'trade', 'search', 'farm']);
});

test('余钱充足时每城可宴请多名疲劳武将，余钱不足时保留城库预留金', () => {
  const game = fixture(city(0, [officer('疲劳军师', 90, 7), officer('疲劳武将', 70, 0), officer('可接令武将', 60, 8)], {
    money: 1000, food: 1000
  }));
  game.setDomesticDelegation(0, true);
  const [plan] = game.domesticDelegationPlans();
  assert.deepEqual(actions(plan), [['banquet', '疲劳军师'], ['banquet', '疲劳武将'],
    ['search', '疲劳军师'], ['farm', '疲劳武将'], ['trade', '可接令武将']]);
  assert.equal(plan.idle, 0);
  assert.equal(plan.cost, 300);

  game.city(0).money = 350;
  const [limited] = game.domesticDelegationPlans();
  assert.deepEqual(actions(limited), [['banquet', '疲劳军师'], ['search', '疲劳军师'], ['farm', '可接令武将']]);
  assert.equal(limited.idle, 1);
  assert.equal(limited.cost, 150);

  game.city(0).money = 1000;
  const world = game.endMonth();
  assert.equal(world.reports.filter(report => report.type === '宴请').length, 2);
  assert.equal(game.city(0).money, 700);
  assert.equal(game.city(0).generals.find(person => person.id === '疲劳武将').stamina, 46);
});

test('每月优先让高智武将寻访，余将的开垦和招商轮换进度在读档后延续', () => {
  const game = fixture(city(0, [officer('甲', 90), officer('乙', 70)], { money: 500, food: 1000 }));
  game.setDomesticDelegation(0, true);
  assert.deepEqual(actions(game.domesticDelegationPlans()[0]), [['search', '甲'], ['farm', '乙']]);
  assert.ok(game.endMonth().reports.some(report => report.type === 'search'));
  const restored = GameModel.restore(game.state);
  restored.runAI = () => {};
  assert.deepEqual(actions(restored.domesticDelegationPlans()[0]), [['search', '甲'], ['trade', '乙']]);
  assert.ok(restored.endMonth().reports.some(report => report.type === 'trade'));
  assert.equal(restored.city(0).domesticDelegation.nextDevelopment, 'search');

  const afterTrade = GameModel.restore(restored.state);
  afterTrade.runAI = () => {};
  assert.ok(afterTrade.city(0).money >= 100);
  assert.deepEqual(actions(afterTrade.domesticDelegationPlans()[0]), [['search', '甲'], ['farm', '乙']]);
});
