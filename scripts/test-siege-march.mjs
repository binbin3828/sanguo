import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceField, makeBattleMap, reachableTiles } from '../src/game/BattleCore.js';
import { CITY_POSITIONS } from '../src/game/MapData.js';
import { siegeMarchField } from '../src/game/SiegeMarch.js';

const id = name => Object.keys(CITY_POSITIONS).indexOf(name);
const at = p => p.x + ',' + p.y;
function queue(from, to, x, y, side = 'player') {
  const map = makeBattleMap(id(from), id(to));
  assert.equal(map.tiles[y][x], 'gate');
  const units = [-1, 0, 1].map((offset, i) => ({
    id:side+'-'+i, side, x, y:y+offset, troops:900, armsType:'玄兵', acted:i !== 2
  }));
  const unit = units[2];
  const battle = { map, units, mode:side === 'player' ? 'attack' : 'defend', cityDefense:true };
  const base = distanceField(battle, unit, map.objective);
  return { battle, unit, base };
}

function advance(battle, unit, base) {
  const field = siegeMarchField(battle, unit, base);
  const [best] = reachableTiles(battle, unit).sort((a,b) => field.get(at(a)) - field.get(at(b)));
  assert.ok(best && field.get(at(best)) < field.get(at(unit)), battle.map.name + ' 没有前进格');
  unit.x = best.x;
  unit.y = best.y;
  return best;
}

test('徐州西门排队时两方攻军都能转东门，持续排队不折返', () => {
  for (const side of ['player','enemy']) {
    const { battle, unit, base } = queue('小沛','徐州',3,6,side);
    const original = structuredClone(battle), before = new Map(base);
    const field = siegeMarchField(battle, unit, base);
    assert.notEqual(field, base);
    assert.equal(siegeMarchField(battle, unit, base), field);
    assert.deepEqual(battle, original);
    assert.deepEqual(base, before);
    assert.ok(reachableTiles(battle, unit).every(p => base.get(at(p)) > base.get(at(unit))));
    for (const x of [5,7,9]) {
      const move = advance(battle, unit, base);
      assert.equal(move.x, x);
      assert.equal(move.y, 7);
    }
    assert.ok(advance(battle, unit, base).y < 6);
  }
});

test('濮阳侧门、长沙三门和下邳外关都能用合法落点分流', () => {
  for (const [from,to,x,y] of [['南皮','濮阳',4,6],['桂阳','长沙',7,8],['小沛','下邳',2,13]]) {
    const { battle, unit, base } = queue(from,to,x,y);
    const move = advance(battle, unit, base);
    assert.notEqual(move.x, x, to);
    assert.equal(move.y, y + 1, to);
  }
});

test('门洞拥堵仍可越过友军，通行规则不因分流变化', () => {
  const { battle, unit } = queue('小沛','徐州',3,6);
  unit.armsType = '骑兵';
  const base = distanceField(battle,unit,battle.map.objective);
  const move = advance(battle,unit,base);
  assert.ok(move.y < 5);
  assert.ok(move.path.some(p => p.x === 3 && p.y === 6));
});

test('单门、空门、仅一名守门人、其他目标或守军沿用原距离场', () => {
  // On one approach there is also a mountain pass. It cannot substitute
  // for the single entry into the citadel.
  for (const origin of ['成都','汉中']) {
    const only = queue(origin,'梓潼',5,7);
    assert.equal(siegeMarchField(only.battle,only.unit,only.base), only.base);
  }
  const { battle, unit, base } = queue('小沛','徐州',3,6);
  const ordinary = b => assert.equal(siegeMarchField(b,unit,base),base);
  ordinary({...battle, cityDefense:false});
  ordinary({...battle, mode:'defend'});
  ordinary({...battle, map:{...battle.map, scene:'old-save'}});
  const other = distanceField(battle, unit, {x:5,y:4});
  assert.equal(siegeMarchField(battle, unit, other),other);
  const screened = {x:9,y:6,side:'enemy',troops:100};
  ordinary({...battle, units:[...battle.units,screened]});
  assert.notEqual(siegeMarchField(battle,unit,base),base);
  battle.units[0].troops = 0;
  ordinary(battle);
  battle.units[0].troops = 900;
  battle.units[1].status = {rout:true};
  ordinary(battle);
});
