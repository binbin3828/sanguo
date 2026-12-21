import test from 'node:test';
import assert from 'node:assert/strict';
import { officers } from '../src/game/OfficerDefinitions.js';
import { artId } from '../src/game/BattleArts.js';
import { BATTLE_SKILLS, skillError } from '../src/game/BattleCore.js';
import { skillUnavailableReason } from '../src/game/BattleSkillInfo.js';

function scene() {
  const unit = { id:'p', personId:1, side:'player', name:'刘备', armsType:'骑兵', isRuler:true,
    level:25, buildRules:1, leadership:98, mp:97, maxMp:97, resolve:48, troops:4307, initialTroops:4307,
    status:{}, x:5, y:5 };
  const enemy = { ...unit, id:'e', personId:2, side:'enemy', name:'吕布', x:4, status:{} };
  const tiles = Array.from({length:11}, () => Array(11).fill('plain'));
  tiles[5][4] = 'city';
  const battle = { units:[unit,enemy], map:{width:11,height:11,hasWalls:true,tiles}, weather:'晴' };
  const reason = (id, target) => skillUnavailableReason(battle, unit, id, target);
  return { unit, enemy, battle, tiles, reason };
}

test('贴城、拉开距离、转向、墙体和第二个合法目标会改变提示', () => {
  const { unit, enemy, battle, tiles, reason } = scene();
  for (const id of ['onslaught','assault']) assert.match(reason(id), /距离过近.*2 格/);
  assert.match(reason('charge'), /城池/);
  unit.x++;
  assert.equal(reason('onslaught'), null);
  tiles[5][5] = 'wall';
  assert.equal(reason('onslaught'), '城墙阻挡');
  tiles[5][5] = 'plain';
  tiles[5][4] = 'plain';
  assert.match(reason('onslaught'), /村庄、城池、营寨/);
  tiles[6][5] = 'camp';
  const second = { ...enemy, id:'e2', x:5, y:6 };
  battle.units.push(second);
  assert.equal(reason('onslaught'), null);
  assert.match(reason('onslaught',enemy), /城池/);
  second.troops = 0;
  unit.x = 9;
  assert.equal(reason('onslaught'), '范围内无敌军');
  assert.equal(reason('onslaught',enemy), '距离过远');
});

test('施计者限制优先，无目标计谋、兵种、救治上限和异常状态各自判定', () => {
  const { unit, enemy, tiles, battle, reason } = scene();
  assert.equal(reason('benevolence'), '战意未满');
  unit.mp = 0;
  assert.equal(reason('onslaught'), '计谋点不足');
  unit.mp = 97;
  unit.status.silence = 1;
  assert.match(reason('recon'), /禁咒/);
  unit.status = {};
  assert.equal(reason('reinforce'), '无伤兵可救治');
  unit.status.bind = 1;
  assert.equal(reason('reinforce'), null);
  unit.status = {};
  unit.troops--;
  assert.equal(reason('reinforce'), null);
  tiles[5][4] = 'plain';
  assert.match(reason('trample'), /骑兵/);
  unit.specialty = '单挑';
  assert.match(reason('duel'), /四成/);
  unit.specialty = '流言';
  enemy.status.ward = 1;
  assert.match(reason('rumor'), /奇门/);
  unit.specialty = '火攻';
  battle.weather = '雨';
  assert.match(reason('fire'), /雨/);
  battle.units.pop();
  assert.equal(reason('recon'), null);
  unit.acted = true;
  assert.match(reason('recon'), /已行动/);
});

test('特殊射程和穿阵落点按实际格子判定', () => {
  const { unit, enemy, tiles, battle, reason } = scene();
  unit.specialty = '雷暴';
  battle.weather = '雨';
  assert.match(reason('thunder'), /直线.*3 格/);
  unit.name = '赵云';
  unit.resolve = 100;
  tiles[5][3] = 'river';
  assert.match(reason('dragonPass'), /落脚地/);
  tiles[5][3] = 'plain';
  battle.units.push({ ...enemy, id:'e2', x:3 });
  assert.match(reason('dragonPass'), /被占/);
  battle.units.pop();
  assert.equal(reason('dragonPass'), null);
});

test('全部计谋和绝技的菜单可用性与逐目标施放校验一致', () => {
  const heroes = new Map(Object.keys(officers).map(name => [artId({name,leadership:90}), name]));
  for (const [id, skill] of Object.entries(BATTLE_SKILLS)) {
    const { unit, enemy, battle, tiles, reason } = scene();
    if (skill.resolveCost) unit.name = heroes.get(id);
    else unit.specialty = skill.name;
    unit.resolve = 100;
    assert.doesNotMatch(skillError(battle, unit, id) || '', /未习得/, id);
    const ally = { ...unit, id:'p2', name:'关羽', personId:3, troops:100, x:6, mp:0 };
    battle.units.push(ally);
    for (const d of [1,2,3,5]) {
      enemy.x = unit.x - d;
      ally.x = unit.x + d;
      tiles[5][enemy.x] = ['city','plain','river','forest','camp'][d-1];
      for (const target of battle.units) {
        assert.equal(reason(id,target) === null, skillError(battle,unit,id,target) === null, id + ' ' + target.name);
      }
      const usable = battle.units.some(t => skillError(battle,unit,id,t) === null);
      assert.equal(reason(id) === null, usable, id + ' 距离 ' + d);
    }
  }
});
