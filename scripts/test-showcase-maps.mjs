// Keep the fixed coordinates of saved campaign and AI fixtures on their original survey.
import { makeLegacyBattleMap } from '../src/game/BattleMaps.js';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import {
  alive, attackError, attackRangeContains, canAct, distance, distanceField,
  movementCost, reachableTiles, skillError, skillRangeContains
} from '../src/game/BattleCore.js';
import { createAdvancedBattlePlanner } from '../src/game/BattleLure.js';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';
import { showcaseRoutes } from '../src/game/ShowcaseMaps.js';

const names = Object.keys(CITY_POSITIONS);
const mapFor = (from, to) => makeLegacyBattleMap(names.indexOf(from), names.indexOf(to));
const key = point => [point.x, point.y].join(',');
const infantry = { armsType: '步兵' };

for (const [name, sample] of Object.entries(showcaseRoutes)) {
  const layout = mapFor(sample.from, name);
  for (const from of EXPEDITION_NEIGHBORS[name]) {
    const map = mapFor(from, name);
    const spawns = [...map.attackerSpawns, ...map.defenderSpawns];
    assert.deepEqual(layout.tiles, map.tiles);
    assert.equal(new Set(spawns.map(key)).size, 20);
    const field = distanceField({ map }, infantry, map.objective);
    for (const point of spawns) {
      assert.ok(Number.isFinite(movementCost(infantry, map.tiles[point.y][point.x])));
      assert.ok(field.has(key(point)));
    }
  }
}

const capital = { map: mapFor('许昌', '洛阳'), rangeRule: 'modern', units: [], weather: '晴' };
const archer = { x: 20, y: 13, armsType: '弓兵', side: 'player', troops: 100, level: 25, mp: 100 };
const defender = { x: 22, y: 13, side: 'enemy', troops: 100 };
assert.equal(movementCost(archer, 'wall'), Infinity);
for (const rangeRule of ['classic', 'modern', 'balance16']) {
  assert.equal(attackError({ ...capital, rangeRule }, archer, defender), null);
}
assert.equal(attackRangeContains(capital, archer, { x: 24, y: 13 }), false);
assert.equal(attackRangeContains(capital, { ...archer, armsType: '玄兵' }, defender), false);
const behindWall = { ...defender, x: 23 };
for (const skillId of ['volley', 'arrows', 'barrage', 'sweep', 'thunder']) {
  assert.ok(skillRangeContains(capital, archer, skillId, behindWall), skillId);
}
assert.equal(skillError(capital, archer, 'volley', behindWall), null);
const campDefender = { ...defender, x: 7, y: 15 };
assert.equal(skillError(capital, { ...archer, x: 10, y: 15 }, 'fireArrows', campDefender), null);
assert.equal(skillRangeContains(capital, archer, 'fireArrows', { x: 24, y: 13 }), false);
for (const skillId of ['charge', 'breakFormation', 'logs', 'rock']) {
  assert.equal(skillRangeContains(capital, archer, skillId, defender), false, skillId);
  assert.ok(skillRangeContains(capital, { ...archer, y: 15 }, skillId, { ...defender, y: 15 }), skillId);
}
assert.equal(skillRangeContains(capital, archer, 'duel', behindWall), false);
assert.ok(attackRangeContains(capital, { ...archer, y: 15 }, { x: 22, y: 15 }));

const lineups = {
  北海: [['步兵','水军','水军','弓兵','水军'], ['水军','水军','水军','弓兵','步兵']],
  西凉: [['步兵','骑兵','骑兵','弓兵','步兵'], ['步兵','弓兵','步兵','弓兵','骑兵']],
  襄阳: [['步兵','步兵','弓兵','弓兵','骑兵'], ['水军','水军','步兵','弓兵','骑兵']],
  南皮: [['骑兵','骑兵','骑兵','步兵','弓兵'], ['步兵','步兵','弓兵','弓兵','骑兵']],
  洛阳: [['步兵','步兵','极兵','弓兵','玄兵'], ['骑兵','骑兵','步兵','弓兵','玄兵']]
};

function deploy(side, arms, spawns, strength) {
  return arms.map((armsType, i) => ({
    id: side + '-' + i, personId: side + '-' + i, side, name: armsType + i, armsType,
    ...spawns[i], level: 5, force: [88,95,86,91,78][i], intelligence: [78,76,91,81,90][i],
    troops: strength, initialTroops: strength, status: {}, mp: 44, maxMp: 60, moved: false, acted: false
  }));
}

