// Run with node --experimental-default-type=module scripts/test-jade-region.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WORLD_MAP_POSITIONS, EXPEDITION_NEIGHBORS, expeditionApproach } from '../src/game/MapData.js';
import { regionPlan, regionalCity, regionalRoads } from '../src/jade/region.js';

test('Every regional view includes all neighbouring cities on their actual approaches', () => {
  const names = Object.keys(WORLD_MAP_POSITIONS);
  assert.equal(names.length, 38);
  for (const name of names) {
    const plan = regionPlan(name);
    const { positions, roads } = plan;
    const [x, y] = positions.get(name);
    const direct = roads.filter(r => r.start === name);
    assert.deepEqual(direct.map(r => r.end).sort(), [...EXPEDITION_NEIGHBORS[name]].sort(), name);
    for (const { end } of direct) {
      const [u, v] = positions.get(end);
      const bearing = (Math.abs(v - y) < 60 ? '' : v < y ? 'N' : 'S')
        + (Math.abs(u - x) < 60 ? '' : u < x ? 'W' : 'E');
      assert.equal(bearing, expeditionApproach(end, name), name + ' to ' + end);
    }
    assert.equal(new Set([...positions.values()].map(point => point.join(','))).size, positions.size);
    assert.ok(positions.size <= 7);
    for (const [city, [u, v]] of positions) {
      assert.ok(names.includes(city));
      assert.ok(u > 0 && u < 853 && v > 0 && v < 1050, city);
    }
    for (const { start, end, length } of roads) {
      assert.ok(positions.has(start) && positions.has(end));
      assert.ok(EXPEDITION_NEIGHBORS[start].includes(end), start + ' to ' + end);
      assert.ok(length > 0 && Number.isFinite(length));
    }
    assert.doesNotMatch(regionalRoads(plan, name), /undefined|NaN/);
  }
});

test('Frontier, river and gorge layouts preserve nearby landmarks without inventing roads', () => {
  const north = regionPlan('襄平');
  assert.equal(north.landscape, 'frontier');
  assert.deepEqual(north.roads.filter(r => r.start === '襄平').map(r => r.end), ['北平']);
  const jiangxia = regionPlan('江夏');
  assert.equal(jiangxia.landscape, 'valley');
  assert.deepEqual(new Set(jiangxia.positions.keys()), new Set(['江夏','襄阳','长沙','庐江','寿春','柴桑','宛城']));
  assert.equal(regionPlan('成都').landscape, 'gorge');
  assert.equal(regionPlan('建业').positions.size, 7);
});

test('Regional banners retain compound family names, neutral cities and warnings', () => {
  const city = { id: 2, name: '襄平', owner: '公孙度' };
  const own = regionalCity(city, true, '#ce240b', '公孙', '#b6250e', '<g/>', String, 10);
  assert.match(own, />公孙<\/text>/);
  assert.match(own, />襄平<\/text>/);
  assert.match(own, /jr-alert/);
  assert.match(own, /jr-capital/);
  const neutral = regionalCity({ ...city, owner: null }, false, '', '', '#694f2b', '', String, 10);
  assert.doesNotMatch(neutral, /jr-standard|jr-alert|jr-capital|undefined/);
});
