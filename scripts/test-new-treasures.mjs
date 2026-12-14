import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attackDamage, battleMovementBudget, rangeCells, reachableTiles, skillDamage } from '../src/game/BattleCore.js';
import { GameModel } from '../src/game/GameModel.js';
import { treasureRumour } from '../src/game/TreasureClues.js';
import { equipmentBattlePreview } from '../src/game/ArmyTraining.js';

const book = { name: '孟德新书', intelligence: 3, type: '装备' };
const mirror = { name: '护心镜', type: '装备' };
const crossbow = { name: '诸葛连弩', type: '装备' };
const token = { name: '水战兵符', armyType: '水兵', type: '使用' };
const fan = { name: '白羽扇', intelligence: 2, type: '装备' };
const medicalBook = { name: '青囊书', type: '装备' };
const boat = { name: '走舸', type: '装备' };
const fireBomb = { name: '火药弹', force: 3, type: '装备' };

function officer(id, owner, fields = {}) {
  return { id, name: id, owner, status: 'active', armsType: '步兵', equipment: [],
    force: 70, intelligence: 80, troops: 500, stamina: 100, level: 1, ...fields };
}

function city(id, owner, generals) {
  return { id, name: owner, owner, generals, items: [], money: 100, food: 5000, troops: 0,
    farming: 100, commerce: 100, population: 1000, populationLimit: 2000, disaster: 100 };
}

function gameWithBattle(player, enemy) {
  const game = GameModel.restore({ version: 8, player: '蜀', cities: [], messages: [] });
  game.state.battle = {
    version: 2, mode: 'attack', rangeRule: 'balance16', turn: 1, weather: '晴',
    supplies: { player: 100, enemy: 100 }, units: [player, enemy],
    map: { width: 7, height: 7, objective: { x: 6, y: 6 },
      tiles: Array.from({ length: 7 }, () => Array(7).fill('plain')) }
  };
  return game;
}

function unit(side, x, y, fields = {}) {
  return { id: `${side}-0`, name: side, side, x, y, force: 80, intelligence: 80, troops: 1000,
    armsType: '步兵', level: 1, status: {}, mp: 100, maxMp: 100, ...fields };
}

test('孟德新书可转赠，在职佩戴者每月额外获得经验', () => {
  const home = city(0, '蜀', [officer('甲', '蜀', { equipment: [{ id: 'book', name: book.name }] }), officer('乙', '蜀')]);
  const foreign = city(1, '魏', [officer('丙', '魏', { equipment: [{ id: 'other-book', name: book.name }] }),
    officer('丁', '魏', { status: 'captive', equipment: [{ id: 'captive-book', name: book.name }] })]);
  const game = GameModel.restore({
    version: 8, year: 225, month: 1, player: '蜀', cities: [home, foreign], goods: [book], messages: []
  });
  game.runAI = () => {};
  const [first, second] = game.city(0).generals;
  const [rival, captive] = game.city(1).generals;
  assert.equal(game.intelligence(first), 83);
  game.endMonth();
  assert.deepEqual([first.experience, second.experience, rival.experience, captive.experience], [12, 8, 4, 0]);
  game.manageItem(0, first.id, 'book', 'confiscate');
  game.manageItem(0, second.id, 'book', 'give');
  game.endMonth();
  assert.deepEqual([first.experience, second.experience], [20, 20]);
});

test('护心镜保留首次普攻减伤直到实际受击，读档后不会重复触发', () => {
  const player = unit('player', 3, 3, { armsType: '骑兵', specialty: '冲锋' });
  const enemy = unit('enemy', 4, 3, { equipmentNames: [mirror.name] });
  const game = gameWithBattle(player, enemy);
  const beforeSkill = enemy.troops;
  const skillLoss = skillDamage(game.battle, player, enemy, 'charge');
  game.battleSkillForSide(player.id, 'charge', enemy.id, 'player', () => 0);
  assert.equal(beforeSkill - enemy.troops, skillLoss);
  assert.equal(enemy.heartMirrorUsed, undefined);
  player.acted = false;
  const base = attackDamage(game.battle, player, enemy);
  assert.equal(game.battleStrikePreview(player, enemy).losses, Math.ceil(base * 2 / 3));
  assert.equal(enemy.heartMirrorUsed, undefined);
  const beforeAttack = enemy.troops;
  game.battleAttack(player, enemy);
  assert.equal(beforeAttack - enemy.troops, Math.ceil(base * 2 / 3));
  const restored = GameModel.restore(game.state);
  const [restoredPlayer, restoredEnemy] = restored.battle.units;
  restoredPlayer.acted = false;
  assert.equal(restored.battleStrikePreview(restoredPlayer, restoredEnemy).losses, base);
});