// Lead with the second general. The commander can still fight or take cover
// with the normal planner while the first rank is blocked or already moved.
function advanceToLandmark(board, friends, fields) {
  const options = friends.filter(unit => canAct(unit) && unit !== friends[0]).flatMap(unit => {
    const field = fields.get(unit.id);
    const start = field.get(key(unit));
    return reachableTiles(board, unit).map(move => {
      const left = field.get(key(move));
      return { unit, move, left, gain: start - left };
    }).filter(option => option.gain > 0);
  });
  options.sort((a, b) => Number(b.unit === friends[1]) - Number(a.unit === friends[1])
    || a.left - b.left || b.gain - a.gain);
  const best = options[0];
  return best && { type: 'move', unitId: best.unit.id, ...best.move };
}

function match(name, variant, { from = showcaseRoutes[name].from, lineup = lineups[name][variant], strength = 1050, via } = {}) {
  const map = mapFor(from, name);
  const [route, x, y] = via ?? map.routes[variant];
  const waypoint = { x, y };
  const friends = deploy('player', lineup, map.attackerSpawns, strength);
  const foes = deploy('enemy', ['步兵','骑兵','弓兵','步兵','玄兵'], map.defenderSpawns, 880);
  const board = {
    map, units: [...friends, ...foes], mode: 'attack', rangeRule: 'balance16', rngState: 81,
    turn: 1, turnLimit: 30, weather: '晴', forecast: '晴', supplies: { player: 2700, enemy: 2700 }
  };
  const game = Object.create(GameModel.prototype);
  game.state = { cities: [], battle: board };
  let winner, reason, crossed;
  game.finishBattle = (side, why) => {
    winner = side;
    reason = why;
    game.state.battle = null;
    return true;
  };
  const planner = createAdvancedBattlePlanner();
  const fields = new Map(friends.map(unit => [unit.id, distanceField(board, unit, waypoint)]));
  while (game.battle) {
    for (let step = 0; game.battle && friends.some(canAct); step++) {
      assert.ok(step < friends.length * 2 + 1);
      const plan = (!crossed && advanceToLandmark(board, friends, fields)) || planner(board);
      const actor = friends.find(unit => unit.id === plan.unitId);
      if (plan.type === 'move') {
        game.battleAction(actor.id, plan.x, plan.y);
        assert.equal(key(actor), key(plan));
        if (!crossed && plan.path.some(point => distance(point, waypoint) === 0)) {
          crossed = { day: board.turn, arm: actor.armsType };
        }
      } else if (plan.type === 'attack') {
        game.battleAttack(actor, foes.find(unit => unit.id === plan.targetId));
      } else if (plan.type === 'skill') {
        game.battleSkill(actor.id, plan.skillId, plan.targetId);
      } else {
        game.battleWait(actor.id);
      }
    }
    if (game.battle) game.endBattleTurn();
  }
  const remaining = friends.filter(alive).reduce((sum, unit) => sum + unit.troops, 0);
  console.log(JSON.stringify({ from, name, route, strength, crossed, winner, reason, day: board.turn, remaining }));
  return !!crossed && winner === 'player' && alive(friends[0]);
}

for (const name of Object.keys(showcaseRoutes)) {
  for (const variant of [0, 1]) {
    assert.ok(match(name, variant), name + ' route ' + (variant + 1) + ' must reach its landmark and win');
  }
}
assert.ok(match('北海', 1, { from: '徐州', lineup: Array(5).fill('水军') }));
// Changsha now arrives south of the walls, opposite the upstream crossing.
assert.ok(match('襄阳', 0, { from:'长沙', via:['南门',22,26] }));
assert.ok(match('襄阳', 2, { from:'江夏', lineup:lineups.襄阳[1] }));
assert.ok(match('南皮', 1, { from: '北平' }));
assert.ok(match('洛阳', 1, { from: '长安' }));

// Optional balance comparison: preserve losses as well as wins in the output.
if (process.argv.includes('--outnumbered')) {
  for (const name of Object.keys(showcaseRoutes)) {
    for (const variant of [0, 1]) match(name, variant, { strength: 810 });
  }
}
