import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { SKILLS, alive, canAct, reachableTiles, skillDamage, skillError } from '../src/game/BattleCore.js';
import { GameModel } from '../src/game/GameModel.js';
import { SKILL_CUES, battleSkillCue } from '../src/game/BattleSkillVfx.js';
import { skillAudioCues, skillAudioSampleRate } from '../src/game/BattleSkillAudio.js';
import { actionCues, uiCues, skillAudioCues as shanhe, skillAudioSampleRate as bankRate } from '../src/game/ShanheAudio.js';
import { battleStatusMarkup, battleStatusNames } from '../src/game/BattleStatusArt.js';
import { OFFICER_RETREAT_DIALOGUE } from '../src/game/OfficerDialogue.js';
import { skillFixture } from './battle-skill-fixtures.mjs';

function gameFor(battle) {
  const game = Object.create(GameModel.prototype);
  game.state = { battle, cities: [], messages: [] };
  game.beginBattleEffects();
  return game;
}

test('女性角色和名将退场时使用专属台词，兵力归零和单挑退场都能触发', () => {
  for (const [id, name] of [['fire', '黄月英'], ['duel', '文鸯']]) {
    const { battle, source, targets: [target] } = skillFixture(id);
    const game = gameFor(battle);
    target.name = name;
    if (id === 'fire') target.troops = 1;
    const initialTroops = target.troops;
    game.battleSkillForSide(source.id, id, target.id, 'player', () => 0);
    const [effect] = game.takeBattleEffects();
    const impact = effect.impacts.find(entry => entry.targetId === target.id);
    assert.equal(impact.exit, 'rout');
    if (id === 'duel') assert.ok(impact.after > 0);
    assert.ok(OFFICER_RETREAT_DIALOGUE[name].includes(impact.retreatLine));
    assert.ok(battle.log.some(entry => entry.retreatLine === impact.retreatLine));
    target.troops = initialTroops;
    target.status = {};
    source.acted = false;
    game.beginBattleEffects();
    game.battleSkillForSide(source.id, id, target.id, 'player', () => 0);
    const [next] = game.takeBattleEffects();
    assert.notEqual(next.impacts.find(entry => entry.targetId === target.id).retreatLine, impact.retreatLine);
  }
});

test('范围计谋令多名武将退场时，双方都按出场顺序保留每个人的对白', () => {
  for (const side of ['enemy','player']) {
    const { battle, source, targets } = skillFixture('thunder', side);
    const game = gameFor(battle);
    const names = ['赵云', '孙尚香', '诸葛亮'];
    targets.forEach((target,i) => Object.assign(target, { name: names[i], troops: 1 }));
    game.battleSkillForSide(source.id, 'thunder', targets[0].id, side, () => 0);
    const [effect] = game.takeBattleEffects();
    const speakers = effect.impacts.filter(impact => impact.retreatLine);
    assert.deepEqual(speakers.map(s => s.targetId), targets.map(t => t.id));
    speakers.forEach((speaker,i) => {
      assert.ok(OFFICER_RETREAT_DIALOGUE[names[i]].includes(speaker.retreatLine));
      assert.notEqual(speaker.side, side);
    });
  }
});

test('44 个计谋各有独立演出和起落节奏', () => {
  assert.deepEqual(Object.keys(SKILL_CUES).sort(), Object.keys(SKILLS).sort());
  assert.equal(new Set(Object.values(SKILL_CUES).map(cue => cue.scene)).size, 44);
  assert.ok(Object.values(SKILL_CUES).every(cue => cue.windup >= 300 && cue.windup + cue.tail <= 1600));
});

test('山河有声覆盖全部计谋、天变、战场和界面，采样切片独立且非静音', () => {
  for (const id of Object.keys(SKILLS)) {
    const [ratio, cast, hit] = shanhe[id];
    assert.ok(ratio > 0 && ratio < .5 && cast && hit, id);
  }
  for (const id of ['晴','阴','风','雨','冰雹']) assert.ok(shanhe['weather-' + id][2]);
  assert.equal(shanhe.failed[1], null);
  const banks = {
    skills: Object.values(shanhe).flatMap(([, cast, hit]) => [cast, hit].filter(Boolean)),
    actions: Object.values(actionCues), ui: Object.values(uiCues)
  };
  for (const [name, cues] of Object.entries(banks)) {
    const wav = readFileSync(new URL('../src/assets/audio/battle/sh-' + name + '.wav', import.meta.url));
    assert.equal(wav.readUInt32LE(24), bankRate);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt16LE(34), 16);
    let previousEnd = 0;
    for (const [offset, length, id] of cues.sort((a,b) => a[0]-b[0])) {
      assert.ok(offset >= previousEnd && length > 0, id);
      previousEnd = offset + length;
      assert.ok(44 + previousEnd * 2 <= wav.length, id);
      assert.ok(wav.subarray(44 + offset * 2, 44 + previousEnd * 2).some(v => v), id);
    }
  }
});

