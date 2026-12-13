import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {artId,validateFields} from '../src/game/BattleArts.js';
import {BATTLE_SKILLS as skills,attackDamage,skillDamage,reachableTiles,skillError,battleTroopCapacity} from '../src/game/BattleCore.js';
import {strikePlan} from '../src/game/StrikePlan.js';
import {fieldCells,fieldMultiplier,fieldStatuses,makeField,counterField} from '../src/game/Formations.js';
import {bestSkill} from '../src/game/BattleActionScores.js';
import {battleSkillInfo} from '../src/game/BattleSkillInfo.js';

function board(name,side='player'){
  const g=Object.create(GameModel.prototype);
  const u={id:side+'-0',side,name,x:2,y:4,force:90,leadership:91,intelligence:90,mp:0,maxMp:100,
    resolve:100,troops:1850,initialTroops:1850,level:12,armsType:'骑兵',status:{}};
  const enemy=side==='player'?'enemy':'player';
  const v={...u,id:enemy+'-0',side:enemy,name:'韩当',x:5,status:{}};
  const ally={...u,id:side+'-1',name:'李典',x:3,y:4,status:{}};
  const map={width:10,height:9,hasWalls:true,objective:{x:9,y:8},tiles:Array.from({length:9},()=>Array(10).fill('plain'))};
  const b={mode:'attack',units:[u,v,ally],map,turn:5,turnLimit:30,supplies:{enemy:300,player:300},weather:'晴',log:[]};
  g.state={battle:b,cities:[]};
  g.beginBattleEffects();
  const cast=target=>g.battleSkillForSide(u.id,artId(u),target.id,side,()=>{throw Error('绝技不掷骰')});
  return {b,g,u,v,ally,cast};
}

test('双方布阵均以预览为准，可自动选择，行动仅扣一次，持续两个完整敌方阶段',()=>{
  for(const side of ['player','enemy'])for(const name of ['曹操','孙权','诸葛亮']){
    const {b,g,u,v,cast}=board(name,side);
    const target=name==='诸葛亮'?v:u;
    const id=artId(u),before=structuredClone(b);
    assert.equal(bestSkill(b,u,{autoBattle:true})?.skillId,id);
    const preview=g.battleStrikePreview(u,target,id);
    assert.equal(preview.losses,0);
    assert.equal(preview.healing,0);
    assert.deepEqual(b,before);
    cast(target);
    assert.equal(u.resolve,0);
    assert.equal(u.acted,true);
    assert.equal(u.mp,0);
    const effect=g.takeBattleEffects()[0];
    assert.deepEqual(effect.field,preview.field);
    assert.deepEqual(b.formations,[preview.field]);
    assert.equal(fieldCells(b,preview.field).length,13);
    assert.equal(fieldStatuses(b,target).length,1);
    assert.equal(effect.impacts.length,name==='诸葛亮'?1:2);
    validateFields(b);
    g.beginCombatSide(v.side);
    assert.equal(b.formations[0].rounds,2);
    g.beginCombatSide(side);
    assert.equal(b.formations[0].rounds,1);
    assert.equal(effect.field.rounds,2);
    u.acted=false;u.resolve=100;
    assert.match(skillError(b,u,id,target),/仍在生效/);
    assert.throws(()=>cast(target));
    assert.equal(u.resolve,100);
    g.beginCombatSide(v.side);
    g.beginCombatSide(side);
    assert.equal(b.formations,undefined);
    assert.equal(skillError(b,u,id,target),null);
  }
});

test('魏武之威跟随施展者，出圈、敌我、退场和计谋伤害分别判定',()=>{
  const {b,g,u,v,ally,cast}=board('曹操');
  const base=attackDamage(b,ally,v),incoming=attackDamage(b,v,ally);
  const fire=skillDamage(b,ally,v,'redCliffs');
  assert.ok(skillError(b,u,'weiBanner',ally));
  cast(u);
  assert.ok(attackDamage(b,ally,v)>base);
  assert.ok(attackDamage(b,v,ally)<incoming);
  assert.equal(skillDamage(b,ally,v,'redCliffs'),fire);
  u.x=0;
  assert.equal(attackDamage(b,ally,v),base);
  u.x=1;
  assert.equal(fieldMultiplier(b,ally,v),1.2);
  assert.equal(fieldMultiplier(b,v,ally),.85);
  assert.equal(fieldMultiplier(b,{...ally,x:5},v),1);
  b.mode='defend'; // Losing this garrison officer does not end the battle.
  u.troops=0;
  assert.equal(fieldMultiplier(b,ally,v),1);
  assert.equal(fieldStatuses(b,ally).length,0);
  assert.equal(fieldCells(b,b.formations[0]).length,0);
  g.beginCombatSide('enemy');
  assert.ok(!b.formations);
});