test('诸葛连弩限弓兵，撤回移动后恢复正向三格普攻', () => {
  const player = unit('player', 3, 3, { armsType: '弓兵', equipmentNames: [crossbow.name] });
  const enemy = unit('enemy', 6, 3);
  const game = gameWithBattle(player, enemy);
  const normalRange = rangeCells(game.battle, { ...player, equipmentNames: [] });
  assert.equal(game.itemUseError(officer('步将', '蜀'), crossbow), '需要弓兵');
  assert.equal(game.itemUseError(officer('弓将', '蜀', { armsType: '弓兵' }), crossbow), '');
  assert.equal(game.itemUseError(officer('弓将', '蜀', {
    armsType: '弓兵', equipment: [{ name: crossbow.name }]
  }), token), '请先卸下诸葛连弩');
  assert.equal(rangeCells(game.battle, player).length, normalRange.length + 4);
  assert.ok(game.battleStrikePreview(player, enemy));
  game.battleAction(player.id, 3, 2);
  assert.deepEqual(rangeCells(game.battle, player), rangeCells(game.battle, { ...player, equipmentNames: [] }));
  game.battleUndoMove(player.id);
  assert.ok(game.battleStrikePreview(player, enemy));
});

test('火药弹仅能赏赐给弓兵，保留武力加成和环形射程', () => {
  const foot = officer('步将', '蜀', { loyalty: 75 });
  const archer = officer('弓将', '蜀', { armsType: '弓兵', loyalty: 75 });
  const game = gameWithBattle(unit('player', 3, 3), unit('enemy', 6, 3));
  game.state.goods = [fireBomb, token];
  const home = { owner: '蜀', items: [{ id: 'bomb', name: fireBomb.name, found: true }] };
  assert.throws(() => game.grantCityItem(home, foot, 'bomb'), /需要弓兵/);
  assert.equal(game.aiGrantScore(foot, fireBomb), null);
  assert.ok(game.aiGrantScore(archer, fireBomb) > 0);
  game.grantCityItem(home, archer, 'bomb');
  assert.equal(game.itemUseError(archer, token), '请先卸下火药弹');
  const [archerUnit] = game.battleUnits([archer], 'player', [{ x: 3, y: 3 }], '蜀');
  assert.equal(archerUnit.force, archer.force + 3);
  const targets = rangeCells(game.battle, archerUnit);
  assert.equal(targets.length, 24);
  assert.ok(targets.some(tile => tile.x === 6 && tile.y === 3));
  assert.ok(targets.every(tile => Math.max(Math.abs(tile.x - 3), Math.abs(tile.y - 3)) > 1));
});

test('满槽换装的平原射程和水面起步移动预览与出战结算相同', () => {
  const cases = [
    { type: '弓兵', before: crossbow, after: fireBomb },
    { type: '水军', before: {name:'白鸽',type:'装备',speed:1}, after: boat }
  ];
  for (const { type, before, after } of cases) {
    const home = city(0, '蜀', [officer('甲', '蜀', { armsType: type,
      equipment: [{ id:'old', name:before.name }, { id:'retained', name:mirror.name }] })]);
    home.troops = 500;
    home.items = [{ id:'new', name:after.name, found:true }];
    let game = new GameModel({goods:[before,after,mirror],scenarios:[{cities:[home],rulers:['蜀'],year:208}]},0,'蜀',52);
    const current = game.city(0), person = current.generals[0];
    const original = equipmentBattlePreview(game,current,person);
    const incoming = { ...person, equipment:[current.items[0],person.equipment[1]] };
    const planned = equipmentBattlePreview(game,current,incoming);
    game.manageItem(0,person.id,'new','give','old');
    game = GameModel.restore(game.state);
    const [actual] = game.battleUnits(game.city(0).generals,'player',[{x:3,y:3}],'蜀');
    const enemy = unit('enemy',4,3);
    const {battle} = gameWithBattle(actual,enemy);
    const points = mask => mask.flatMap((row,y) => row.flatMap((hit,x) => hit ? [{x,y}] : []));
    assert.deepEqual(rangeCells(battle,actual),points(planned.stationary));
    assert.deepEqual(rangeCells(battle,{...actual,moved:true}),points(planned.moved));
    assert.equal(battleMovementBudget(battle,actual),planned.plainMove);
    if (type === '弓兵') {
      assert.equal(original.stationary[3][6],true);
      assert.equal(original.moved[3][6],false);
      assert.equal(planned.moved[3][6],true);
      assert.equal(planned.stationary[3][4],false);
      assert.equal(planned.stationary.flat().filter(Boolean).length,24);
    } else {
      assert.deepEqual([original.plainMove,planned.plainMove],[6,5]);
      assert.deepEqual([original.riverMove,planned.riverMove],[6,7]);
      battle.map.tiles[3][3] = 'river';
      assert.equal(battleMovementBudget(battle,actual),planned.riverMove);
      assert.equal(reachableTiles(battle,actual).find(point => point.x===3 && point.y===0)?.cost,6);
    }
  }
});