test('旧版瓦岗山试听素材保留有效的原始索引', () => {
  const wav = readFileSync(new URL('../src/assets/audio/battle/skill-wagang-sprite.wav', import.meta.url));
  const originals = readdirSync(new URL('../docs/assets/wagang-audio/', import.meta.url));
  assert.equal(wav.readUInt32LE(24), skillAudioSampleRate);
  for (const id of Object.keys(SKILLS)) {
    const [releaseTime, windup, impact] = skillAudioCues[id];
    assert.ok(releaseTime > 0 && releaseTime < .5, id);
    assert.ok(windup && impact, id);
  }
  for (const [id, [, windup, impact]] of Object.entries(skillAudioCues)) {
    for (const [offset, length, original] of [windup, impact].filter(Boolean)) {
      const start = 44 + offset * 2;
      const end = start + length * 2;
      assert.ok(start >= 44 && end <= wav.length && length > 0, id);
      assert.ok(wav.subarray(start, end).some(value => value !== 0), id);
      assert.ok(originals.some(file => file.endsWith('-' + original + '.wav')), original);
    }
  }
  for (const [id, expected] of Object.entries({ seal:'se-m-21', rumor:'se-m-22',
    tsunami:'se-m-03', remedy:'se-m-25', reinforcements:'se-m-26', fireArrows:'se19', failed:'se-m-31' })) {
    assert.equal(skillAudioCues[id][2][2], expected);
  }
});

for (const [id, skill] of Object.entries(SKILLS)) {
  test(`${skill.name} · 我军及敌军的结算、表现事件和失败分支`, () => {
    for (const side of ['player','enemy']) {
      for (const roll of [0, .999999]) {
        const { battle, source, targets } = skillFixture(id, side);
        const game = gameFor(battle);
        const target = targets[0] ?? null;
        const before = structuredClone(battle);
        const preview = target && game.battleStrikePreview(source, target, id);
        const failed = roll >= (preview?.success ?? skill.chance);
        assert.equal(skillError(battle, source, id, target), null);
        game.battleSkillForSide(source.id, id, target?.id, side, () => roll);
        const [effect] = game.takeBattleEffects();
        assert.equal(effect.type, 'cast');
        assert.equal(effect.skillId, id);
        assert.ok(battleSkillCue(effect));
        assert.equal(source.mp, 100 - skill.cost);
        assert.equal(effect.skillPoints.value, source.mp);
        assert.equal(source.acted, true);
        assert.equal(Boolean(effect.failed), failed);
        if (failed) {
          assert.deepEqual(effect.impacts, []);
          assert.deepEqual(battle.supplies, before.supplies);
          assert.equal(battle.weather, before.weather);
          for (const receiver of targets) {
            const saved = before.units.find(unit => unit.id === receiver.id);
            assert.deepEqual(receiver.status, saved.status);
            assert.equal(receiver.troops, saved.troops);
          }
          continue;
        }
        if (id === 'recon') assert.equal(effect.recon.amount, 5000);
        if (id === 'change') assert.equal(effect.weather, battle.weather);
        if (id === 'surround') assert.ok(effect.origins.length >= 1);
        if (skill.supplies) assert.equal(before.supplies[target.side] - battle.supplies[target.side], effect.supplies.loss);
        if (target) assert.equal(effect.impacts.length, 1 + preview.additionalTargets);
        for (const impact of effect.impacts) {
          const receiver = battle.units.find(unit => unit.id === impact.targetId);
          const saved = before.units.find(unit => unit.id === receiver.id);
          assert.equal(receiver.troops, impact.after);
          assert.equal(saved.troops - receiver.troops, impact.loss);
          assert.deepEqual(receiver.status, impact.status);
          if (receiver === target) assert.equal(impact.loss, preview.losses - preview.healing);
          if (skill.condition) assert.equal(receiver.status[skill.condition], 1);
          if (skill.condition === 'rout') assert.equal(alive(receiver), false);
        }
      }
    }
  });
}

for (const [status, skillId] of Object.entries({ silence: 'seal', bind: 'bind', confusion: 'rumor', ward: 'ward', stone: 'stone' })) {
  test(`${status} · 生效、跨回合、读档、解除的标记和恢复事件`, () => {
    const { battle, source, targets } = skillFixture(skillId);
    const target = targets[0];
    const game = gameFor(battle);
    game.battleSkill(source.id, skillId, target.id);
    if (!target.status[status]) assert.fail('Status must be applied by the real skill');
    assert.match(battleStatusMarkup(target.status), new RegExp('data-battle-state="' + status));
    const expectedRestriction = { bind: canAct(target), silence: canAct(target), confusion: !canAct(target), stone: !canAct(target), ward: canAct(target) };
    assert.equal(expectedRestriction[status], true);
    if (status === 'bind') assert.deepEqual(reachableTiles(battle, target), []);
    if (status === 'silence') {
      target.specialty = '奇门';
      assert.equal(skillError(battle, target, 'ward'), '武将被禁咒');
    }
    game.takeBattleEffects();
    battle.units.forEach(u => { if (u.side === 'enemy') u.acted = true; });
    target.intelligence = status === 'ward' ? 120 : 0;
    game.beginBattleEffects();
    game.endBattleTurn();
    assert.equal(target.status[status], 1);
    const roundEffects = game.takeBattleEffects();
    if (status === 'stone') assert.equal(roundEffects.find(effect => effect.pulse === 'stone').impacts[0].loss, Math.floor(2750 / 8));
    const reopened = GameModel.restore({ version: 8, cities: [], battle: game.battle, goods: [], messages: [] });
    const after = reopened.battle.units.find(u => u.id === target.id);
    assert.equal(battleStatusNames(after.status).length, 1);
    after.intelligence = status === 'ward' ? 0 : 120;
    reopened.battle.units.forEach(u => { if (u.side === 'enemy') u.acted = true; });
    reopened.beginBattleEffects();
    reopened.endBattleTurn();
    const release = reopened.takeBattleEffects().flatMap(effect => effect.impacts ?? []).find(impact => impact.targetId === target.id);
    assert.ok(release.cleared.includes(status));
    assert.equal(battleStatusMarkup(after.status), '');
  });
}
