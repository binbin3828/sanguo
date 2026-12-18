// Keep the fixed coordinates of saved campaign and AI fixtures on their original survey.
import { makeLegacyBattleMap } from '../src/game/BattleMaps.js';
// Run with node --experimental-default-type=module scripts/test-battle-lure.mjs
import { battleRegion } from '../src/game/BattleRegions.js';
import { createAdvancedBattlePlanner } from '../src/game/BattleLure.js';
import assert from 'node:assert/strict';
import { advancedCommanderAtRisk, planAdvancedAutoBattleAction } from '../src/game/AdvancedAutoBattle.js';
import { alive, attackDamage, attackError, canAct, distance, movementBudget, reachableTiles, tileAt } from '../src/game/BattleCore.js';
import { GameModel } from '../src/game/GameModel.js';
import { CITY_POSITIONS } from '../src/game/MapData.js';

const names = Object.keys(CITY_POSITIONS);
const key = ({ x, y }) => `${x},${y}`;
const troops = units => units.filter(alive).reduce((sum, unit) => sum + unit.troops, 0);
const alliesOf = battle => battle.units.filter(unit => unit.side === 'player' && alive(unit));
const enemiesOf = battle => battle.units.filter(unit => unit.side === 'enemy' && alive(unit));
const closestDistance = (unit, others) => Math.min(...others.map(other => distance(unit, other)));
const enemyEscorts = (battle, id) => enemiesOf(battle).filter(unit => unit.id !== id);

function modelFor(battle, seed = battle.rngState) {
  const model = Object.create(GameModel.prototype);
  model.state = { cities: [], battle: structuredClone(battle) };
  model.battle.rngState = seed;
  model.finishBattle = (winner, reason) => {
    model.result = { winner, reason };
    model.state.battle = null;
    return true;
  };
  return model;
}

function makeUnit(side, index, [x, y, armsType, speed = 0], group) {
  const [troops, force, intelligence] = group[index];
  return {
    id: `${side}-${index}`, personId: `${side}-${index}`, name: `${side}-${index}`,
    x, y, side, armsType, speed, troops, initialTroops: troops, force, intelligence,
    level: 5, mp: 28, maxMp: 54, moved: false, acted: false, status: {}
  };
}

const landAllies = [[1050, 82, 84], [1170, 83, 70], [1470, 96, 82], [1390, 99, 80], [1170, 105, 78]];
const opponents = [[1250, 76, 65], [880, 88, 70], [1260, 80, 75], [1210, 78, 72], [1270, 82, 75], [1100, 72, 74]];
const fixtures = [
  { label: '南皮·开阔', route: ['平原', '南皮'], players: [[5, 10, '步兵'], [10, 10, '骑兵'], [7, 9, '弓兵'], [7, 11, '步兵'], [6, 10, '极兵']],
    enemies: [[18, 11, '步兵'], [14, 10, '骑兵', 2], [17, 10, '步兵'], [17, 9, '弓兵'], [18, 9, '步兵'], [19, 11, '玄兵']] },
  { label: '南皮·敌方多快将', route: ['平原', '南皮'], players: [[5, 10, '步兵'], [10, 10, '骑兵'], [7, 9, '弓兵'], [7, 11, '步兵'], [6, 10, '极兵']],
    enemies: [[18, 11, '骑兵', 2], [14, 10, '骑兵', 2], [17, 10, '骑兵', 2], [17, 9, '骑兵', 2], [18, 9, '骑兵', 2], [19, 11, '玄兵']] },
  { label: '西凉·关隘', route: ['安定', '西凉'], players: [[27, 16, '步兵'], [22, 16, '骑兵'], [25, 15, '弓兵'], [25, 17, '步兵'], [26, 16, '极兵']],
    enemies: [[15, 17, '步兵'], [18, 16, '骑兵', 2], [16, 16, '步兵'], [16, 15, '弓兵'], [15, 16, '步兵'], [17, 14, '玄兵']] },
  { label: '襄阳·桥头', route: ['宛城', '襄阳'], players: [[22, 5, '步兵'], [22, 8, '骑兵'], [21, 7, '弓兵'], [23, 7, '步兵'], [22, 6, '极兵']],
    // The fast vanguard has entered the southern end of the Han bridge.
    enemies: [[21, 16, '步兵'], [22, 11, '骑兵', 2], [22, 16, '步兵'], [21, 15, '弓兵'], [22, 17, '步兵'], [23, 15, '玄兵']] },
  { label: '北海·水军', route: ['北平', '北海'], players: [[17, 2, '水军'], [17, 6, '水军', 1], [19, 5, '水军'], [15, 5, '水军'], [17, 4, '水军']],
    enemies: [[16, 14, '步兵'], [17, 10, '水军', 2], [17, 12, '步兵'], [18, 13, '弓兵'], [16, 13, '步兵'], [17, 15, '玄兵']] },
  { label: '北海·无水军', route: ['北平', '北海'], players: [[17, 2, '步兵'], [17, 6, '骑兵', 1], [19, 5, '弓兵'], [15, 5, '步兵'], [17, 4, '极兵']],
    enemies: [[16, 14, '步兵'], [17, 10, '水军', 2], [17, 12, '步兵'], [18, 13, '弓兵'], [16, 13, '步兵'], [17, 15, '玄兵']] },
  { label: '襄阳·守城', route: ['江夏', '襄阳'], mode: 'defend', players: [[16, 15, '步兵'], [21, 15, '骑兵'], [19, 14, '弓兵'], [19, 16, '步兵'], [18, 15, '极兵']],
    enemies: [[28, 14, '步兵'], [26, 15, '骑兵', 2], [27, 15, '步兵'], [28, 16, '弓兵'], [28, 15, '步兵'], [27, 16, '玄兵']] }
];

