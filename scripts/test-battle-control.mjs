import test from 'node:test';
import assert from 'node:assert/strict';
import { actionBlocked, canAct, skillError, skillStatus } from '../src/game/BattleCore.js';
import { GameModel } from '../src/game/GameModel.js';
import { parseImport } from '../src/game/SaveStore.js';
import { skillFixture } from './battle-skill-fixtures.mjs';
import { realCatalog } from './real-catalog.mjs';

function fixture(id='wildfire', side='player') {
  const {battle,source,targets}=skillFixture(id,side);
  battle.buildRules=1;
  const g=Object.create(GameModel.prototype);
  g.state={battle,cities:[],messages:[]};
  g.beginBattleEffects();
  // Keep the real phase order, upkeep, natural recovery, XP and status effects.
  // Keep movement and attacks out of tests for missed turns.
  g.moveEnemy=()=>{};
  g.tryEnemySkill=()=>false;
  g.enemyAttackTarget=()=>null;
  return {g,battle,source,targets};
}

test('行动后中计不算错过行动，混乱转石阵合计最多两次，最后一跳伤害和其他异常仍生效',()=>{
  const {g,source:p,battle}=fixture();
  Object.assign(p,{intelligence:0,acted:true,status:{confusion:1}});
  g.endBattleTurn();
  assert.equal(p.missedActions,undefined);
  assert.ok(actionBlocked(p));
  g.endBattleTurn();
  assert.equal(p.missedActions,1);
  p.status={stone:1,bind:1,silence:1};
  p.stoneSource=battle.units[1].id;
  const before=p.troops;
  g.endBattleTurn();
  assert.equal(p.troops,before-Math.floor(before/8));
  assert.equal(p.stoneSource,undefined);
  assert.ok(canAct(p));
  assert.deepEqual(p.status,{bind:1,silence:1});
  assert.equal(p.missedActions,undefined);
  assert.ok(g.takeBattleEffects().some(e=>e.pulse==='stone' && e.impacts.some(i=>i.cleared.includes('stone'))));
});

test('敌将错过两次行动，下一次真正行动前纯控制不可选且不扣点，行动后恢复正常',()=>{
  for (const id of ['rumor','stone']) {
    const {g,battle,source,targets:[t]}=fixture(id);
    Object.assign(t,{intelligence:0,status:{confusion:1}});
    g.endBattleTurn();
    g.endBattleTurn();
    assert.equal(t.missedActions,2);
    assert.ok(canAct(t));
    battle.weather=skillFixture(id).battle.weather;
    assert.match(skillError(battle,source,id,t),/连续两次/);
    const mp=source.mp;
    assert.throws(()=>g.battleSkillForSide(source.id,id,t.id,'player',()=>0),/连续两次/);
    assert.equal(source.mp,mp);
    assert.equal(source.acted,false);
    let count=0;
    g.moveEnemy=(_,enemy)=>{if(enemy===t) count++};
    g.endBattleTurn();
    assert.equal(count,1);
    assert.equal(t.missedActions,undefined);
    battle.weather=skillFixture(id).battle.weather;
    assert.equal(skillError(battle,source,id,t),null);
  }
});

test('先跳过后被救治仍算一次，先被救治再行动不计入',()=>{
  for (const before of [false,true]) {
    const {g,battle,targets:[t]}=fixture();
    const other=battle.units.find(u=>u.side==='enemy' && u!==t);
    if(!before)battle.units.reverse();
    t.status={confusion:1};
    const acted=[];
    g.moveEnemy=(_,u)=>{
      acted.push(u);
      if (u===other) t.status=skillStatus(t,'reinforce');
    };
    g.endBattleTurn();
    assert.equal(acted.includes(t),before);
    assert.equal(t.missedActions,before?undefined:1);
    assert.ok(!actionBlocked(t));
  }
});

test('带混乱的群攻按目标分别处理，预览、战报和实际伤害一致',()=>{
  const {g,battle,source,targets:[a,b]}=fixture('rout');
  a.missedActions=2;
  a.name='甲';
  b.name='乙';
  const before=a.troops;
  const forecast=g.battleStrikePreview(source,a,'rout');
  assert.ok(forecast.losses>0 && forecast.additionalTargets>=1);
  assert.match(forecast.note,/不再附加混乱/);
  g.battleSkillForSide(source.id,'rout',a.id,'player',()=>0);
  assert.equal(a.troops,before-forecast.losses);
  assert.ok(!actionBlocked(a));
  assert.ok(actionBlocked(b));
  const [cast]=g.takeBattleEffects();
  assert.equal(cast.impacts.find(hit=>hit.targetId===a.id).condition,undefined);
  assert.equal(cast.impacts.find(hit=>hit.targetId===b.id).condition,'confusion');
  const messages=JSON.stringify(battle.log);
  assert.doesNotMatch(messages,/甲损失 [0-9]+ 兵，暂时无法行动/);
  assert.match(messages,/乙损失 [0-9]+ 兵，暂时无法行动/);
});

test('战斗浮字只报本次施计的状态，保留震慑图标并明确救治解除了哪些异常',()=>{
  for(const [id,status,applied,cleared] of [
    ['fire',{dread:1},undefined,undefined],
    ['ambush',{dread:1},'confusion',undefined],
    ['reinforce',{dread:1,stone:1},undefined,['dread','stone']]
  ]){
    const {g,source,targets:[target]}=fixture(id);
    target.status=status;
    g.battleSkillForSide(source.id,id,target.id,'player',()=>0);
    const [effect]=g.takeBattleEffects();
    const [hit]=effect.impacts;
    assert.deepEqual(hit.status,target.status);
    assert.equal(hit.condition,applied);
    assert.deepEqual(hit.cleared,cleared);
    assert.equal(!!hit.status.dread,id!=='reinforce');
  }
});

test('高智可提前恢复，旧规则继续按智力判定且不写入行动记录',()=>{
  const {g,battle,source}=fixture();
  source.intelligence=120;
  source.status={confusion:1};
  g.endBattleTurn();
  assert.ok(canAct(source));
  assert.equal(source.missedActions,undefined);
  delete battle.buildRules;
  source.intelligence=0;
  source.status={confusion:1};
  for(let i=0;i<4;i++)g.endBattleTurn();
  assert.ok(actionBlocked(source));
  assert.equal(source.missedActions,undefined);
});

test('旧档兼容，战斗读档保留连续行动记录并拒绝无效次数',async()=>{
  const catalog=await realCatalog();
  const g=new GameModel(catalog,2,'刘备',208);
  const src=g.ownedCities().find(c=>g.generals(c.id).length && g.expeditionTargets(c).some(t=>t.owner && g.battleDefenders(t).length));
  const dst=g.expeditionTargets(src).find(t=>t.owner && g.battleDefenders(t).length);
  const p=g.generals(src.id)[0];
  p.troops=900;
  g.openAttackBattle(src,dst,[p],500,0);
  const load=()=>GameModel.restore(parseImport(JSON.stringify({
    format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:g.state
  })).state,catalog).battle.units[0];
  assert.equal(load().missedActions,undefined);
  const u=g.battle.units[0];
  u.status={confusion:1};
  u.missedActions=1;
  assert.equal(load().missedActions,1);
  for (const bad of [0,3,-1,1.5,'2',null]) {
    u.missedActions=bad;
    assert.throws(load,/战场行动记录损坏/);
  }
});
