import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameModel } from '../src/game/GameModel.js';

const goods = [
  { name: '六韬', type: '装备', intelligence: 9 }, { name: '倚天剑', type: '装备', force: 10 },
  { name: '骠骑玄铁枪', type: '装备', force: 7 }, { name: '赤兔', type: '装备', speed: 3 },
  { name: '的卢', type: '装备', speed: 2 }, { name: '智力果', type: '使用', intelligence: 2 },
  { name: '太玄兵符', type: '使用', armyType: '玄兵' }, { name: '水战兵符', type: '使用', armyType: '水兵' }
];

function officer(name, fields = {}) {
  return { id: name, name, owner: '曹丕', status: 'active', armsType: '步兵', force: 60, intelligence: 60,
    loyalty: 75, stamina: 100, troops: 100, level: 1, equipment: [], ...fields };
}

function fixture(items, generals) {
  const city = { id: 1, name: '许昌', owner: '曹丕', money: 500, food: 5000, troops: 0,
    farming: 300, farmingLimit: 1000, commerce: 300, population: 1000, populationLimit: 5000,
    disaster: 100, generals, items: items.map((name, i) => ({ id: 'item-' + i, name, found: true })) };
  return GameModel.restore({ version: 8, scenarioId: 3, year: 225, month: 1, player: '刘禅', goods,
    cities: [{ ...city, id: 0, name: '成都', owner: '刘禅', generals: [officer('刘禅', { owner: '刘禅' })],
      items: [{ id: 'player-item', name: '赤兔', found: true }] }, city], messages: [], itemSystemInitialized: true });
}

test('敌军本月寻得的兵书赏给本城高智在职武将，读档和出战均保留加成', t => {
  const game = fixture(['六韬'], [officer('寻访者'), officer('军师', { intelligence: 95 }), officer('俘虏', { owner: null, status: 'captive', intelligence: 110, troops: 0 })]);
  const enemy = game.city(1), scholar = enemy.generals[1];
  enemy.items[0].found = false;
  // Choose domestic policy, send the first officer searching, and roll the hidden item branch.
  const rolls = [0, .45, 0, .3, .02, 0];
  t.mock.method(Math, 'random', () => rolls.shift() ?? 0);
  const report = game.endMonth();
  assert.equal(report.reports.length, 0);
  assert.deepEqual(scholar.equipment, [{ id: 'item-0', name: '六韬' }]);
  assert.equal(scholar.loyalty, 83);
  assert.equal(enemy.items.length, 0);
  assert.equal(game.city(0).items.length, 1);
  const restored = GameModel.restore(game.state);
  const [unit] = restored.battleUnits([restored.city(1).generals[1]], 'enemy', [{ x: 0, y: 0 }], enemy.owner);
  assert.equal(unit.intelligence, 104);
  assert.deepEqual(unit.equipmentNames, ['六韬']);
  assert.equal(restored.finishPendingMonth(), null);
  assert.equal(restored.city(1).generals[1].loyalty, 83);
});

test('装备限额、兵种和坐骑已有归属均参与选人，每城每次月末只赏一件', () => {
  const game = fixture(['骠骑玄铁枪', '赤兔', '倚天剑'], [
    officer('强将', { force: 99, troops: 800, equipment: [{ id: 'sword', name: '倚天剑' }, { id: 'book', name: '六韬' }] }),
    officer('步将', { force: 95, troops: 600, equipment: [{ id: 'horse', name: '的卢' }] }),
    officer('骑将', { force: 80, armsType: '骑兵', troops: 500 }), officer('弓将', { troops: 700 })
  ]);
  const enemy = game.city(1);
  game.settleMonthlyAIGrowth();
  assert.equal(enemy.items.length, 2);
  assert.deepEqual(enemy.generals[2].equipment, [{ id: 'item-0', name: '骠骑玄铁枪' }]);
  enemy.generals.forEach((g, i) => { g.troops = [900, 800, 500, 700][i]; });
  game.settleMonthlyAIGrowth();
  assert.deepEqual(enemy.generals[3].equipment, [{ id: 'item-1', name: '赤兔' }]);
  assert.equal(enemy.generals[1].equipment.length, 1);
  assert.equal(enemy.items.length, 1);
});

test('先留存不适用的兵符；属性果可给满装备武将，并能解锁下个月的兵符', () => {
  const game = fixture(['水战兵符', '太玄兵符', '智力果'], [
    officer('曹丕', { intelligence: 78, loyalty: 100, equipment: [{ id: 'manual', name: '六韬' }, { id: 'lance', name: '骠骑玄铁枪' }], armsType: '骑兵' }),
    officer('武官', { intelligence: 88, armsType: '步兵', equipment: [{ id: 'a', name: '赤兔' }, { id: 'b', name: '倚天剑' }] })
  ]);
  const city = game.city(1), [ruler, general] = city.generals;
  city.items[0].found = false;
  game.awardAICityItem(city);
  assert.equal(general.intelligence, 90);
  assert.equal(general.loyalty, 83);
  assert.equal(ruler.armsType, '骑兵');
  assert.equal(city.items.length, 2);
  game.awardAICityItem(city);
  assert.equal(general.armsType, '玄兵');
  assert.equal(general.equipment.length, 2);
  assert.equal(city.items.length, 1);
  city.items[0].found = true;
  game.awardAICityItem(city);
  assert.equal(city.items[0].name, '水战兵符');
  assert.equal(general.armsType, '玄兵');
});

test('玩家仍能手动赏赐和没收同一件装备，敌方君主自用不增加忠诚', () => {
  const game = fixture(['倚天剑'], [officer('曹丕', { loyalty: 85 })]);
  const city = game.city(0), ruler = city.generals[0];
  assert.throws(() => game.manageItem(1, '曹丕', 'item-0', 'give'), /无法管理/);
  assert.equal(game.manageItem(0, ruler.id, 'player-item', 'give').resultDetail.label, '已赏赐');
  assert.equal(ruler.loyalty, 75);
  assert.deepEqual(ruler.equipment, [{ id: 'player-item', name: '赤兔' }]);
  game.manageItem(0, ruler.id, 'player-item', 'confiscate');
  assert.deepEqual(city.items, [{ id: 'player-item', name: '赤兔', found: true }]);
  game.awardAICityItem(game.city(1));
  assert.equal(game.city(1).generals[0].loyalty, 85);
});
