import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { newRound, resolveValue, takeHit, resolveAction } from '../src/game/BattleArts.js';
import { skillError, battleTroopCapacity, rangeCells, availableSkills } from '../src/game/BattleCore.js';
import { bestSkill } from '../src/game/BattleActionScores.js';
import { battleSkillInfo } from '../src/game/BattleSkillInfo.js';

function fixture(name='赵云', side='player') {
  const game=Object.create(GameModel.prototype);
  const other=side==='player'?'enemy':'player';
  const a={id:side+'-0',side,name,level:12,force:95,intelligence:82,leadership:90,armsType:'步兵',
    troops:2100,x:1,y:2,mp:0,maxMp:70,status:{},resolve:100};
  const b={...a,name:'张辽',id:other+'-0',side:other,x:2,status:{}};
  const c={...a,name:'李典',id:side+'-1',x:1,y:1,status:{}};
  const map={width:5,height:5,tiles:Array.from({length:5},()=>Array(5).fill('plain')),objective:{x:4,y:4}};
  const battle={map,units:[a,b,c],rangeRule:'balance16',mode:'attack',turn:4,supplies:{player:500,enemy:500},weather:'晴',log:[]};
  game.state={cities:[],battle};
  game.beginBattleEffects();
  return {game,battle,a,b,c};
}

test('战意从首回合28起，攻击四次充满，每轮最多计两次受击',()=>{
  const {a}=fixture();
  delete a.resolve;
  assert.equal(resolveValue(a),28);
  for (let i=0;i<4;i++){
    if(i) newRound(a);
    assert.ok(resolveValue(a)<100);
    resolveAction(a,true,false);
  }
  assert.equal(a.resolve,100);
  a.resolve=0;
  takeHit(a);takeHit(a);takeHit(a);
  assert.equal(a.resolve,16);
  newRound(a);takeHit(a);
  assert.equal(a.resolve,32);
  resolveAction(a,true,true);
  assert.equal(a.resolve,62);
  resolveAction(a,true,false,true);
  assert.equal(a.resolve,74);
});

test('七进七出校验等级、战意、束缚、墙、水、边界和落点占用，不消耗失败指令',()=>{
  const {a,b,c,battle,game}=fixture();
  a.level=11;
  assert.match(skillError(battle,a,'dragonPass',b),/12/);
  a.level=12;a.resolve=99;
  assert.match(skillError(battle,a,'dragonPass',b),/战意/);
  a.resolve=100;a.status.bind=1;
  assert.match(skillError(battle,a,'dragonPass',b),/束缚/);
  delete a.status.bind;
  for(const tile of ['wall','river','ford']){
    battle.map.tiles[2][3]=tile;
    assert.throws(()=>game.battleSkill(a.id,'dragonPass',b.id));
    assert.ok(!rangeCells(battle,a,'dragonPass').some(p=>p.x===2&&p.y===2));
  }
  battle.map.tiles[2][3]='plain';
  c.x=3;c.y=2;
  assert.throws(()=>game.battleSkill(a.id,'dragonPass',b.id));
  a.x=3;b.x=4;
  assert.throws(()=>game.battleSkill(a.id,'dragonPass',b.id));
  assert.equal(a.resolve,100); assert.ok(!a.acted);
});

for(const side of ['player','enemy']){
  test(side+' · 自动作战可选择七进七出，穿阵不清除原控制，不回充',()=>{
    const {a,b,battle,game}=fixture('赵云',side);
    b.status.stone=1;
    assert.equal(bestSkill(battle,a,{autoBattle:true}).skillId,'dragonPass');
    const preview=game.battleStrikePreview(a,b,'dragonPass');
    const before=b.troops;
    game.battleSkillForSide(a.id,'dragonPass',b.id,side,()=>{throw Error('绝技不掷骰')});
    assert.equal(before-b.troops,preview.losses);
    assert.equal(b.status.stone,1);
    assert.deepEqual([a.x,a.y],[3,2]);
    assert.equal(a.resolve,0);assert.ok(a.acted);assert.equal(a.mp,0);
    assert.equal(game.takeBattleEffects()[0].skillName,'七进七出');
  });
  test(side+' · 妙手回春解控、补员、保留奇门，满兵且无异常不能空放',()=>{
    const {a,b,c,battle,game}=fixture('华佗',side);
    a.troops=battleTroopCapacity(a);
    c.troops=battleTroopCapacity(c);
    assert.throws(()=>game.battleSkillForSide(a.id,'springCure',a.id,side));
    assert.equal(bestSkill(battle,a,{autoBattle:true}),null);
    c.status={confusion:1,ward:1}; a.troops-=1200;
    assert.equal(bestSkill(battle,a,{autoBattle:true}).skillId,'springCure');
    const before=b.troops;
    game.battleSkillForSide(a.id,'springCure',c.id,side);
    assert.equal(a.troops,battleTroopCapacity(a)-350);
    assert.equal(c.troops,battleTroopCapacity(c));
    assert.deepEqual(c.status,{ward:1});
    assert.equal(b.troops,before);
    assert.equal(a.resolve,0);
  });
}

