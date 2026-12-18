import test from 'node:test';
import assert from 'node:assert/strict';
import {combatRatings, damagePercent} from '../src/game/CombatRatings.js';
import {commandOf, tacticCost} from '../src/game/Cultivation.js';
import {studyStats} from '../src/game/OfficerStudy.js';
import {BATTLE_SKILLS as skills, skillSuccessChance, skillTargetError, attackDamage, skillDamage, surroundDamage} from '../src/game/BattleCore.js';
import {fixture} from './balance/siege.mjs';

function field(){
  const game=fixture({from:'小沛',to:'徐州',level:15});
  const b=game.battle;
  const a=b.units[0], d=b.units.find(u=>u.side==='enemy');
  b.units=[a,d];
  Object.assign(a,{x:3,y:3});
  Object.assign(d,{x:4,y:3});
  b.map.tiles[3][3]=b.map.tiles[3][4]='plain';
  return {game,b,a,d};
}

test('四项攻防只取有效统武智，装备、立志、研修在入场和预览各计一次',()=>{
  assert.deepEqual(combatRatings({leadership:89,force:99,intelligence:67}),{物攻:98,物防:89,谋攻:69,谋防:77});
  const {game,a}=field();
  const g=game.state.cities[0].generals[0];
  g.studies={foundation:{id:'command'}};
  g.research={command:12,vanguard:24,strategy:11};
  g.equipment=[{name:'测试兵书',intelligence:6}];
  assert.equal(commandOf(g),84);
  game.state.goods=[{name:'测试兵书',intelligence:6,type:'装备'}];
  const [u]=game.battleUnits([g],'player',[{x:a.x,y:a.y}],g.owner);
  assert.equal(u.force,82);
  assert.equal(u.intelligence,86);
  assert.equal(u.leadership,84);
  const preview=studyStats(game,g);
  for(const [key,value] of Object.entries(combatRatings(u)))assert.equal(preview[key],value);
});

test('普通攻击、冲锋看物防，火攻和烧粮看谋防，等值对抗按 54% 结算',()=>{
  const {b,a,d}=field();
  for(const id of Object.keys(skills))assert.equal(skillSuccessChance(a,d,id),1,id);
  const cast=(id,source=a,target=d)=>skillDamage(b,source,target,id);
  const strong={...a,force:115}, smart={...a,intelligence:115};
  assert.ok(attackDamage(b,strong,d)>attackDamage(b,a,d));
  assert.ok(attackDamage(b,a,{...d,intelligence:115})<attackDamage(b,a,d));
  assert.ok(cast('charge',strong)>cast('charge'));
  assert.equal(cast('charge',smart),cast('charge'));
  assert.equal(cast('fire',strong),cast('fire'));
  assert.ok(cast('fire',smart)>cast('fire'));
  assert.ok(cast('fire',a,{...d,intelligence:115})<cast('fire'));
  assert.equal(skillDamage(b,a,d,'fireArrows',700),0);
  b.map.tiles[3][4]='camp';
  assert.equal(skillDamage(b,a,d,'fireArrows',700),378);
  assert.ok(skillDamage(b,smart,d,'fireArrows',700)>skillDamage(b,a,d,'fireArrows',700));
  b.map.tiles[3][4]='plain';
  assert.equal(damagePercent(a,d,'fire',skills.fire),54);
  assert.equal(damagePercent({...a,intelligence:0},d,'fire',skills.fire),25);
  assert.equal(damagePercent(a,{...d,leadership:0,force:0,intelligence:0},'fire',skills.fire),90);
  assert.equal(cast('surround'),surroundDamage(b,a,d));
  assert.equal(cast('surround'),Math.round(attackDamage(b,a,d)*.54));
  assert.equal(cast('crescent'),attackDamage(b,a,d,2)+200);
});

test('单挑以入场兵力为准，超过四成不可选，正好四成允许退场',()=>{
  const {game,b,a,d}=field();
  a.specialty='单挑';
  game.finishBattleIfNeeded=()=>false;
  d.initialTroops=1000;
  d.troops=401;
  assert.match(skillTargetError(b,a,'duel',d),/四成/);
  assert.equal(game.battleStrikePreview(a,d,'duel'),null);
  const mp=a.mp;
  assert.throws(()=>game.battleSkill(a.id,'duel',d.id),/四成/);
  assert.equal(a.mp,mp);
  d.troops=400;
  assert.equal(skillTargetError(b,a,'duel',d),null);
  assert.equal(game.battleStrikePreview(a,d,'duel').defeated,true);
  game.battleSkill(a.id,'duel',d.id);
  assert.equal(d.status.rout,1);
  assert.equal(a.mp,mp-skills.duel.cost);
});

test('控制减耗遵守下限，奇门和同类控制不可重复施放',()=>{
  const {b,a,d}=field();
  Object.assign(a,{level:25,branch:'advisor',equipmentNames:['鬼谷子','孙子兵法'],potential:'frugal'});
  assert.equal(tacticCost(a,skills.bind),3);
  assert.equal(tacticCost(a,skills.rumor),3);
  assert.equal(tacticCost(a,skills.stone),11);
  assert.equal(tacticCost(a,skills.fire),10);
  d.status={ward:1};
  assert.match(skillTargetError(b,a,'bind',d),/奇门/);
  d.status={bind:1};
  assert.match(skillTargetError(b,a,'bind',d),/限制/);
});