test('江东壁垒在河流和浅滩强化，桥面按陆地算，双阵叠加只取同类较强值',()=>{
  const {b,u,v,ally,cast}=board('孙权');
  cast(u);
  for(const [tile,def,atk] of [['river',.65,1.12],['ford',.65,1.12],['bridge',.8,1],['plain',.8,1]]){
    b.map.tiles[4][3]=tile;
    assert.equal(fieldMultiplier(b,v,ally),def);
    assert.equal(fieldMultiplier(b,ally,v),atk);
  }
  b.map.tiles[4][3]='river';
  const cao={...u,id:'player-3',name:'曹操',x:3,y:5};
  b.units.push(cao);
  b.formations.push(makeField('weiBanner',cao,cao));
  assert.equal(fieldMultiplier(b,v,ally),.65);
  assert.equal(fieldMultiplier(b,ally,v),1.2);
  validateFields(b);
});

test('八阵图留在原地，阵内可出不可连走，奇门可过，墙后与免疫目标不可选',()=>{
  const {b,u,v,ally,cast}=board('诸葛亮');
  ally.y=0;
  b.map.tiles[4][3]='wall';
  assert.ok(skillError(b,u,'eightGates',v));
  b.map.tiles[4][3]='plain';
  v.status.ward=1;
  assert.match(skillError(b,u,'eightGates',v),/奇门/);
  delete v.status.ward;
  const reach=(x,y)=>reachableTiles(b,v).some(p=>p.x===x && p.y===y);
  assert.ok(reach(7,4));
  cast(v);
  assert.ok(reach(6,4) && !reach(7,4));
  assert.equal(fieldMultiplier(b,v,u),.8);
  v.x=7;
  assert.ok(reach(8,4));
  assert.equal(b.formations[0].x,5);
  v.x=8;
  assert.equal(fieldMultiplier(b,v,u),1);
  assert.ok(reach(7,4) && !reach(6,4));
  v.status.ward=1;
  assert.ok(reach(6,4));
  v.x=5;
  assert.equal(fieldMultiplier(b,v,u),1);
  assert.match(battleSkillInfo('ward',1).effects,/八阵/);
  assert.match(battleSkillInfo('eightGates',12).effects,/走出/);
  u.status.rout=1;
  assert.deepEqual(fieldCells(b,b.formations[0]),[]);
});

test('仁者无敌救治濒危与近邻，预览封顶，不能空放或复活',()=>{
  for(const side of ['enemy','player']){
    const {b,g,u,ally,cast}=board('刘备',side);
    assert.ok(skillError(b,u,'benevolence',u));
    assert.equal(bestSkill(b,u),null);
    u.troops=Math.floor(battleTroopCapacity(u)*.4);
    u.initialTroops=u.troops+800;
    ally.troops=1750;
    ally.status={ward:1,stone:1,dread:1};
    const dead={...ally,id:side+'-3',y:3,troops:0};
    b.units.push(dead);
    assert.equal(skillDamage(b,u,u,'benevolence'),900);
    assert.equal(skillDamage(b,u,ally,'benevolence'),500);
    const preview=g.battleStrikePreview(u,u,'benevolence');
    assert.equal(preview.combinedHealing,900);
    assert.equal(bestSkill(b,u)?.skillId,'benevolence');
    cast(u);
    assert.equal(u.troops,u.initialTroops);
    assert.equal(u.resolve,0);
    assert.equal(ally.troops,1850);
    assert.deepEqual(ally.status,{ward:1});
    assert.equal(dead.troops,0);
  }
});

test('阵法存档拒绝伪造主将、敌我、越界、无限时长或叠阵',()=>{
  const {b,u,v,cast}=board('诸葛亮');
  cast(v);
  const f=b.formations[0];
  for(const invalid of [{x:-1},{y:20},{sourceId:'player-1'},{side:'enemy'},{rounds:0},{rounds:3},{id:'riverWall'}]){
    assert.throws(()=>validateFields({...b,formations:[{...f,...invalid}]}),/阵法/);
  }
  assert.throws(()=>validateFields({...b,formations:[f,f]}),/阵法/);
  u.level=11;
  assert.throws(()=>validateFields(b),/阵法/);
  u.level=12;
  u.personId=null;
  assert.throws(()=>validateFields(b),/阵法/);
});