function makeBattle(fixture, seed, opening) {
  const map = makeLegacyBattleMap(...fixture.route.map(city => names.indexOf(city)));
  const mode = fixture.mode || 'attack';
  const playerSpawns = mode === 'attack' ? map.attackerSpawns : map.defenderSpawns;
  const enemySpawns = mode === 'attack' ? map.defenderSpawns : map.attackerSpawns;
  const { left, top } = battleRegion(fixture.route[1]);
  const lay = (side, units, spawns, stats) => units.map((setup, index) => makeUnit(side, index,
    opening ? [spawns[index].x, spawns[index].y, ...setup.slice(2)] :
      [setup[0]-left, setup[1]-top, ...setup.slice(2)], stats));
  const units = [...lay('player', fixture.players, playerSpawns, landAllies), ...lay('enemy', fixture.enemies, enemySpawns, opponents)];
  assert.equal(new Set(units.map(key)).size, units.length);
  return { mode, map, units, rangeRule: 'balance16', turn: 1, turnLimit: 30, rngState: seed,
    weather: fixture.label.startsWith('北海') ? '雨' : '晴', forecast: '晴',
    supplies: { player: 2250, enemy: 2500 } };
}

function applyAction(model, plan) {
  const battle = model.battle;
  const actor = battle.units.find(unit => unit.id === plan.unitId);
  assert.ok(canAct(actor));
  if (plan.type === 'move') model.battleAction(actor.id, plan.x, plan.y);
  else if (plan.type === 'skill') model.battleSkill(actor.id, plan.skillId, plan.targetId);
  else if (plan.type === 'attack') model.battleAttack(actor, battle.units.find(unit => unit.id === plan.targetId));
  else model.battleWait(actor.id);
}

function fight(battle, useLure) {
  const model = modelFor(battle);
  const original = model.battle;
  const initialTroops = troops(alliesOf(original));
  const tracked = original.units.find(unit => unit.id === 'enemy-1');
  const planner = useLure ? createAdvancedBattlePlanner() : planAdvancedAutoBattleAction;
  let chosen, openingGap, killDay, latestGap, alliedLossAtKill, focusers;
  while (model.battle) {
    const day = model.battle.turn;
    focusers = new Set();
    for (let step = 0; model.battle && alliesOf(model.battle).some(canAct); step++) {
      assert.ok(step < 25);
      const current = model.battle;
      const plan = planner(current);
      if (plan.lureTarget) chosen = { day, bait: plan.unitId, retreat: key(plan), target: plan.lureTarget };
      const preyBefore = tracked.troops;
      const preyWasAlive = alive(tracked);
      applyAction(model, plan);
      if (preyWasAlive && (tracked.troops < preyBefore || !alive(tracked))) focusers.add(plan.unitId);
      if (!alive(tracked) && !killDay) {
        killDay = day;
        alliedLossAtKill = initialTroops - troops(alliesOf(original));
        openingGap = { tiles: latestGap, focusers: focusers.size };
      }
    }
    if (model.battle) {
      if (advancedCommanderAtRisk(model.battle)) {
        model.result = { winner: 'paused', reason: '主帅危险' };
        break;
      }
      model.endBattleTurn();
      if (alive(tracked)) latestGap = closestDistance(tracked, enemyEscorts(original, tracked.id));
    }
  }
  return { ...(model.result || {}), tried: chosen, killDay, openingGap, alliedLossAtKill,
  remaining: troops(alliesOf(original)), ended: original.turn,
  commanderAlive: alive(original.units.find(unit => unit.id === 'player-0')) };
}

const seeds = (process.env.LURE_SEEDS || '17,81,277').split(',').map(Number);
const openings = process.env.LURE_OPENINGS === '1';
for (const fixture of fixtures.filter(item => !process.env.LURE_MAP || item.label.includes(process.env.LURE_MAP))) {
  for (const seed of seeds) {
    const battle = makeBattle(fixture, seed, openings);
    const reference = fight(battle, false);
    const experimental = fight(battle, true);
    if (!openings && fixture.label === '南皮·开阔' && [17, 277].includes(seed)) {
      assert.ok(experimental.commanderAlive);
      assert.equal(experimental.winner, 'player');
      assert.equal(experimental.tried, undefined);
    }
    if (!openings && ['西凉·关隘', '襄阳·桥头'].includes(fixture.label) && seed === 17) {
      assert.ok(experimental.tried);
      assert.equal(experimental.killDay, experimental.tried.day + 1);
      assert.ok(experimental.openingGap.focusers >= 2);
      assert.ok(experimental.commanderAlive);
    }
    console.log(JSON.stringify({ fixture: fixture.label, seed, openings, reference, experimental }));
  }
}
