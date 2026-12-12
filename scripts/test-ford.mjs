import assert from 'node:assert/strict';
import test from 'node:test';
import { ARMY_ORDER } from '../src/game/Balance16BattleData.js';
import { planAdvancedAutoBattleAction } from '../src/game/AdvancedAutoBattle.js';
import { planAutoBattleAction } from '../src/game/AutoBattle.js';
import {
  SKILLS, attackDamage, battleMovementBudget, battleTerrainEffects, distanceField, movementCost,
  rangeCells, reachableTiles, riverStance, skillAllowsTargetTerrain, skillError
} from '../src/game/BattleCore.js';
import { battleSkillInfo } from '../src/game/BattleSkillInfo.js';
import { terrainVisual } from '../src/game/TerrainVisuals.js';

function crossing(tile = 'ford', width = 15) {
  const row = Array(width).fill('plain');
  row[1] = tile;
  row[width - 1] = 'city';
  const unit = { armsType: '步兵', force: 70, intelligence: 65, troops: 1000, level: 1, mp: 0, y: 0 };
  return {
    map: { width, height: 1, tiles: [row], objective: { x: width - 1, y: 0 } },
    mode: 'attack', rangeRule: 'balance16', turn: 1, weather: '晴',
    units: [{ ...unit, id: 'player-0', side: 'player', x: 0 },
      { ...unit, id: 'enemy-0', side: 'enemy', x: width - 1 }]
  };
}

test('浅滩能省下渡水步耗，河流、桥梁保留各自消耗和站姿', () => {
  for (const armsType of [...ARMY_ORDER, '水兵']) {
    const unit = { armsType };
    const navy = armsType === '水军' || armsType === '水兵';
    assert.equal(movementCost(unit, 'ford'), navy ? 1 : 2);
    assert.equal(movementCost(unit, 'bridge'), navy ? 1 : 2);
    assert.equal(movementCost(unit, 'river'), navy ? 1 : armsType === '玄兵' ? 2 : 3);
    assert.equal(riverStance(unit, 'ford'), navy ? 'aboard' : 'wading');
    assert.equal(riverStance(unit, 'bridge'), '');
  }
  const battle = crossing();
  const navy = { ...battle.units[0], armsType: '水军', equipmentNames: ['走舸'] };
  const base = battleMovementBudget(battle, navy);
  assert.equal(battleMovementBudget(battle, { ...navy, x: 1 }), base + 2);
  assert.equal(battleMovementBudget(battle, { ...navy, x: 1, armsType: '步兵' }), 4);
});

test('浅滩的攻防和普攻掩码按河流计算，桥上保持陆地规则', () => {
  const river = crossing('river'), ford = crossing(), bridge = crossing('bridge');
  for (const armsType of ARMY_ORDER) {
    const unit = { ...ford.units[0], x: 1, armsType };
    const foe = { ...ford.units[1], x: 2 };
    assert.deepEqual(rangeCells(ford, unit), rangeCells(river, unit));
    assert.equal(attackDamage(ford, unit, foe), attackDamage(river, unit, foe));
    assert.equal(attackDamage(ford, foe, unit), attackDamage(river, foe, unit));
    assert.deepEqual(battleTerrainEffects(ford, unit), {
      ...battleTerrainEffects(river, unit), tile: 'ford', stepCost: movementCost(unit, 'ford')
    });
    assert.equal(battleTerrainEffects(bridge, unit).attack, 0);
  }
  assert.equal(terrainVisual(ford.map, 1, 0), terrainVisual(river.map, 1, 0));
});

test('浅滩允许水计，限制火攻，提示与实际可施展范围一致', () => {
  const battle = crossing();
  for (const id of Object.keys(SKILLS)) {
    assert.equal(skillAllowsTargetTerrain(id, 'ford'), skillAllowsTargetTerrain(id, 'river'), id);
  }
  const [caster, target] = battle.units;
  Object.assign(caster, { level: 25, mp: 60 });
  target.x = 1;
  assert.equal(skillError(battle, caster, 'fire', target), '目标地形不适用');
  assert.equal(rangeCells(battle, caster, 'fire').some(p => p.x === 1), false);
  caster.armsType = '水军';
  assert.equal(skillError(battle, caster, 'flood', target), null);
  assert.equal(skillError(battle, caster, 'ram', target), '当前地形无法施展该计谋');
  battle.map.tiles[0][0] = 'ford';
  assert.equal(skillError(battle, caster, 'ram', target), null);
  assert.equal(battleSkillInfo('ram', 1).conditions.filter(line => line.includes('浅滩')).length, 2);
});

test('两套自动行军都能带步兵一回合穿过单格浅滩，到达对岸', () => {
  const deep = crossing('river'), shallow = crossing();
  const [infantry] = shallow.units;
  const distance = b => distanceField(b, infantry, b.map.objective).get('0,0');
  assert.equal(distance(shallow), distance(deep) - 1);
  assert.equal(reachableTiles(deep, infantry).some(p => p.x === 2), false);
  for (const plan of [planAutoBattleAction, planAdvancedAutoBattleAction]) {
    const move = plan(shallow);
    assert.equal(move.type, 'move');
    assert.equal(move.x, 2);
    assert.equal(move.y, 0);
  }
});
