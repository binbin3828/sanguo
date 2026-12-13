import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { officers } from '../src/game/OfficerDefinitions.js';
import { artId, arts, awakenings, awakeningPlan, validateResolve } from '../src/game/BattleArts.js';
import { skillLearningPath, skillError, availableSkills } from '../src/game/BattleCore.js';
import { bestSkill } from '../src/game/BattleActionScores.js';
import { planAdvancedAutoBattleAction } from '../src/game/AdvancedAutoBattle.js';

function board(name,side='player'){
  const g=Object.create(GameModel.prototype);
  const u={id:side+'-0',side,name,x:2,y:3,force:90,leadership:80,intelligence:85,mp:20,maxMp:60,
    resolve:100,troops:2200,initialTroops:2200,level:20,armsType:'步兵',status:{}};
  const enemy=side==='player'?'enemy':'player';
  const v={...u,id:enemy+'-0',side:enemy,name:'韩当',x:3,status:{}};
  const a={...u,id:side+'-1',name:'李典',y:4,status:{},acted:true};
  const map={width:9,height:9,hasWalls:true,objective:{x:8,y:8},tiles:Array.from({length:9},()=>Array(9).fill('plain'))};
  const b={mode:'attack',units:[u,v,a],map,turn:5,turnLimit:30,supplies:{enemy:300,player:300},weather:'晴',log:[]};
  g.state={battle:b,cities:[]};
  g.beginBattleEffects();
  const cast=t=>g.battleSkillForSide(u.id,artId(u),t.id,side,()=>{throw Error('不应掷骰')});
  return {b,g,u,v,a,cast};
}

test('全名册每人一门战法，12级解锁，换装转兵不改变，守军不学',()=>{
  const seen=new Set();
  for(const name of Object.keys(officers)){
    const {b,u,v}=board(name);
    const id=artId(u);
    seen.add(id);
    assert.ok(arts[id] && awakenings[id],name);
    assert.equal(skillLearningPath(u).get(id),12);
    assert.equal(availableSkills(b,u).filter(s=>s.resolveCost).length,1);
    assert.equal(artId({...u,force:0,intelligence:120,armsType:'玄兵'}),id);
    assert.match(skillError(b,{...u,level:11},id),/12/);
    assert.equal(skillError(b,{...u,level:12},id),null);
    assert.equal(awakeningPlan(b,{...u,level:19},id,v),null);
    assert.ok(awakeningPlan(b,u,id,v)?.note);
    assert.ok(!artId({...u,personId:null}));
  }
  assert.deepEqual(seen,new Set(Object.keys(arts)));
});

test('陷阵突击受墙阻隔，敌我同规则，回锋在落点固守，战意仅扣一次',()=>{
  for(const side of ['player','enemy']){
    const {g,b,u,v,cast}=board('廖化',side);
    v.x=4;
    b.map.tiles[3][3]='wall';
    assert.throws(()=>cast(v),/范围/);
    assert.equal(u.resolve,100);
    b.map.tiles[3][3]='plain';
    const before=structuredClone(b);
    const p=g.battleStrikePreview(u,v,'breakingRanks');
    const choice=bestSkill(b,u,{signatureOnly:true});
    assert.equal(choice.skillId,'breakingRanks');
    assert.deepEqual(b,before);
    cast(v);
    assert.equal(u.holding,true);
    assert.equal(u.mp,20);
    assert.equal(u.resolve,0);
    assert.equal(v.troops,2200-p.losses);
    assert.deepEqual(g.takeBattleEffects()[0].awakening,p.awakening);
    assert.throws(()=>cast(v),/无法行动/);
  }
});

