import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { alive, movementCost } from '../src/game/BattleCore.js';
import { campaignFronts } from '../src/game/BattleFronts.js';
import { createBattleRun } from '../src/game/BattleSimulation.js';
import { frontPractice } from '../src/game/FrontPractice.js';
import { loadCatalog } from '../src/game/GameData.js';
import { GameModel } from '../src/game/GameModel.js';
import { EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';
import { checkpoint, parseImport, writeSlot } from '../src/game/SaveStore.js';

// Node lacks DOMParser. Use the standard XML parser for the DOM adapter and
// let the game's loader construct every scenario, officer, item and city.
async function realCatalog() {
  const path = fileURLToPath(new URL('../data/dat.xml', import.meta.url));
  const root = JSON.parse(execFileSync('python3', ['-c', `
import json, sys, xml.etree.ElementTree as ET
def node(element):
    return [element.tag, element.attrib, list(map(node, element))]
print(json.dumps(node(ET.parse(sys.argv[1]).getroot()), ensure_ascii=False))
`, path], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }));
  const element = ([tagName, attrs, children]) => ({
    tagName, children: children.map(element), getAttribute: key => attrs[key] ?? null
  });
  const fetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, text: async () => root });
  globalThis.DOMParser = class {
    parseFromString(value) { return { documentElement: element(value), querySelector: () => null }; }
  };
  try { return await loadCatalog(); }
  finally { globalThis.fetch = fetch; delete globalThis.DOMParser; }
}

const catalog = await realCatalog();
const original = structuredClone(catalog);
const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value)
}});
const formal = new GameModel(catalog, 2, '刘备', 208);
const slot = writeSlot(1, formal.state);
assert.equal(checkpoint(formal.state), true);
const saved = new Map(storage);

function isolated(game, label) {
  assert.equal(game.state.practice, true, label);
  assert.equal(checkpoint(game.state), false, label);
  assert.throws(() => writeSlot(1, game.state), /演练/, label);
  assert.deepEqual(storage, saved, label);
}

function checkPositions(battle, label) {
  const seen = new Set();
  for (const unit of battle.units.filter(alive)) {
    const { x, y } = unit;
    assert.ok(Number.isFinite(movementCost(unit, battle.map.tiles[y]?.[x], battle)), label + ' 站位不可通行');
    const key = x + ',' + y;
    assert.ok(!seen.has(key), label + ' 站位重叠 ' + key);
    seen.add(key);
  }
}

function checkOpening(name, origins) {
  const label = origins.join(' + ') + ' → ' + name;
  const game = frontPractice(catalog, name, ...origins);
  const battle = game.battle, joint = origins.length === 2;
  assert.ok(battle && !game.state.lastBattleReport, label + ' 开局即结算');
  const sources = origins.map(origin => catalog.names.indexOf(origin));
  const target = game.city(battle.toId);
  assert.equal(battle.fromId, sources[0], label);
  assert.deepEqual(battle.attackSourceIds, joint ? sources : undefined, label);
  assert.equal(target.name, name, label);
  assert.ok(target.owner && target.owner !== game.player, label);
  assert.equal(battle.mode, 'attack', label);
  assert.equal(battle.turn, 1, label);
  assert.equal(battle.weather, '晴', label);
  assert.deepEqual(battle.supplies, { player: 2500, enemy: 2500 }, label);
  assert.equal(battle.map.fronts.length, origins.length, label);
  assert.equal(battle.units.length, joint ? 16 : 12, label);
  assert.equal(new Set(battle.units.map(u => u.personId)).size, battle.units.length, label);
  const guards = battle.units.filter(u => u.side === 'enemy');
  assert.equal(guards.length, joint ? 8 : 6, label);
  if (joint) assert.equal(new Set(battle.attackCommanderIds).size, 2, label);
  for (const [index, id] of sources.entries()) {
    const front = battle.map.fronts.find(f => f.sourceId === id);
    assert.equal(front.sourceName, origins[index], label);
    assert.equal(front.name, campaignFronts[name].roads[origins[index]].name, label);
    assert.equal(game.city(id).owner, game.player, label);
    const column = battle.units.filter(u => u.side === 'player' && (!joint || u.originCityId === id));
    assert.equal(column.length, joint ? 4 : 6, label);
    if (joint) {
      assert.equal(column[0].id, battle.attackCommanderIds[index], label);
      const defense = battle.map.defenderDeployments.find(d => d.againstSourceId === id);
      assert.ok(defense?.count > 0, label + ' 该路缺守军');
      assert.equal(guards.filter(u => u.againstSourceId === id).length, defense.count, label);
    }
    for (const { x, y } of column) {
      assert.ok(x >= front.x && x < front.x + front.width && y >= front.y && y < front.y + front.height,
        label + ' 攻方未从指定来路入场');
    }
  }
  for (const unit of battle.units) {
    assert.equal(unit.troops, 1000, label);
    assert.equal(unit.initialTroops, 1000, label);
    const city = game.battleUnitCity(battle, unit);
    const general = game.generals(city.id).find(g => g.id === unit.personId);
    assert.equal(general?.cityId, city.id, label);
    assert.equal(general.name, unit.name, label);
  }
  const { x, y } = battle.map.objective;
  assert.ok(guards.some(u => u.x === x && u.y === y), label + ' 核心无守军');
  checkPositions(battle, label);
  isolated(game, label);
  assert.throws(() => parseImport(JSON.stringify({ ...slot, state: game.state })), /演练/, label);
  return { game, label };
}

