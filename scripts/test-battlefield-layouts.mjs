// Keep the fixed coordinates of saved campaign and AI fixtures on their original survey.
import { makeLegacyBattleMap } from '../src/game/BattleMaps.js';
import assert from 'node:assert/strict';
import { distanceField } from '../src/game/BattleCore.js';
import { buildCityBattlefield } from '../src/game/CityBattlefields.js';
import { battleRegion } from '../src/game/BattleRegions.js';
import { isRiverTile } from '../src/game/TerrainKinds.js';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';

const cities = Object.keys(CITY_POSITIONS);
const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = ({ x, y }) => x + ',' + y;
const newLayouts = new Map();
let routes = 0;

function landRouteTiles(map) {
  const reachable = new Set([key(map.objective)]);
  const frontier = [map.objective];
  for (const point of frontier) {
    for (const [dx, dy] of directions) {
      const next = { x: point.x + dx, y: point.y + dy };
      const tile = map.tiles[next.y]?.[next.x];
      if (!tile || isRiverTile(tile) || tile === 'wall' || reachable.has(key(next))) continue;
      reachable.add(key(next));
      frontier.push(next);
    }
  }
  return reachable;
}

function assertBridgeBanks(map, label) {
  const unvisited = new Map();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.tiles[y][x] === 'bridge') unvisited.set(key({ x, y }), { x, y });
    }
  }

  while (unvisited.size) {
    const start = unvisited.values().next().value;
    unvisited.delete(key(start));
    const span = [start];
    const banks = new Set();
    for (const { x, y } of span) {
      directions.forEach(([dx, dy], direction) => {
        const next = { x: x + dx, y: y + dy };
        const terrain = map.tiles[next.y]?.[next.x];
        if (terrain === 'bridge' && unvisited.delete(key(next))) span.push(next);
        if (terrain && !isRiverTile(terrain) && !['bridge', 'wall'].includes(terrain)) banks.add(direction);
      });
    }
    assert.ok([0, 1].some(direction => banks.has(direction) && banks.has(direction + 2)),
      label + ' needs land at both ends of the bridge at ' + key(start));
  }
}

for (const [from, destinations] of Object.entries(EXPEDITION_NEIGHBORS)) {
  for (const to of destinations) {
    routes++;
    const label = from + ' → ' + to;
    const map = makeLegacyBattleMap(cities.indexOf(from), cities.indexOf(to));
    const region = battleRegion(to);
    assert.equal(map.height, region.height, label);
    assert.equal(map.width, region.width, label);
    assert.equal(map.tiles.length, map.height, label);
    assert.ok(map.tiles.every(row => row.length === map.width), label);
    assert.equal(map.routes.length, to === '襄阳' ? 3 : 2, label);
    assert.ok(map.tactic && map.routes.every(([name,x,y]) => name && map.tiles[y]?.[x]), label);
    for (const [name,x,y] of map.routes) {
      if (name.includes('浅滩')) assert.equal(map.tiles[y][x], 'ford', label + name);
    }
    if (to === '襄阳') {
      assert.equal(map.scene, 'han-river-v1');
      assert.deepEqual(map.routes.map(([,x,y])=>map.tiles[y][x]), ['bridge','ford','village']);
      assert.equal(map.tiles.flat().filter(t=>t==='gate').length,4);
      const sealed = map.tiles.map(row=>row.map(t=>t==='gate'?'wall':t));
      const inner = landRouteTiles({...map,tiles:sealed});
      assert.ok(!map.attackerSpawns.some(p=>inner.has(key(p))),label+' wall leak');
      for (const [y,row] of map.tiles.entries()) for(const [x,t] of row.entries()){
        if(t!=='gate')continue;
        sealed[y][x]='gate';
        const open = landRouteTiles({...map,tiles:sealed});
        assert.ok(map.attackerSpawns.every(p=>open.has(key(p))),label+' inaccessible gate');
        sealed[y][x]='wall';
      }
    }
    if (region.ford) {
      const [x, y, x1, y1] = region.ford;
      assert.equal(map.tiles.flat().filter(t => t === 'ford').length, 1 + x1 - x + y1 - y, label);
    }
    assert.equal(map.tiles.flat().filter(tile => tile === 'city').length, 1, label);
    assert.equal(map.tiles[map.objective.y][map.objective.x], 'city', label);
    const spawns = [...map.attackerSpawns, ...map.defenderSpawns];
    assert.equal(new Set(spawns.map(key)).size, 20, label);
    for (const armsType of ['步兵', '骑兵', '弓兵', '水军', '极兵', '玄兵']) {
      const field = distanceField({ map }, { armsType }, map.objective);
      assert.ok(spawns.every(point => field.has(key(point))), label + ' ' + armsType);
    }

    if (buildCityBattlefield(to)) {
      const land = landRouteTiles(map);
      assert.ok(spawns.every(point => land.has(key(point))), label + ' needs a land route to the city');
    }
    assert.equal(map.hasWalls, map.tiles.some(row => row.includes('wall')), label);
    const terrain = JSON.stringify(map.tiles);
    if (newLayouts.has(to)) {
      assert.equal(terrain, newLayouts.get(to), label);
    } else {
      assertBridgeBanks(map, label);
      newLayouts.set(to, terrain);
    }
  }
}

assert.equal(newLayouts.size, cities.length);
assert.ok(cities.some(name => battleRegion(name).width > battleRegion(name).height * 1.4));
assert.ok(cities.some(name => battleRegion(name).height > battleRegion(name).width * 1.4));
assert.equal(new Set(newLayouts.values()).size, newLayouts.size);
console.log('Validated ' + routes + ' routes and ' + newLayouts.size + ' legacy city layouts.');