test('同袍相济不救无伤者，聚策按缺口挑三人，截断溢出，保留奇门',()=>{
  const {g,b,u,a,cast}=board('孙乾');
  assert.throws(()=>cast(a),/无需救治/);
  assert.equal(bestSkill(b,u,{signatureOnly:true}),null);
  a.troops-=700;
  a.status={ward:1,silence:1};
  a.mp=58;
  const ally=(id,x,y,mp)=>({...a,id,x,y,mp,troops:2200,status:{}});
  const c=ally('c',1,3,35),d=ally('d',2,2,59),far=ally('f',0,0,0),lost=ally('l',1,2,0);
  lost.troops=0;
  b.units.push(c,d,far,lost);
  const p=g.battleStrikePreview(u,a,'fieldAid');
  assert.match(p.awakening.note,/3 队.*14/);
  assert.equal(bestSkill(b,u,{signatureOnly:true}).targetId,a.id);
  cast(a);
  assert.equal(a.troops,2150);
  assert.deepEqual(a.status,{ward:1});
  assert.deepEqual([u,a,c,d,far,lost].map(x=>x.mp),[26,60,41,59,0,0]);
  assert.equal(u.resolve,0);
  assert.equal(a.resolve,100);
});

test('同袍相济允许为满兵被控者解围，自动作战能使用，预演不写回',()=>{
  const {b,u,a,g,cast}=board('孙乾');
  u.moved=true;
  b.units[1].x=7;
  a.troops--;
  assert.notEqual(planAdvancedAutoBattleAction(b)?.skillId,'fieldAid');
  assert.equal(bestSkill(b,u,{signatureOnly:true}),null);
  a.troops++;
  a.status={stone:1};
  const before=structuredClone(b);
  const choice=planAdvancedAutoBattleAction(b);
  assert.equal(choice.skillId,'fieldAid');
  assert.deepEqual(b,before);
  cast(a);
  assert.deepEqual(a.status,{});
  assert.equal(a.troops,2200);
  assert.equal(g.takeBattleEffects()[0].skillId,'reinforcements');
});

test('断策不透支也不追扣退场者，预览与实战一致',()=>{
  for (const [troops,mp,remaining] of [[2200,20,8],[2200,5,0],[2200,0,0],[1,20,20]]){
    const {b,g,u,v,cast}=board('关羽');
    b.units.push({...v,id:'reserve',x:6});
    Object.assign(v,{troops,mp});
    const p=g.battleStrikePreview(u,v,'crescent');
    assert.equal(Boolean(p.awakening),mp!==remaining);
    cast(v);
    assert.equal(v.mp,remaining);
    assert.equal(u.mp,20);
  }
});

test('施展当次从19升20不会提前觉醒，下次施展才生效',()=>{
  const {g,u,v,cast}=board('廖化');
  u.level=19;
  g.battleExperience=unit=>{unit.level++};
  cast(v);
  assert.equal(u.level,20);
  assert.ok(!u.holding);
  Object.assign(u,{acted:false,resolve:100});
  cast(v);
  assert.equal(u.holding,true);
});

test('阵法可恢复计谋点，不重置行动，拒绝非法战意或固守存档',()=>{
  const {g,u,a,cast}=board('曹操');
  const p=g.battleStrikePreview(u,u,'weiBanner');
  cast(u);
  assert.equal(u.mp,26);
  assert.equal(a.mp,26);
  assert.equal(u.acted,true);
  assert.deepEqual(g.takeBattleEffects()[0].awakening,p.awakening);
  validateResolve(u);
  for (const invalid of [{resolve:101},{hitsTaken:3},{holding:'true'}])
    assert.throws(()=>validateResolve({...u,...invalid}),/战意/);
});

test('真实施放按友军实得记一次救援，技能预览不写战绩',()=>{
  const {g,u,a,cast}=board('孙乾');
  u.personId='孙乾';
  g.state.chronicle={officers:{孙乾:{career:{serving:true}}}};
  a.troops-=240;
  a.status={silence:1};
  g.battleStrikePreview(u,a,'fieldAid');
  assert.equal(u.service,undefined);
  cast(a);
  assert.deepEqual([u.service.healed,u.service.arts,u.service.rescues],[240,1,1]);
});