test('鹰视狼顾只反制一次合法对敌普通计谋，不掷骰、不返还、不额外扣费',()=>{
  for(const side of ['player','enemy']){
    const {b,u,v,g,ally,cast}=board('司马懿',side);
    Object.assign(v,{x:4,mp:100,armsType:'步兵',equipmentNames:['白羽扇']});
    v.mp=5;
    assert.equal(bestSkill(b,u),null);
    v.mp=100;
    assert.equal(bestSkill(b,u)?.skillId,'hawkWatch');
    cast(u);
    const watch=b.formations[0];
    assert.equal(counterField(b,v,skills.fire),watch);
    validateFields(b);
    assert.equal(fieldStatuses(b,v)[0].name,'反制·2轮');
    assert.equal(fieldStatuses(b,ally).length,0);
    const attempt=()=>g.battleSkillForSide(v.id,'fire',ally.id,v.side,()=>{throw Error('反制不掷骰')});
    b.weather='雨';
    assert.throws(attempt,/天气/);
    assert.equal(b.formations[0],watch);
    assert.equal(v.mp,100);
    b.weather='晴';
    const before=structuredClone(b);
    const preview=g.battleStrikePreview(v,ally,'fire');
    assert.equal(preview.success,0);
    assert.equal(preview.losses,0);
    assert.equal(preview.countered,true);
    assert.equal(bestSkill(b,v)?.skillId,'breakingRanks');
    assert.equal(bestSkill(b,{...v,resolve:99}),null);
    assert.deepEqual(b,before);
    attempt();
    const last=g.takeBattleEffects().at(-1);
    assert.ok(last.failed);
    assert.equal(last.spentField,u.id);
    assert.equal(v.mp,85);
    assert.equal(v.acted,true);
    assert.equal(ally.troops,1850);
    assert.ok(!b.formations);
    assert.throws(attempt);
    v.acted=false;
    assert.equal(skills[bestSkill(b,v).skillId].target,'enemy');
    g.battleSkillForSide(v.id,'fire',ally.id,v.side,()=>0);
    assert.ok(ally.troops<1850);
    assert.equal(v.mp,72);
  }
});

test('施计者出圈可正常施计，绝技、我军支援和无目标计不消耗鹰视',()=>{
  const {b,u,g,v,cast}=board('司马懿');
  Object.assign(v,{name:'张飞',armsType:'步兵',mp:100});
  cast(u);
  assert.ok(!counterField(b,v,skills.fire));
  v.x=3;v.y=3;
  for(const id of ['recon','change','longRoar','reinforce','ward']){
    assert.ok(!counterField(b,v,skills[id]));
  }
  assert.ok(counterField(b,v,skills.fire));
  assert.ok(!counterField(b,u,skills.fire));
  assert.ok(counterField(b,v,skills.surround));
  g.beginCombatSide('player');
  assert.equal(b.formations[0].rounds,1);
  g.beginCombatSide('player');
  assert.ok(!b.formations);
});

test('十胜十败跟随被标者，双向集火仅前两次直接普攻增伤，预览不花次数',()=>{
  for(const side of ['player','enemy']){
    const {b,g,u,v,ally,cast}=board('郭嘉',side);
    v.x=4;
    assert.equal(bestSkill(b,u)?.skillId,'tenVictories');
    const base=strikePlan(b,ally,v).damage;
    b.map.tiles[4][3]='wall';
    assert.ok(skillError(b,u,'tenVictories',v));
    b.map.tiles[4][3]='plain';
    cast(v);
    const mark=b.formations[0];
    validateFields(b);
    assert.equal(mark.charges,2);
    v.x=5;
    assert.deepEqual(fieldCells(b,mark),[{x:5,y:4}]);
    v.x=4;
    assert.equal(fieldStatuses(b,v)[0].name,'破绽·2次');
    assert.equal(fieldMultiplier(b,ally,v),1);
    assert.equal(strikePlan(b,{...ally,troops:30000},v).bonus,360);
    assert.equal(g.battleStrikePreview(ally,v).losses,base+Math.ceil(base*.4));
    for(const n of [2,1,0]){
      const before=v.troops, snapshot=structuredClone(b);
      const plan=g.battleStrikePreview(ally,v);
      assert.ok(n?/破绽/.test(plan.note):!plan.note);
      assert.deepEqual(b,snapshot);
      g.battleAttack(ally,v);
      assert.equal(before-v.troops,plan.losses);
      assert.equal(b.formations?.[0].charges??0,Math.max(0,n-1));
      assert.equal(mark.charges,2);
      ally.acted=false;
    }
    const effects=g.takeBattleEffects();
    assert.equal(effects[0].field.charges,2);
    assert.equal(effects.filter(e=>e.spentField===u.id).length,2);
  }
});

test('十胜十败不强化反击、附伤、合围或计谋，存档不可伪造次数和阵营',()=>{
  const {b,u,v,ally,cast}=board('郭嘉');
  v.x=4;
  ally.equipmentNames=['方天画戟'];
  const flank={...v,id:'enemy-1',y:3};
  b.units.push(flank);
  const original=strikePlan(b,ally,v);
  assert.equal(original.secondary.length,1);
  const fire=skillDamage(b,ally,v,'fire');
  const surround=skillDamage(b,ally,v,'surround');
  cast(v);
  const f=b.formations[0];
  assert.equal(skillDamage(b,ally,v,'fire'),fire);
  assert.equal(skillDamage(b,ally,v,'surround'),surround);
  assert.ok(surround>0);
  const cleave=strikePlan(b,ally,v);
  assert.ok(cleave.damage>original.damage);
  assert.deepEqual(cleave.secondary,original.secondary);
  assert.equal(f.charges,2);
  for(const invalid of [{charges:0},{charges:3},{markedId:ally.id},{markedId:'nobody'}]){
    assert.throws(()=>validateFields({...b,formations:[{...f,...invalid}]}),/阵法/);
  }
  u.troops=0;
  assert.ok(!strikePlan(b,ally,v).mark);
  assert.equal(fieldStatuses(b,v).length,0);
});
