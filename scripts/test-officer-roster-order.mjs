import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameModel } from '../src/game/GameModel.js';
import { rankOfficerOrder } from '../src/game/OfficerRosterOrder.js';

function fixture() {
  const officer = (name, owner, fields) => ({
    id: name, name, owner, status: 'active', force: 60, intelligence: 60, level: 1,
    stamina: 100, troops: 500, equipment: [], loyalty: 50, character: 0, ...fields
  });
  return GameModel.restore({
    version: 8, scenarioId: 3, year: 225, month: 1, player: '蜀',
    cities: [
      { id: 0, name: '成都', owner: '蜀', items: [], generals: [
        officer('猛将', '蜀', { force: 99, intelligence: 40, troops: 2200 }),
        officer('军师', '蜀', { intelligence: 85, equipment: [{ id: 'book', name: '六韬' }] }),
        officer('书吏', '蜀', { intelligence: 90, force: 30 }),
        officer('伤员', '蜀', { intelligence: 110, stamina: 1, troops: 3000 }),
        officer('俘虏', '', { status: 'captive', intelligence: 50, loyalty: 80, troops: 0 })
      ] },
      { id: 1, name: '洛阳', owner: '魏', items: [], generals: [officer('魏', '魏', { intelligence: 80 })] },
      { id: 2, name: '汉中', owner: '蜀', items: [], generals: [] }
    ],
    goods: [{ name: '六韬', type: '装备', intelligence: 9 }], messages: [], itemSystemInitialized: true
  });
}

const names = ({ ranked }) => ranked.map(({ general }) => general.name);
const rank = (game, type, options = {}) => rankOfficerOrder(game, { cityId: 0, type, ...options });

test('按政令排序时可用武将优先，智力算装备，出征按综合能力', () => {
  const game = fixture();
  assert.deepEqual(names(rank(game, 'search')), ['军师', '书吏', '猛将', '伤员']);
  assert.deepEqual(names(rank(game, 'farm')), ['军师', '书吏', '猛将', '伤员']);
  assert.deepEqual(names(rank(game, 'battle')), ['伤员', '军师', '猛将', '书吏']);
  assert.deepEqual(names(rank(game, 'govern')), ['书吏', '猛将', '军师', '伤员']);
  assert.deepEqual(names(rank(game, 'surrender', { targetId: '俘虏' })), ['军师', '书吏', '猛将', '伤员']);
  assert.equal(game.city(0).generals[0].name, '猛将');
});

test('外交按指定目标的预计成功率，劝降君主使用本月侦察情报', () => {
  const game = fixture();
  const options = { targetId: '魏', targetCityId: 1, targetOwner: '魏' };
  assert.equal(rank(game, 'induce', options).hint, '按实际智力（目标情报不足）');
  game.recordCityIntel(game.city(1));
  const canvass = rank(game, 'canvass', options);
  assert.equal(canvass.hint, '按预计成功率');
  // Negative persuasion margins must not wrap around into guaranteed success.
  assert.deepEqual(names(canvass), ['军师', '书吏', '猛将', '伤员']);
  assert.ok(canvass.ranked[0].score > canvass.ranked[2].score);
  const induce = rank(game, 'induce', options);
  assert.equal(induce.hint, '按预计成功率');
  assert.ok(induce.ranked[0].score > 0);
  assert.deepEqual(names(induce), ['军师', '书吏', '猛将', '伤员']);
});

test('自动补兵优先补综合战力高的未满编武将，跳过出征和已满编武将', () => {
  const game = fixture();
  const city = game.city(0);
  const [fighter, strategist, clerk, injured] = city.generals;
  fighter.troops = 100;
  game.orders.push({ type: 'battle', personIds: [fighter.id], resolved: false });
  strategist.troops = 1070;
  city.troops = 500;
  const planNames = () => game.distributionPlan(0).rows.map(({ person }) => person.name);
  assert.deepEqual(planNames(), ['伤员', '军师', '猛将', '书吏']);
  strategist.troops = 0;
  assert.deepEqual(planNames(), ['伤员', '军师', '猛将', '书吏']);
  strategist.troops = 1070;
  assert.equal(game.distributionPlan(0).assigned, 500);
  assert.equal(game.distributionPlan(0).transferred, 0);
  assert.equal(strategist.troops, 1070);
  assert.equal(clerk.troops, 500);

  assert.deepEqual(game.distributeAll(0), { assigned: 500, count: 1, transferred: 0, reserve: 0 });
  assert.deepEqual([fighter.troops, strategist.troops, clerk.troops, injured.troops], [100, 1570, 500, 3000]);
  assert.deepEqual(game.distributeAll(0), { assigned: 0, count: 0, transferred: 0, reserve: 0 });
  city.troops = 1000;
  assert.deepEqual(game.distributeAll(0), { assigned: 930, count: 2, transferred: 0, reserve: 70 });
  assert.equal(strategist.troops, game.maxTroops(strategist));
  assert.equal(clerk.troops, game.maxTroops(clerk));
  assert.deepEqual(planNames(), ['伤员', '军师', '猛将', '书吏']);
  assert.throws(() => game.distributeAll(1), /无法在该城/);
});

test('没有后备兵时自动补兵不动驻将，手动卸兵后只分配退回的兵', () => {
  const game = fixture();
  const city = game.city(0);
  const [fighter, strategist, clerk, injured] = city.generals;
  city.troops = 0;
  injured.troops = game.maxTroops(injured) - 800;
  strategist.troops = 200;
  fighter.troops = 450;
  clerk.troops = 500;
  const before = JSON.stringify(game.state);
  const troopsBefore = city.generals.reduce((sum, person) => sum + person.troops, city.troops);
  assert.ok(game.distributionPlan(0).rows.every(r => r.amount === 0));
  assert.deepEqual(game.distributeAll(0), { assigned: 0, count: 0, transferred: 0, reserve: 0 });
  assert.equal(JSON.stringify(game.state), before);
  assert.deepEqual(game.distribute(0, clerk.id, 400), { before: 500, after: 400, reserve: 100 });
  assert.deepEqual(game.distributeAll(0), { assigned: 100, count: 1, transferred: 0, reserve: 0 });
  assert.equal(injured.troops, game.maxTroops(injured) - 700);
  assert.deepEqual([fighter.troops, strategist.troops, clerk.troops], [450, 200, 400]);
  assert.equal(game.distributionPlan(0).assigned, 0);
  assert.equal(city.generals.reduce((sum, person) => sum + person.troops, city.troops), troopsBefore);
});
