import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameModel } from '../src/game/GameModel.js';
import { distanceField, makeBattleMap } from '../src/game/BattleCore.js';
import { CITY_POSITIONS } from '../src/game/MapData.js';

const cityId = name => Object.keys(CITY_POSITIONS).indexOf(name);
const player = '刘备';
const enemy = '曹操';
const sourceNames = ['宛城', '江夏'];
const sourceIds = sourceNames.map(cityId);
const targetId = cityId('襄阳');

function fixture(attackerCount = 2, defenderCount = 2, sourceCount = 2, delegation = []) {
  const city = (name, owner, count) => ({
    id: cityId(name), name, owner, food: 2000, money: 100, troops: 0, items: [],
    farming: 100, commerce: 100, population: 1000, populationLimit: 2000, disaster: 100, loyalty: 80,
    generals: Array.from({ length: count }, (_, index) => ({
      id: `${name}-${index}`, name: `${name}-${index}`, cityId: cityId(name), owner, status: 'active',
      armsType: '步兵', troops: 500, force: 60, intelligence: 90, stamina: 100, level: 1, experience: 0,
      equipment: []
    }))
  });
  const game = GameModel.restore({
    version: 8, scenarioId: 2, player, year: 208, month: 1, goods: [], messages: [],
    cities: [...sourceNames.map(name => city(name, player, attackerCount)), city('襄阳', enemy, defenderCount), city('长沙', enemy, 1)]
  });
  game.runAI = () => {};
  for (const [index, sourceId] of sourceIds.slice(0, sourceCount).entries()) {
    game.queueExpedition(sourceId, targetId, game.generals(sourceId).map(general => general.id),
      { food: 300 + index * 100, money: 20 + index * 10, delegate:delegation[index] });
  }
  return game;
}

test('只在每路均委派时快算合围，单路选项与战术可跨存档保留',()=>{
  for (const choices of [[true],[false],[false,true],[true,false],[true,true]]) {
    const game=fixture(2,2,choices.length,choices);
    assert.deepEqual(game.orders.map(o=>!!o.delegate),choices);
    game.endMonth();
    assert.equal(!!game.battle.delegate,choices.every(Boolean));
    const copy=GameModel.restore(game.state);
    assert.equal(!!copy.battle.delegate,choices.every(Boolean));
    assert.equal(copy.battle.tactic,game.battle.tactic);
  }
});

test('合围守军按可出战人数分队，每队最多十将，共享粮草和战果', () => {
  for (const [available, expected] of [[1, [1]], [12, [7, 5]], [23, [10, 10]]]) {
    const game = fixture(2, available + 2);
    const [unarmed, captive] = game.city(targetId).generals.slice(0, 2);
    unarmed.troops = 0;
    captive.status = 'captive';
    game.endMonth();

    const { map, units, supplies } = game.battle;
    const guards = units.filter(unit => unit.side === 'enemy');
    assert.equal(guards.length, expected.reduce((total, count) => total + count, 0));
    assert.equal(supplies.enemy, 2000);
    assert.equal(new Set(units.map(({ x, y }) => `${x},${y}`)).size, units.length);
    if (expected.length === 1) continue;

    assert.deepEqual(map.defenderDeployments.map(({ spawns }) => spawns.length), expected);
    assert.deepEqual(map.defenderDeployments.map(({ againstSourceId }) => againstSourceId), sourceIds);
    assert.equal(guards.filter(unit => unit.defenseGroup === 0).length, expected[0]);
    const flank = guards.filter(unit => unit.defenseGroup === 1);
    assert.equal(flank.length, expected[1]);
    assert.ok(flank.every(({ x, y }) => map.tiles[y][x] !== 'river'));

    flank.forEach(unit => { unit.troops = 0; });
    assert.equal(game.finishBattleIfNeeded(), false);
    guards.forEach(unit => { unit.troops = 0; });
    assert.equal(game.finishBattleIfNeeded(), true);
    assert.equal(game.finishPendingMonth().reports.filter(report => report.type === 'battle').length, 1);
  }
});

test('战斗中途读档保留当时的地图，方形旧图和新图均不重布阵', () => {
  const game = fixture(3, 2, 1);
  game.endMonth();
  const { map, units } = game.battle;
  assert.equal(map.fronts[0].sourceName, '宛城');
  assert.equal(map.width, 15);
  assert.equal(map.tiles.flat().filter(t=>t==='bridge').length, 9);
  const load = () => GameModel.restore(JSON.parse(JSON.stringify(game.state))).battle;
  assert.deepEqual(load().map, map);
  // Simulate a pre-region save with neither local landmarks nor a tactic.
  map.width = map.height = 32;
  map.tiles = Array.from({length:32}, () => Array(32).fill('plain'));
  map.objective = { x:16, y:15 };
  map.tiles[15][16] = 'city';
  map.tiles[15].fill('bridge', 23, 26);
  delete map.scene;
  delete map.fronts;
  delete map.court;
  delete map.routes;
  delete map.tactic;
  const restored = load();
  assert.deepEqual(restored.map, map);
  const positions = army => army.map(({x,y})=>[x,y]);
  assert.deepEqual(positions(restored.units), positions(units));
});

test('单路攻城仍只出战一队守军，最多十将', () => {
  const game = fixture(2, 20, 1);
  game.endMonth();
  assert.equal(game.battle.units.filter(unit => unit.side === 'enemy').length, 10);
  assert.ok((game.battle.map.defenderDeployments?.length ?? 0) < 2);
});

