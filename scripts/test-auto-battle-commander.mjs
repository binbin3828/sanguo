import assert from 'node:assert/strict';
import { planAdvancedAutoBattleAction } from '../src/game/AdvancedAutoBattle.js';
import { planAutoBattleAction } from '../src/game/AutoBattle.js';
import { attackError, skillError } from '../src/game/BattleCore.js';
import { GameModel } from '../src/game/GameModel.js';

function unit(side, index, x, y, overrides = {}) {
  const id = `${side}-${index}`;
  return {
    id, name: id, personId: id, side, x, y, level: 5, force: 90, intelligence: 80,
    armsType: '步兵', troops: 1000, initialTroops: 1000, mp: 0, maxMp: 50, status: {}, ...overrides
  };
}

function gameWith(units) {
  const map = { width: 24, height: 9, objective: { x: 22, y: 4 },
    tiles: Array.from({ length: 9 }, () => Array(24).fill('plain')) };
  const game = Object.create(GameModel.prototype);
  const generals = units.filter(item => item.side === 'player').map(item => ({ ...item, experience: 0 }));
  game.state = { cities: [{ id: 0, generals }], battle: {
    mode: 'attack', fromId: 0, toId: 1, map, units, rangeRule: 'balance16', turn: 1,
    weather: '晴', forecast: '晴', supplies: { player: 4000, enemy: 4000 }, rngState: 81
  } };
  game.finishBattle = winner => { game.winner = winner; game.state.battle = null; };
  return game;
}

// Both enemies start outside attack range, but together can kill the commander after moving.
const commander = unit('player', 0, 6, 4);
const guard = unit('player', 1, 4, 3, { acted: true });
const cavalry = unit('enemy', 0, 10, 4, { troops: 5000, armsType: '骑兵' });
const infantry = unit('enemy', 1, 9, 5, { troops: 5000 });
const endangered = gameWith([commander, guard, cavalry, infantry]);
const wait = { type: 'wait', unitId: commander.id };
assert.ok([cavalry, infantry].every(foe => attackError(endangered.battle, foe, commander)));
for (const foe of [cavalry, infantry]) {
  assert.ok(GameModel.previewCommanderTroops({ ...endangered.battle, units: [commander, guard, foe] }, wait) > 0);
}
assert.equal(GameModel.previewCommanderTroops(endangered.battle, wait), 0);

const snapshot = structuredClone(endangered.state);
const escape = planAutoBattleAction(endangered.battle);
assert.deepEqual(endangered.state, snapshot);
assert.equal(escape.type, 'move');
assert.equal(escape.unitId, commander.id);
endangered.battleAction(commander.id, escape.x, escape.y);
const afterMove = planAutoBattleAction(endangered.battle, commander.id);
assert.equal(afterMove.type, 'wait');
endangered.battleWait(commander.id);
endangered.endBattleTurn();
assert.equal(endangered.winner, undefined);
assert.ok(commander.troops >= 250);

// A defender holding a city tile can still kill with a skill beyond its normal attack range.
const wounded = unit('player', 0, 6, 4, { troops: 240 });
const caster = unit('enemy', 0, 8, 4, { troops: 100, specialty: '冲锋', mp: 20 });
const skillThreat = gameWith([wounded, caster]);
skillThreat.battle.map.tiles[caster.y][caster.x] = 'city';
assert.ok(attackError(skillThreat.battle, caster, wounded));
assert.equal(skillError(skillThreat.battle, caster, 'charge', wounded), null);
assert.equal(GameModel.previewCommanderTroops(skillThreat.battle, wait), 0);
const sidestep = planAutoBattleAction(skillThreat.battle);
assert.equal(sidestep.type, 'move');
assert.equal(GameModel.previewCommanderTroops(skillThreat.battle, sidestep), wounded.troops);

// A lone garrison still warrants retreat when its next cast can kill the attacking commander.
const siegeCommander = unit('player', 0, 20, 4, { troops: 240, armsType: '弓兵' });
const siegeGuard = unit('player', 1, 17, 3, { acted: true });
const siegeSupport = unit('player', 2, 18, 5, { acted: true });
const garrison = unit('enemy', 0, 22, 4, { specialty: '冲锋', mp: 20 });
const siege = gameWith([siegeCommander, siegeGuard, siegeSupport, garrison]);
siege.battle.map.tiles[garrison.y][garrison.x] = 'city';
assert.equal(GameModel.previewCommanderTroops(siege.battle, wait), 0);
const siegePlan = planAdvancedAutoBattleAction(siege.battle);
assert.equal(siegePlan.unitId, siegeCommander.id);
assert.ok(GameModel.previewCommanderTroops(siege.battle, siegePlan) > 0);

// A safe opening should still be used, even with another general available.
const healthy = unit('player', 0, 6, 4, { troops: 1600 });
const ally = unit('player', 1, 5, 3);
const target = unit('enemy', 0, 7, 4, { troops: 700 });
const safe = gameWith([healthy, ally, target]);
const attack = planAutoBattleAction(safe.battle);
assert.equal(attack.type, 'attack');
assert.equal(attack.unitId, healthy.id);
assert.equal(attack.targetId, target.id);
safe.battleAttack(healthy, target);
assert.ok(safe.battleGeneral(healthy).experience > 0);

console.log('Validated commander safety against combined attacks and skills, and experience from safe attacks.');