test('旧档的非弓兵火药弹退回道具库，战斗中的加成也移除', () => {
  const rider = officer('骑将', '蜀', { armsType: '骑兵', equipment: [{ id: 'rider-bomb', name: fireBomb.name }] });
  const traveler = officer('行将', '蜀', { equipment: [{ id: 'travel-bomb', name: fireBomb.name }] });
  const archer = officer('弓将', '蜀', { armsType: '弓兵', equipment: [{ id: 'archer-bomb', name: fireBomb.name }] });
  const player = unit('player', 1, 1, { personId: rider.id, armsType: '骑兵', force: 73, equipmentNames: [fireBomb.name] });
  const game = gameWithBattle(player, unit('enemy', 5, 5));
  game.state.cities = [city(0, '蜀', [rider, archer])];
  game.state.goods = [fireBomb];
  game.state.orders = [{ type: 'move', cityId: 0, traveler }];
  const restored = GameModel.restore(game.state);
  const [restoredRider, restoredArcher] = restored.city(0).generals;
  assert.deepEqual(restoredRider.equipment, []);
  assert.equal(restoredArcher.equipment[0].name, fireBomb.name);
  assert.deepEqual(restored.orders[0].traveler.equipment, []);
  assert.deepEqual(restored.city(0).items.map(item => [item.id, item.found]), [['rider-bomb', true], ['travel-bomb', true]]);
  assert.equal(restored.battle.units[0].force, 70);
  assert.deepEqual(restored.battle.units[0].equipmentNames, []);
  const reopened = GameModel.restore(restored.state);
  assert.equal(reopened.city(0).items.length, 2);
  assert.equal(reopened.battle.units[0].force, 70);
});

test('白羽扇在成功施计后返还计谋点，失败时照常消耗', () => {
  const player = unit('player', 1, 1, { isRuler: true, mp: 20, equipmentNames: [fan.name] });
  const enemy = unit('enemy', 6, 5, { acted: true });
  const game = gameWithBattle(player, enemy);
  game.state.goods = [fan];
  assert.equal(game.intelligence(officer('军师', '蜀', { equipment: [{ name: fan.name }] })), 82);
  game.beginBattleEffects();
  game.battleSkillForSide(player.id, 'recon', null, 'player', () => 0);
  assert.equal(player.mp, 13);
  assert.equal(game.takeBattleEffects()[0].skillPoints.value, 13);
  assert.throws(() => game.battleSkill(player.id, 'recon'), /当前无法行动/);
  game.endBattleTurn();
  game.battleSkillForSide(player.id, 'recon', null, 'player', () => .99);
  assert.equal(player.mp, 4);
  enemy.acted = true;
  game.endBattleTurn();
  player.mp = 8;
  assert.throws(() => game.battleSkill(player.id, 'recon'), /计谋点不足/);
});

test('敌粮情报仅在我军谍报成功时更新，换日和读档保留上次查明的数字', () => {
  const player = unit('player', 1, 1, { isRuler: true });
  const enemy = unit('enemy', 6, 5, { isRuler: true });
  let game = gameWithBattle(player, enemy);
  assert.equal(game.battle.enemySupplyIntel, undefined);

  game.battleSkillForSide(enemy.id, 'recon', null, 'enemy', () => 0);
  assert.equal(game.battle.enemySupplyIntel, undefined);
  game.beginBattleEffects();
  game.battleSkillForSide(player.id, 'recon', null, 'player', () => 0);
  assert.deepEqual(game.battle.enemySupplyIntel, { amount: 100, round: 1 });
  assert.deepEqual(game.takeBattleEffects()[0].recon, { side: 'enemy', amount: 100, round: 1 });
  game.endBattleTurn();
  assert.ok(game.battle.supplies.enemy < 100);
  assert.ok(!game.battle.log.some(entry => entry.text.startsWith('敌军消耗')));
  game.battleSkillForSide(player.id, 'recon', null, 'player', () => .99);
  game = GameModel.restore(game.state);
  assert.deepEqual(game.battle.enemySupplyIntel, { amount: 100, round: 1 });
  game.endBattleTurn();
  game.battleSkillForSide(player.id, 'recon', null, 'player', () => 0);
  assert.deepEqual(game.battle.enemySupplyIntel, { amount: game.battle.supplies.enemy, round: 3 });
});