test('守军主队在敌军接近前留守核心，侧翼副队朝对应来路移动', () => {
  const game = fixture(2, 12);
  game.endMonth();
  const battle = game.battle;
  const players = battle.units.filter(unit => unit.side === 'player');
  const main = battle.units.filter(unit => unit.defenseGroup === 0);
  const flank = battle.units.filter(unit => unit.defenseGroup === 1);
  const entry = battle.map.deployments.find(({ sourceId }) => sourceId === flank[0].againstSourceId).spawns[0];
  const distanceTo = (unit, point) => Math.abs(unit.x - point.x) + Math.abs(unit.y - point.y);
  const field = distanceField(battle, flank[0], entry);
  const routeCost = ({ x, y }) => field.get(`${x},${y}`) ?? Infinity;
  const before = flank.map(routeCost);

  for (const unit of main) game.moveEnemy(battle, unit, players);
  flank.forEach(unit => game.moveEnemy(battle, unit, players));

  assert.ok(main.every(unit => distanceTo(unit, battle.map.objective) <= 4));
  assert.ok(flank.some((unit, index) => routeCost(unit) < before[index]));
});

test('两路各十将同时入阵，金粮合用，读档后仍按原城记录战斗经验和损失', () => {
  let game = fixture(10);
  assert.equal(game.endMonth(), null);
  const battle = game.battle;
  assert.deepEqual(battle.attackSourceIds, sourceIds);
  assert.deepEqual(battle.attackCommanderIds, ['player-0', 'player-10']);
  assert.deepEqual(battle.map.deployments.map(({ side }) => side), ['N', 'E']);
  assert.equal(battle.units.filter(unit => unit.side === 'player').length, 20);
  assert.equal(new Set(battle.units.map(unit => `${unit.x},${unit.y}`)).size, battle.units.length);
  assert.equal(battle.supplies.player, 700);
  assert.equal(battle.money.player, 50);
  assert.ok(game.orders.every(order => order.resolved));

  game = GameModel.restore(game.state);
  const easternLead = game.battle.units.find(unit => unit.id === 'player-10');
  game.battleExperience(easternLead, 12);
  easternLead.troops -= 70;
  game.battle.units[0].troops = 0;
  assert.equal(game.finishBattleIfNeeded(), false);
  assert.equal(game.battleGeneral(easternLead).experience, 12);

  game.finishBattle('player', '攻占城池核心');
  assert.equal(game.city(targetId).owner, player);
  assert.equal(game.city(targetId).generals.find(general => general.id === '江夏-0').troops, 430);
  assert.equal(game.city(targetId).generals.find(general => general.id === '江夏-0').experience, 12);
  assert.equal(game.city(targetId).generals.filter(general => general.owner === player).length, 20);
  assert.equal(game.state.lastBattleReport.playerLoss, 570);
  assert.equal(game.state.lastBattleReport.moneySettled, 50);
  const world = game.finishPendingMonth();
  assert.equal(world.reports.filter(report => report.type === 'battle').length, 1);
  assert.equal(game.battle, null);
});

test('两路撤军只结算一次，各路被俘武将从各自原城移出', () => {
  const game = fixture();
  game.endMonth();
  const originalRandom = Math.random;
  Math.random = () => .999;
  try { game.retreat(); } finally { Math.random = originalRandom; }
  assert.deepEqual(game.state.lastBattleReport.captured, ['宛城-0', '宛城-1', '江夏-0', '江夏-1']);
  assert.ok(sourceIds.every(id => !game.city(id).generals.length));
  assert.equal(game.city(targetId).generals.filter(general => general.status === 'captive').length, 4);
  const world = game.finishPendingMonth();
  assert.equal(world.reports.filter(report => report.type === 'battle').length, 1);
  assert.equal(game.battle, null);
});

test('其中一路失去出战条件时返还该路金粮，其他路照常出战', () => {
  const game = fixture();
  game.city(sourceIds[1]).generals.forEach(general => { general.troops = 0; });
  game.endMonth();
  assert.equal(game.battle.supplies.player, 300);
  assert.equal(game.battle.money.player, 20);
  assert.equal(game.city(sourceIds[1]).food, 2000);
  assert.equal(game.city(sourceIds[1]).money, 100);
  assert.equal(game.state.pendingMonth.reports[0].resultDetail.status, 'cancelled');
});

test('共用同一片海岸的两路仍有独立且不重叠的入阵格', () => {
  const columns = ['南皮', '平原'].map(name => ({ sourceId: cityId(name), count: 10 }));
  const map = makeBattleMap(columns[0].sourceId, cityId('北海'), columns);
  assert.equal(map.attackerSpawns.length, 20);
  assert.equal(new Set(map.attackerSpawns.map(({ x, y }) => `${x},${y}`)).size, 20);
  assert.ok(map.attackerSpawns.every(({ x, y }) => map.tiles[y][x] === 'river'));
});

test('最后一城易手仍要等已出发的敌军，反攻夺回城池后不得提前统一',()=>{
  const game=fixture(1,2,0);
  game.state.ruleset='baye2';
  const city=game.city(targetId);
  const [enemyColumn]=game.generals(city.id);
  game.state.pendingMonth={year:208,month:1,events:[],reports:[]};
  game.orders.push({type:'battle',ai:true,owner:enemy,cityId:city.id,targetId:sourceIds[0],
    personIds:[enemyColumn.id],prepaid:true,cargo:{food:200,money:0},resolved:false});
  for(const c of game.cities)c.owner=player;
  game.checkWinner();
  assert.ok(!game.state.winner);
  const branch=GameModel.restore(game.state);
  game.orders[0].resolved=true;
  game.city(sourceIds[0]).owner=enemy;
  game.checkWinner();
  assert.ok(!game.state.winner);
  assert.ok(!game.state.endedAt);
  branch.orders[0].resolved=true;
  branch.checkWinner();
  assert.equal(branch.state.winner,'victory');
  assert.deepEqual(branch.state.endedAt,{year:208,month:1});
});