// Run the real instant-battle command stream through settlement. Keep
// weather and skill rolls reproducible without changing production RNG.
function settle({ game, label }) {
  const { battle } = game;
  battle.rngState = 100 * battle.fromId + battle.toId;
  battle.forecast = '晴';
  const run = createBattleRun(game);
  while (!run.finished) {
    run.step();
    if (game.battle) checkPositions(battle, label);
  }
  const report = game.state.lastBattleReport;
  assert.equal(game.battle, null, label);
  assert.equal(report?.cityId, battle.toId, label);
  assert.deepEqual(report.attackSourceIds, battle.attackSourceIds, label);
  assert.ok(['player', 'enemy'].includes(report.winner) && !report.retreated, label);
  assert.ok(report.round >= 1 && report.round <= battle.turnLimit, label);
  isolated(game, label);
  return { winner: report.winner, orders: run.actions, days: report.round, reason: report.reason };
}

const samples = new Set(['北海', '濮阳', '徐州', '建业', '襄阳', '柴桑']);
let pairs = 0, jointRuns = 0;
for (const [name, origins] of Object.entries(EXPEDITION_NEIGHBORS)) {
  for (const [i, first] of origins.entries()) {
    for (const second of origins.slice(i + 1)) {
      const drill = checkOpening(name, [first, second]);
      // The user's first choice is the commander even when its road is on the right.
      checkOpening(name, [second, first]);
      if (samples.delete(name)) {
        settle(drill);
        jointRuns++;
      }
      pairs++;
    }
  }
}
assert.equal(pairs, 125);
assert.equal(samples.size, 0);
for (const other of ['南皮', '非邻城', '']) {
  assert.equal(frontPractice(catalog, '濮阳', '南皮', other).battle.map.fronts.length, 1);
}
console.log(`${pairs} 组合围双向选路开局通过，抽查 ${jointRuns} 场快算结算。`);

let count = 0, victories = 0, orders = 0;
const results = [];
for (const [name, origins] of Object.entries(EXPEDITION_NEIGHBORS)) {
  const sample = frontPractice(catalog, name);
  assert.ok(origins.includes(sample.city(sample.battle.fromId).name), name + ' 默认来路');
  if (name === '濮阳') assert.equal(sample.city(sample.battle.fromId).name, '南皮');
  for (const origin of origins) {
    const drill = checkOpening(name, [origin]);
    const { battle, state } = drill.game;
    const roster = side => battle.units.filter(u => u.side === side).map(({ name, armsType }) => ({ name, armsType }));
    const opening = { from: origin, to: name, road: battle.map.fronts[0].name, scenario: state.scenarioStartYear,
      attack: roster('player'), defense: roster('enemy') };
    const result = settle(drill);
    const win = Number(result.winner === 'player');
    results.push({ ...opening, ...result, win });
    victories += win;
    orders += result.orders;
    count++;
  }
}
assert.equal(count, 108);
assert.deepEqual(catalog, original, '演练改写了正式剧本');
assert.deepEqual(storage, saved, '演练覆盖了存档或自动存档');
if (process.env.PRACTICE_JSON) writeFileSync(process.env.PRACTICE_JSON, JSON.stringify(results, null, 2) + '\n');
console.log(`${count} 条来路实战结算通过，${orders} 次指令，攻方获胜 ${victories} 场。站位、剧本及存档隔离检查通过。`);