test('青囊书在月末多恢复四点体力，且不会突破上限', () => {
  const equipment = [{ id: 'medical-book', name: medicalBook.name }];
  const home = city(0, '蜀', [
    officer('甲', '蜀', { stamina: 90, equipment }),
    officer('乙', '蜀', { stamina: 90 }),
    officer('丙', '蜀', { stamina: 98, equipment: [{ id: 'second-book', name: medicalBook.name }] })
  ]);
  const game = GameModel.restore({
    version: 8, year: 225, month: 1, player: '蜀', cities: [home, city(1, '魏', [officer('丁', '魏')])],
    goods: [medicalBook], messages: []
  });
  game.runAI = () => {};
  game.issueOrders(0, 'search', ['甲', '乙']);
  game.endMonth();
  assert.deepEqual(game.city(0).generals.map(general => general.stamina), [90, 86, 100]);
});

test('走舸仅能赏给水军，旧档步兵和在途武将的走舸退回城库', () => {
  const infantryBoat = { id: 'infantry-boat', name: boat.name };
  const travelerBoat = { id: 'traveler-boat', name: boat.name };
  const sailorBoat = { id: 'sailor-boat', name: boat.name };
  const foot = officer('步将', '蜀', { equipment: [infantryBoat] });
  const traveler = officer('行将', '蜀', { equipment: [travelerBoat] });
  const sailor = officer('水将', '蜀', { armsType: '水兵', equipment: [sailorBoat] });
  const player = unit('player', 1, 1, { personId: foot.id, equipmentNames: [boat.name] });
  const game = gameWithBattle(player, unit('enemy', 5, 5));
  game.state.cities = [city(0, '蜀', [foot, sailor])];
  game.state.goods = [boat];
  game.state.orders = [{ type: 'move', cityId: 0, traveler }];
  const restored = GameModel.restore(game.state);
  const home = restored.city(0);
  const [restoredFoot, restoredSailor] = home.generals;
  assert.equal(restored.itemUseError(restoredFoot, boat), '仅水军可装备');
  assert.throws(() => restored.grantCityItem(home, restoredFoot, infantryBoat.id), /仅水军可装备/);
  assert.deepEqual(restoredFoot.equipment, []);
  assert.deepEqual(restoredSailor.equipment, [sailorBoat]);
  assert.deepEqual(restored.orders[0].traveler.equipment, []);
  assert.deepEqual(restored.battle.units[0].equipmentNames, []);
  assert.deepEqual(home.items, [{ ...infantryBoat, found: true }, { ...travelerBoat, found: true }]);
  assert.deepEqual(GameModel.restore(restored.state).city(0).items, home.items);
  assert.equal(restored.itemUseError(restoredSailor, { ...token, armyType: '极兵' }), '请先卸下走舸');
  restored.grantCityItem(home, restoredSailor, infantryBoat.id);
  assert.deepEqual(restoredSailor.equipment, [sailorBoat, infantryBoat]);
});

test('走舸的移动加成取决于行动起点，过桥和陆上起步均无加成', () => {
  const player = unit('player', 0, 0, { armsType: '水军', equipmentNames: [boat.name] });
  const enemy = unit('enemy', 6, 6, { acted: true });
  const game = gameWithBattle(player, enemy);
  const battle = game.battle;
  battle.map.tiles[0] = ['river', 'river', 'river', 'river', 'river', 'plain', 'bridge'];
  assert.equal(battleMovementBudget(battle, player), 7);
  assert.equal(battleMovementBudget(battle, { ...player, speed: 3 }), 10);
  assert.equal(battleMovementBudget(battle, { ...player, armsType: '步兵' }), 4);
  assert.equal(battleMovementBudget(battle, { ...player, x: 6 }), 5);
  assert.ok(!reachableTiles(battle, { ...player, equipmentNames: [] }).some(tile => tile.x === 5 && tile.y === 0));
  game.battleAction(player.id, 5, 0);
  game.endBattleTurn();
  assert.equal(battleMovementBudget(battle, player), 5);
  game.battleAction(player.id, 4, 0);
  assert.deepEqual(reachableTiles(battle, player), []);
  enemy.acted = true;
  game.endBattleTurn();
  assert.equal(battleMovementBudget(battle, player), 7);
  assert.equal(game.aiGrantScore(officer('步将', '魏'), boat), null);
  assert.ok(game.aiGrantScore(officer('水将', '魏', { armsType: '水兵' }), boat) > 0);
});

test('六件宝物各有寻访线索和追查进展', () => {
  const clues = [book, mirror, crossbow, fan, medicalBook, boat].map(treasureRumour);
  assert.deepEqual(clues.map(clue => clue.kind), ['兵书', '兵器', '兵器', '羽扇', '医书', '舟船']);
  assert.equal(new Set(clues.map(clue => clue.text)).size, 6);
  assert.ok(clues.every(clue => clue.progress));
});
