import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attackDamage, attackRangeContains, battleTerrainEffects, distanceField,
  movementCost, reachableTiles, riverStance, terrainCombatModifiers
} from '../src/game/BattleCore.js';
import { GameModel } from '../src/game/GameModel.js';
import { PUYANG } from '../src/game/Puyang.js';
import { FRONTS } from '../src/game/SiegeScene.js';

function duel(army = '水军', opponent = '步兵', scene = FRONTS) {
  const unit = (armsType, side, x) => ({
    id: side + '-0', name: armsType, side, armsType, x, y: 0,
    level: 4, force: 80, leadership: 80, intelligence: 80, troops: 1000
  });
  const units = [unit(army, 'player', 0), unit(opponent, 'enemy', 1)];
  return {
    mode: 'attack', rangeRule: 'balance16', cityDefense: true, units,
    map: { scene, tiles: [['plain', 'plain']], width: 2, height: 1, objective: { x: 1, y: 0 } }
  };
}

test('旧地图、经典版与其他射程规则保留原版水军和特殊兵种数值', () => {
  for (const variant of [{ cityDefense: false }, { rangeRule: 'classic' }, { rangeRule: 'modern' }, { scene: null }]) {
    const battle = Object.assign(duel(), variant);
    if ('scene' in variant) battle.map.scene = variant.scene;
    const [navy, foot] = battle.units;
    assert.equal(movementCost(navy, 'plain', battle), 2);
    assert.equal(attackDamage(battle, navy, foot), 54);
    assert.equal(attackDamage(battle, foot, navy), 163);
    assert.equal(terrainCombatModifiers(navy, 'river', battle).attackPercent, 100);
    assert.equal(terrainCombatModifiers(navy, 'city', battle).defensePercent, 200);
    assert.equal(attackDamage(battle, { ...navy, armsType: '极兵' }, foot), 179);
    assert.equal(attackDamage(battle, { ...navy, armsType: '玄兵' }, foot), 51);
  }
});

test('濮阳和各城的水军上岸行军、可达格与逆向寻路使用同一套耗步', () => {
  for (const scene of [PUYANG, FRONTS]) for (const army of ['水军', '水兵']) {
    const battle = duel(army, '步兵', scene);
    const [navy] = battle.units;
    battle.units = [navy];
    const lane = ['river', 'ford', 'bridge', 'gate', 'plain', 'grass'];
    battle.map.tiles = [lane];
    battle.map.width = lane.length;
    const moves = reachableTiles(battle, navy);
    assert.deepEqual(moves.map(m => [m.x, m.cost]), [[1, 1], [2, 2], [3, 3], [4, 4]]);
    const costs = distanceField(battle, navy, { x: 5, y: 0 });
    assert.equal(costs.get('0,0'), 6);
    assert.equal(movementCost(navy, 'wall', battle), Infinity);
    assert.equal(movementCost(navy, null, battle), Infinity);
  }
});

test('地形详情、长按预览与水军实际攻防一致，浅滩可行舟、桥面仍是陆地', () => {
  const effects = {
    plain: [0, 0, 1], grass: [0, 0, 2], gate: [0, 0, 1], bridge: [10, 10, 1],
    river: [30, 20, 1], ford: [30, 20, 1], forest: [-25, -15, 2], mountain: [-45, -35, 2],
    city: [0, 50, 3], camp: [0, 20, 2], village: [0, 10, 2]
  };
  for (const [tile, expected] of Object.entries(effects)) {
    const battle = duel('水兵');
    const [navy, foot] = battle.units;
    const dryAttack = attackDamage(battle, navy, foot), dryDefense = attackDamage(battle, foot, navy);
    battle.map.tiles[0][0] = tile;
    const panel = battleTerrainEffects(battle, navy);
    const preview = terrainCombatModifiers(navy, tile, battle);
    assert.deepEqual([panel.attack, panel.defense, panel.stepCost], expected, tile);
    assert.deepEqual([preview.attackPercent, preview.defensePercent], expected.slice(0, 2), tile);
    assert.equal(panel.plainStepCost, 1);
    const afloat = tile === 'river' || tile === 'ford';
    assert.equal(riverStance(navy, tile), afloat ? 'aboard' : '');
    assert.equal(panel.rangeChange, Number(afloat));
    assert.equal(attackRangeContains(battle, navy, { x: 1, y: 1 }), afloat);
    const attack = attackDamage(battle, navy, foot), incoming = attackDamage(battle, foot, navy);
    assert.equal(Math.sign(attack - dryAttack), Math.sign(expected[0]), tile);
    assert.equal(Math.sign(dryDefense - incoming), Math.sign(expected[1]), tile);
    assert.equal(attackDamage(battle, foot, navy, 1, true), Math.max(dryDefense, incoming), tile);
    const game = Object.create(GameModel.prototype);
    game.state = { cities: [], battle };
    assert.equal(game.battleStrikePreview(navy, foot).losses, attack, tile);
    game.battleAttack(navy, foot);
    assert.equal(foot.troops, 1000 - attack, tile);
  }
});

test('极兵保持正面压制，玄兵普攻可用但仍受普通兵种克制', () => {
  const battle = duel();
  const [source, foot] = battle.units;
  const strike = army => attackDamage(battle, { ...source, armsType: army }, foot);
  const taken = army => attackDamage(battle, foot, { ...source, armsType: army });
  assert.ok(strike('极兵') > strike('水军') && strike('极兵') < 179);
  assert.ok(strike('玄兵') > 51 && strike('玄兵') < strike('极兵'));
  assert.ok(taken('玄兵') > taken('步兵') && taken('玄兵') < 160);
  assert.ok(taken('极兵') < taken('步兵'));
  assert.equal(strike('步兵'), 93);
  assert.equal(strike('弓兵'), 84);
  assert.equal(strike('骑兵'), 134);
});
