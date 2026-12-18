import assert from 'node:assert/strict';
import { ARMY_ORDER } from '../src/game/Balance16BattleData.js';
import { battleMovementBudget, distance, MAX_BATTLE_GENERALS, movementCost, reachableTiles } from '../src/game/BattleCore.js';
import { GameModel } from '../src/game/GameModel.js';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';
import { isRiverTile } from '../src/game/TerrainKinds.js';

const names = Object.keys(CITY_POSITIONS);
const entries = new Map(names.map(name => [name, []]));
for (const [from, neighbors] of Object.entries(EXPEDITION_NEIGHBORS)) {
  for (const to of neighbors) entries.get(to).push(from);
}

// Go through the same deployment and turn limit as the campaign. The dummy
// garrisons need only be active and equally strong so either column can lead.
function deploy(group, to) {
  function city(name, owner, columns) {
    const id = names.indexOf(name);
    const generals = Array.from({ length: MAX_BATTLE_GENERALS * columns }, (_, i) => ({
      id: name + i, name: name + i, owner, status: 'active', armsType: ARMY_ORDER[0],
      troops: 1, force: 1, intelligence: 1
    }));
    return { id, name, owner, generals, food: 1 };
  }
  const attackers = group.map(name => city(name, 'player', 1));
  const target = city(to, 'enemy', group.length);
  const game = Object.create(GameModel.prototype);
  game.state = { ruleset:'baye2', cities: [...attackers, target], player: 'player', orders: [] };
  game.openJointAttackBattle(target, attackers.map(source => ({ source, attackers: source.generals })), 1, 0);
  return game.battle;
}

// On an empty board without equipment the daily budget is constant. Walking a path
// backwards packs the same minimum number of whole-day legs as walking forwards:
// the longest suffix fitting a day can always replace the last leg of an optimum.
// Charge the cell entered in forward play. The last point must remain unused.
function marchField(battle, armsType) {
  const { map } = battle;
  const unit = { armsType };
  const budget = battleMovementBudget(battle, unit) - 1;
  const { width, height, objective } = map;
  const costs = map.tiles.flat().map(tile => movementCost(unit, tile, battle));
  const index = ({ x, y }) => y * width + x;
  const spent = new Float64Array(width * height).fill(Infinity);
  spent[index(objective)] = 0;
  const buckets = [[index(objective)]];
  for (let time = 0; time < buckets.length; time++) {
    if (!buckets[time]) continue;
    for (const i of buckets[time]) {
      if (spent[i] !== time) continue;
      const free = budget - time % budget;
      const next = time + (costs[i] > free ? free : 0) + costs[i];
      const x = i % width;
      for (const j of [x ? i - 1 : -1, x + 1 < width ? i + 1 : -1, i - width, i + width]) {
        if (j < 0 || j >= costs.length || costs[j] > budget || spent[j] <= next) continue;
        spent[j] = next;
        (buckets[next] ??= []).push(j);
      }
    }
  }
  return point => Math.ceil(spent[index(point)] / budget);
}

const results = [];
let joint = 0;
for (const [to, sources] of entries) {
  const layouts = new Map();
  function check(group) {
    const label = group.join('+') + '→' + to;
    const battle = deploy(group, to);
    const { map, turnLimit, units } = battle;
    const all = [...map.attackerSpawns, ...map.defenderSpawns];
    const groups = [...map.deployments, ...map.defenderDeployments];
    assert.equal(groups.length, group.length * 2, label);
    assert.ok(groups.every(g => g.spawns.length === MAX_BATTLE_GENERALS), label);
    assert.deepEqual(groups.flatMap(g => g.spawns), all, label);
    assert.deepEqual(units.map(({ x, y }) => ({ x, y })), all, label);
    assert.equal(new Set(all.map(p => p.x + ',' + p.y)).size, all.length, label);
    assert.ok(all.every(p => map.tiles[p.y]?.[p.x]), label + ' out of bounds');
    const tile = p => map.tiles[p.y][p.x];
    assert.ok(map.defenderSpawns.every(p => !isRiverTile(tile(p))), label + ' misplaced guards');
    assert.ok(map.attackerSpawns.every(p => to === '北海' ? tile(p) === 'river' : !isRiverTile(tile(p))),
      label + ' misplaced attackers');
    for (const guard of map.defenderDeployments[1]?.spawns ?? []) {
      assert.ok(map.attackerSpawns.every(enemy => distance(guard, enemy) >= 3), label + ' flank too close');
    }
    const key = JSON.stringify(map.tiles);
    if (!layouts.has(key)) layouts.set(key, ARMY_ORDER.map(arm => marchField(battle, arm)));
    const times = layouts.get(key).map((march, i) => {
      const armsType = ARMY_ORDER[i], context = label + ' ' + armsType;
      const late = all.find(p => march(p) > turnLimit);
      if (late) assert.fail(context + ' (' + late.x + ',' + late.y + ') takes ' + march(late) + '/' + turnLimit + ' turns');
      const start = map.attackerSpawns[0], turns = march(start);
      if (group.length === 1) {
        // Validate the optimum against actual clickable moves on an empty board.
        const moves = reachableTiles({ ...battle, units: [] }, { ...start, armsType, troops: 1 });
        assert.equal(1 + Math.min(...moves.map(march)), turns, context);
        assert.ok(turns > 1, context + ' can reach the core immediately');
      } else {
        // A dry spawn can still be trapped by the three other full formations.
        for (let offset = 0; offset < units.length; offset += MAX_BATTLE_GENERALS) {
          const column = units.slice(offset, offset + MAX_BATTLE_GENERALS);
          assert.ok(column.some(unit => reachableTiles(battle, { ...unit, armsType }).length),
            context + ' boxed in at ' + column[0].id);
        }
      }
      return turns;
    });
    if (group.length === 1) results.push({ label, times });
    else joint++;
  }
  for (const from of sources) {
    check([from]);
    for (const flank of sources) if (from !== flank) check([from, flank]);
  }
}
console.log(names.length + ' 城，' + results.length + ' 条进军路线，' + joint + ' 种满编合围布阵（含主副互换）');
for (const [i, arm] of ARMY_ORDER.entries()) {
  const rows = [...results].sort((a, b) => a.times[i] - b.times[i]);
  const lo = rows[0], hi = rows.at(-1), mid = (rows.length - 1) / 2;
  const median = (rows[Math.floor(mid)].times[i] + rows[Math.ceil(mid)].times[i]) / 2;
  console.log(arm, lo.label, lo.times[i], '中位', median, hi.label, hi.times[i]);
}
if (process.argv.includes('--routes')) {
  console.log(ARMY_ORDER.join(' '));
  for (const { label, times } of results) console.log(label, ...times);
}