test('普通普攻对攻守双方入账，换日生效，普通武将没有绝技',()=>{
  const {a,b,c,battle,game}=fixture();
  b.name='华佗';a.resolve=28;b.resolve=28;
  game.battleAttack(a,b);
  assert.equal(a.resolve,43);assert.equal(b.resolve,36);
  assert.ok(!availableSkills(battle,c).some(s=>s.resolveCost));
  assert.match(battleSkillInfo('dragonPass',12).effects,/穿/);
  assert.match(battleSkillInfo('springCure',12).effects,/解除/);
  game.endBattleTurn();
  assert.equal(battle.turn,5);
  assert.ok(a.resolve>=51&&b.resolve>=44);
});

test('桥头固守只反击一次，下次己方行动前解除',()=>{
  const {game,a,b,battle}=fixture('周仓');
  battle.map.tiles[a.y][a.x]='bridge';
  const base=game.battleStrikePreview(b,a).losses;
  game.battleSkill(a.id,'bridgeStand',a.id);
  const predicted=game.battleStrikePreview(b,a);
  assert.equal(predicted.losses,Math.ceil(base/2));
  assert.equal(predicted.chance,1);
  game.battleAttack(b,a);
  assert.equal(a.troops,2100-predicted.losses);
  assert.equal(b.troops,2100-predicted.counterLoss);
  b.acted=false;
  assert.equal(game.battleStrikePreview(b,a).chance,0);
  game.beginCombatSide('player');
  assert.ok(!a.holding);
});

test('古之恶来按本次普攻分摊，禁止护卫互套，超出相邻格自动失效',()=>{
  const {game,a,b,c}=fixture('典韦');
  b.y=1;
  c.name='典韦';
  const base=game.battleStrikePreview(b,c).losses;
  game.battleSkill(a.id,'tigerGuard',c.id);
  assert.throws(()=>game.battleSkill(c.id,'tigerGuard',a.id),/相互护卫/);
  const predicted=game.battleStrikePreview(b,c);
  assert.equal(predicted.secondary[0].losses,Math.floor(base/2));
  assert.equal(predicted.losses+predicted.secondary[0].losses,base);
  game.battleAttack(b,c);
  assert.equal(a.troops,2100-predicted.secondary[0].losses);
  assert.equal(c.troops,2100-predicted.losses);
  b.acted=false;a.x=0;
  assert.equal(game.battleStrikePreview(b,c).secondary.length,0);
});

for(const side of ['player','enemy']){
  test(side+' · 赤壁业火在下次己方行动前蔓延，非连锁，水与雨可阻断',()=>{
    for(const mode of ['normal','rain','water','apart']){
      const {game,battle,a,b}=fixture('周瑜',side);
      const near={...b,id:b.side+'-1',x:3},far={...b,id:b.side+'-2',x:4};
      battle.units.push(near,far);
      battle.weather='雨';
      assert.throws(()=>game.battleSkillForSide(a.id,'redCliffs',b.id,side));
      assert.equal(a.resolve,100);
      battle.weather='晴';
      game.battleSkillForSide(a.id,'redCliffs',b.id,side);
      assert.equal(b.troops,1050);
      assert.equal(near.troops,2100);
      game.beginCombatSide(b.side);
      assert.equal(near.troops,2100);
      if(mode==='rain')battle.weather='雨';
      if(mode==='water')battle.map.tiles[b.y][b.x]='river';
      if(mode==='apart')near.y=0;
      game.beginCombatSide(side);
      game.beginCombatSide(side);
      assert.equal(near.troops,mode==='normal'?1650:2100);
      assert.equal(far.troops,2100);
      assert.equal(b.ember,undefined);
    }
  });
}
